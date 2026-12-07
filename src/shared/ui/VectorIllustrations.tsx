import clsx from 'clsx';

interface ArtProps {
  className?: string;
}

function IllustrationFrame({
  src,
  alt,
  className,
  eager = false,
}: {
  src: string;
  alt: string;
  className?: string;
  eager?: boolean;
}) {
  return (
    <div
      className={clsx(
        'overflow-hidden rounded-2xl border border-hairline bg-[#0B0F19] shadow-paper',
        className
      )}
    >
      <img
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.02]"
      />
    </div>
  );
}

export function HeroStudentsIllustration({ className }: ArtProps) {
  return (
    <IllustrationFrame
      src="/illustrations/hero-students.jpg"
      alt="Sri Lankan students watching a locked online lesson together"
      className={className}
      eager
    />
  );
}

export function LoginStudentIllustration({ className }: ArtProps) {
  return (
    <IllustrationFrame
      src="/illustrations/login-student.jpg"
      alt="Student signing into the Devora LMS classroom portal"
      className={className}
      eager
    />
  );
}

export function LockedVideoIllustration({ className }: ArtProps) {
  return (
    <IllustrationFrame
      src="/illustrations/locked-video.jpg"
      alt="Teacher presenting with a shielded and padlocked video player"
      className={className}
    />
  );
}

export function BankSlipIllustration({ className }: ArtProps) {
  return (
    <IllustrationFrame
      src="/illustrations/bank-slip.jpg"
      alt="Student scanning a bank deposit slip on smartphone to unlock classes"
      className={className}
    />
  );
}

export function QuizTrophyIllustration({ className }: ArtProps) {
  return (
    <IllustrationFrame
      src="/illustrations/quiz-trophy.jpg"
      alt="Students celebrating a top MCQ quiz score with a golden trophy"
      className={className}
    />
  );
}

export function LiveClassIllustration({ className }: ArtProps) {
  return (
    <IllustrationFrame
      src="/illustrations/live-class.jpg"
      alt="Student attending a live online class with headphones"
      className={className}
    />
  );
}

export function DashboardStudentIllustration({ className }: ArtProps) {
  return (
    <IllustrationFrame
      src="/illustrations/dashboard-welcome.jpg"
      alt="Focused student studying at desk with laptop and chemistry books"
      className={className}
      eager
    />
  );
}

export function TeacherMentorIllustration({ className }: ArtProps) {
  return (
    <IllustrationFrame
      src="/illustrations/teacher-hero.jpg"
      alt="Sri Lankan teacher presenting classroom analytics on a digital board"
      className={className}
    />
  );
}
