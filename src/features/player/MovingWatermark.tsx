import { useEffect, useState } from 'react';

// Subtle corner/edge-biased positions so the watermark never blocks the center board
const SAFE_POSITIONS = [
  { top: '8%', left: '6%' },
  { top: '10%', left: '68%' },
  { top: '76%', left: '8%' },
  { top: '78%', left: '66%' },
  { top: '14%', left: '42%' },
  { top: '72%', left: '38%' },
];

export function MovingWatermark({ text }: { text: string }) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIdx((prev) => (prev + 1 + Math.floor(Math.random() * 2)) % SAFE_POSITIONS.length);
    }, 9000);
    return () => window.clearInterval(timer);
  }, []);

  const pos = SAFE_POSITIONS[idx];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute z-20 text-white/20 text-[10px] sm:text-xs font-mono tracking-wider transition-all duration-1000 ease-in-out drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]"
      style={{ top: pos.top, left: pos.left }}
    >
      {text}
    </div>
  );
}
