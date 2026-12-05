import React from 'react';
import { motion } from 'motion/react';
import { Loader2, AlertTriangle, RefreshCcw, ArrowLeft } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { MindGradeLogo } from '../components/ui/MindGradeLogo';
import { useTestStore } from '../store/useTestStore';
import { evaluateTest, ApiRequestError } from '../services/gemini';

export const EvaluatingPage: React.FC = () => {
  const { config, questions, answers, setEvaluation, setState } = useTestStore();
  const [step, setStep] = React.useState(0);
  const [error, setError] = React.useState<{ message: string; status?: number } | null>(null);
  const [retryCount, setRetryCount] = React.useState(0);

  const hasUploadedImages = React.useMemo(
    () => Object.values(answers).some((ans) => (ans.solutionImages?.length || 0) > 0),
    [answers]
  );

  const steps = React.useMemo(
    () =>
      hasUploadedImages
        ? [
            'Splitting answers into focused parallel evaluation batches...',
            'Reading your uploaded solution images and handwritten work...',
            'Combining visual steps with typed reasoning for high accuracy...',
            'Calculating marks for logic and final answers...',
            'Synthesizing your personalized improvement roadmap...',
          ]
        : [
            'Splitting answers into focused parallel evaluation batches...',
            'Analyzing your reasoning patterns for each question...',
            'Comparing with optimal solution paths...',
            'Calculating marks for logic and accuracy...',
            'Synthesizing your personalized improvement roadmap...',
          ],
    [hasUploadedImages]
  );

  React.useEffect(() => {
    const interval = setInterval(() => {
      setStep((s) => (s + 1) % steps.length);
    }, 2400);

    let cancelled = false;

    const performEvaluation = async () => {
      if (!config || questions.length === 0) {
        setError({ message: 'Missing test configuration or questions.' });
        return;
      }
      setError(null);
      try {
        const result = await evaluateTest(config, questions, answers);
        if (cancelled) return;
        if (result && result.evaluation && result.summary) {
          setEvaluation(result.evaluation, result.summary);
        } else {
          throw new Error('Invalid evaluation result format.');
        }
      } catch (err) {
        if (cancelled) return;
        console.error('Evaluation failed:', err);
        if (err instanceof ApiRequestError) {
          setError({ message: err.message, status: err.status });
        } else {
          setError({
            message:
              err instanceof Error
                ? err.message
                : 'AI Evaluation failed. Please check your connection and try again.',
          });
        }
      }
    };

    void performEvaluation();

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
              <h2 className="text-lg font-black text-slate-900">
                {error.status === 503
                  ? 'AI Service Temporarily Busy'
                  : error.status === 429
                    ? 'Rate Limit Reached'
                    : 'Evaluation Failed'}
              </h2>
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
                Retry Evaluation
              </Button>
              <Button
                variant="outline"
                onClick={() => setState('testing')}
                className="w-full sm:w-auto rounded-xl px-5 h-10 text-xs font-bold border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
                Back to Test
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="relative inline-block">
              <div className="w-20 h-20 bg-white rounded-2xl flex items-center justify-center shadow-xl shadow-indigo-100/80 border border-indigo-100 animate-bounce">
                <MindGradeLogo iconSize={62} showWordmark={false} />
              </div>
              <div className="absolute -bottom-1.5 -right-1.5 w-7 h-7 bg-white rounded-full shadow-md flex items-center justify-center border border-slate-100">
                <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                AI Evaluation in Progress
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

            <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
              <motion.div
                key={retryCount}
                className="bg-indigo-600 h-full rounded-full"
                initial={{ width: '6%' }}
                animate={{ width: '92%' }}
                transition={{ duration: 15, ease: 'easeOut' }}
              />
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed font-medium">
              {hasUploadedImages
                ? `Grading all ${questions.length} question${questions.length > 1 ? 's' : ''} (text + uploaded images) across parallel high-precision batches.`
                : `Grading all ${questions.length} question${questions.length > 1 ? 's' : ''} across parallel high-precision batches.`}
            </p>
          </>
        )}
      </motion.div>
    </div>
  );
};
