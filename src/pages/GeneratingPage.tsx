import React from 'react';
import { motion } from 'motion/react';
import {
  Loader2,
  AlertTriangle,
  RefreshCcw,
  ArrowLeft,
  Layers,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { MindGradeLogo } from '../components/ui/MindGradeLogo';
import { useTestStore } from '../store/useTestStore';
import { generateQuestions, ApiRequestError } from '../services/gemini';

export const GeneratingPage: React.FC = () => {
  const { config, setQuestions, setState } = useTestStore();
  const [step, setStep] = React.useState(0);
  const [error, setError] = React.useState<{ message: string; status?: number } | null>(null);
  const [retryCount, setRetryCount] = React.useState(0);

  const topics = config?.topics?.length ? config.topics : ['Logical Reasoning'];
  const requestedCount = config?.questionCount || 5;

  const steps = React.useMemo(
    () => [
      `Dispatching parallel sub-topic requests across ${topics.length} topic${topics.length > 1 ? 's' : ''}...`,
      `Generating ${requestedCount + 2} candidate questions (N+2 buffer)...`,
      'Checking for duplicates and verifying reasoning depth...',
      `Balancing and finalizing your ${requestedCount}-question MindGrade test...`,
    ],
    [topics.length, requestedCount]
  );

  React.useEffect(() => {
    const interval = setInterval(() => {
      setStep((s) => (s + 1) % steps.length);
    }, 2200);

    let cancelled = false;

    const runGeneration = async () => {
      if (!config) {
        setError({ message: 'Missing test configuration. Please configure your test first.' });
        return;
      }

      setError(null);
      try {
        const questions = await generateQuestions(config);
        if (cancelled) return;
        setQuestions(questions);
      } catch (err) {
        if (cancelled) return;
        console.error('Question generation failed:', err);
        if (err instanceof ApiRequestError) {
          setError({ message: err.message, status: err.status });
        } else {
          setError({
            message: err instanceof Error ? err.message : 'Failed to generate questions. Please try again.',
          });
        }
      }
    };

    void runGeneration();

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [retryCount]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-white rounded-3xl p-8 shadow-xl shadow-slate-200/60 border border-slate-100 text-center space-y-6"
      >
        {error ? (
          <div className="space-y-5">
            <div className="w-16 h-16 bg-rose-50 border border-rose-100 rounded-2xl flex items-center justify-center text-rose-600 mx-auto">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-center gap-2">
                <h2 className="text-lg font-black text-slate-900">
                  {error.status === 503
                    ? 'AI Service Temporarily Busy'
                    : error.status === 429
                      ? 'Rate Limit Reached'
                      : 'Question Generation Failed'}
                </h2>
              </div>
              {error.status && (
                <span className="inline-block text-[10px] font-black uppercase tracking-widest bg-rose-100 text-rose-700 px-2.5 py-0.5 rounded-md">
                  Error {error.status}
                </span>
              )}
              <p className="text-slate-600 font-medium text-xs leading-relaxed bg-rose-50/70 border border-rose-100 rounded-xl p-3.5">
                {error.message}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
              <Button
                onClick={() => setRetryCount((c) => c + 1)}
                className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl px-5 h-10 text-xs font-black shadow-md shadow-indigo-100 transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <RefreshCcw className="w-3.5 h-3.5 mr-1.5" />
                Retry Generation
              </Button>
              <Button
                variant="outline"
                onClick={() => setState('config')}
                className="w-full sm:w-auto rounded-xl px-5 h-10 text-xs font-bold border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
                Back to Config
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="relative inline-block">
              <div className="w-20 h-20 bg-white rounded-2xl flex items-center justify-center shadow-xl shadow-indigo-100/80 border border-indigo-100 animate-pulse">
                <MindGradeLogo iconSize={62} showWordmark={false} />
              </div>
              <div className="absolute -bottom-1.5 -right-1.5 w-7 h-7 bg-white rounded-full shadow-md flex items-center justify-center border border-slate-100">
                <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                Crafting Your Test
              </h2>
              <p className="text-slate-500 font-medium min-h-10 text-xs flex items-center justify-center">
                <motion.span
                  key={step}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                >
                  {steps[step]}
                </motion.span>
              </p>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
              <motion.div
                key={retryCount}
                className="bg-indigo-600 h-full rounded-full"
                initial={{ width: '6%' }}
                animate={{ width: '92%' }}
                transition={{ duration: 14, ease: 'easeOut' }}
              />
            </div>

            {/* Compact Test Blueprint */}
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 text-left space-y-3">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                <span className="flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-indigo-500" />
                  Grade {config?.grade} · {config?.difficulty}
                </span>
                <span className="text-indigo-600 font-black">
                  {requestedCount} Questions ({requestedCount + 2} generated)
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {topics.map((topic) => (
                  <span
                    key={topic}
                    className="inline-flex items-center gap-1 bg-white border border-slate-200 text-slate-700 text-[10px] font-bold px-2.5 py-1 rounded-lg"
                  >
                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                    {topic}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => setState('config')}
                className="text-[11px] font-bold text-slate-400 hover:text-slate-600 transition-colors"
              >
                Cancel and return to configuration
              </button>
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
};
