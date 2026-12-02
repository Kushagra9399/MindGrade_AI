/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useTestStore } from './store/useTestStore';
import { LandingPage } from './pages/LandingPage';
import { ConfigPage } from './pages/ConfigPage';
import { GeneratingPage } from './pages/GeneratingPage';
import { TestPage } from './pages/TestPage';
import { EvaluatingPage } from './pages/EvaluatingPage';
import { ResultPage } from './pages/ResultPage';
import { AnimatePresence, motion } from 'motion/react';

export default function App() {
  const { state, config, questions, evaluation, summary, setState } = useTestStore();

  // Recover gracefully if persisted localStorage points to a view missing required data
  const effectiveState = React.useMemo(() => {
    if (state === 'generating' && !config) return 'config';
    if ((state === 'testing' || state === 'evaluating') && questions.length === 0) return 'config';
    if (state === 'result' && (!evaluation || !summary)) return 'config';
    return state || 'landing';
  }, [state, config, questions.length, evaluation, summary]);

  React.useEffect(() => {
    if (effectiveState !== state) {
      setState(effectiveState);
    }
  }, [effectiveState, state, setState]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-sans text-slate-900 antialiased">
      <AnimatePresence mode="wait">
        {effectiveState === 'landing' && (
          <motion.div
            key="landing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <LandingPage />
          </motion.div>
        )}
        {effectiveState === 'config' && (
          <motion.div
            key="config"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <ConfigPage />
          </motion.div>
        )}
        {effectiveState === 'generating' && (
          <motion.div
            key="generating"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <GeneratingPage />
          </motion.div>
        )}
        {effectiveState === 'testing' && (
          <motion.div
            key="testing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <TestPage />
          </motion.div>
        )}
        {effectiveState === 'evaluating' && (
          <motion.div
            key="evaluating"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <EvaluatingPage />
          </motion.div>
        )}
        {effectiveState === 'result' && (
          <motion.div
            key="result"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <ResultPage />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
