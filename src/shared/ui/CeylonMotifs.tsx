export function LotusMark({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M24 8C20 15 19 22 24 30C29 22 28 15 24 8Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M24 30C17 26 12 20 11 13C16 16 20 21 24 30Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M24 30C31 26 36 20 37 13C32 16 28 21 24 30Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M24 30C15 31 9 29 5 25C10 24 16 25 24 30Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M24 30C33 31 39 29 43 25C38 24 32 25 24 30Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 36H36" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function HandloomDivider({ className = 'w-full h-3' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 12"
      fill="none"
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M0 6H170M230 6H400"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="1"
      />
      <path
        d="M180 6L190 2L200 6L210 2L220 6L210 10L200 6L190 10L180 6Z"
        stroke="currentColor"
        strokeOpacity="0.55"
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  );
}
