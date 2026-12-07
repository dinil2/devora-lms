import { motion } from 'framer-motion';

export function AnimatedVectorBg() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Ambient vector glow orbs */}
      <motion.div
        animate={{ x: [0, 40, 0], y: [0, -30, 0], scale: [1, 1.08, 1] }}
        transition={{ repeat: Infinity, duration: 16, ease: 'easeInOut' }}
        className="absolute -top-32 right-[10%] w-[520px] h-[520px] rounded-full bg-blue-500/10 blur-[110px]"
      />
      <motion.div
        animate={{ x: [0, -35, 0], y: [0, 35, 0], scale: [1, 1.1, 1] }}
        transition={{ repeat: Infinity, duration: 20, ease: 'easeInOut' }}
        className="absolute bottom-[-120px] left-[6%] w-[460px] h-[460px] rounded-full bg-amber-400/10 blur-[110px]"
      />

      {/* Flowing animated vector wave ribbons */}
      <svg
        className="absolute inset-0 w-full h-full opacity-35"
        viewBox="0 0 1440 900"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        <motion.path
          d="M-120 260 C 260 120, 560 390, 960 220 C 1220 110, 1400 220, 1580 160"
          stroke="url(#vecGrad1)"
          strokeWidth="2"
          strokeDasharray="10 10"
          animate={{ strokeDashoffset: [0, -80] }}
          transition={{ repeat: Infinity, duration: 9, ease: 'linear' }}
        />
        <motion.path
          d="M-80 680 C 320 540, 680 780, 1080 600 C 1280 510, 1420 620, 1560 560"
          stroke="url(#vecGrad2)"
          strokeWidth="2"
          strokeDasharray="8 12"
          animate={{ strokeDashoffset: [0, 80] }}
          transition={{ repeat: Infinity, duration: 11, ease: 'linear' }}
        />
        <defs>
          <linearGradient id="vecGrad1" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0" />
            <stop offset="50%" stopColor="#60A5FA" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#FACC15" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="vecGrad2" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FACC15" stopOpacity="0" />
            <stop offset="50%" stopColor="#3B82F6" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#34D399" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>

      {/* Floating Vector Education Motifs */}
      {/* 1. Vector Play Badge (Top Right) */}
      <motion.svg
        viewBox="0 0 64 64"
        className="absolute top-28 right-[8%] w-12 h-12 text-blue-400/35"
        animate={{ y: [0, -16, 0], rotate: [0, 8, 0] }}
        transition={{ repeat: Infinity, duration: 7, ease: 'easeInOut' }}
      >
        <rect x="6" y="10" width="52" height="44" rx="12" fill="none" stroke="currentColor" strokeWidth="2.5" />
        <polygon points="27,22 44,32 27,42" fill="currentColor" />
      </motion.svg>

      {/* 2. Vector Sparkle Star (Top Left) */}
      <motion.svg
        viewBox="0 0 48 48"
        className="absolute top-36 left-[6%] w-9 h-9 text-amber-400/40"
        animate={{ scale: [1, 1.22, 1], rotate: [0, 45, 0] }}
        transition={{ repeat: Infinity, duration: 6, ease: 'easeInOut' }}
      >
        <path
          d="M24 4 L28 20 L44 24 L28 28 L24 44 L20 28 L4 24 L20 20 Z"
          fill="currentColor"
        />
      </motion.svg>

      {/* 3. Vector Atom / Science Orbit (Mid Left) */}
      <motion.svg
        viewBox="0 0 64 64"
        className="absolute top-[52%] left-[4%] w-14 h-14 text-sky-400/30"
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 24, ease: 'linear' }}
      >
        <ellipse cx="32" cy="32" rx="24" ry="10" fill="none" stroke="currentColor" strokeWidth="2" />
        <ellipse cx="32" cy="32" rx="24" ry="10" fill="none" stroke="currentColor" strokeWidth="2" transform="rotate(60 32 32)" />
        <ellipse cx="32" cy="32" rx="24" ry="10" fill="none" stroke="currentColor" strokeWidth="2" transform="rotate(120 32 32)" />
        <circle cx="32" cy="32" r="4" fill="currentColor" />
      </motion.svg>

      {/* 4. Vector Book (Bottom Right) */}
      <motion.svg
        viewBox="0 0 64 64"
        className="absolute bottom-24 right-[10%] w-12 h-12 text-emerald-400/30"
        animate={{ y: [0, 14, 0], rotate: [-4, 6, -4] }}
        transition={{ repeat: Infinity, duration: 8.5, ease: 'easeInOut' }}
      >
        <path
          d="M10 16 C20 12, 28 14, 32 18 C36 14, 44 12, 54 16 V48 C44 44, 36 46, 32 50 C28 46, 20 44, 10 48 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <line x1="32" y1="18" x2="32" y2="50" stroke="currentColor" strokeWidth="2" />
      </motion.svg>

      {/* 5. Vector Padlock (Mid Right) */}
      <motion.svg
        viewBox="0 0 48 48"
        className="absolute top-[42%] right-[3%] w-9 h-9 text-amber-400/30"
        animate={{ y: [0, -12, 0] }}
        transition={{ repeat: Infinity, duration: 5.5, ease: 'easeInOut' }}
      >
        <rect x="10" y="22" width="28" height="20" rx="5" fill="none" stroke="currentColor" strokeWidth="2.5" />
        <path d="M16 22 V16 A8 8 0 0 1 32 16 V22" fill="none" stroke="currentColor" strokeWidth="2.5" />
      </motion.svg>
    </div>
  );
}
