import type { VideoProviderType } from '@/shared/lib/database.types';

export interface VideoPlaybackDescriptor {
  provider: VideoProviderType;
  externalVideoId: string;
  resumeAtSeconds: number;
  watermarkText: string;
  pauseOnTabBlur: boolean;
}

export interface VideoProviderController {
  play(): void;
  pause(): void;
  seekTo(seconds: number): void;
  setVolume(volume: number): void; // 0..100
  setMuted(muted: boolean): void;
  setPlaybackRate(rate: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  destroy(): void;
}

export interface VideoProviderCallbacks {
  onReady: (controller: VideoProviderController, duration: number) => void;
  onStateChange: (state: 'playing' | 'paused' | 'buffering' | 'ended') => void;
  onError: (message: string) => void;
}

export interface VideoProviderProps {
  externalVideoId: string;
  startSeconds?: number;
  callbacks: VideoProviderCallbacks;
}
