import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import type { GenerateContentParameters, GenerateContentResponse, Part } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type SyllabusByGrade = Record<string, Record<string, string>>;

function loadSyllabusData(): SyllabusByGrade {
  try {
    const syllabusPath = path.resolve(__dirname, 'src/data/syllabus.json');
    const raw = fs.readFileSync(syllabusPath, 'utf-8');
    return JSON.parse(raw) as SyllabusByGrade;
  } catch (err) {
    console.warn('[Syllabus] Could not load src/data/syllabus.json:', err);
    return {};
  }
}

const SYLLABUS_DATA: SyllabusByGrade = loadSyllabusData();

function normalizeGrade(grade: string | number | undefined): string {
  const num = Number(grade);
  if (!Number.isFinite(num)) return '10';
  if (num < 4) return '4';
  if (num > 10) return '10';
  return String(Math.round(num));
}

function getSyllabusForTopic(grade: string, topic: string): string {
  const normalizedGrade = normalizeGrade(grade);
  const gradeMap = SYLLABUS_DATA[normalizedGrade];
  if (!gradeMap) {
    return `Class ${normalizedGrade} standard school curriculum for ${topic}.`;
  }
  if (gradeMap[topic]) {
    return gradeMap[topic];
  }
  const lowerTopic = topic.trim().toLowerCase();
  for (const [key, value] of Object.entries(gradeMap)) {
    if (key.toLowerCase() === lowerTopic) {
      return value;
    }
  }
  return gradeMap.General || `Class ${normalizedGrade} curriculum aligned to ${topic}.`;
}

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

const MAX_QUESTIONS_PER_GEN_CALL = 6;
const MAX_ANSWERS_PER_EVAL_CALL = 3;
const MAX_IMAGE_ANSWERS_PER_EVAL_CALL = 2;
const MAX_PARALLEL_CONCURRENCY = 2;
const WORKER_STAGGER_MS = 350;
const MODEL_COOLDOWN_MS = 60_000;

let primaryModelCooldownUntil = 0;

const SUBTOPIC_LIBRARY: Record<string, string[]> = {
  'Logical Reasoning': [
    'Syllogisms & Deductive Logic',
    'Number & Pattern Sequences',
    'Seating Arrangement & Ordering Puzzles',
    'Statement Assumptions & Inferences',
    'Direction Sense & Relational Logic',
  ],
  'Quantitative Aptitude': [
    'Percentages, Ratios & Proportions',
    'Profit, Loss & Discounts',
    'Time, Speed & Distance',
    'Work, Time & Pipes',
    'Averages, Mixtures & Interest',
  ],
  Algebra: [
    'Linear Equations & Inequalities',
    'Quadratic Equations & Roots',
    'Polynomials & Factorization',
    'Sequences, Series & Progressions',
    'Functions & Systems of Equations',
  ],
  Geometry: [
    'Triangles, Similarity & Congruence',
    'Circles, Chords & Tangents',
    'Coordinate Geometry & Lines',
    'Polygons & Angle Properties',
    'Area, Surface Area & Volume',
  ],
  Calculus: [
    'Limits & Continuity',
    'Derivatives & Rates of Change',
    'Maxima, Minima & Optimization',
    'Definite & Indefinite Integration',
    'Area Under Curves & Applications',
  ],
  Trigonometry: [
    'Trigonometric Identities & Simplification',
    'Heights & Distances Applications',
    'Trigonometric Equations',
    'Properties of Triangles (Sine & Cosine Rules)',
    'Inverse Trigonometric Functions',
  ],
  Probability: [
    'Basic & Compound Events',
    'Conditional Probability & Bayes Theorem',
    'Permutations & Combinations',
    'Independent & Mutually Exclusive Events',
    'Expected Value & Discrete Distributions',
  ],
  Statistics: [
    'Mean, Median & Mode',
    'Variance & Standard Deviation',
    'Data Interpretation & Frequency Tables',
    'Correlation & Regression Basics',
    'Percentiles, Quartiles & Distributions',
  ],
};

interface TestConfigPayload {
  grade: string;
  topics: string[];
  difficulty: string;
  questionCount: number;
  timeLimit: number;
  marksForAnswer: number;
  marksForReasoning: number;
  negativeMark: number;
}

interface QuestionPayload {
  id: string;
  text: string;
  correctAnswer: string;
  explanation: string;
  topic: string;
}

interface SolutionImagePayload {
  id: string;
  dataUrl: string;
  mimeType?: string;
  name?: string;
}

interface AnswerPayload {
  questionId: string;
  finalAnswer?: string;
  reasoning?: string;
  solutionImages?: SolutionImagePayload[];
}

interface EvaluationItem {
  questionId: string;
  answerMarks: number;
  reasoningMarks: number;
  feedback: string;
  optimalPath: string;
  conceptsMissed: string[];
  correctAnswer: string;
}

interface GenerationTask {
  topic: string;
  subtopicFocus: string;
  count: number;
  batchIndex: number;
}

interface SummaryPayload {
  totalScore: number;
  maxScore: number;
  summary: string;
  topicPerformance: Array<{ topic: string; score: number; max: number }>;
  roadmap: string[];
}

interface ReasoningGapPayload {
  concept: string;
  topic: string;
  issue: string;
  evidenceFromTest: string;
  howToFix: string;
}

interface StudyFocusPayload {
  priority: 'High' | 'Medium' | 'Next Step';
  topic: string;
  focusArea: string;
  syllabusAlignment: string;
  actionSteps: string[];
}

interface VerifiedVideoPayload {
  videoId: string;
  url: string;
  title: string;
  channel: string;
  thumbnailUrl: string;
  topic: string;
  reasonToWatch: string;
  verified: boolean;
}

interface LearningReportPayload {
  overallDiagnosis: string;
  strengths: string[];
  reasoningGaps: ReasoningGapPayload[];
  studyNextPlan: StudyFocusPayload[];
  recommendedVideos: VerifiedVideoPayload[];
  generatedAt: string;
}

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Please check Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseErrorInfo(err: unknown): { status: number; message: string; isRetryable: boolean } {
  const fallback = {
    status: 500,
    message: 'An unexpected AI service error occurred. Please try again.',
    isRetryable: false,
  };
  if (!err || typeof err !== 'object') return fallback;

  const errorObj = err as { status?: number; code?: number; message?: string };
  let status = typeof errorObj.status === 'number' ? errorObj.status : (typeof errorObj.code === 'number' ? errorObj.code : 500);
  let rawMessage = errorObj.message || fallback.message;

  // Unwrap JSON-encoded ApiError payloads like {"error":{"code":503,"message":"...","status":"UNAVAILABLE"}}
  if (rawMessage.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMessage) as {
        error?: { code?: number; message?: string; status?: string };
        message?: string;
      };
      if (parsed?.error?.code && typeof parsed.error.code === 'number') {
        status = parsed.error.code;
      }
      if (parsed?.error?.message) {
        rawMessage = parsed.error.message;
      } else if (parsed?.message) {
        rawMessage = parsed.message;
      }
    } catch {
      // keep rawMessage as-is
    }
  }

  const lower = rawMessage.toLowerCase();

  if (status === 403 || lower.includes('api_key_invalid') || lower.includes('permission_denied')) {
    return {
      status: 403,
      message: 'Gemini API authentication failed. Please check your API key in Settings > Secrets.',
      isRetryable: false,
    };
  }

  if (status === 503 || lower.includes('unavailable') || lower.includes('high demand') || lower.includes('overloaded')) {
    return {
      status: 503,
      message: 'The AI model is temporarily experiencing high demand (503). Please wait a moment and click Retry.',
      isRetryable: true,
    };
  }

  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('rate limit') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'AI rate limit reached (429). Please wait a few seconds and click Retry, or add a billing-enabled API key in Settings > Secrets for higher quota.',
      isRetryable: true,
    };
  }

  if (status >= 500 || lower.includes('fetch failed') || lower.includes('econnreset') || lower.includes('timeout')) {
    return {
      status: status >= 500 && status < 600 ? status : 502,
      message: 'Temporary connection issue with the AI service. Please click Retry.',
      isRetryable: true,
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
    isRetryable: false,
  };
}

/**
 * Calls ai.models.generateContent with a smart model circuit breaker and
 * exponential backoff so 429/503 spikes fail over immediately without
 * hammering a rate-limited or overloaded model.
 */
async function generateContentWithResilience(
  ai: GoogleGenAI,
  params: Omit<GenerateContentParameters, 'model'>
): Promise<GenerateContentResponse> {
  const isPrimaryCoolingDown = Date.now() < primaryModelCooldownUntil;
  const modelPlan = isPrimaryCoolingDown
    ? [
        { model: FALLBACK_MODEL, maxAttempts: 3 },
        { model: PRIMARY_MODEL, maxAttempts: 1 },
      ]
    : [
        { model: PRIMARY_MODEL, maxAttempts: 1 },
        { model: FALLBACK_MODEL, maxAttempts: 3 },
      ];

  let lastError: unknown;

  for (const stage of modelPlan) {
    for (let attempt = 1; attempt <= stage.maxAttempts; attempt++) {
      try {
        return await ai.models.generateContent({
          ...params,
          model: stage.model,
        });
      } catch (err) {
        lastError = err;
        const info = parseErrorInfo(err);

        if (!info.isRetryable) {
          throw err;
        }

        if (stage.model === PRIMARY_MODEL && (info.status === 429 || info.status === 503)) {
          primaryModelCooldownUntil = Date.now() + MODEL_COOLDOWN_MS;
          console.log(
            `[Gemini] ${PRIMARY_MODEL} busy (${info.status}); switching to ${FALLBACK_MODEL} for ${MODEL_COOLDOWN_MS / 1000}s.`
          );
          break;
        }

        if (attempt < stage.maxAttempts) {
          const baseDelay = info.status === 429 ? 2200 : 1200;
          const delayMs = Math.round(baseDelay * Math.pow(2, attempt - 1) + Math.random() * 500);
          await sleep(delayMs);
        }
      }
    }
  }

  throw lastError;
}

/**
 * Executes async tasks in parallel with controlled concurrency and staggered
 * worker start times to avoid simultaneous RPM burst spikes.
 */
async function runWithConcurrency<T>(
  tasks: Array<() => Promise<T>>,
  concurrency: number
): Promise<Array<PromiseSettledResult<T>>> {
  const results: Array<PromiseSettledResult<T>> = new Array(tasks.length);
  let nextIndex = 0;

  async function worker(workerId: number) {
    if (workerId > 0) {
      await sleep(workerId * WORKER_STAGGER_MS);
    }
    while (nextIndex < tasks.length) {
      const current = nextIndex++;
      try {
        const value = await tasks[current]();
        results[current] = { status: 'fulfilled', value };
      } catch (reason) {
        results[current] = { status: 'rejected', reason };
      }
    }
  }

  const workerCount = Math.min(Math.max(1, concurrency), tasks.length);
  await Promise.all(Array.from({ length: workerCount }, (_, idx) => worker(idx)));
  return results;
}

function normalizeQuestionText(text: string): string {
  return text
    .toLowerCase()
    .replace(/^\s*(q(uestion)?\s*\d+[\).:\-]\s*)/i, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getWordSet(normalized: string): Set<string> {
  return new Set(normalized.split(' ').filter((w) => w.length >= 3));
}

function getBigramSet(normalized: string): Set<string> {
  const words = normalized.split(' ').filter(Boolean);
  const bigrams = new Set<string>();
  for (let i = 0; i < words.length - 1; i++) {
    bigrams.add(`${words[i]} ${words[i + 1]}`);
  }
  return bigrams;
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function isDuplicateQuestion(candidateText: string, existingNormalized: string[]): boolean {
  const norm = normalizeQuestionText(candidateText);
  if (!norm) return true;

  const candWords = getWordSet(norm);
  const candBigrams = getBigramSet(norm);

  for (const prev of existingNormalized) {
    if (prev === norm) return true;
    if (prev.length > 25 && norm.length > 25 && (prev.includes(norm) || norm.includes(prev))) {
      return true;
    }
    const wordSim = jaccardSimilarity(candWords, getWordSet(prev));
    if (wordSim >= 0.68) return true;

    const bigramSim = jaccardSimilarity(candBigrams, getBigramSet(prev));
    if (bigramSim >= 0.52) return true;
  }

  return false;
}

function deduplicateQuestions(candidates: QuestionPayload[]): {
  unique: QuestionPayload[];
  duplicatesRemoved: number;
} {
  const unique: QuestionPayload[] = [];
  const seenNormalized: string[] = [];
  let duplicatesRemoved = 0;

  for (const q of candidates) {
    if (!q || typeof q.text !== 'string' || !q.text.trim()) continue;
    if (isDuplicateQuestion(q.text, seenNormalized)) {
      duplicatesRemoved++;
      continue;
    }
    seenNormalized.push(normalizeQuestionText(q.text));
    unique.push({
      id: q.id || '',
      text: q.text.trim(),
      correctAnswer: String(q.correctAnswer ?? '').trim(),
      explanation: String(q.explanation ?? '').trim(),
      topic: String(q.topic ?? 'General').trim(),
    });
  }

  return { unique, duplicatesRemoved };
}

function interleaveByTopic(questions: QuestionPayload[]): QuestionPayload[] {
  const buckets = new Map<string, QuestionPayload[]>();
  for (const q of questions) {
    const key = q.topic || 'General';
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(q);
  }

  const interleaved: QuestionPayload[] = [];
  const lists = Array.from(buckets.values());
  let remaining = true;
  while (remaining) {
    remaining = false;
    for (const list of lists) {
      if (list.length > 0) {
        interleaved.push(list.shift()!);
        remaining = true;
      }
    }
  }
  return interleaved;
}

/**
 * Splits N + 2 candidate questions into parallel topic/sub-topic generation tasks
 * so each LLM call stays small, focused, and diverse.
 */
function buildParallelGenerationPlan(topics: string[], requestedCount: number): GenerationTask[] {
  const totalToGenerate = requestedCount + 2; // Always generate N + 2 buffer candidates
  const cleanTopics = topics.length > 0 ? topics : ['Logical Reasoning'];

  // Distribute N + 2 evenly across selected topics
  const allocation = new Map<string, number>();
  for (const topic of cleanTopics) {
    allocation.set(topic, 0);
  }
  for (let i = 0; i < totalToGenerate; i++) {
    const topic = cleanTopics[i % cleanTopics.length];
    allocation.set(topic, (allocation.get(topic) || 0) + 1);
  }

  const tasks: GenerationTask[] = [];
  let batchIndex = 1;

  for (const [topic, count] of allocation.entries()) {
    if (count <= 0) continue;

    // Split into parallel sub-topic calls whenever count > MAX_QUESTIONS_PER_GEN_CALL,
    // or when a single topic has >= 6 candidates so sub-topics still run in parallel.
    const desiredBatches =
      cleanTopics.length === 1 && count >= 6
        ? Math.max(2, Math.ceil(count / MAX_QUESTIONS_PER_GEN_CALL))
        : Math.max(1, Math.ceil(count / MAX_QUESTIONS_PER_GEN_CALL));

    const knownSubtopics = SUBTOPIC_LIBRARY[topic] || [
      `Core Conceptual Foundations of ${topic}`,
      `Multi-Step Problem Solving in ${topic}`,
      `Applied Real-World Scenarios in ${topic}`,
      `Analytical & Edge-Case Reasoning in ${topic}`,
    ];

    const basePerBatch = Math.floor(count / desiredBatches);
    const remainder = count % desiredBatches;

    for (let b = 0; b < desiredBatches; b++) {
      const subCount = basePerBatch + (b < remainder ? 1 : 0);
      if (subCount <= 0) continue;

      const subtopicFocus =
        desiredBatches === 1
          ? `Varied sub-topics within ${topic}`
          : knownSubtopics[b % knownSubtopics.length];

      tasks.push({
        topic,
        subtopicFocus,
        count: subCount,
        batchIndex: batchIndex++,
      });
    }
  }

  return tasks;
}

function parseDataUrl(dataUrl: string, fallbackMime?: string): { mimeType: string; data: string } | null {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  const mimeType = match[1] || fallbackMime || 'image/jpeg';
  const data = match[2];
  if (!mimeType.startsWith('image/') || !data) return null;
  return { mimeType, data };
}

/**
 * Splits questions into fixed-limit evaluation batches so every LLM evaluation
 * call stays focused and maintains high accuracy (especially with images).
 */
function buildEvaluationBatches(
  questions: QuestionPayload[],
  answers: Record<string, AnswerPayload>
): QuestionPayload[][] {
  const batches: QuestionPayload[][] = [];
  let currentBatch: QuestionPayload[] = [];
  let currentBatchHasImages = false;

  for (const q of questions) {
    const qHasImages = (answers[q.id]?.solutionImages?.length || 0) > 0;
    const limitForBatch = currentBatchHasImages || qHasImages
      ? MAX_IMAGE_ANSWERS_PER_EVAL_CALL
      : MAX_ANSWERS_PER_EVAL_CALL;

    if (currentBatch.length >= limitForBatch) {
      batches.push(currentBatch);
      currentBatch = [];
      currentBatchHasImages = false;
    }

    currentBatch.push(q);
    if (qHasImages) currentBatchHasImages = true;
  }

  if (currentBatch.length > 0) {
    batches.push(currentBatch);
  }

  return batches;
}

function getDifficultyGuidance(difficulty: string, grade: string): string {
  const level = (difficulty || 'Medium').toLowerCase();
  if (level === 'easy') {
    return `EASY (Class ${grade}): Focus on clean 2-step conceptual reasoning directly inside the Class ${grade} syllabus. Use straightforward numbers and clear wording so the student must explain their method rather than guess.`;
  }
  if (level === 'hard') {
    return `HARD (Class ${grade}): Craft non-routine Olympiad/challenge-style problems strictly inside the Class ${grade} syllabus that combine 2 or more syllabus skills (e.g., multi-step constraints, working backwards, or linking two Class ${grade} concepts) while keeping the final answer exact and clean.`;
  }
  return `MEDIUM (Class ${grade}): Craft multi-step applied reasoning problems inside the Class ${grade} syllabus that require translating a scenario into structured logical/mathematical steps and verifying intermediate results.`;
}

async function generateQuestionBatch(
  ai: GoogleGenAI,
  config: TestConfigPayload,
  task: GenerationTask,
  avoidExistingTexts?: string[]
): Promise<QuestionPayload[]> {
  const normalizedGrade = normalizeGrade(config.grade);
  const syllabusScope = getSyllabusForTopic(normalizedGrade, task.topic);
  const difficultyGuide = getDifficultyGuidance(config.difficulty, normalizedGrade);

  const avoidBlock =
    avoidExistingTexts && avoidExistingTexts.length > 0
      ? `\nDO NOT repeat, mirror numbers from, or closely paraphrase any of these already-generated questions:\n${avoidExistingTexts
          .map((t, idx) => `${idx + 1}. ${t.slice(0, 140)}`)
          .join('\n')}`
      : '';

  const response = await generateContentWithResilience(ai, {
    contents: `You are an expert curriculum designer and assessment author creating high-quality reasoning questions for Class ${normalizedGrade} (Grade ${normalizedGrade}) students.

Generate exactly ${task.count} distinct ${config.difficulty}-level questions.
Student Class: Class ${normalizedGrade} (Grades 4 to 10 program)
Primary Subject / Topic: ${task.topic}
Specific Sub-topic Focus (Batch #${task.batchIndex}): ${task.subtopicFocus}

OFFICIAL CLASS ${normalizedGrade} SYLLABUS SCOPE (STRICTLY FOLLOW THIS):
${syllabusScope}

DIFFICULTY CALIBRATION:
${difficultyGuide}

PEDAGOGICAL & QUALITY REQUIREMENTS:
1. STRICT SYLLABUS BOUNDARY: Stay 100% within the Class ${normalizedGrade} syllabus above. Never introduce higher-class formulas, notation, or topics excluded by the syllabus (for example, Class 4 should use concrete multiplication/division/arithmetic word problems and intuitive patterns, whereas Class 10 can combine pairs of linear equations in two variables, quadratics, similarity, or trigonometry).
2. MULTI-STEP REASONING: Every question must test genuine reasoning—not rote recall or trivial one-operation calculation. A student should need 2–4 logical steps to justify the answer.
3. VARIETY & REALISM: Make every question completely distinct in scenario, context, and numeric structure. Use clear, age-appropriate, self-contained wording (no references to unseen diagrams unless all dimensions/relationships are fully stated in words).
4. CLEAN, UNAMBIGUOUS ANSWER: Ensure there is exactly ONE mathematically/logically verifiable final answer ("correctAnswer") with appropriate units if applicable, avoiding messy rounding unless explicitly specified.
5. REFERENCE EXPLANATION: Provide a crisp step-by-step "explanation" that models the optimal Class ${normalizedGrade} reasoning path.
6. TOPIC TAG: Set the "topic" field to "${task.topic}" (or a concise sub-topic label starting with "${task.topic}").${avoidBlock}

Return strictly a JSON array of ${task.count} objects with fields: id, text, correctAnswer, explanation, topic.`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            text: { type: Type.STRING },
            correctAnswer: { type: Type.STRING },
            explanation: { type: Type.STRING },
            topic: { type: Type.STRING },
          },
          required: ['id', 'text', 'correctAnswer', 'explanation', 'topic'],
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '[]').trim());
  return Array.isArray(parsed) ? parsed : [];
}

async function evaluateQuestionBatch(
  ai: GoogleGenAI,
  config: TestConfigPayload,
  batchQuestions: QuestionPayload[],
  answers: Record<string, AnswerPayload>
): Promise<EvaluationItem[]> {
  const parts: Part[] = [];

  parts.push({
    text: `You are MindGrade, a rigorous academic examiner evaluating a Grade ${config.grade} student.
Evaluate ONLY the ${batchQuestions.length} question(s) in this batch with high precision.

Marking Scheme:
- Max marks for final answer per question: ${config.marksForAnswer}
- Max marks for reasoning quality per question: ${config.marksForReasoning}
- Negative mark for an incorrect attempted final answer: -${config.negativeMark} (Apply ONLY if the student attempted a final answer in text or in an uploaded image and it is wrong; if unattempted, award 0.)

MULTIMODAL EVALUATION RULES (Text + Uploaded Solution Images):
1. Carefully examine BOTH typed responses (Final Answer + Reasoning) AND EVERY attached solution image for each question.
2. If BOTH typed text and uploaded image(s) are provided, combine and evaluate both together—credit valid steps in either medium and note any discrepancies.
3. If the final answer or reasoning appears in the uploaded image(s) even when text inputs are blank, read the handwriting/diagram carefully and grade it fairly.
4. Whenever an image is attached, explicitly mention what you read from the image in "feedback".
5. Award fair partial marks for sound intermediate reasoning steps.

Questions & Student Submissions in this batch:`,
  });

  batchQuestions.forEach((q, idx) => {
    const studentAns = answers[q.id];
    const typedFinal = studentAns?.finalAnswer?.trim() || '';
    const typedReasoning = studentAns?.reasoning?.trim() || '';
    const rawImages = Array.isArray(studentAns?.solutionImages) ? studentAns.solutionImages : [];
    const validImages = rawImages
      .map((img) => ({
        name: img.name || 'solution-image',
        parsed: parseDataUrl(img.dataUrl, img.mimeType),
      }))
      .filter(
        (item): item is { name: string; parsed: { mimeType: string; data: string } } =>
          item.parsed !== null
      );

    parts.push({
      text: `
--- ITEM ${idx + 1} (EXACT questionId: "${q.id}") ---
Topic: ${q.topic}
Question: ${q.text}
Expected Correct Answer: ${q.correctAnswer}
Reference Solution: ${q.explanation}
Student Typed Final Answer: ${typedFinal || (validImages.length > 0 ? '[Not typed — check attached solution image(s) below]' : '[Not provided]')}
Student Typed Reasoning: ${typedReasoning || (validImages.length > 0 ? '[Not typed — check attached solution image(s) below]' : '[Not provided]')}
Attached Solution Images: ${validImages.length}`,
    });

    validImages.forEach((imgItem, imgIdx) => {
      parts.push({
        text: `[Uploaded Solution Image ${imgIdx + 1}/${validImages.length} for questionId "${q.id}" (${imgItem.name})]:`,
      });
      parts.push({
        inlineData: {
          mimeType: imgItem.parsed.mimeType,
          data: imgItem.parsed.data,
        },
      });
    });
  });

  parts.push({
    text: `
Return strictly a JSON array with exactly ${batchQuestions.length} evaluation object(s), one per question above, with "questionId" matching each exact ID.`,
  });

  const response = await generateContentWithResilience(ai, {
    contents: { parts },
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            questionId: { type: Type.STRING },
            answerMarks: { type: Type.NUMBER },
            reasoningMarks: { type: Type.NUMBER },
            feedback: { type: Type.STRING },
            optimalPath: { type: Type.STRING },
            conceptsMissed: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            correctAnswer: { type: Type.STRING },
          },
          required: [
            'questionId',
            'answerMarks',
            'reasoningMarks',
            'feedback',
            'optimalPath',
            'conceptsMissed',
            'correctAnswer',
          ],
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '[]').trim());
  return Array.isArray(parsed) ? parsed : [];
}

async function synthesizeOverallSummary(
  ai: GoogleGenAI,
  config: TestConfigPayload,
  questions: QuestionPayload[],
  evaluations: EvaluationItem[],
  totalScore: number,
  maxScore: number,
  topicPerformance: Array<{ topic: string; score: number; max: number }>
): Promise<{ summary: string; roadmap: string[] }> {
  const compactDigest = questions.map((q, idx) => {
    const ev = evaluations[idx];
    return `Q${idx + 1} (${q.topic}): Answer ${ev?.answerMarks ?? 0}/${config.marksForAnswer}, Reasoning ${ev?.reasoningMarks ?? 0}/${config.marksForReasoning}. Missed: ${(ev?.conceptsMissed || []).join(', ') || 'None'}.`;
  });

  try {
    const response = await generateContentWithResilience(ai, {
      contents: `Summarize a Grade ${config.grade} student's test performance and create a personalized 4-step improvement roadmap.
Total Score: ${totalScore} / ${maxScore}
Topic Breakdown: ${topicPerformance.map((t) => `${t.topic}: ${t.score}/${t.max}`).join('; ')}
Per-Question Outcomes:
${compactDigest.join('\n')}

Return JSON with:
- "summary": A concise, encouraging 2-3 sentence performance overview highlighting reasoning strengths and key gaps.
- "roadmap": An array of 4 specific, actionable study steps tailored to the student's weak concepts.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            roadmap: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['summary', 'roadmap'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      summary?: string;
      roadmap?: string[];
    };

    if (parsed.summary && Array.isArray(parsed.roadmap) && parsed.roadmap.length > 0) {
      return {
        summary: parsed.summary,
        roadmap: parsed.roadmap,
      };
    }
  } catch (err) {
    console.warn('[Gemini] Summary synthesis fallback triggered:', err);
  }

  // Deterministic fallback if synthesis call fails so graded results are never lost
  const pct = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
  const weakTopics = topicPerformance
    .filter((t) => t.max > 0 && t.score / t.max < 0.7)
    .map((t) => t.topic);

  return {
    summary: `You scored ${totalScore} out of ${maxScore} (${pct}%). ${
      weakTopics.length > 0
        ? `Focus on strengthening your step-by-step reasoning in ${weakTopics.join(', ')}.`
        : 'You demonstrated solid conceptual clarity and strong reasoning consistency across the tested topics.'
    }`,
    roadmap: [
      weakTopics.length > 0
        ? `Review core fundamentals and worked examples in ${weakTopics.join(', ')}.`
        : 'Challenge yourself with harder multi-step problems across your selected topics.',
      'Write down every intermediate algebraic or logical justification before jumping to the final answer.',
      'Compare your submitted approach against the Optimal Reasoning Path for each question above.',
      'Re-attempt missed concepts under timed conditions to build speed and accuracy.',
    ],
  };
}

interface CandidateVideoInput {
  url: string;
  title?: string;
  topic?: string;
  reasonToWatch?: string;
}

function extractYouTubeVideoId(rawUrl: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const cleaned = rawUrl.trim().replace(/[),.;\]]+$/, '');
  const patterns = [
    /(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\/watch\?(?:[^#\s]*&)?v=([a-zA-Z0-9_-]{11})(?:[&#\s]|$)/,
    /(?:https?:\/\/)?youtu\.be\/([a-zA-Z0-9_-]{11})(?:[?&#/\s]|$)/,
    /(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\/embed\/([a-zA-Z0-9_-]{11})(?:[?&#/\s]|$)/,
    /(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})(?:[?&#/\s]|$)/,
  ];

  for (const regex of patterns) {
    const match = cleaned.match(regex);
    if (match?.[1]) return match[1];
  }
  return null;
}

function extractYouTubeIdsFromText(text: string): string[] {
  if (!text) return [];
  const regex =
    /https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?[^\s)"'<>]*v=[a-zA-Z0-9_-]{11}[^\s)"'<>]*|(?:embed|shorts)\/[a-zA-Z0-9_-]{11})|youtu\.be\/[a-zA-Z0-9_-]{11})/g;
  const matches = text.match(regex) || [];
  const ids: string[] = [];
  for (const m of matches) {
    const id = extractYouTubeVideoId(m);
    if (id && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

async function resolveRedirectToYouTubeId(uri: string): Promise<string | null> {
  const direct = extractYouTubeVideoId(uri);
  if (direct) return direct;
  if (!uri.includes('grounding-api-redirect') && !uri.includes('vertexaisearch')) {
    return null;
  }
  try {
    const res = await fetch(uri, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(3500),
    });
    return extractYouTubeVideoId(res.url);
  } catch {
    return null;
  }
}

async function verifyYouTubeVideo(candidate: {
  videoId: string;
  topic: string;
  reasonToWatch: string;
  fallbackTitle?: string;
}): Promise<VerifiedVideoPayload | null> {
  const canonicalUrl = `https://www.youtube.com/watch?v=${candidate.videoId}`;
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`;

  try {
    const response = await fetch(oembedUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'MindGrade-LinkVerifier/1.0',
      },
      signal: AbortSignal.timeout(4500),
    });

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    };

    const title = (data.title || candidate.fallbackTitle || '').trim();
    if (!title) {
      return null;
    }

    return {
      videoId: candidate.videoId,
      url: canonicalUrl,
      title,
      channel: (data.author_name || 'YouTube Education').trim(),
      thumbnailUrl: data.thumbnail_url || `https://i.ytimg.com/vi/${candidate.videoId}/hqdefault.jpg`,
      topic: candidate.topic,
      reasonToWatch: candidate.reasonToWatch,
      verified: true,
    };
  } catch {
    return null;
  }
}

function extractJsonObjectFromText(rawText: string): Record<string, unknown> | null {
  if (!rawText) return null;
  const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : rawText.trim();

  try {
    return JSON.parse(candidate) as Record<string, unknown>;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function collectAndVerifyVideos(
  response: GenerateContentResponse,
  modelVideos: CandidateVideoInput[],
  defaultTopic: string,
  grade: string
): Promise<VerifiedVideoPayload[]> {
  const candidateMap = new Map<
    string,
    { videoId: string; topic: string; reasonToWatch: string; fallbackTitle?: string }
  >();

  // 1. Model-provided candidate videos
  for (const vid of modelVideos) {
    if (!vid || typeof vid.url !== 'string') continue;
    const videoId = extractYouTubeVideoId(vid.url);
    if (videoId && !candidateMap.has(videoId)) {
      candidateMap.set(videoId, {
        videoId,
        topic: (vid.topic || defaultTopic).trim(),
        reasonToWatch: (
          vid.reasonToWatch ||
          `Builds clear step-by-step Class ${grade} conceptual reasoning in ${vid.topic || defaultTopic}.`
        ).trim(),
        fallbackTitle: vid.title,
      });
    }
  }

  // 2. Grounding chunks (including resolving YouTube redirect URIs if present)
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const chunkResolutionPromises = chunks.slice(0, 12).map(async (chunk) => {
    const uri = chunk.web?.uri;
    const title = chunk.web?.title || '';
    if (!uri) return;
    const looksLikeYouTube =
      uri.includes('youtube.com') ||
      uri.includes('youtu.be') ||
      title.toLowerCase().includes('youtube');
    if (!looksLikeYouTube && !uri.includes('grounding-api-redirect')) return;

    const videoId = await resolveRedirectToYouTubeId(uri);
    if (videoId && !candidateMap.has(videoId)) {
      candidateMap.set(videoId, {
        videoId,
        topic: defaultTopic,
        reasonToWatch: `Recommended Class ${grade} study tutorial for strengthening reasoning in ${defaultTopic}.`,
        fallbackTitle: title.replace(/\s*-\s*YouTube$/i, '').trim() || undefined,
      });
    }
  });
  await Promise.allSettled(chunkResolutionPromises);

  // 3. Raw YouTube links appearing anywhere in response.text
  const textIds = extractYouTubeIdsFromText(response.text || '');
  for (const videoId of textIds) {
    if (!candidateMap.has(videoId)) {
      candidateMap.set(videoId, {
        videoId,
        topic: defaultTopic,
        reasonToWatch: `Targeted Class ${grade} video lesson for ${defaultTopic}.`,
      });
    }
  }

  const candidates = Array.from(candidateMap.values()).slice(0, 10);
  if (candidates.length === 0) return [];

  const verifiedResults = await Promise.all(candidates.map((c) => verifyYouTubeVideo(c)));
  return verifiedResults.filter((v): v is VerifiedVideoPayload => v !== null);
}

async function fetchAdditionalVerifiedVideos(
  ai: GoogleGenAI,
  grade: string,
  focusTopics: string[],
  existingIds: Set<string>
): Promise<VerifiedVideoPayload[]> {
  try {
    const primaryFocus = focusTopics.slice(0, 3).join(', ') || 'Mathematics Reasoning';
    const searchResponse = await generateContentWithResilience(ai, {
      contents: `Use Google Search to find 6 real, currently active educational YouTube video tutorials (full https://www.youtube.com/watch?v=... URLs) suitable for a Class ${grade} (Grade ${grade}) student struggling with: ${primaryFocus}.
Prefer trusted educational channels like Khan Academy, Math Antics, The Organic Chemistry Tutor, Math with Mr. J, Eddie Woo, Dear Sir, or Magnet Brains.

Return strictly a JSON object with a single key "videos" containing an array of objects:
{
  "videos": [
    {
      "url": "https://www.youtube.com/watch?v=...",
      "title": "Exact video title",
      "topic": "Specific topic covered",
      "reasonToWatch": "1-sentence explanation of how this video fixes the reasoning gap"
    }
  ]
}`,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const parsed = extractJsonObjectFromText(searchResponse.text || '');
    const rawVideos = Array.isArray(parsed?.videos) ? (parsed.videos as CandidateVideoInput[]) : [];
    const verified = await collectAndVerifyVideos(
      searchResponse,
      rawVideos,
      focusTopics[0] || 'Core Reasoning',
      grade
    );

    return verified.filter((v) => !existingIds.has(v.videoId));
  } catch (err) {
    console.warn('[Report] Secondary YouTube video discovery failed:', err);
    return [];
  }
}

async function generateDiagnosticLearningReport(
  ai: GoogleGenAI,
  config: TestConfigPayload,
  questions: QuestionPayload[],
  answers: Record<string, AnswerPayload>,
  evaluation: EvaluationItem[],
  summary: SummaryPayload
): Promise<LearningReportPayload> {
  const normalizedGrade = normalizeGrade(config.grade);
  const testedTopics = Array.from(
    new Set([
      ...(Array.isArray(config.topics) ? config.topics : []),
      ...questions.map((q) => q.topic).filter(Boolean),
    ])
  );

  const syllabusContext = testedTopics
    .map((topic) => `- ${topic}: ${getSyllabusForTopic(normalizedGrade, topic)}`)
    .join('\n');

  const marksForAnswer = Number(config.marksForAnswer || 0);
  const marksForReasoning = Number(config.marksForReasoning || 0);

  const questionDiagnostics = questions.map((q, idx) => {
    const ev = evaluation.find((e) => e.questionId === q.id) || evaluation[idx];
    const ans = answers[q.id];
    const hasImages = (ans?.solutionImages?.length || 0) > 0;
    const missed = ev?.conceptsMissed?.length ? ev.conceptsMissed.join(', ') : 'None listed';
    return `Q${idx + 1} [${q.topic}]:
  Question: ${q.text.slice(0, 220)}
  Scores: Answer ${ev?.answerMarks ?? 0}/${marksForAnswer}, Reasoning ${ev?.reasoningMarks ?? 0}/${marksForReasoning}
  Student Approach: ${ans?.reasoning?.trim() ? ans.reasoning.trim().slice(0, 180) : hasImages ? '[Submitted handwritten image]' : '[No reasoning written]'}
  Concepts Missed: ${missed}
  Examiner Feedback: ${(ev?.feedback || '').slice(0, 240)}`;
  });

  const weakTopics = summary.topicPerformance
    .filter((t) => t.max > 0 && t.score / t.max < 0.75)
    .sort((a, b) => a.score / a.max - b.score / b.max)
    .map((t) => t.topic);

  const missedConcepts = Array.from(
    new Set(evaluation.flatMap((e) => e.conceptsMissed || []).filter(Boolean))
  );

  const primaryFocusTopics =
    weakTopics.length > 0
      ? weakTopics
      : missedConcepts.length > 0
        ? missedConcepts.slice(0, 3)
        : testedTopics.slice(0, 3);

  const prompt = `You are MindGrade's Senior Academic Diagnostician preparing a deeply personalized post-test reasoning report for a Class ${normalizedGrade} (Grade ${normalizedGrade}) student.

STUDENT TEST OVERVIEW:
- Class: Class ${normalizedGrade}
- Difficulty: ${config.difficulty}
- Total Score: ${summary.totalScore} / ${summary.maxScore}
- Topic Breakdown: ${summary.topicPerformance.map((t) => `${t.topic}: ${t.score}/${t.max}`).join('; ')}
- Missed Concepts Flagged: ${missedConcepts.length > 0 ? missedConcepts.join(', ') : 'Minor refinement needed'}

CLASS ${normalizedGrade} SYLLABUS CONTEXT:
${syllabusContext}

PER-QUESTION EVALUATION EVIDENCE:
${questionDiagnostics.join('\n\n')}

TASK:
1. Analyze EXACTLY where the student lacks reasoning (e.g., skipping intermediate justification, misreading constraints, algebraic sign/setup errors, guessing answers without valid steps, or conceptual gaps). Cite concrete evidence from the questions above.
2. Identify what the student should study next and focus on within the Class ${normalizedGrade} syllabus.
3. Use Google Search to find 6 real, publicly accessible educational YouTube video tutorials (exact https://www.youtube.com/watch?v=... URLs from trusted teaching channels like Khan Academy, Math Antics, Organic Chemistry Tutor, Math with Mr. J, Eddie Woo, Dear Sir, Magnet Brains) that directly teach the student's weak Class ${normalizedGrade} concepts and next study focus areas. ONLY include real YouTube watch URLs returned from search—never guess or invent a video ID.

OUTPUT FORMAT:
Return ONLY valid JSON (no surrounding markdown prose) matching this exact structure:
{
  "overallDiagnosis": "3-4 sentence deep diagnosis of the student's reasoning habits, logic clarity, and where marks were gained or lost.",
  "strengths": ["2 to 4 concise observed reasoning strengths"],
  "reasoningGaps": [
    {
      "concept": "Name of specific reasoning skill or concept",
      "topic": "Subject/topic name",
      "issue": "Clear explanation of what went wrong in the student's reasoning",
      "evidenceFromTest": "Specific reference to question number(s) and pattern observed",
      "howToFix": "Concrete step-by-step technique to fix this reasoning gap"
    }
  ],
  "studyNextPlan": [
    {
      "priority": "High | Medium | Next Step",
      "topic": "Topic to study next",
      "focusArea": "Specific skill/sub-topic to master",
      "syllabusAlignment": "How this fits inside the Class ${normalizedGrade} syllabus",
      "actionSteps": ["Action step 1", "Action step 2"]
    }
  ],
  "recommendedVideos": [
    {
      "url": "https://www.youtube.com/watch?v=...",
      "title": "Video title from search result",
      "topic": "Topic this video addresses",
      "reasonToWatch": "1-2 sentences explaining why this video helps this student right now"
    }
  ]
}`;

  const response = await generateContentWithResilience(ai, {
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const parsed = extractJsonObjectFromText(response.text || '') || {};

  const rawModelVideos = Array.isArray(parsed.recommendedVideos)
    ? (parsed.recommendedVideos as CandidateVideoInput[])
    : [];

  let verifiedVideos = await collectAndVerifyVideos(
    response,
    rawModelVideos,
    primaryFocusTopics[0] || testedTopics[0] || 'Core Reasoning',
    normalizedGrade
  );

  // Ensure we have real, verified working YouTube tutorials even if the first grounded response returned few direct IDs
  if (verifiedVideos.length < 2) {
    const existingIds = new Set(verifiedVideos.map((v) => v.videoId));
    const extraVideos = await fetchAdditionalVerifiedVideos(
      ai,
      normalizedGrade,
      primaryFocusTopics,
      existingIds
    );
    verifiedVideos = [...verifiedVideos, ...extraVideos];
  }

  const finalVideos = verifiedVideos.slice(0, 4);

  const reasoningGaps: ReasoningGapPayload[] = Array.isArray(parsed.reasoningGaps)
    ? (parsed.reasoningGaps as Array<Partial<ReasoningGapPayload>>)
        .filter((g) => g && (g.concept || g.issue))
        .slice(0, 5)
        .map((g) => ({
          concept: String(g.concept || 'Step-by-step Reasoning'),
          topic: String(g.topic || primaryFocusTopics[0] || 'General'),
          issue: String(g.issue || 'Incomplete logical justification between steps.'),
          evidenceFromTest: String(g.evidenceFromTest || 'Observed across evaluated responses.'),
          howToFix: String(g.howToFix || 'Write each equation or deduction explicitly before computing the final answer.'),
        }))
    : [];

  const studyNextPlan: StudyFocusPayload[] = Array.isArray(parsed.studyNextPlan)
    ? (parsed.studyNextPlan as Array<Partial<StudyFocusPayload>>)
        .filter((s) => s && (s.topic || s.focusArea))
        .slice(0, 5)
        .map((s) => {
          const prio =
            s.priority === 'High' || s.priority === 'Medium' || s.priority === 'Next Step'
              ? s.priority
              : 'Medium';
          return {
            priority: prio,
            topic: String(s.topic || primaryFocusTopics[0] || 'General'),
            focusArea: String(s.focusArea || 'Core problem-solving foundations'),
            syllabusAlignment: String(
              s.syllabusAlignment || `Aligned with Class ${normalizedGrade} curriculum.`
            ),
            actionSteps: Array.isArray(s.actionSteps)
              ? s.actionSteps.map(String).filter(Boolean).slice(0, 4)
              : ['Review worked examples and practice 5 reasoning problems step-by-step.'],
          };
        })
    : [];

  const strengths: string[] = Array.isArray(parsed.strengths)
    ? (parsed.strengths as unknown[]).map(String).filter(Boolean).slice(0, 4)
    : ['Completed the assessment and engaged with multi-step reasoning prompts.'];

  const overallDiagnosis =
    typeof parsed.overallDiagnosis === 'string' && parsed.overallDiagnosis.trim()
      ? parsed.overallDiagnosis.trim()
      : summary.summary;

  return {
    overallDiagnosis,
    strengths,
    reasoningGaps,
    studyNextPlan,
    recommendedVideos: finalVideos,
    generatedAt: new Date().toISOString(),
  };
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Support multi-image solution payloads cleanly
  app.use(express.json({ limit: '50mb' }));

  app.post('/api/generate-questions', async (req, res) => {
    try {
      const config = req.body?.config as TestConfigPayload | undefined;
      if (
        !config ||
        typeof config.questionCount !== 'number' ||
        Number.isNaN(config.questionCount) ||
        config.questionCount < 1 ||
        config.questionCount > 30
      ) {
        res.status(400).json({ error: 'Please select a valid question count between 1 and 30.' });
        return;
      }

      const normalizedConfig: TestConfigPayload = {
        ...config,
        grade: normalizeGrade(config.grade),
      };

      const topicsList =
        Array.isArray(normalizedConfig.topics) && normalizedConfig.topics.length > 0
          ? normalizedConfig.topics
          : ['Logical Reasoning'];

      const requestedCount = Math.floor(normalizedConfig.questionCount);
      const ai = getGenAIClient();

      // 1. Build parallel topic/sub-topic generation plan for N + 2 candidate questions
      const plan = buildParallelGenerationPlan(topicsList, requestedCount);

      // 2. Execute all sub-topic generation requests in parallel with controlled concurrency
      const batchResults = await runWithConcurrency(
        plan.map((task) => () => generateQuestionBatch(ai, normalizedConfig, task)),
        MAX_PARALLEL_CONCURRENCY
      );

      const rawCandidates: QuestionPayload[] = [];
      let firstError: unknown = null;

      for (const result of batchResults) {
        if (result.status === 'fulfilled') {
          rawCandidates.push(...result.value);
        } else if (!firstError) {
          firstError = result.reason;
        }
      }

      if (rawCandidates.length === 0) {
        throw firstError || new Error('Unable to generate questions right now. Please try again.');
      }

      // 3. Merge parallel batches and remove duplicates
      let { unique, duplicatesRemoved } = deduplicateQuestions(rawCandidates);

      // 4. If duplicates or a partial batch failure left us short of N, run one targeted top-up call
      if (unique.length < requestedCount) {
        const deficit = requestedCount - unique.length;
        try {
          const topUpTask: GenerationTask = {
            topic: topicsList[0],
            subtopicFocus: `Fresh, distinct questions across ${topicsList.join(', ')}`,
            count: deficit + 2,
            batchIndex: plan.length + 1,
          };
          const extra = await generateQuestionBatch(
            ai,
            normalizedConfig,
            topUpTask,
            unique.map((q) => q.text)
          );
          const merged = deduplicateQuestions([...unique, ...extra]);
          unique = merged.unique;
          duplicatesRemoved += merged.duplicatesRemoved;
        } catch (topUpErr) {
          console.warn('[Generate] Top-up batch failed, proceeding with available unique questions:', topUpErr);
        }
      }

      // 5. Balance across topics, slice to exact requestedCount N, and assign unique sequential IDs
      const balanced = interleaveByTopic(unique).slice(0, requestedCount);
      const finalQuestions = balanced.map((q, idx) => ({
        ...q,
        id: `q_${idx + 1}_${Date.now().toString(36)}`,
      }));

      res.json({
        questions: finalQuestions,
        meta: {
          requested: requestedCount,
          candidateTarget: requestedCount + 2,
          generatedCandidates: rawCandidates.length,
          duplicatesRemoved,
          parallelBatches: plan.length,
        },
      });
    } catch (err) {
      console.error('Error in /api/generate-questions:', err);
      const { status, message } = parseErrorInfo(err);
      res.status(status).json({ error: message, code: status });
    }
  });

  app.post('/api/evaluate-test', async (req, res) => {
    try {
      const config = req.body?.config as TestConfigPayload | undefined;
      const questions = req.body?.questions as QuestionPayload[] | undefined;
      const answers = (req.body?.answers || {}) as Record<string, AnswerPayload>;

      if (!config || !Array.isArray(questions) || questions.length === 0) {
        res.status(400).json({ error: 'Missing test configuration or questions for evaluation.' });
        return;
      }

      const ai = getGenAIClient();
      const marksForAnswer = Number(config.marksForAnswer || 0);
      const marksForReasoning = Number(config.marksForReasoning || 0);
      const negativeMark = Math.abs(Number(config.negativeMark || 0));
      const marksPerQuestion = marksForAnswer + marksForReasoning;

      // 1. Split questions into fixed-size batches for high per-call evaluation accuracy
      const batches = buildEvaluationBatches(questions, answers);

      // 2. Evaluate all batches in parallel with controlled concurrency + resilience
      const settledBatches = await runWithConcurrency(
        batches.map((batch) => () => evaluateQuestionBatch(ai, config, batch, answers)),
        MAX_PARALLEL_CONCURRENCY
      );

      const evalByQuestionId = new Map<string, EvaluationItem>();
      let firstBatchError: unknown = null;
      let failedBatchCount = 0;

      settledBatches.forEach((result, batchIdx) => {
        if (result.status === 'fulfilled') {
          const batchQuestions = batches[batchIdx];
          result.value.forEach((item, itemIdx) => {
            const matchedId =
              item.questionId && batchQuestions.some((q) => q.id === item.questionId)
                ? item.questionId
                : batchQuestions[itemIdx]?.id;

            if (matchedId) {
              const clampedAnswer = Math.max(
                -negativeMark,
                Math.min(marksForAnswer, Number(item.answerMarks) || 0)
              );
              const clampedReasoning = Math.max(
                0,
                Math.min(marksForReasoning, Number(item.reasoningMarks) || 0)
              );

              evalByQuestionId.set(matchedId, {
                questionId: matchedId,
                answerMarks: clampedAnswer,
                reasoningMarks: clampedReasoning,
                feedback: item.feedback || 'Evaluated.',
                optimalPath: item.optimalPath || '',
                conceptsMissed: Array.isArray(item.conceptsMissed) ? item.conceptsMissed : [],
                correctAnswer: item.correctAnswer || '',
              });
            }
          });
        } else {
          failedBatchCount++;
          if (!firstBatchError) firstBatchError = result.reason;
        }
      });

      if (evalByQuestionId.size === 0) {
        throw firstBatchError || new Error('AI evaluation failed for all question batches.');
      }

      // If a subset of batches failed completely, surface the error rather than returning silently ungraded items
      if (failedBatchCount > 0 && evalByQuestionId.size < questions.length) {
        throw firstBatchError || new Error('Some questions could not be evaluated due to temporary AI load. Please retry.');
      }

      // 3. Reassemble merged evaluation array in exact original question order
      const mergedEvaluation: EvaluationItem[] = questions.map((q) => {
        const found = evalByQuestionId.get(q.id);
        return (
          found || {
            questionId: q.id,
            answerMarks: 0,
            reasoningMarks: 0,
            feedback: 'No response provided for evaluation.',
            optimalPath: q.explanation,
            conceptsMissed: [],
            correctAnswer: q.correctAnswer,
          }
        );
      });

      // 4. Deterministic score & topic mastery aggregation
      const maxScore = questions.length * marksPerQuestion;
      const totalScore = Number(
        mergedEvaluation
          .reduce((sum, ev) => sum + ev.answerMarks + ev.reasoningMarks, 0)
          .toFixed(2)
      );

      const topicMap = new Map<string, { score: number; max: number }>();
      questions.forEach((q, idx) => {
        const topicName = q.topic || 'General';
        const ev = mergedEvaluation[idx];
        const current = topicMap.get(topicName) || { score: 0, max: 0 };
        current.score = Number((current.score + ev.answerMarks + ev.reasoningMarks).toFixed(2));
        current.max += marksPerQuestion;
        topicMap.set(topicName, current);
      });

      const topicPerformance = Array.from(topicMap.entries()).map(([topic, vals]) => ({
        topic,
        score: Math.max(0, vals.score),
        max: vals.max,
      }));

      // 5. Synthesize holistic summary & roadmap from merged evaluations
      const { summary, roadmap } = await synthesizeOverallSummary(
        ai,
        config,
        questions,
        mergedEvaluation,
        totalScore,
        maxScore,
        topicPerformance
      );

      res.json({
        evaluation: mergedEvaluation,
        summary: {
          totalScore,
          maxScore,
          summary,
          topicPerformance,
          roadmap,
        },
        meta: {
          parallelEvaluationBatches: batches.length,
        },
      });
    } catch (err) {
      console.error('Error in /api/evaluate-test:', err);
      const { status, message } = parseErrorInfo(err);
      res.status(status).json({ error: message, code: status });
    }
  });

  app.post('/api/generate-report', async (req, res) => {
    try {
      const config = req.body?.config as TestConfigPayload | undefined;
      const questions = req.body?.questions as QuestionPayload[] | undefined;
      const answers = (req.body?.answers || {}) as Record<string, AnswerPayload>;
      const evaluation = req.body?.evaluation as EvaluationItem[] | undefined;
      const summary = req.body?.summary as SummaryPayload | undefined;

      if (
        !config ||
        !Array.isArray(questions) ||
        questions.length === 0 ||
        !Array.isArray(evaluation) ||
        !summary
      ) {
        res.status(400).json({ error: 'Missing evaluation data required to generate the learning report.' });
        return;
      }

      const ai = getGenAIClient();
      const report = await generateDiagnosticLearningReport(
        ai,
        { ...config, grade: normalizeGrade(config.grade) },
        questions,
        answers,
        evaluation,
        summary
      );

      res.json({ report });
    } catch (err) {
      console.error('Error in /api/generate-report:', err);
      const { status, message } = parseErrorInfo(err);
      res.status(status).json({ error: message, code: status });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MindGrade server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MindGrade server:', err);
  process.exit(1);
});
