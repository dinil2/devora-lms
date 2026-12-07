import { useEffect, useId, useRef } from 'react';
import type { VideoProviderController, VideoProviderProps } from './VideoProvider';

declare global {
  interface Window {
    YT?: {
      Player: new (
        elementId: string,
        config: {
          host?: string;
          videoId: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (e: { target: YTPlayerInstance }) => void;
            onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
            onError?: (e: { data: number }) => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayerInstance {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(vol: number): void;
  mute(): void;
  unMute(): void;
  setPlaybackRate(rate: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  destroy(): void;
}

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeIframeApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    document.head.appendChild(script);
  });

  return ytApiPromise;
}

/**
 * YouTube adapter implementing VideoProviderProps.
 * Uses youtube-nocookie.com with controls=0, disablekb=1, modestbranding=1, rel=0,
 * iv_load_policy=3, playsinline=1, and strict origin.
 */
export function YouTubeVideoProvider({
  externalVideoId,
  startSeconds = 0,
  callbacks,
}: VideoProviderProps) {
  const reactId = useId().replace(/:/g, '');
  const containerId = `yt-player-${reactId}`;
  const cbRef = useRef(callbacks);
  cbRef.current = callbacks;

  useEffect(() => {
    let active = true;
    let instance: YTPlayerInstance | null = null;

    loadYouTubeIframeApi().then(() => {
      if (!active || !window.YT?.Player) return;

      instance = new window.YT.Player(containerId, {
        host: 'https://www.youtube-nocookie.com',
        videoId: externalVideoId,
        playerVars: {
          controls: 0,
          disablekb: 1,
          modestbranding: 1,
          rel: 0,
          iv_load_policy: 3,
          playsinline: 1,
          fs: 0,
          showinfo: 0,
          cc_load_policy: 0,
          origin: window.location.origin,
          start: Math.floor(startSeconds),
        },
        events: {
          onReady: (event) => {
            if (!active) return;
            const yt = event.target;
            const controller: VideoProviderController = {
              play: () => yt.playVideo(),
              pause: () => yt.pauseVideo(),
              seekTo: (s) => yt.seekTo(Math.max(0, s), true),
              setVolume: (v) => yt.setVolume(Math.max(0, Math.min(100, v))),
              setMuted: (m) => (m ? yt.mute() : yt.unMute()),
              setPlaybackRate: (r) => yt.setPlaybackRate(r),
              getCurrentTime: () => yt.getCurrentTime?.() ?? 0,
              getDuration: () => yt.getDuration?.() ?? 0,
              destroy: () => yt.destroy(),
            };
            cbRef.current.onReady(controller, yt.getDuration?.() ?? 0);
          },
          onStateChange: (event) => {
            if (!active || !window.YT) return;
            const st = window.YT.PlayerState;
            if (event.data === st.PLAYING) cbRef.current.onStateChange('playing');
            else if (event.data === st.PAUSED) cbRef.current.onStateChange('paused');
            else if (event.data === st.BUFFERING) cbRef.current.onStateChange('buffering');
            else if (event.data === st.ENDED) cbRef.current.onStateChange('ended');
          },
          onError: () => {
            if (!active) return;
            cbRef.current.onError(
              'This video could not be played. Ensure the teacher uploaded it as Unlisted (not Private).'
            );
          },
        },
      });
    });

    return () => {
      active = false;
      try {
        instance?.destroy();
      } catch {
        // Ignore teardown errors
      }
    };
  }, [containerId, externalVideoId, startSeconds]);

  return (
    <div className="w-full h-full pointer-events-none select-none overflow-hidden">
      {/* Slight scale crops YouTube's top title bar / bottom corner logo chrome */}
      <div
        id={containerId}
        className="w-full h-[116%] -mt-[4%] pointer-events-none"
      />
    </div>
  );
}
