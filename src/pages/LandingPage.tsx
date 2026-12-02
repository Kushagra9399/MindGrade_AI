import React from 'react';
import { motion } from 'motion/react';
import { useTestStore } from '../store/useTestStore';
import { Button } from '../components/ui/Button';
import { Brain, Award, Settings, ChevronRight } from 'lucide-react';

export const LandingPage: React.FC = () => {
  const setState = useTestStore((state) => state.setState);

  return (
    <div className="min-h-screen bg-[#F1F5F9] flex flex-col">
      {/* Hero Section */}
      <section className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-6 max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-24 h-24 bg-white rounded-full flex items-center justify-center shadow-2xl border-4 border-indigo-500/20"
        >
          <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-indigo-200">
            <Brain className="w-8 h-8" />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3"
        >
          <h1 className="text-4xl md:text-6xl font-black text-slate-900 tracking-tight leading-none">
            Master Any Subject with <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">
              AI-Powered Precision
            </span>
          </h1>
          <p className="text-lg text-slate-500 font-medium max-w-2xl mx-auto">
            MindGrade isn't just a quiz app. Our AI evaluates your <span className="text-slate-700 font-bold">logic, reasoning steps, and answers</span> to provide professor-level feedback instantly.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Button 
            size="lg" 
            className="bg-[#0F172A] hover:bg-[#1E293B] text-white rounded-full px-8 h-12 text-base font-bold shadow-2xl shadow-slate-200 transition-all hover:scale-105 active:scale-95"
            onClick={() => setState('config')}
          >
            Start Practicing Now
            <ChevronRight className="w-4 h-4 ml-2" />
          </Button>
        </motion.div>
      </section>

      {/* Features Section */}
      <section className="bg-white/50 backdrop-blur-sm py-16 border-t border-slate-200">
        <div className="max-w-5xl mx-auto px-6 space-y-12">
          <div className="text-center space-y-3">
            <h2 className="text-3xl font-black text-slate-900">Why MindGrade?</h2>
            <p className="text-slate-500 font-medium text-sm">The smartest way to prepare for Competitive Exams and build Concept Clarity.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <FeatureCard 
              icon={<Brain className="w-5 h-5 text-indigo-600" />}
              title="AI Logic Evaluation"
              description="We don't just check option A, B, C, or D. We analyze your written reasoning to ensure you understand the concept, not just the result."
              iconBg="bg-indigo-100"
            />
            <FeatureCard 
              icon={<Award className="w-5 h-5 text-purple-600" />}
              title="Competitive Exam Presets"
              description="One-click access to simulated exams for JEE Mains, CAT, IPMAT, and more. Featuring strict time limits and negative marking rules."
              iconBg="bg-purple-100"
            />
            <FeatureCard 
              icon={<Settings className="w-5 h-5 text-emerald-600" />}
              title="Custom & Teacher Modes"
              description="Generate infinite questions on any specific topic, or use Teacher Mode to manually craft papers for your students."
              iconBg="bg-emerald-100"
            />
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 text-center border-t border-slate-200 bg-slate-50/50">
        <p className="text-slate-400 text-xs font-medium">© 2026 MindGrade AI. All rights reserved.</p>
      </footer>
    </div>
  );
};

const FeatureCard = ({ icon, title, description, iconBg }: { icon: React.ReactNode, title: string, description: string, iconBg: string }) => (
  <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group">
    <div className={`w-12 h-12 ${iconBg} rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
      {icon}
    </div>
    <h3 className="text-lg font-black text-slate-900 mb-3">{title}</h3>
    <p className="text-slate-500 leading-relaxed font-medium text-sm">{description}</p>
  </div>
);
