import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Play,
  Pause,
  ArrowCounterClockwise,
  ArrowClockwise,
  SpeakerHigh,
  SpeakerSlash,
  CornersOut,
  CornersIn,
  LockSimple,
  CircleNotch,
} from '@phosphor-icons/react';
import { supabase } from '@/shared/lib/supabase';
import { getActiveSessionToken } from '@/features/auth/AuthContext';
import type { VideoPlaybackDescriptor, VideoProviderController } from './VideoProvider';
import { YouTubeVideoProvider } from './YouTubeVideoProvider';
import { MovingWatermark } from './MovingWatermark';
import { Button } from '@/shared/ui/Button';

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export interface SecureLessonPlayerProps {
  lessonId: string;
  onProgress?: (watchedSeconds: number, percent: number) => void;
  onFeeLocked?: (billingMonth: string) => void;
}

export function SecureLessonPlayer({
  lessonId,
  onProgress,
  onFeeLocked,
}: SecureLessonPlayerProps) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<VideoProviderController | null>(null);

  const [descriptor, setDescriptor] = useState<VideoPlaybackDescriptor | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; code?: string; billingMonth?: string } | null>(
    null
  );

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(100);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pausedByBlur, setPausedByBlur] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const idleTimerRef = useRef<number | null>(null);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (idleTimerRef.current) {
      window.clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 2500);
  }, []);

  useEffect(() => {
    if (!isPlaying) {
      setControlsVisible(true);
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    } else {
      revealControls();
    }
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    };
  }, [isPlaying, revealControls]);

  // Layer 1: Fetch video ID ONLY via server-gated Edge Function
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setDescriptor(null);

    supabase.functions
      .invoke('get-lesson-playback', {
        body: { lessonId, sessionToken: getActiveSessionToken() },
      })
      .then(({ data, error: fnErr }) => {
        if (!active) return;
        if (fnErr || data?.error) {
          const msg = data?.error ?? fnErr?.message ?? 'Unable to load lesson video.';
          setError({ message: msg, code: data?.code, billingMonth: data?.billingMonth });
          if (data?.code === 'FEE_LOCKED' && data?.billingMonth) {
            onFeeLocked?.(data.billingMonth);
          }
          setLoading(false);
          return;
        }
        setDescriptor(data as VideoPlaybackDescriptor);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [lessonId, onFeeLocked]);

  // Layer 7: Pause video when tab goes to background (configurable by teacher)
  useEffect(() => {
    if (!descriptor?.pauseOnTabBlur) return;
    const handleVisibility = () => {
      if (document.hidden && controllerRef.current) {
        controllerRef.current.pause();
        setIsPlaying(false);
        setPausedByBlur(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [descriptor?.pauseOnTabBlur]);

  // Poll current time & report progress every 15 seconds
  const lastReportRef = useRef(0);
  useEffect(() => {
    const id = window.setInterval(() => {
      const ctrl = controllerRef.current;
      if (!ctrl) return;
      const cur = ctrl.getCurrentTime();
      const dur = ctrl.getDuration();
      setCurrentTime(cur);
      if (dur > 0) setDuration(dur);

      if (isPlaying && dur > 0 && Date.now() - lastReportRef.current > 15_000) {
        lastReportRef.current = Date.now();
        onProgress?.(Math.floor(cur), Math.min(100, Math.round((cur / dur) * 100)));
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [isPlaying, onProgress]);

  // Track fullscreen changes on OUR container (never the iframe)
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const togglePlay = useCallback(() => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    setPausedByBlur(false);
    if (isPlaying) {
      ctrl.pause();
      if (duration > 0) {
        onProgress?.(Math.floor(currentTime), Math.min(100, Math.round((currentTime / duration) * 100)));
      }
    } else {
      ctrl.play();
    }
  }, [isPlaying, currentTime, duration, onProgress]);

  const seekBy = (delta: number) => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    const next = Math.max(0, Math.min(duration || 99999, currentTime + delta));
    ctrl.seekTo(next);
    setCurrentTime(next);
  };

  const toggleMute = () => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    const next = !muted;
    ctrl.setMuted(next);
    setMuted(next);
  };

  const cycleSpeed = () => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    const nextIdx = (SPEEDS.indexOf(speed) + 1) % SPEEDS.length;
    const nextSpeed = SPEEDS[nextIdx];
    ctrl.setPlaybackRate(nextSpeed);
    setSpeed(nextSpeed);
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // iOS Safari fallback gracefully ignored
    }
  };

  if (loading) {
    return (
      <div className="aspect-video w-full rounded-card bg-[#12110E] text-[#F1EBDD] flex flex-col items-center justify-center gap-3 border border-hairline">
        <CircleNotch className="w-8 h-8 animate-spin text-turmeric" />
        <p className="text-sm text-[#A39A8A]">{t('player.loadingVideo')}</p>
      </div>
    );
  }

  if (error || !descriptor) {
    return (
      <div className="aspect-video w-full rounded-card bg-surface border border-hairline flex flex-col items-center justify-center text-center p-6 gap-3">
        <LockSimple className="w-10 h-10 text-terracotta" weight="duotone" />
        <p className="font-display text-lg font-semibold">
          {error?.code === 'FEE_LOCKED' ? t('fees.lockedMonthNotice') : error?.message}
        </p>
        {error?.code === 'FEE_LOCKED' && (
          <p className="text-xs text-muted">
            Upload your bank deposit slip under Monthly Fees to unlock {error.billingMonth}.
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`player-shield relative w-full aspect-video rounded-card overflow-hidden bg-[#0E0D0B] border border-hairline shadow-paper-lg group ${
        isPlaying && !controlsVisible ? 'cursor-none' : ''
      }`}
      onMouseMove={revealControls}
      onTouchStart={revealControls}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      draggable={false}
    >
      {/* Layer 2 & 8: Swappable VideoProvider (YouTube nocookie adapter) */}
      {descriptor.provider === 'youtube' && (
        <YouTubeVideoProvider
          externalVideoId={descriptor.externalVideoId}
          startSeconds={descriptor.resumeAtSeconds}
          callbacks={{
            onReady: (ctrl, dur) => {
              controllerRef.current = ctrl;
              if (dur > 0) setDuration(dur);
            },
            onStateChange: (state) => {
              setIsPlaying(state === 'playing');
              setIsBuffering(state === 'buffering');
              if (state === 'ended' && duration > 0) {
                onProgress?.(Math.floor(duration), 100);
              }
            },
            onError: (msg) => setError({ message: msg }),
          }}
        />
      )}

      {/* Layer 3: Full-bleed transparent click-shield above iframe */}
      <div
        className="absolute inset-0 z-10 cursor-pointer"
        onClick={() => {
          revealControls();
          togglePlay();
        }}
        onContextMenu={(e) => e.preventDefault()}
        onDoubleClick={() => void toggleFullscreen()}
        aria-label={isPlaying ? t('player.pause') : t('player.play')}
      />

      {/* Layer 5: Moving student watermark (stays visible in container fullscreen) */}
      <MovingWatermark text={descriptor.watermarkText} />

      {/* Center Play / Buffering Indicator */}
      {(!isPlaying || isBuffering) && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/35">
          {isBuffering ? (
            <CircleNotch className="w-12 h-12 text-white animate-spin" />
          ) : (
            <div className="w-16 h-16 rounded-full bg-tea text-[#FFFBF2] flex items-center justify-center shadow-lg">
              <Play className="w-8 h-8 ml-1" weight="fill" />
            </div>
          )}
          {pausedByBlur && (
            <p className="mt-3 px-3 py-1 rounded bg-black/70 text-white text-xs">
              {t('player.pausedOnBlur')}
            </p>
          )}
        </div>
      )}

      {/* Layer 3: Custom Controls Bar (Auto-hides after 2.5s of inactivity while playing) */}
      <div
        className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/90 via-black/65 to-transparent px-3 pt-6 pb-2.5 text-white space-y-2 transition-opacity duration-300 ${
          !isPlaying || controlsVisible
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none'
        }`}
        onClick={(e) => {
          e.stopPropagation();
          revealControls();
        }}
      >
        {/* Seek bar */}
        <div className="flex items-center gap-2.5">
          <span className="text-[11px] font-mono tabular-nums w-10 text-right">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(1, Math.floor(duration))}
            value={Math.floor(currentTime)}
            onChange={(e) => {
              const val = Number(e.target.value);
              controllerRef.current?.seekTo(val);
              setCurrentTime(val);
            }}
            aria-label="Seek video"
            className="flex-1 h-1.5 accent-turmeric cursor-pointer"
          />
          <span className="text-[11px] font-mono tabular-nums w-10">
            {formatTime(duration)}
          </span>
        </div>

        {/* Action row */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? t('player.pause') : t('player.play')}
              className="touch-target inline-flex items-center justify-center rounded hover:bg-white/15"
            >
              {isPlaying ? <Pause className="w-5 h-5" weight="fill" /> : <Play className="w-5 h-5" weight="fill" />}
            </button>
            <button
              type="button"
              onClick={() => seekBy(-10)}
              aria-label={t('player.back10')}
              className="touch-target inline-flex items-center justify-center rounded hover:bg-white/15 text-xs font-mono"
            >
              <ArrowCounterClockwise className="w-4 h-4 mr-0.5" />
              10
            </button>
            <button
              type="button"
              onClick={() => seekBy(10)}
              aria-label={t('player.forward10')}
              className="touch-target inline-flex items-center justify-center rounded hover:bg-white/15 text-xs font-mono"
            >
              10
              <ArrowClockwise className="w-4 h-4 ml-0.5" />
            </button>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? t('player.unmute') : t('player.mute')}
              className="touch-target inline-flex items-center justify-center rounded hover:bg-white/15"
            >
              {muted || volume === 0 ? (
                <SpeakerSlash className="w-5 h-5" />
              ) : (
                <SpeakerHigh className="w-5 h-5" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={muted ? 0 : volume}
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolume(v);
                setMuted(v === 0);
                controllerRef.current?.setMuted(v === 0);
                controllerRef.current?.setVolume(v);
              }}
              aria-label="Volume"
              className="hidden sm:block w-20 h-1 accent-turmeric cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="ghost"
              onClick={cycleSpeed}
              className="!text-white hover:!bg-white/15 !min-h-[36px] !px-2.5 text-xs font-mono"
            >
              {speed}x
            </Button>
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label={isFullscreen ? t('player.exitFullscreen') : t('player.fullscreen')}
              className="touch-target inline-flex items-center justify-center rounded hover:bg-white/15"
            >
              {isFullscreen ? <CornersIn className="w-5 h-5" /> : <CornersOut className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
