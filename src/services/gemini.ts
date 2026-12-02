import { TestConfig, Question, Answer, EvaluationResult, PerformanceSummary } from '../types';

export class ApiRequestError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
  }
}

export const generateQuestions = async (config: TestConfig): Promise<Question[]> => {
  let response: Response;
  try {
    response = await fetch('/api/generate-questions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config }),
    });
  } catch {
    throw new ApiRequestError('Network error while contacting the server. Please check your connection and retry.');
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiRequestError(
      data.error || `Failed to generate questions (HTTP ${response.status}). Please try again.`,
      data.code || response.status
    );
  }

  if (!Array.isArray(data.questions) || data.questions.length === 0) {
    throw new ApiRequestError('No questions were returned by the AI. Please try again.');
  }

  return data.questions;
};

export const evaluateTest = async (
  config: TestConfig,
  questions: Question[],
  answers: Record<string, Answer>
): Promise<{ evaluation: EvaluationResult[]; summary: PerformanceSummary }> => {
  let response: Response;
  try {
    response = await fetch('/api/evaluate-test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config, questions, answers }),
    });
  } catch {
    throw new ApiRequestError('Network error while submitting your test for evaluation. Please retry.');
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiRequestError(
      data.error || `AI evaluation failed (HTTP ${response.status}). Please try again.`,
      data.code || response.status
    );
  }

  return data;
};
