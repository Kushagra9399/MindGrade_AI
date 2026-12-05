export type Grade = '4' | '5' | '6' | '7' | '8' | '9' | '10';

export type Subject = 
  | 'Aptitude' 
  | 'Algebra' 
  | 'Calculus' 
  | 'Logical Reasoning' 
  | 'Geometry' 
  | 'Physics' 
  | 'Chemistry' 
  | 'Biology';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export interface TestConfig {
  grade: Grade;
  topics: string[];
  difficulty: Difficulty;
  questionCount: number;
  timeLimit: number; // in minutes
  marksForAnswer: number;
  marksForReasoning: number;
  negativeMark: number;
}

export interface Question {
  id: string;
  text: string;
  correctAnswer: string;
  explanation: string;
  topic: string;
  options?: string[]; // Added for multiple choice support if needed
}

export interface SolutionImage {
  id: string;
  dataUrl: string;
  mimeType: string;
  name: string;
  size?: number;
}

export interface Answer {
  questionId: string;
  finalAnswer: string;
  reasoning: string;
  solutionImages?: SolutionImage[];
}

export interface EvaluationResult {
  questionId: string;
  answerMarks: number;
  reasoningMarks: number;
  feedback: string;
  optimalPath: string;
  conceptsMissed: string[];
  correctAnswer: string; // Added to show correct answer in result
}

export interface PerformanceSummary {
  totalScore: number;
  maxScore: number;
  summary: string;
  topicPerformance: { topic: string; score: number; max: number }[];
  roadmap: string[];
}

export interface ReasoningGap {
  concept: string;
  topic: string;
  issue: string;
  evidenceFromTest: string;
  howToFix: string;
}

export interface StudyFocusItem {
  priority: 'High' | 'Medium' | 'Next Step';
  topic: string;
  focusArea: string;
  syllabusAlignment: string;
  actionSteps: string[];
}

export interface VerifiedVideo {
  videoId: string;
  url: string;
  title: string;
  channel: string;
  thumbnailUrl: string;
  topic: string;
  reasonToWatch: string;
  verified: boolean;
}

export interface LearningReport {
  overallDiagnosis: string;
  strengths: string[];
  reasoningGaps: ReasoningGap[];
  studyNextPlan: StudyFocusItem[];
  recommendedVideos: VerifiedVideo[];
  generatedAt: string;
}

export type AppState = 'landing' | 'config' | 'generating' | 'testing' | 'evaluating' | 'result';
