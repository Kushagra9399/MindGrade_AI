import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useTestStore } from '../store/useTestStore';
import { Button } from '../components/ui/Button';
import { 
  Brain, 
  Trophy, 
  ChevronDown, 
  ChevronUp, 
  CheckCircle2, 
  RefreshCcw,
  Check,
  X,
  Image as ImageIcon,
  ZoomIn
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import ReactMarkdown from 'react-markdown';
import { cn } from '../utils/cn';
import { SolutionImage } from '../types';

export const ResultPage: React.FC = () => {
  const { config, questions, answers, evaluation, summary, reset } = useTestStore();
  const [expandedQuestion, setExpandedQuestion] = React.useState<string | null>(questions[0]?.id || null);
  const [previewImage, setPreviewImage] = React.useState<SolutionImage | null>(null);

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

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Header */}
      <header className="h-16 bg-white border-b border-slate-200 px-8 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white shadow-lg shadow-indigo-100">
            <Brain className="w-5 h-5" />
          </div>
          <span className="text-xl font-black text-indigo-600 tracking-tight">MindGrade</span>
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
                        { name: 'Score', value: summary.totalScore },
                        { name: 'Remaining', value: Math.max(0, summary.maxScore - summary.totalScore) }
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
                        { name: 'Remaining', value: Math.max(0, maxReasoningMarks - totalReasoningMarks) }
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
                  <p className="text-slate-500 font-medium text-xs">Great job! You've shown strong reasoning skills.</p>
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
            <Brain className="w-4 h-4 text-indigo-600" />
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
                            "text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md",
                            (evalRes?.answerMarks || 0) + (evalRes?.reasoningMarks || 0) > 0 
                              ? "bg-emerald-50 text-emerald-600" 
                              : "bg-rose-50 text-rose-600"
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
                                <p className={cn("text-lg font-black", (evalRes?.answerMarks || 0) > 0 ? "text-emerald-600" : "text-rose-600")}>
                                  {evalRes?.answerMarks || 0}/{marksForAnswer}
                                </p>
                              </div>
                              <div>
                                <p className="text-[8px] font-black uppercase tracking-widest text-slate-400 mb-0.5">Logic</p>
                                <p className={cn("text-lg font-black", (evalRes?.reasoningMarks || 0) > 0 ? "text-emerald-600" : "text-rose-600")}>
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
                                  "p-3.5 rounded-xl border-2 flex items-center gap-3",
                                  (evalRes?.answerMarks || 0) > 0 ? "bg-emerald-50 border-emerald-100 text-emerald-700" : "bg-rose-50 border-rose-100 text-rose-700"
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
                                    <Brain className="w-3 h-3" />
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

        {/* Improvement Roadmap */}
        <section className="bg-indigo-600 rounded-[2.5rem] p-12 text-white space-y-10 shadow-xl shadow-indigo-200">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="space-y-0.5">
              <h2 className="text-3xl font-black">Personalized Roadmap</h2>
              <p className="text-indigo-100 font-medium text-base opacity-80">Your AI-generated path to subject mastery.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {summary.roadmap.map((step, idx) => (
              <div key={idx} className="bg-white/10 backdrop-blur-sm p-6 rounded-2xl border border-white/10 flex gap-4 group hover:bg-white/20 transition-all cursor-default">
                <span className="text-3xl font-black opacity-30 group-hover:opacity-50 transition-opacity">{(idx + 1).toString().padStart(2, '0')}</span>
                <p className="text-base font-bold leading-relaxed">{step}</p>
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

const ScoreStat = ({ label, value, color }: { label: string, value: string | number, color: string }) => (
  <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm hover:border-indigo-100 transition-colors">
    <p className="text-[8px] font-black uppercase tracking-widest text-slate-400 mb-0.5">{label}</p>
    <p className={cn("text-xl font-black", color)}>{value}</p>
  </div>
);

const TopicCard = ({ topic, score, max }: { topic: string, score: number, max: number }) => {
  const percentage = Math.round((score / max) * 100);
  
  return (
    <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all">
      <div className="flex flex-col items-center gap-3">
        <div className="relative w-16 h-16">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={[
                  { name: 'Score', value: score },
                  { name: 'Remaining', value: Math.max(0, max - score) }
                ]}
                cx="50%"
                cy="50%"
                innerRadius={20}
                outerRadius={28}
                startAngle={90}
                endAngle={-270}
                dataKey="value"
              >
                <Cell fill={percentage > 70 ? "#10B981" : percentage > 40 ? "#F59E0B" : "#EF4444"} />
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
    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>
    <path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>
  </svg>
);
