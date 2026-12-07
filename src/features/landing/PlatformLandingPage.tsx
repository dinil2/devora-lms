import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {
  ArrowRight,
  LockSimple,
  ShieldCheck,
  Receipt,
  DeviceMobile,
  WhatsappLogo,
  CaretDown,
  RocketLaunch,
  Users,
  Sparkle,
  Eye,
  Play,
  CheckCircle,
  Trophy,
} from '@phosphor-icons/react';
import { BRAND } from '@/config/brand';
import { supabase } from '@/shared/lib/supabase';
import { useHeavyMotionAllowed } from '@/shared/lib/motionPrefs';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Input, Textarea } from '@/shared/ui/Input';
import { Badge } from '@/shared/ui/Badge';
import { LotusMark } from '@/shared/ui/CeylonMotifs';
import { ThemeToggle } from '@/shared/layout/Controls';
import { useToast } from '@/shared/ui/Toast';
import { CounterPreloader, CustomCursor, MagneticButton } from './MotionPrimitives';
import { AnimatedVectorBg } from './AnimatedVectorBg';
import {
  HeroStudentsIllustration,
  TeacherMentorIllustration,
  LockedVideoIllustration,
  BankSlipIllustration,
  QuizTrophyIllustration,
} from '@/shared/ui/VectorIllustrations';

gsap.registerPlugin(ScrollTrigger);

const LIVE_FEED_ITEMS = [
  { name: 'Kavindi P.', action: 'unlocked', target: 'Organic Chemistry Unit 04', time: '2m ago', dot: 'bg-indigo-400' },
  { name: 'Kasun Perera', action: 'approved bank slip for', target: '2026 A/L Theory', time: '14m ago', dot: 'bg-emerald-400' },
  { name: 'Tharindu J.', action: 'scored 94% on', target: 'MCQ Drill Paper 01', time: '38m ago', dot: 'bg-amber-400' },
  { name: 'Nethmi S.', action: 'checked in to', target: 'Saturday Live Zoom', time: '1h ago', dot: 'bg-sky-400' },
];

const WATERMARK_COORDS = [
  { top: '16%', left: '12%' },
  { top: '24%', left: '60%' },
  { top: '58%', left: '52%' },
  { top: '62%', left: '14%' },
];

const FAQS = [
  {
    q: 'Do I need to pay for expensive video hosting?',
    a: 'No. Upload your recordings to YouTube as Unlisted and paste the link. Devora LMS keeps the video ID on the server, removes YouTube share buttons, adds a moving student watermark, and limits each student to one active login.',
  },
  {
    q: 'How do students pay monthly tuition fees?',
    a: 'Students see your bank details, deposit the fee at any bank or CDM, and upload a photo of the slip. We compress the image automatically for slow mobile data, and you approve or reject in one tap.',
  },
  {
    q: 'Can students share their login with friends?',
    a: 'No. Each student account allows only one active session. Logging in on a second phone immediately ends the older session, and you can monitor active devices in your dashboard.',
  },
  {
    q: 'How do I link my existing teacher portfolio site?',
    a: 'Point your "Login to Portal" button to /t/<your-slug>/login. Students land directly on your branded classroom login with your logo, colors, and WhatsApp support.',
  },
];

export function PlatformLandingPage() {
  const heavyMotion = useHeavyMotionAllowed();
  const toast = useToast();

  const rootRef = useRef<HTMLDivElement | null>(null);
  const parallaxRef = useRef<HTMLDivElement | null>(null);

  const [stageTab, setStageTab] = useState<'player' | 'fees' | 'mcq'>('player');
  const [wmIdx, setWmIdx] = useState(0);
  const [slipApproved, setSlipApproved] = useState(false);
  const [selectedMcq, setSelectedMcq] = useState<number | null>(null);

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [reqForm, setReqForm] = useState({
    full_name: '',
    email: '',
    whatsapp: '',
    subjects: '',
    student_count_estimate: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Moving watermark demo animation inside hero stage
  useEffect(() => {
    const id = window.setInterval(() => {
      setWmIdx((prev) => (prev + 1) % WATERMARK_COORDS.length);
    }, 2800);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!heavyMotion) return;

    const lenis = new Lenis({ duration: 1.0, smoothWheel: true });
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    const ctx = gsap.context(() => {
      gsap.from('.hero-reveal', {
        y: 24,
        opacity: 0,
        duration: 0.7,
        stagger: 0.08,
        ease: 'power3.out',
      });

      gsap.utils.toArray<HTMLElement>('.scroll-reveal').forEach((el) => {
        gsap.from(el, {
          y: 24,
          opacity: 0,
          duration: 0.65,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
        });
      });
    }, rootRef);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      ctx.revert();
    };
  }, [heavyMotion]);

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (!heavyMotion || !parallaxRef.current) return;
    const x = (e.clientX / window.innerWidth - 0.5) * 14;
    const y = (e.clientY / window.innerHeight - 0.5) * 10;
    parallaxRef.current.style.transform = `perspective(1200px) rotateY(${x * 0.22}deg) rotateX(${-y * 0.22}deg) translate3d(${x * 0.5}px, ${y * 0.5}px, 0)`;
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await supabase.from('access_requests').insert({
      ...reqForm,
      status: 'new',
    });
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setSubmitted(true);
    toast.success('Request received! We will reach out on WhatsApp shortly.');
  };

  const wmPos = WATERMARK_COORDS[wmIdx];

  return (
    <div ref={rootRef} className="min-h-dvh studio-grid-bg text-ink relative">
      <CounterPreloader />
      <CustomCursor />

      {heavyMotion && <AnimatedVectorBg />}

      {/* Top Navigation */}
      <header className="sticky top-0 z-40 bg-surface/75 backdrop-blur-xl border-b border-hairline">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-tea text-tea-fg flex items-center justify-center shadow-sm">
              <LotusMark className="w-5 h-5" />
            </div>
            <span className="font-display font-bold text-lg tracking-tight">{BRAND.name}</span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-muted">
            <a href="#features" className="hover:text-ink transition-colors">
              Features
            </a>
            <a href="#security" className="hover:text-ink transition-colors">
              Video Lock
            </a>
            <a href="#pricing" className="hover:text-ink transition-colors">
              Pricing
            </a>
            <Link to="/t/al-chemistry-demo" className="hover:text-ink transition-colors">
              Demo Classroom
            </Link>
            <a href="#faq" className="hover:text-ink transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggle compact />
            <Link to="/login">
              <Button size="sm" className="!rounded-full !px-5" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                Portal Sign In
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section (Full-viewport composition on all screen sizes: LIVE FEED anchored at bottom, How It Works cleanly below the fold) */}
      <section
        onMouseMove={handleHeroMouseMove}
        className="relative z-10 min-h-[calc(100dvh-4rem)] flex flex-col justify-between pt-6 pb-5 sm:pt-8 sm:pb-6 lg:py-8"
      >
        <div className="max-w-[1380px] w-full mx-auto px-4 sm:px-8 my-auto grid lg:grid-cols-12 gap-6 lg:gap-10 2xl:gap-14 items-center">
          {/* Left Column */}
          <div className="lg:col-span-6 space-y-4 lg:space-y-5">
            <div className="hero-reveal inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface/90 border border-hairline shadow-sm text-[11px] font-bold uppercase tracking-widest text-muted">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>LIVE • SRI LANKAN TUITION LMS</span>
            </div>

            <h1 className="hero-reveal font-display text-[clamp(2rem,3.6vw,3.9rem)] font-bold leading-[1.06] text-ink">
              The classroom where{' '}
              <span className="marker-highlight">your lessons</span> stay locked.
            </h1>

            <p className="hero-reveal text-sm sm:text-base 2xl:text-lg text-muted max-w-xl leading-relaxed">
              Every teacher gets a branded portal at{' '}
              <code className="text-ink font-semibold bg-surface-alt px-1.5 py-0.5 rounded">/t/your-name</code>.
              Lock Unlisted YouTube videos, approve LKR bank deposit slips, and run A/L &amp; O/L classes built for mid-range phones.
            </p>

            {/* 4 Animated Stat Tiles */}
            <div className="hero-reveal grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 pt-0.5">
              {[
                { icon: <RocketLaunch className="w-4 h-4 text-indigo-400" weight="duotone" />, bg: 'bg-indigo-500/15', val: '8', label: 'LOCK LAYERS' },
                { icon: <Users className="w-4 h-4 text-emerald-400" weight="duotone" />, bg: 'bg-emerald-500/15', val: '1', label: 'ACTIVE DEVICE' },
                { icon: <Sparkle className="w-4 h-4 text-amber-400" weight="fill" />, bg: 'bg-amber-500/15', val: 'LKR', label: 'BANK SLIPS' },
                { icon: <Eye className="w-4 h-4 text-sky-400" weight="duotone" />, bg: 'bg-sky-500/15', val: '100%', label: 'RLS ISOLATED' },
              ].map((stat) => (
                <motion.div
                  key={stat.label}
                  whileHover={{ y: -3 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                  className="bg-surface/90 backdrop-blur-sm border border-hairline rounded-2xl p-3 shadow-paper"
                >
                  <div className={`w-6 h-6 rounded-lg ${stat.bg} flex items-center justify-center mb-1.5`}>
                    {stat.icon}
                  </div>
                  <p className="stat-numeral text-xl 2xl:text-2xl font-bold text-ink">{stat.val}</p>
                  <p className="text-[10px] font-semibold tracking-wider text-muted mt-0.5">{stat.label}</p>
                </motion.div>
              ))}
            </div>

            {/* CTAs */}
            <div className="hero-reveal flex flex-wrap items-center gap-3 pt-1">
              <MagneticButton>
                <a href="#request-access">
                  <Button
                    size="md"
                    className="!rounded-full !px-6 2xl:!px-7 2xl:!min-h-[50px] shadow-paper-lg"
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                  >
                    Request Teacher Access
                  </Button>
                </a>
              </MagneticButton>
              <Link to="/t/al-chemistry-demo/login">
                <Button size="md" variant="secondary" className="!rounded-full !px-6 2xl:!px-7 2xl:!min-h-[50px]">
                  Try Demo Login
                </Button>
              </Link>
            </div>
          </div>

          {/* Right Column: Interactive Live Classroom Stage */}
          <div className="lg:col-span-6">
            <div ref={parallaxRef} className="transition-transform duration-200 ease-out">
              <div className="rounded-[24px] border border-hairline bg-surface/90 backdrop-blur-xl shadow-paper-lg overflow-hidden">
                {/* Stage Top Bar */}
                <div className="px-4 py-3 border-b border-hairline bg-surface-alt/60 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    <span className="ml-2 text-xs font-mono text-muted hidden sm:inline">
                      devoralms.lk/t/al-chemistry-demo
                    </span>
                  </div>

                  {/* Interactive Mode Switcher */}
                  <div className="inline-flex items-center rounded-full bg-surface border border-hairline p-0.5 text-xs font-semibold">
                    {[
                      { id: 'player', label: 'Locked Player' },
                      { id: 'fees', label: 'Bank Slip' },
                      { id: 'mcq', label: '5-Opt MCQ' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setStageTab(tab.id as 'player' | 'fees' | 'mcq')}
                        className={`px-3 py-1 rounded-full transition-colors ${
                          stageTab === tab.id
                            ? 'bg-tea text-tea-fg'
                            : 'text-muted hover:text-ink'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

              {/* Stage Content (Single-frame stage that fits cleanly on 13" laptops & 24" monitors) */}
                <div className="p-4 sm:p-5 flex flex-col justify-between">
                  <AnimatePresence mode="wait">
                    {stageTab === 'player' && (
                      <motion.div
                        key="player"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.22 }}
                        className="space-y-3"
                      >
                        <div className="relative aspect-video rounded-2xl bg-[#070A12] border border-white/10 overflow-hidden">
                          <HeroStudentsIllustration className="w-full h-full !rounded-none !border-0" />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/45 p-3.5 sm:p-4 flex flex-col justify-between">
                            {/* Drifting student watermark */}
                            <div
                              className="absolute z-20 px-2 py-0.5 rounded text-white/30 text-[10px] font-mono transition-all duration-1000 ease-in-out pointer-events-none"
                              style={{ top: wmPos.top, left: wmPos.left }}
                            >
                              Kavindi P. • ••••2334
                            </div>

                            <div className="flex items-center justify-between text-[11px] font-mono text-white/85">
                              <span>2026 A/L Chemistry • Organic Unit 04</span>
                              <span className="inline-flex items-center gap-1 text-emerald-400">
                                <LockSimple className="w-3.5 h-3.5" weight="fill" /> Protected
                              </span>
                            </div>

                            <div className="flex items-center justify-center">
                              <motion.div
                                animate={{ scale: [1, 1.07, 1] }}
                                transition={{ repeat: Infinity, duration: 2.4, ease: 'easeInOut' }}
                                className="w-14 h-14 rounded-full bg-tea text-tea-fg flex items-center justify-center shadow-lg cursor-pointer"
                              >
                                <Play className="w-6 h-6 ml-0.5" weight="fill" />
                              </motion.div>
                            </div>

                            <div className="space-y-1.5">
                              <div className="h-1.5 rounded-full bg-white/20 overflow-hidden">
                                <motion.div
                                  animate={{ width: ['38%', '68%', '38%'] }}
                                  transition={{ repeat: Infinity, duration: 8, ease: 'easeInOut' }}
                                  className="h-full bg-turmeric rounded-full"
                                />
                              </div>
                              <div className="flex items-center justify-between text-[11px] font-mono text-white/80">
                                <span>24:18 / 38:05</span>
                                <span>-10s • +10s • 1.25x • Fullscreen</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs text-muted">
                          <span>Right-click, share &amp; YouTube links disabled</span>
                          <Badge tone="success">1 Active Session</Badge>
                        </div>
                      </motion.div>
                    )}

                    {stageTab === 'fees' && (
                      <motion.div
                        key="fees"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.22 }}
                        className="space-y-4"
                      >
                        <div className="p-4 rounded-2xl bg-surface-alt/70 border border-hairline space-y-3">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-xs uppercase tracking-wider text-muted font-semibold">
                                December 2026 • Bank Slip
                              </p>
                              <p className="font-display text-lg font-bold mt-0.5">
                                Kavindi Perera — Rs. 3,500
                              </p>
                            </div>
                            <Badge tone={slipApproved ? 'success' : 'warning'}>
                              {slipApproved ? 'Paid & Unlocked' : 'Pending Review'}
                            </Badge>
                          </div>

                          <div className="p-3 rounded-xl bg-surface border border-hairline flex items-center justify-between text-xs">
                            <span className="font-mono text-muted">Commercial Bank • Ref: CDM-88412</span>
                            <span className="text-emerald-400 font-semibold">214 KB compressed</span>
                          </div>

                          <Button
                            size="md"
                            className="w-full !rounded-full"
                            variant={slipApproved ? 'secondary' : 'primary'}
                            leftIcon={<CheckCircle className="w-4 h-4" weight="fill" />}
                            onClick={() => setSlipApproved((v) => !v)}
                          >
                            {slipApproved ? 'Approved! Click to Reset Demo' : 'Approve Slip & Unlock Month'}
                          </Button>
                        </div>
                      </motion.div>
                    )}

                    {stageTab === 'mcq' && (
                      <motion.div
                        key="mcq"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.22 }}
                        className="space-y-3"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-tea">A/L Chemistry • 5-Option MCQ</span>
                          <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                            <Trophy className="w-4 h-4" weight="fill" /> Leaderboard ON
                          </span>
                        </div>
                        <p className="font-medium text-sm">
                          Which orbital has quantum numbers n = 3 and l = 2?
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {['(1) 3s', '(2) 3p', '(3) 3d', '(4) 4s', '(5) 4p'].map((opt, i) => {
                            const picked = selectedMcq === i;
                            const correct = i === 2;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => setSelectedMcq(i)}
                                className={`p-2.5 rounded-xl border text-xs font-semibold text-left transition-all ${
                                  picked
                                    ? correct
                                      ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                                      : 'border-rose-400 bg-rose-500/15 text-rose-300'
                                    : 'border-hairline bg-surface-alt/50 hover:border-tea/60'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {selectedMcq !== null && (
                          <p className="text-xs text-muted">
                            {selectedMcq === 2
                              ? 'Correct! l = 2 corresponds to the d-subshell (3d).'
                              : 'Try option (3) 3d — l = 2 is the d-subshell.'}
                          </p>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Live Feed Ticker Bar (Anchored at bottom of first viewport) */}
        <div className="max-w-[1380px] w-full mx-auto px-4 sm:px-8 pt-6 lg:pt-8">
          <div className="bg-surface/85 backdrop-blur-md border border-hairline rounded-2xl shadow-paper px-3 py-2.5 flex items-center gap-4 overflow-hidden">
            <div className="shrink-0 bg-ink text-paper px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              LIVE FEED
            </div>
            <div className="flex-1 overflow-hidden">
              <div className="flex whitespace-nowrap animate-marquee gap-8 text-xs text-muted">
                {[...LIVE_FEED_ITEMS, ...LIVE_FEED_ITEMS].map((item, idx) => (
                  <span key={idx} className="inline-flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${item.dot}`} />
                    <strong className="text-ink font-semibold">{item.name}</strong>
                    <span>{item.action}</span>
                    <strong className="text-tea font-semibold">{item.target}</strong>
                    <span className="opacity-70">• {item.time}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="features" className="relative z-10 max-w-[1380px] mx-auto px-5 sm:px-8 py-16 sm:py-24 space-y-10">
        <div className="scroll-reveal max-w-2xl space-y-2">
          <Badge tone="accent">How It Works</Badge>
          <h2 className="font-display text-3xl sm:text-4xl font-bold">
            From your portfolio button to a full classroom in 5 minutes.
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              num: '01',
              title: 'Brand Your Classroom',
              desc: 'Get your own /t/<your-name> link with your logo, accent color, bank details, and WhatsApp support.',
              art: <TeacherMentorIllustration className="w-full h-36 mx-auto" />,
            },
            {
              num: '02',
              title: 'Paste Unlisted YouTube Links',
              desc: 'We extract the 11-character ID, keep it hidden server-side, and attach PDF notes & 5-option MCQs.',
              art: <LockedVideoIllustration className="w-full h-36 mx-auto" />,
            },
            {
              num: '03',
              title: 'Approve Slips & Track Progress',
              desc: 'Students upload bank deposit slips from their phone. Approve in one tap to unlock that month.',
              art: <BankSlipIllustration className="w-full h-36 mx-auto" />,
            },
          ].map((step) => (
            <motion.div key={step.num} whileHover={{ y: -4 }} transition={{ duration: 0.2 }}>
              <Card className="scroll-reveal h-full space-y-3 bg-surface/90 backdrop-blur-sm">
                <div className="rounded-xl">{step.art}</div>
                <p className="stat-numeral text-3xl font-bold text-tea/40">{step.num}</p>
                <h3 className="font-display text-xl font-bold">{step.title}</h3>
                <p className="text-sm text-muted leading-relaxed">{step.desc}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Secure Video Architecture */}
      <section id="security" className="relative z-10 max-w-[1380px] mx-auto px-5 sm:px-8 py-12 sm:py-20 grid lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 scroll-reveal space-y-4">
          <Badge tone="success">
            <ShieldCheck className="w-3.5 h-3.5" weight="fill" /> 8-Layer Video Lock
          </Badge>
          <h2 className="font-display text-3xl sm:text-4xl font-bold leading-tight">
            Unlisted YouTube lessons, <span className="marker-highlight">locked inside</span> your classroom.
          </h2>
          <p className="text-base text-muted leading-relaxed">
            Paste any Unlisted YouTube link. We hide the video ID server-side, remove YouTube’s share UI, move a student watermark across the screen, and allow only one active login per student.
          </p>
          <QuizTrophyIllustration className="w-full max-w-sm pt-2" />
        </div>

        <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
          {[
            {
              icon: <LockSimple className="w-5 h-5 text-tea" weight="duotone" />,
              title: 'Zero Video IDs in Client Lists',
              desc: 'Video IDs live in an isolated table with no client RLS access — delivered only after auth, enrollment, and fee checks.',
            },
            {
              icon: <ShieldCheck className="w-5 h-5 text-tea" weight="duotone" />,
              title: 'Click-Shield & Custom Controls',
              desc: 'A transparent overlay blocks YouTube’s share, title, and logo links while giving students fast ±10s and 0.5x–2x controls.',
            },
            {
              icon: <Receipt className="w-5 h-5 text-amber-400" weight="duotone" />,
              title: 'Moving Student Watermark',
              desc: 'Every student sees their name and last 4 phone digits drifting across the video — even in fullscreen.',
            },
            {
              icon: <DeviceMobile className="w-5 h-5 text-tea" weight="duotone" />,
              title: 'One Active Device per Account',
              desc: 'Signing in on a second phone ends the older session automatically, stopping password sharing.',
            },
          ].map((f) => (
            <motion.div key={f.title} whileHover={{ y: -3 }} transition={{ duration: 0.2 }}>
              <Card className="scroll-reveal h-full space-y-2.5 bg-surface/90 backdrop-blur-sm">
                {f.icon}
                <h3 className="font-display text-lg font-bold">{f.title}</h3>
                <p className="text-sm text-muted leading-relaxed">{f.desc}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="relative z-10 bg-surface/75 backdrop-blur-md border-y border-hairline py-16 sm:py-20">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 space-y-10">
          <div className="scroll-reveal max-w-xl space-y-2">
            <Badge>Placeholder Pricing</Badge>
            <h2 className="font-display text-3xl sm:text-4xl font-bold">Simple, transparent LKR plans</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                name: 'Starter Tutor',
                price: 'Rs. 4,500',
                note: 'Up to 150 active students • 1 teacher admin • Unlisted YouTube lock',
              },
              {
                name: 'Mass Class',
                price: 'Rs. 12,000',
                note: 'Up to 1,000 active students • Bank slip approvals • MCQ leaderboards • Priority WhatsApp',
                featured: true,
              },
              {
                name: 'Academy',
                price: 'Custom LKR',
                note: 'Unlimited students • Custom subdomain • PayHere & Bunny Stream DRM ready',
              },
            ].map((plan) => (
              <Card
                key={plan.name}
                className={plan.featured ? 'border-tea ring-2 ring-tea/25 space-y-4' : 'space-y-4'}
              >
                <p className="text-sm font-bold text-tea">{plan.name}</p>
                <p className="stat-numeral text-4xl font-bold">
                  {plan.price}
                  {plan.price.startsWith('Rs') && (
                    <span className="text-sm font-sans font-normal text-muted"> / mo</span>
                  )}
                </p>
                <p className="text-sm text-muted leading-relaxed">{plan.note}</p>
                <a href="#request-access" className="block pt-2">
                  <Button
                    variant={plan.featured ? 'primary' : 'secondary'}
                    className="w-full !rounded-full"
                  >
                    Request Access
                  </Button>
                </a>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ + Request Access */}
      <section id="faq" className="relative z-10 max-w-[1380px] mx-auto px-5 sm:px-8 py-16 sm:py-20 grid lg:grid-cols-12 gap-12">
        <div className="lg:col-span-6 space-y-4">
          <h2 className="font-display text-3xl font-bold">Frequently Asked Questions</h2>
          <div className="divide-y divide-hairline border border-hairline bg-surface/90 backdrop-blur-sm rounded-2xl px-5">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-3.5">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-3 text-left font-semibold text-base min-h-[44px]"
                  >
                    <span>{item.q}</span>
                    <CaretDown
                      className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {isOpen && (
                    <motion.p
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="text-sm text-muted pt-2 leading-relaxed"
                    >
                      {item.a}
                    </motion.p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div id="request-access" className="lg:col-span-6">
          <Card padding="lg" elevated className="bg-surface/95 backdrop-blur-md">
            <h2 className="font-display text-2xl font-bold">Bring your classes online in 5 minutes</h2>
            <p className="text-sm text-muted mt-1 mb-5">
              Tell us what you teach and we will set up your branded classroom.
            </p>

            {submitted ? (
              <div className="p-5 rounded-card bg-tea/10 border border-tea/30 text-sm space-y-2">
                <p className="font-semibold text-tea">Request received! We will reach out on WhatsApp shortly.</p>
              </div>
            ) : (
              <form onSubmit={handleRequestSubmit} className="space-y-3.5">
                <Input
                  label="Teacher / Academy Name"
                  value={reqForm.full_name}
                  onChange={(e) => setReqForm((f) => ({ ...f, full_name: e.target.value }))}
                  required
                />
                <div className="grid sm:grid-cols-2 gap-3">
                  <Input
                    type="email"
                    label="Email"
                    value={reqForm.email}
                    onChange={(e) => setReqForm((f) => ({ ...f, email: e.target.value }))}
                    required
                  />
                  <Input
                    label="WhatsApp Number"
                    placeholder="0771234567"
                    value={reqForm.whatsapp}
                    onChange={(e) => setReqForm((f) => ({ ...f, whatsapp: e.target.value }))}
                    required
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <Input
                    label="Subjects Taught"
                    placeholder="A/L Chemistry, O/L Maths"
                    value={reqForm.subjects}
                    onChange={(e) => setReqForm((f) => ({ ...f, subjects: e.target.value }))}
                  />
                  <Input
                    label="Approx. Students"
                    placeholder="e.g. 200"
                    value={reqForm.student_count_estimate}
                    onChange={(e) =>
                      setReqForm((f) => ({ ...f, student_count_estimate: e.target.value }))
                    }
                  />
                </div>
                <Textarea
                  label="Notes (optional)"
                  value={reqForm.message}
                  onChange={(e) => setReqForm((f) => ({ ...f, message: e.target.value }))}
                />
                <Button type="submit" size="lg" loading={submitting} className="w-full !rounded-full">
                  Submit Request
                </Button>
              </form>
            )}
          </Card>
        </div>
      </section>

      <footer className="relative z-10 border-t border-hairline bg-surface/85 backdrop-blur-md py-8 px-5 sm:px-8">
        <div className="max-w-[1380px] mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-muted">
          <div className="flex items-center gap-2">
            <LotusMark className="w-4 h-4 text-tea" />
            <span>{BRAND.name} • Built for Sri Lankan Educators</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/login" className="hover:text-ink font-medium">
              Platform Login
            </Link>
            <a
              href={`https://wa.me/${BRAND.supportWhatsApp}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-ink font-medium"
            >
              <WhatsappLogo className="w-4 h-4 text-emerald-400" weight="fill" /> WhatsApp Support
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
