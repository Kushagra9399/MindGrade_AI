import React from 'react';
import { motion } from 'motion/react';
import { useTestStore } from '../store/useTestStore';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { Brain, Settings2, ChevronRight, User, AlertTriangle } from 'lucide-react';
import { cn } from '../utils/cn';
import { Grade, TestConfig } from '../types';

export const ConfigPage: React.FC = () => {
  const storedConfig = useTestStore((state) => state.config);
  const setConfig = useTestStore((state) => state.setConfig);
  const setState = useTestStore((state) => state.setState);
  const [error, setError] = React.useState<string | null>(null);
  const [activeTab, setActiveTab] = React.useState<'custom' | 'exams' | 'teacher'>('custom');

  const [localConfig, setLocalConfig] = React.useState<TestConfig>(
    storedConfig || {
      grade: '10',
      topics: ['Logical Reasoning'],
      difficulty: 'Medium',
      questionCount: 5,
      timeLimit: 10,
      marksForAnswer: 4,
      marksForReasoning: 4,
      negativeMark: 1,
    }
  );

  const topics = [
    'Logical Reasoning', 'Quantitative Aptitude', 'Algebra', 'Geometry',
    'Calculus', 'Trigonometry', 'Probability', 'Statistics', 'Custom Domain...'
  ];

  const handleTopicToggle = (topic: string) => {
    setError(null);
    setLocalConfig(prev => ({
      ...prev,
      topics: prev.topics.includes(topic) 
        ? prev.topics.filter(t => t !== topic)
        : [...prev.topics, topic]
    }));
  };

  const handleStart = () => {
    setError(null);
    if (!localConfig.topics || localConfig.topics.length === 0) {
      setError('Please select at least one topic before generating your test.');
      return;
    }
    const qCount = Number(localConfig.questionCount);
    if (!Number.isFinite(qCount) || qCount < 1 || qCount > 30) {
      setError('Please enter a question count between 1 and 30.');
      return;
    }
    const duration = Number(localConfig.timeLimit);
    if (!Number.isFinite(duration) || duration < 1 || duration > 180) {
      setError('Please enter a valid duration between 1 and 180 minutes.');
      return;
    }

    setConfig({
      ...localConfig,
      questionCount: Math.floor(qCount),
      timeLimit: Math.floor(duration),
      marksForAnswer: Math.max(0, Number(localConfig.marksForAnswer) || 0),
      marksForReasoning: Math.max(0, Number(localConfig.marksForReasoning) || 0),
      negativeMark: Math.max(0, Number(localConfig.negativeMark) || 0),
    });
    setState('generating');
  };

  return (
    <div className="min-h-screen bg-[#F1F5F9] flex flex-col items-center justify-center p-6">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl bg-white rounded-[2rem] shadow-2xl shadow-slate-200/50 border border-slate-100 overflow-hidden"
      >
        {/* Header */}
        <div className="p-8 text-center space-y-3">
          <div className="flex justify-center">
            <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-xl border-4 border-indigo-500/20">
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white">
                <Brain className="w-5 h-5" />
              </div>
            </div>
          </div>
          <h1 className="text-2xl font-black text-indigo-600 tracking-tight">MindGrade</h1>
          <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">AI-Powered Exam & Logic Evaluator</p>
        </div>

        {/* Tabs */}
        <div className="px-8">
          <div className="bg-slate-100 p-1 rounded-xl flex gap-1">
            <TabButton active={activeTab === 'custom'} onClick={() => setActiveTab('custom')}>Custom AI</TabButton>
            <TabButton active={activeTab === 'exams'} onClick={() => setActiveTab('exams')}>Comp. Exams</TabButton>
            <TabButton active={activeTab === 'teacher'} onClick={() => setActiveTab('teacher')}>Teacher Mode</TabButton>
          </div>
        </div>

        <div className="p-8 space-y-8">
          {/* Exam Configuration Section */}
          <div className="space-y-6">
            <div className="flex items-center gap-2 text-slate-800">
              <Settings2 className="w-4 h-4 text-indigo-600" />
              <h2 className="text-sm font-black uppercase tracking-widest">Exam Configuration</h2>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Duration (mins)</label>
                <div className="relative">
                  <input
                    type="number"
                    value={localConfig.timeLimit}
                    onChange={(e) => setLocalConfig({ ...localConfig, timeLimit: parseInt(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">min</span>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Question Count</label>
                <input
                  type="number"
                  value={localConfig.questionCount}
                  onChange={(e) => setLocalConfig({ ...localConfig, questionCount: parseInt(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                />
              </div>
            </div>

            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100 space-y-4">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Marking Scheme</h3>
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[8px] font-bold uppercase tracking-widest text-slate-500">Correct Answer</label>
                  <input
                    type="number"
                    value={localConfig.marksForAnswer}
                    onChange={(e) => setLocalConfig({ ...localConfig, marksForAnswer: parseInt(e.target.value) })}
                    className="w-full bg-white border border-slate-200 rounded-lg px-2 py-2 font-black text-emerald-600 text-center text-lg focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[8px] font-bold uppercase tracking-widest text-slate-500">Reasoning</label>
                  <input
                    type="number"
                    value={localConfig.marksForReasoning}
                    onChange={(e) => setLocalConfig({ ...localConfig, marksForReasoning: parseInt(e.target.value) })}
                    className="w-full bg-white border border-slate-200 rounded-lg px-2 py-2 font-black text-indigo-600 text-center text-lg focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[8px] font-bold uppercase tracking-widest text-rose-500">Negative Mark</label>
                  <div className="relative">
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-rose-500 font-black text-lg">-</span>
                    <input
                      type="number"
                      value={localConfig.negativeMark}
                      onChange={(e) => setLocalConfig({ ...localConfig, negativeMark: parseInt(e.target.value) })}
                      className="w-full bg-rose-50/50 border border-rose-100 rounded-lg px-2 py-2 pl-6 font-black text-rose-600 text-center text-lg focus:ring-2 focus:ring-rose-500 outline-none transition-all"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Topics Section */}
          <div className="space-y-4">
            <h3 className="text-xs font-black text-slate-800">Select Topics (Multi-select enabled)</h3>
            <div className="grid grid-cols-2 gap-2">
              {topics.map(topic => (
                <motion.button
                  key={topic}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleTopicToggle(topic)}
                  className={cn(
                    "px-4 py-3 rounded-lg text-xs font-bold text-left transition-all border-2",
                    localConfig.topics.includes(topic)
                      ? "bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-100"
                      : "bg-white text-slate-600 border-slate-100 hover:border-slate-200"
                  )}
                >
                  {topic}
                  {localConfig.topics.includes(topic) && <div className="float-right w-1.5 h-1.5 bg-white rounded-full mt-1" />}
                </motion.button>
              ))}
            </div>
          </div>

          {/* Difficulty Section */}
          <div className="space-y-4">
            <h3 className="text-xs font-black text-slate-800">Difficulty</h3>
            <div className="bg-slate-100 p-1 rounded-xl flex gap-1">
              {['Easy', 'Medium', 'Hard'].map(d => (
                <button
                  key={d}
                  onClick={() => setLocalConfig({ ...localConfig, difficulty: d as any })}
                  className={cn(
                    "flex-1 py-2 rounded-lg text-xs font-bold transition-all",
                    localConfig.difficulty === d
                      ? "bg-white text-indigo-600 shadow-sm"
                      : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {/* Student Class Section */}
          <div className="space-y-4">
            <h3 className="text-xs font-black text-slate-800">Student Class</h3>
            <div className="relative">
              <select
                value={localConfig.grade}
                onChange={(e) => setLocalConfig({ ...localConfig, grade: e.target.value as Grade })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold text-slate-700 appearance-none focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
              >
                {[5,6,7,8,9,10,11,12].map(g => (
                  <option key={g} value={g.toString()}>Grade {g}</option>
                ))}
              </select>
              <User className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            </div>
          </div>

          {error && (
            <div className="p-3.5 bg-rose-50 text-rose-700 rounded-xl text-xs font-bold border border-rose-200 flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <Button 
            className="w-full bg-[#0F172A] hover:bg-[#1E293B] text-white rounded-2xl h-14 text-lg font-black shadow-2xl shadow-slate-200 transition-all hover:scale-[1.02] active:scale-[0.98]" 
            onClick={handleStart}
          >
            Generate Mixed Test
            <ChevronRight className="w-5 h-5 ml-2" />
          </Button>
        </div>
      </motion.div>
    </div>
  );
};

const TabButton = ({ active, children, onClick }: { active: boolean, children: React.ReactNode, onClick: () => void }) => (
  <button
    onClick={onClick}
    className={cn(
      "flex-1 py-2 rounded-lg text-xs font-bold transition-all",
      active ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
    )}
  >
    {children}
  </button>
);
