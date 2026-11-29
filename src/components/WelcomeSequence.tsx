import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { FluixLogo } from './FluixLogo';

interface WelcomeSequenceProps {
  onComplete: () => void;
}

export const WelcomeSequence: React.FC<WelcomeSequenceProps> = ({ onComplete }) => {
  const [phase, setPhase] = useState<'greet' | 'loading' | 'ready'>('greet');
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const greetTimer = window.setTimeout(() => {
      setPhase('loading');
    }, 680);

    const start = performance.now();
    const duration = 2100;
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(pct);
      if (elapsed < duration) {
        rafId = requestAnimationFrame(tick);
      } else {
        setPhase('ready');
      }
    };

    rafId = requestAnimationFrame(tick);

    const completeTimer = window.setTimeout(() => {
      onComplete();
    }, 2450);

    return () => {
      window.clearTimeout(greetTimer);
      window.clearTimeout(completeTimer);
      cancelAnimationFrame(rafId);
    };
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.03, filter: 'blur(8px)' }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 bg-zinc-950 text-white flex flex-col items-center justify-center px-6 overflow-hidden select-none"
    >
      {/* Subtle monochrome radial sheen */}
      <motion.div
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: 0.14, scale: 1.15 }}
        transition={{ duration: 1.8, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute w-[520px] h-[520px] rounded-full bg-radial from-white/40 via-white/5 to-transparent blur-3xl"
      />

      <div className="relative z-10 flex flex-col items-center text-center max-w-md w-full">
        {/* Sharp 4-point star icon on crisp white tile */}
        <motion.div
          initial={{ scale: 0.4, rotate: -45, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{
            type: 'spring',
            stiffness: 260,
            damping: 22,
            mass: 0.9,
          }}
          className="mb-8"
        >
          <motion.div
            animate={
              phase === 'loading'
                ? { rotate: [0, 90, 90], scale: [1, 0.94, 1] }
                : { rotate: 0, scale: 1 }
            }
            transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
          >
            <FluixLogo size={84} />
          </motion.div>
        </motion.div>

        {/* Greeting */}
        <motion.h1
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18, duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white mb-3 text-balance"
        >
          Welcome to Fluix
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.32, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="text-sm sm:text-base text-zinc-400 mb-10"
        >
          Dynamic monochrome launcher. Your wallpaper remains untouched.
        </motion.p>

        {/* Loading Progress Bar */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.42, duration: 0.4 }}
          className="w-full max-w-[260px]"
        >
          <div className="h-1 w-full bg-zinc-800 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-white rounded-full"
              style={{ width: `${progress}%` }}
              transition={{ ease: 'linear', duration: 0.05 }}
            />
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-zinc-500 font-mono tabular-nums">
            <AnimatePresence mode="wait">
              <motion.span
                key={phase}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
              >
                {phase === 'greet'
                  ? 'Initializing Fluix'
                  : phase === 'loading'
                  ? 'Preparing dynamic drawer'
                  : 'Opening settings'}
              </motion.span>
            </AnimatePresence>
            <span>{progress}%</span>
          </div>
        </motion.div>

        <motion.button
          type="button"
          onClick={onComplete}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.65, duration: 0.3 }}
          className="mt-10 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-zinc-400 hover:text-white border border-zinc-800 hover:border-zinc-700 rounded-lg transition-colors cursor-pointer"
        >
          <span>Enter Settings</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </motion.button>
      </div>
    </motion.div>
  );
};
