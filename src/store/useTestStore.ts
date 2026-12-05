import { create } from 'zustand';
import { persist, createJSONStorage, StateStorage } from 'zustand/middleware';
import { 
  AppState, 
  TestConfig, 
  Question, 
  Answer, 
  EvaluationResult, 
  PerformanceSummary,
  LearningReport
} from '../types';

const safeStorage: StateStorage = {
  getItem: (name) => {
    try {
      return localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, value);
    } catch {
      // If storage quota is exceeded (e.g. large images), strip image payloads from persisted copy
      // while preserving full images in active in-memory Zustand state.
      try {
        const parsed = JSON.parse(value);
        if (parsed?.state?.answers) {
          const lightAnswers: Record<string, Answer> = {};
          for (const [k, ans] of Object.entries(parsed.state.answers as Record<string, Answer>)) {
            lightAnswers[k] = {
              questionId: ans.questionId,
              finalAnswer: ans.finalAnswer,
              reasoning: ans.reasoning,
            };
          }
          parsed.state.answers = lightAnswers;
          localStorage.setItem(name, JSON.stringify(parsed));
        }
      } catch {
        // Ignore storage write errors
      }
    }
  },
  removeItem: (name) => {
    try {
      localStorage.removeItem(name);
    } catch {
      // Ignore storage remove errors
    }
  },
};

interface TestStore {
  state: AppState;
  config: TestConfig | null;
  questions: Question[];
  answers: Record<string, Answer>;
  evaluation: EvaluationResult[] | null;
  summary: PerformanceSummary | null;
  learningReport: LearningReport | null;
  currentQuestionIndex: number;
  timeLeft: number;
  markedForReview: Record<string, boolean>;

  // Actions
  setConfig: (config: TestConfig) => void;
  setQuestions: (questions: Question[]) => void;
  setAnswer: (questionId: string, answer: Answer) => void;
  toggleMarkForReview: (questionId: string) => void;
  setEvaluation: (evaluation: EvaluationResult[], summary: PerformanceSummary) => void;
  setLearningReport: (report: LearningReport | null) => void;
  nextQuestion: () => void;
  prevQuestion: () => void;
  goToQuestion: (index: number) => void;
  setState: (state: AppState) => void;
  setTimeLeft: (time: number) => void;
  reset: () => void;
}

export const useTestStore = create<TestStore>()(
  persist(
    (set) => ({
      state: 'landing',
      config: null,
      questions: [],
      answers: {},
      evaluation: null,
      summary: null,
      learningReport: null,
      currentQuestionIndex: 0,
      timeLeft: 0,
      markedForReview: {},

      setConfig: (config) => set({ config, timeLeft: config.timeLimit * 60 }),
      setQuestions: (questions) => set({ questions, answers: {}, markedForReview: {}, currentQuestionIndex: 0, evaluation: null, summary: null, learningReport: null, state: 'testing' }),
      setAnswer: (questionId, answer) => 
        set((state) => ({ 
          answers: { ...state.answers, [questionId]: answer } 
        })),
      toggleMarkForReview: (questionId) =>
        set((state) => ({
          markedForReview: {
            ...state.markedForReview,
            [questionId]: !state.markedForReview[questionId]
          }
        })),
      setEvaluation: (evaluation, summary) => 
        set({ evaluation, summary, learningReport: null, state: 'result' }),
      setLearningReport: (learningReport) => set({ learningReport }),
      nextQuestion: () => 
        set((state) => ({ 
          currentQuestionIndex: Math.min(state.currentQuestionIndex + 1, state.questions.length - 1) 
        })),
      prevQuestion: () => 
        set((state) => ({ 
          currentQuestionIndex: Math.max(state.currentQuestionIndex - 1, 0) 
        })),
      goToQuestion: (index) => set({ currentQuestionIndex: index }),
      setState: (state) => set({ state }),
      setTimeLeft: (time) => set({ timeLeft: time }),
      reset: () => set({ 
        state: 'landing', 
        config: null, 
        questions: [], 
        answers: {}, 
        evaluation: null, 
        summary: null, 
        learningReport: null,
        currentQuestionIndex: 0,
        timeLeft: 0,
        markedForReview: {}
      }),
    }),
    {
      name: 'mindgrade-storage',
      storage: createJSONStorage(() => safeStorage),
    }
  )
);
