import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useTestStore } from '../store/useTestStore';
import { Button } from '../components/ui/Button';
import { MindGradeLogo } from '../components/ui/MindGradeLogo';
import {
  Target,
  Trophy,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  RefreshCcw,
  Check,
  X,
  Image as ImageIcon,
  ZoomIn,
  AlertTriangle,
  BookOpen,
  Compass,
  ExternalLink,
  Loader2,
  Play,
  ShieldCheck,
  Lightbulb,
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import ReactMarkdown from 'react-markdown';
import { cn } from '../utils/cn';
import { SolutionImage } from '../types';
import { generateLearningReport, ApiRequestError } from '../services/gemini';

export const ResultPage: React.FC = () => {
  const {
    config,
    questions,
    answers,
    evaluation,
    summary,
    learningReport,
    setLearningReport,
    reset,
  } = useTestStore();
  const [expandedQuestion, setExpandedQuestion] = React.useState<string | null>(questions[0]?.id || null);
  const [previewImage, setPreviewImage] = React.useState<SolutionImage | null>(null);
  const [isLoadingReport, setIsLoadingReport] = React.useState(false);
  const [reportError, setReportError] = React.useState<{ message: string; status?: number } | null>(null);
  const [reportAttempt, setReportAttempt] = React.useState(0);

  React.useEffect(() => {
    if (!config || !evaluation || !summary || questions.length === 0) return;
    if (learningReport && reportAttempt === 0) return;

    let cancelled = false;

    const loadReport = async () => {
      setIsLoadingReport(true);
      setReportError(null);
      try {
        const report = await generateLearningReport(config, questions, answers, evaluation, summary);
        if (cancelled) return;
        setLearningReport(report);
      } catch (err) {
        if (cancelled) return;
        console.error('Learning report generation failed:', err);
        if (err instanceof ApiRequestError) {
          setReportError({ message: err.message, status: err.status });
        } else {
          setReportError({
            message:
              err instanceof Error
                ? err.message
                : 'Could not generate your AI reasoning report right now. Please click Retry.',
          });
        }
      } finally {
        if (!cancelled) {
          setIsLoadingReport(false);
        }
      }
    };

    void loadReport();

    return () => {
      cancelled = true;
    };
  }, [reportAttempt]);

  if (!evaluation || !summary) return null;

  const marksForAnswer = config?.marksForAnswer ?? 4;
  const marksForReasoning = config?.marksForReasoning ?? 4;
  const marksPerQuestion = marksForAnswer + marksForReasoning;

  const totalReasoningMarks = evaluation.reduce((acc, curr) => acc + curr.reasoningMarks, 0);
  const maxReasoningMarks = Math.max(1, evaluation.length * marksForReasoning);
  const reasoningPercentage = Math.max(0, Math.min(100, Math.round((totalReasoningMarks / maxReasoningMarks) * 100)));
  const overallPercentage = summary.maxScore > 0
    ? Math.max(0, Math.min(100, Math.round((summary.totalScore / summary.maxScore) * 100)))
    : 0;

  const handleRegenerateReport = () => {
    setLearningReport(null);
    setReportAttempt((c) => c + 1);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Header */}
      <header className="h-16 bg-white border-b border-slate-200 px-6 md:px-8 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2.5">
          <MindGradeLogo iconSize={34} showWordmark={false} />
          <span className="text-xl font-black bg-gradient-to-r from-[#4F46E5] via-[#6D28D9] to-[#9333EA] bg-clip-text text-transparent tracking-tight">
            MindGrade
          </span>
        </div>
        <Button
          variant="outline"
          onClick={reset}
          className="rounded-xl px-4 h-10 text-sm font-bold border-2 border-slate-200 text-slate-600 hover:bg-slate-50"
        >
          <RefreshCcw className="w-4 h-4 mr-2" />
          New Test
        </Button>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full p-6 space-y-8">
        {/* Overall Score Card */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-[2rem] p-8 shadow-xl shadow-slate-200/50 border border-slate-100 relative overflow-hidden group hover:shadow-2xl transition-all duration-500"
        >
          <div className="absolute top-0 right-0 w-48 h-48 bg-indigo-50/50 rounded-full -translate-y-1/2 translate-x-1/2 -z-10 group-hover:scale-110 transition-transform duration-700" />

          <div className="flex flex-col md:flex-row items-center gap-10">
            <div className="flex gap-6">
              {/* Overall Mastery */}
              <div className="relative w-32 h-32 group/chart">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Score', value: Math.max(0, summary.totalScore) },
                        { name: 'Remaining', value: Math.max(0, summary.maxScore - Math.max(0, summary.totalScore)) },
                      ]}
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={55}
                      startAngle={90}
                      endAngle={-270}
                      paddingAngle={0}
                      dataKey="value"
                    >
                      <Cell fill="#4F46E5" />
                      <Cell fill="#E2E8F0" />
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center group-hover/chart:scale-110 transition-transform">
                  <span className="text-2xl font-black text-slate-900">{overallPercentage}%</span>
                  <span className="text-slate-400 font-bold uppercase tracking-widest text-[7px] mt-0.5">Overall</span>
                </div>
              </div>

              {/* Reasoning Mastery */}
              <div className="relative w-32 h-32 group/chart">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Score', value: totalReasoningMarks },
                        { name: 'Remaining', value: Math.max(0, maxReasoningMarks - totalReasoningMarks) },
                      ]}
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={55}
                      startAngle={90}
                      endAngle={-270}
                      paddingAngle={0}
                      dataKey="value"
                    >
                      <Cell fill="#8B5CF6" />
                      <Cell fill="#E2E8F0" />
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center group-hover/chart:scale-110 transition-transform">
                  <span className="text-2xl font-black text-slate-900">{reasoningPercentage}%</span>
                  <span className="text-slate-400 font-bold uppercase tracking-widest text-[7px] mt-0.5">Reasoning</span>
                </div>
              </div>
            </div>

            <div className="flex-1 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center text-amber-600">
                  <Trophy className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <h2 className="text-xl font-black text-slate-900 tracking-tight">Performance Summary</h2>
                  <p className="text-slate-500 font-medium text-xs">
                    Class {config?.grade || '10'} · {config?.difficulty || 'Medium'} Assessment
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <ScoreStat label="Total Score" value={`${summary.totalScore} / ${summary.maxScore}`} color="text-indigo-600" />
                <ScoreStat label="Questions" value={questions.length} color="text-slate-700" />
              </div>

              <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                <p className="text-slate-600 font-medium leading-relaxed italic text-xs">
                  "{summary.summary}"
                </p>
              </div>
            </div>
          </div>
        </motion.section>

        {/* Topic Mastery Grid */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-indigo-600" />
            <h3 className="text-lg font-black text-slate-900 tracking-tight">Topic Mastery</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {summary.topicPerformance.map((topic, idx) => (
              <TopicCard key={idx} {...topic} />
            ))}
          </div>
        </section>

        {/* Question Review Section */}
        <section className="space-y-6">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-indigo-600" />
            <h3 className="text-xl font-black text-slate-900">Question Review</h3>
          </div>

          <div className="space-y-4">
            {questions.map((q, idx) => {
              const evalRes = evaluation.find(e => e.questionId === q.id);
              const isExpanded = expandedQuestion === q.id;
              const studentAns = answers[q.id];
              const uploadedImages = studentAns?.solutionImages || [];
              const hasText = Boolean(studentAns?.finalAnswer?.trim() || studentAns?.reasoning?.trim());

              return (
                <div key={q.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden transition-all duration-300 hover:border-indigo-200">
                  <button
                    onClick={() => setExpandedQuestion(isExpanded ? null : q.id)}
                    className="w-full px-6 py-4 flex items-center justify-between hover:bg-slate-50/50 transition-colors"
                  >
                    <div className="flex items-center gap-5 min-w-0">
                      <span className="text-slate-300 font-black text-lg shrink-0">{(idx + 1).toString().padStart(2, '0')}</span>
                      <div className="text-left space-y-1 min-w-0">
                        <h4 className="text-sm font-bold text-slate-800 line-clamp-1">{q.text}</h4>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={cn(
                            'text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md',
                            (evalRes?.answerMarks || 0) + (evalRes?.reasoningMarks || 0) > 0
                              ? 'bg-emerald-50 text-emerald-600'
                              : 'bg-rose-50 text-rose-600'
                          )}>
                            Score: {(evalRes?.answerMarks || 0) + (evalRes?.reasoningMarks || 0)} / {marksPerQuestion}
                          </span>
                          {uploadedImages.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">
                              <ImageIcon className="w-3 h-3" />
                              {hasText ? 'Text + Image Evaluated' : `${uploadedImages.length} Image${uploadedImages.length > 1 ? 's' : ''} Evaluated`}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    {isExpanded ? <ChevronUp className="w-5 h-5 text-slate-400 shrink-0" /> : <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />}
                  </button>

                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="border-t border-slate-100"
                      >
                        <div className="p-6 md:p-8 space-y-6">
                          {/* Question Header with Scores */}
                          <div className="flex justify-between items-start gap-6">
                            <div className="flex-1">
                              <p className="text-base font-bold text-slate-800 leading-relaxed">{q.text}</p>
                            </div>
                            <div className="flex gap-5 text-right shrink-0">
                              <div>
                                <p className="text-[8px] font-black uppercase tracking-widest text-slate-400 mb-0.5">Answer</p>
                                <p className={cn('text-lg font-black', (evalRes?.answerMarks || 0) > 0 ? 'text-emerald-600' : 'text-rose-600')}>
                                  {evalRes?.answerMarks || 0}/{marksForAnswer}
                                </p>
                              </div>
                              <div>
                                <p className="text-[8px] font-black uppercase tracking-widest text-slate-400 mb-0.5">Logic</p>
                                <p className={cn('text-lg font-black', (evalRes?.reasoningMarks || 0) > 0 ? 'text-emerald-600' : 'text-rose-600')}>
                                  {evalRes?.reasoningMarks || 0}/{marksForReasoning}
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Left Column: Your Submission */}
                            <div className="space-y-5">
                              <div className="space-y-2">
                                <h5 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Your Answer</h5>
                                <div className={cn(
                                  'p-3.5 rounded-xl border-2 flex items-center gap-3',
                                  (evalRes?.answerMarks || 0) > 0 ? 'bg-emerald-50 border-emerald-100 text-emerald-700' : 'bg-rose-50 border-rose-100 text-rose-700'
                                )}>
                                  {(evalRes?.answerMarks || 0) > 0 ? <Check className="w-4 h-4 shrink-0" /> : <X className="w-4 h-4 shrink-0" />}
                                  <span className="text-sm font-bold">
                                    {studentAns?.finalAnswer?.trim() || (uploadedImages.length > 0 ? 'Provided in uploaded image' : 'No answer provided')}
                                  </span>
                                </div>
                              </div>
                              <div className="space-y-2">
                                <h5 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Your Reasoning</h5>
                                <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 font-medium text-slate-600 leading-relaxed text-xs whitespace-pre-wrap">
                                  {studentAns?.reasoning?.trim() || (uploadedImages.length > 0 ? 'Reasoning provided via uploaded solution image(s) below.' : 'No reasoning provided.')}
                                </div>
                              </div>

                              {uploadedImages.length > 0 && (
                                <div className="space-y-2">
                                  <h5 className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                    Uploaded Solution Image{uploadedImages.length > 1 ? 's' : ''}
                                  </h5>
                                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                                    {uploadedImages.map((img, imgIdx) => (
                                      <button
                                        key={img.id}
                                        type="button"
                                        onClick={() => setPreviewImage(img)}
                                        className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 hover:border-indigo-400 transition-all"
                                      >
                                        <img
                                          src={img.dataUrl}
                                          alt={`Uploaded solution ${imgIdx + 1}`}
                                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                        />
                                        <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/30 transition-colors flex items-center justify-center">
                                          <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                                        </div>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Right Column: AI Feedback & Correct Answer */}
                            <div className="space-y-6">
                              <div className="space-y-3">
                                <h5 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Correct Answer</h5>
                                <div className="bg-indigo-50 p-4 rounded-xl border-2 border-indigo-100 text-indigo-700 flex items-center gap-3">
                                  <Check className="w-5 h-5" />
                                  <span className="text-base font-bold">{q.correctAnswer}</span>
                                </div>
                              </div>
                              <div className="space-y-3">
                                <h5 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Feedback on Reasoning</h5>
                                <div className="bg-white rounded-xl p-6 border-2 border-slate-100 space-y-3">
                                  <div className="flex items-center gap-2 text-indigo-600">
                                    <Sparkles className="w-3.5 h-3.5" />
                                    <span className="text-[10px] font-black uppercase tracking-widest">AI Evaluation</span>
                                  </div>
                                  <div className="prose prose-slate prose-sm max-w-none text-sm">
                                    <ReactMarkdown>{evalRes?.feedback || 'No feedback available.'}</ReactMarkdown>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Optimal Path Section */}
                          <div className="bg-amber-50/50 rounded-2xl p-8 border-2 border-amber-100 space-y-4">
                            <div className="flex items-center gap-2 text-amber-700">
                              <Sparkles className="w-5 h-5" />
                              <h5 className="text-base font-black uppercase tracking-widest">Optimal Reasoning Path</h5>
                            </div>
                            <div className="prose prose-amber max-w-none font-medium text-amber-900/80 leading-relaxed text-sm">
                              <ReactMarkdown>{evalRes?.optimalPath || 'No optimal path provided.'}</ReactMarkdown>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </section>

        {/* AI Deep Reasoning Diagnostic Report & Verified YouTube Study Resources */}
        <section className="bg-white rounded-[2rem] p-6 md:p-8 shadow-xl shadow-slate-200/50 border border-slate-100 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                <Compass className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-black text-slate-900 tracking-tight">
                  AI Reasoning Diagnostic &amp; Study Report
                </h2>
                <p className="text-xs font-medium text-slate-500">
                  Deep gap analysis, Class {config?.grade || '10'} next study plan, and live-verified YouTube tutorials.
                </p>
              </div>
            </div>
            {!isLoadingReport && (
              <Button
                variant="outline"
                onClick={handleRegenerateReport}
                className="rounded-xl px-3.5 h-9 text-xs font-bold border-slate-200 text-slate-600 hover:bg-slate-50 self-start sm:self-auto"
              >
                <RefreshCcw className="w-3.5 h-3.5 mr-1.5" />
                Refresh Report
              </Button>
            )}
          </div>

          {isLoadingReport ? (
            <div className="py-10 flex flex-col items-center justify-center text-center space-y-4">
              <div className="relative">
                <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center">
                  <MindGradeLogo iconSize={48} showWordmark={false} />
                </div>
                <div className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-white shadow-sm border border-slate-100 flex items-center justify-center">
                  <Loader2 className="w-3.5 h-3.5 text-indigo-600 animate-spin" />
                </div>
              </div>
              <div className="space-y-1 max-w-md">
                <p className="text-sm font-black text-slate-800">
                  Generating Your Personalized Diagnostic Report...
                </p>
                <p className="text-xs font-medium text-slate-500">
                  Pinpointing reasoning gaps, aligning next topics to Class {config?.grade || '10'} syllabus, and verifying working YouTube study tutorials.
                </p>
              </div>
            </div>
          ) : reportError ? (
            <div className="bg-rose-50/70 border border-rose-100 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-black text-rose-900">
                    Unable to Generate Diagnostic Report{reportError.status ? ` (Error ${reportError.status})` : ''}
                  </p>
                  <p className="text-xs font-medium text-rose-700 leading-relaxed">
                    {reportError.message}
                  </p>
                </div>
              </div>
              <Button
                onClick={handleRegenerateReport}
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl px-4 h-9 text-xs font-black shrink-0"
              >
                <RefreshCcw className="w-3.5 h-3.5 mr-1.5" />
                Retry Report
              </Button>
            </div>
          ) : learningReport ? (
            <div className="space-y-8">
              {/* Overall Diagnosis & Strengths */}
              <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100 space-y-4">
                <div className="space-y-1.5">
                  <h3 className="text-xs font-black uppercase tracking-widest text-indigo-600">
                    Reasoning Profile Diagnosis
                  </h3>
                  <p className="text-sm font-medium text-slate-700 leading-relaxed">
                    {learningReport.overallDiagnosis}
                  </p>
                </div>
                {learningReport.strengths.length > 0 && (
                  <div className="pt-2 border-t border-slate-200/70 space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-widest text-emerald-700">
                      Observed Strengths
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {learningReport.strengths.map((strength, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-2 bg-white border border-emerald-100 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{strength}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Where Reasoning Lacks */}
              {learningReport.reasoningGaps.length > 0 && (
                <div className="space-y-3.5">
                  <div className="flex items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-rose-600" />
                    <h3 className="text-sm font-black uppercase tracking-wider text-slate-900">
                      Where Reasoning Lacks
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {learningReport.reasoningGaps.map((gap, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3 hover:border-indigo-200 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-black text-slate-900 leading-snug">
                            {gap.concept}
                          </h4>
                          <span className="text-[10px] font-bold uppercase tracking-wider bg-rose-50 text-rose-700 px-2 py-0.5 rounded-md shrink-0">
                            {gap.topic}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-slate-600 leading-relaxed">
                          {gap.issue}
                        </p>
                        <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 space-y-1">
                          <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                            Evidence From Your Test
                          </p>
                          <p className="text-xs font-medium text-slate-600 leading-relaxed">
                            {gap.evidenceFromTest}
                          </p>
                        </div>
                        <div className="bg-emerald-50/70 rounded-xl p-3 border border-emerald-100 space-y-1">
                          <p className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                            How to Fix This Reasoning Gap
                          </p>
                          <p className="text-xs font-semibold text-emerald-900/90 leading-relaxed">
                            {gap.howToFix}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* What to Study Next & Focus On */}
              {learningReport.studyNextPlan.length > 0 && (
                <div className="space-y-3.5">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-indigo-600" />
                    <h3 className="text-sm font-black uppercase tracking-wider text-slate-900">
                      What to Study Next &amp; Focus On
                    </h3>
                  </div>
                  <div className="space-y-3">
                    {learningReport.studyNextPlan.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span
                              className={cn(
                                'text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md',
                                item.priority === 'High'
                                  ? 'bg-rose-100 text-rose-700'
                                  : item.priority === 'Medium'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-indigo-100 text-indigo-700'
                              )}
                            >
                              {item.priority} Priority
                            </span>
                            <h4 className="text-sm font-black text-slate-900">
                              {item.topic} — {item.focusArea}
                            </h4>
                          </div>
                        </div>
                        <p className="text-xs font-medium text-slate-500">
                          {item.syllabusAlignment}
                        </p>
                        {item.actionSteps.length > 0 && (
                          <ul className="space-y-1.5 pt-1">
                            {item.actionSteps.map((step, sIdx) => (
                              <li key={sIdx} className="flex items-start gap-2 text-xs font-semibold text-slate-700">
                                <span className="w-4 h-4 rounded-md bg-indigo-600 text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                                  {sIdx + 1}
                                </span>
                                <span>{step}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Verified Working YouTube Study Videos */}
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Play className="w-4 h-4 text-rose-600 fill-rose-600" />
                    <h3 className="text-sm font-black uppercase tracking-wider text-slate-900">
                      Recommended YouTube Lessons
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-md">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Verified Working URLs
                  </span>
                </div>

                {learningReport.recommendedVideos.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {learningReport.recommendedVideos.map((video) => (
                      <a
                        key={video.videoId}
                        href={video.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group rounded-2xl border border-slate-200 bg-white overflow-hidden hover:border-indigo-300 hover:shadow-lg transition-all flex flex-col"
                      >
                        <div className="relative aspect-video bg-slate-900 overflow-hidden">
                          <img
                            src={video.thumbnailUrl}
                            alt={video.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/70 via-transparent to-transparent flex items-center justify-center">
                            <div className="w-11 h-11 rounded-full bg-rose-600/95 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                              <Play className="w-5 h-5 fill-white ml-0.5" />
                            </div>
                          </div>
                          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 bg-emerald-600/95 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs">
                            <CheckCircle2 className="w-3 h-3" />
                            Verified
                          </span>
                          <span className="absolute bottom-2.5 left-2.5 bg-slate-900/80 text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                            {video.topic}
                          </span>
                        </div>
                        <div className="p-4 flex-1 flex flex-col justify-between space-y-2.5">
                          <div className="space-y-1">
                            <h4 className="text-sm font-black text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-2 leading-snug">
                              {video.title}
                            </h4>
                            <p className="text-[11px] font-bold text-slate-400">
                              {video.channel}
                            </p>
                            <p className="text-xs font-medium text-slate-600 leading-relaxed pt-1">
                              {video.reasonToWatch}
                            </p>
                          </div>
                          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs font-bold text-indigo-600">
                            <span>Watch on YouTube</span>
                            <ExternalLink className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                          </div>
                        </div>
                      </a>
                    ))}
                  </div>
                ) : (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3">
                    <p className="text-xs font-medium text-slate-600">
                      No verified working YouTube video links were returned for this attempt. Click Refresh Report to search again.
                    </p>
                    <Button
                      variant="outline"
                      onClick={handleRegenerateReport}
                      className="rounded-xl px-3 h-8 text-xs font-bold border-slate-200 text-slate-700 shrink-0"
                    >
                      Search Again
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </section>

        {/* Improvement Roadmap */}
        <section className="bg-indigo-600 rounded-[2.5rem] p-8 md:p-12 text-white space-y-8 shadow-xl shadow-indigo-200">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="space-y-0.5">
              <h2 className="text-2xl md:text-3xl font-black">Personalized Roadmap</h2>
              <p className="text-indigo-100 font-medium text-sm md:text-base opacity-80">Your AI-generated path to subject mastery.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {summary.roadmap.map((step, idx) => (
              <div key={idx} className="bg-white/10 backdrop-blur-sm p-6 rounded-2xl border border-white/10 flex gap-4 group hover:bg-white/20 transition-all cursor-default">
                <span className="text-3xl font-black opacity-30 group-hover:opacity-50 transition-opacity">{(idx + 1).toString().padStart(2, '0')}</span>
                <p className="text-sm md:text-base font-bold leading-relaxed">{step}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-8 text-center border-t border-slate-200 bg-white">
        <p className="text-slate-400 text-xs font-medium">© 2026 MindGrade AI. All rights reserved.</p>
      </footer>

      {/* Solution Image Lightbox */}
      <AnimatePresence>
        {previewImage && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/80 backdrop-blur-xs"
              onClick={() => setPreviewImage(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="relative max-w-4xl max-h-[88vh] bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-200 flex flex-col"
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-4">
                <span className="text-xs font-bold text-slate-700 truncate">{previewImage.name}</span>
                <button
                  type="button"
                  onClick={() => setPreviewImage(null)}
                  className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-3 overflow-auto bg-slate-50 flex items-center justify-center">
                <img
                  src={previewImage.dataUrl}
                  alt={previewImage.name}
                  className="max-w-full max-h-[75vh] object-contain rounded-lg"
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const ScoreStat = ({ label, value, color }: { label: string; value: string | number; color: string }) => (
  <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm hover:border-indigo-100 transition-colors">
    <p className="text-[8px] font-black uppercase tracking-widest text-slate-400 mb-0.5">{label}</p>
    <p className={cn('text-xl font-black', color)}>{value}</p>
  </div>
);

const TopicCard = ({ topic, score, max }: { topic: string; score: number; max: number }) => {
  const percentage = max > 0 ? Math.round((score / max) * 100) : 0;

  return (
    <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all">
      <div className="flex flex-col items-center gap-3">
        <div className="relative w-16 h-16">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={[
                  { name: 'Score', value: score },
                  { name: 'Remaining', value: Math.max(0, max - score) },
                ]}
                cx="50%"
                cy="50%"
                innerRadius={20}
                outerRadius={28}
                startAngle={90}
                endAngle={-270}
                dataKey="value"
              >
                <Cell fill={percentage > 70 ? '#10B981' : percentage > 40 ? '#F59E0B' : '#EF4444'} />
                <Cell fill="#F1F5F9" />
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-[10px] font-black text-slate-900">{percentage}%</span>
          </div>
        </div>
        <div className="text-center space-y-0.5">
          <h4 className="text-[10px] font-black text-slate-800 uppercase tracking-tight line-clamp-1">{topic}</h4>
          <p className="text-[8px] font-bold text-slate-400">{score} / {max}</p>
        </div>
      </div>
    </div>
  );
};

const Sparkles = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
    <path d="M5 3v4" />
    <path d="M19 17v4" />
    <path d="M3 5h4" />
    <path d="M17 19h4" />
  </svg>
);
