import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useHeavyMotionAllowed } from '@/shared/lib/motionPrefs';
import { BRAND } from '@/config/brand';

export function CounterPreloader() {
  const allowed = useHeavyMotionAllowed();
  const [done, setDone] = useState(() => sessionStorage.getItem('devora_preloaded') === '1');
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!allowed || done) {
      setDone(true);
      return;
    }
    let current = 0;
    const id = window.setInterval(() => {
      current += Math.floor(Math.random() * 18) + 12;
      if (current >= 100) {
        setCount(100);
        window.clearInterval(id);
        window.setTimeout(() => {
          sessionStorage.setItem('devora_preloaded', '1');
          setDone(true);
        }, 180);
      } else {
        setCount(current);
      }
    }, 45);
    return () => window.clearInterval(id);
  }, [allowed, done]);

  return (
    <AnimatePresence>
      {!done && allowed && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="fixed inset-0 z-[100] bg-paper text-ink flex flex-col items-center justify-center gap-4"
        >
          <p className="text-xs uppercase tracking-[0.25em] text-muted">{BRAND.name}</p>
          <p className="stat-numeral text-7xl sm:text-8xl font-semibold text-tea">{count}</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function CustomCursor() {
  const allowed = useHeavyMotionAllowed();
  const ringRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!allowed) return;
    let raf = 0;
    let tx = -100;
    let ty = -100;
    let cx = -100;
    let cy = -100;

    const onMove = (e: MouseEvent) => {
      tx = e.clientX;
      ty = e.clientY;
    };

    const tick = () => {
      cx += (tx - cx) * 0.18;
      cy += (ty - cy) * 0.18;
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${cx - 14}px, ${cy - 14}px, 0)`;
      }
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('mousemove', onMove);
      cancelAnimationFrame(raf);
    };
  }, [allowed]);

  if (!allowed) return null;

  return (
    <div
      ref={ringRef}
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-[90] w-7 h-7 rounded-full border border-tea/60 mix-blend-difference"
    />
  );
}

export function MagneticButton({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const allowed = useHeavyMotionAllowed();
  const ref = useRef<HTMLDivElement | null>(null);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!allowed || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.16;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.16;
    ref.current.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
  };

  const handleLeave = () => {
    if (!ref.current) return;
    ref.current.style.transform = 'translate3d(0, 0, 0)';
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`inline-block transition-transform duration-200 ease-out ${className}`}
    >
      {children}
    </div>
  );
}
