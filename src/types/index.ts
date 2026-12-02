export type Grade = '5' | '6' | '7' | '8' | '9' | '10' | '11' | '12';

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

export type AppState = 'landing' | 'config' | 'generating' | 'testing' | 'evaluating' | 'result';
