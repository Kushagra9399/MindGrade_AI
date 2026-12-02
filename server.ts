import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import type { GenerateContentParameters, GenerateContentResponse, Part } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

async function generateQuestionBatch(
  ai: GoogleGenAI,
  config: TestConfigPayload,
  task: GenerationTask,
  avoidExistingTexts?: string[]
): Promise<QuestionPayload[]> {
  const avoidBlock =
    avoidExistingTexts && avoidExistingTexts.length > 0
      ? `\nDO NOT repeat or closely paraphrase any of these already-generated questions:\n${avoidExistingTexts
          .map((t, idx) => `${idx + 1}. ${t.slice(0, 140)}`)
          .join('\n')}`
      : '';

  const response = await generateContentWithResilience(ai, {
    contents: `Generate exactly ${task.count} distinct ${config.difficulty}-level questions for a Grade ${config.grade} student.
Primary Topic: ${task.topic}
Specific Sub-topic Focus (Batch #${task.batchIndex}): ${task.subtopicFocus}

Requirements:
- Every question must be completely unique in scenario, numbers, and concept within this sub-topic focus.
- Each question must require clear multi-step logical reasoning and have a definite, unambiguous final answer.
- Set the "topic" field to "${task.topic}" (or a concise sub-topic label starting with "${task.topic}").${avoidBlock}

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

      const topicsList =
        Array.isArray(config.topics) && config.topics.length > 0
          ? config.topics
          : ['Logical Reasoning'];

      const requestedCount = Math.floor(config.questionCount);
      const ai = getGenAIClient();

      // 1. Build parallel topic/sub-topic generation plan for N + 2 candidate questions
      const plan = buildParallelGenerationPlan(topicsList, requestedCount);

      // 2. Execute all sub-topic generation requests in parallel with controlled concurrency
      const batchResults = await runWithConcurrency(
        plan.map((task) => () => generateQuestionBatch(ai, config, task)),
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
            config,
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
