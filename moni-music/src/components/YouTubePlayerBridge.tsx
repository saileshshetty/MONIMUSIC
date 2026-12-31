import { useEffect, useRef } from 'react';

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement | string,
        opts: {
          height?: string | number;
          width?: string | number;
          videoId?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (ev: { target: YTPlayer }) => void;
            onStateChange?: (ev: { data: number; target: YTPlayer }) => void;
            onError?: () => void;
          };
        }
      ) => YTPlayer;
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

interface YTPlayer {
  loadVideoById: (
    opts: string | { videoId: string; startSeconds?: number; suggestedQuality?: string },
    startSeconds?: number
  ) => void;
  cueVideoById: (
    opts: string | { videoId: string; startSeconds?: number; suggestedQuality?: string },
    startSeconds?: number
  ) => void;
  loadPlaylist?: (opts: {
    listType: 'search' | 'playlist';
    list: string;
    index?: number;
    startSeconds?: number;
    suggestedQuality?: string;
  }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  nextVideo?: () => void;
  previousVideo?: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  setVolume: (vol0to100: number) => void;
  setPlaybackQuality: (suggestedQuality: string) => void;
  getAvailableQualityLevels?: () => string[];
  getVideoData?: () => { video_id?: string; title?: string; author?: string };
  getCurrentTime: () => number;
  getDuration: () => number;
  destroy: () => void;
}

function requestHighestQuality(player: YTPlayer | null) {
  if (!player) return;
  try {
    player.setPlaybackQuality('highres');
    player.setPlaybackQuality('hd1080');
  } catch {
    try {
      player.setPlaybackQuality('hd1080');
    } catch {
      // ignore
    }
  }
}

interface YouTubePlayerBridgeProps {
  videoId: string | null;
  searchQuery?: string | null;
  isPlaying: boolean;
  volume: number; // 0..1 effective volume (already includes mute + sleep fade)
  seekRequest: { time: number; seq: number } | null;
  onTimeUpdate: (currentTime: number, duration: number) => void;
  onVideoMeta?: (meta: { videoId: string; title: string; author: string }) => void;
  onEnded: () => void;
  onError?: () => void;
}

let apiLoadPromise: Promise<void> | null = null;

function ensureYouTubeApiLoaded(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (apiLoadPromise) return apiLoadPromise;

  apiLoadPromise = new Promise<void>((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prev) prev();
      resolve();
    };
    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    }
  });
  return apiLoadPromise;
}

export function YouTubePlayerBridge({
  videoId,
  searchQuery = null,
  isPlaying,
  volume,
  seekRequest,
  onTimeUpdate,
  onVideoMeta,
  onEnded,
  onError,
}: YouTubePlayerBridgeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const readyRef = useRef(false);
  const loadedSourceRef = useRef<string | null>(null);
  const lastMetaIdRef = useRef<string>('');
  const callbacksRef = useRef({ onTimeUpdate, onVideoMeta, onEnded, onError });
  callbacksRef.current = { onTimeUpdate, onVideoMeta, onEnded, onError };

  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  const activeSourceKey = videoId ? `vid:${videoId}` : searchQuery ? `search:${searchQuery}` : null;

  const emitVideoMeta = (player: YTPlayer | null) => {
    if (!player?.getVideoData) return;
    try {
      const data = player.getVideoData();
      if (data?.video_id && data.title && data.video_id !== lastMetaIdRef.current) {
        lastMetaIdRef.current = data.video_id;
        callbacksRef.current.onVideoMeta?.({
          videoId: data.video_id,
          title: data.title,
          author: data.author || 'YouTube Music',
        });
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!activeSourceKey) {
      if (playerRef.current && readyRef.current) {
        try {
          playerRef.current.pauseVideo();
        } catch {
          // ignore
        }
      }
      loadedSourceRef.current = null;
      return;
    }

    let cancelled = false;
    void ensureYouTubeApiLoaded().then(() => {
      if (cancelled || !containerRef.current || !window.YT?.Player) return;

      const applySourceToPlayer = (player: YTPlayer) => {
        loadedSourceRef.current = activeSourceKey;
        lastMetaIdRef.current = '';
        if (videoId) {
          let currentPlayingId = '';
          try {
            currentPlayingId = player.getVideoData?.()?.video_id || '';
          } catch {
            currentPlayingId = '';
          }
          if (currentPlayingId === videoId) {
            requestHighestQuality(player);
            if (isPlayingRef.current) {
              player.playVideo();
            }
            return;
          }
          if (isPlayingRef.current) {
            player.loadVideoById({
              videoId,
              startSeconds: 0,
              suggestedQuality: 'hd1080',
            });
          } else {
            player.cueVideoById({
              videoId,
              startSeconds: 0,
              suggestedQuality: 'hd1080',
            });
          }
        } else if (searchQuery && player.loadPlaylist) {
          // Zero-quota official YouTube IFrame direct search player fallback!
          player.loadPlaylist({
            listType: 'search',
            list: searchQuery,
            index: 0,
            suggestedQuality: 'hd1080',
          });
          if (isPlayingRef.current) {
            player.playVideo();
          }
        }
        requestHighestQuality(player);
      };

      if (!playerRef.current) {
        const mountNode = document.createElement('div');
        containerRef.current.innerHTML = '';
        containerRef.current.appendChild(mountNode);

        playerRef.current = new window.YT.Player(mountNode, {
          height: '1',
          width: '1',
          ...(videoId ? { videoId } : {}),
          playerVars: {
            autoplay: isPlayingRef.current ? 1 : 0,
            controls: 0,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            vq: 'hd1080',
            ...(!videoId && searchQuery ? { listType: 'search', list: searchQuery } : {}),
          },
          events: {
            onReady: (ev) => {
              readyRef.current = true;
              loadedSourceRef.current = activeSourceKey;
              requestHighestQuality(ev.target);
              ev.target.setVolume(Math.round(Math.max(0, Math.min(1, volumeRef.current)) * 100));
              if (!videoId && searchQuery && ev.target.loadPlaylist) {
                ev.target.loadPlaylist({
                  listType: 'search',
                  list: searchQuery,
                  index: 0,
                  suggestedQuality: 'hd1080',
                });
              }
              if (isPlayingRef.current) {
                ev.target.playVideo();
              } else {
                ev.target.pauseVideo();
              }
            },
            onStateChange: (ev) => {
              if (!window.YT) return;
              if (
                ev.data === window.YT.PlayerState.PLAYING ||
                ev.data === window.YT.PlayerState.BUFFERING
              ) {
                requestHighestQuality(ev.target);
                emitVideoMeta(ev.target);
                try {
                  const cur = ev.target.getCurrentTime() || 0;
                  const dur = ev.target.getDuration() || 0;
                  if (Number.isFinite(cur)) {
                    callbacksRef.current.onTimeUpdate(cur, Number.isFinite(dur) ? dur : 0);
                  }
                } catch {
                  // ignore
                }
              }
              if (ev.data === window.YT.PlayerState.ENDED) {
                callbacksRef.current.onEnded();
              }
            },
            onError: () => {
              callbacksRef.current.onError?.();
            },
          },
        });
      } else if (readyRef.current && loadedSourceRef.current !== activeSourceKey) {
        applySourceToPlayer(playerRef.current);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activeSourceKey, videoId, searchQuery]);

  useEffect(() => {
    if (!activeSourceKey || !playerRef.current || !readyRef.current) return;
    try {
      if (isPlaying) {
        requestHighestQuality(playerRef.current);
        playerRef.current.playVideo();
      } else {
        playerRef.current.pauseVideo();
      }
    } catch {
      // ignore
    }
  }, [activeSourceKey, isPlaying]);

  useEffect(() => {
    if (!playerRef.current || !readyRef.current) return;
    try {
      playerRef.current.setVolume(Math.round(Math.max(0, Math.min(1, volume)) * 100));
    } catch {
      // ignore
    }
  }, [volume]);

  useEffect(() => {
    if (!activeSourceKey || !seekRequest || !playerRef.current || !readyRef.current) return;
    try {
      playerRef.current.seekTo(seekRequest.time, true);
    } catch {
      // ignore
    }
  }, [activeSourceKey, seekRequest]);

  useEffect(() => {
    if (!activeSourceKey || !isPlaying) return;
    const id = window.setInterval(() => {
      if (!playerRef.current || !readyRef.current) return;
      try {
        const cur = playerRef.current.getCurrentTime();
        const dur = playerRef.current.getDuration();
        if (Number.isFinite(cur) && cur >= 0) {
          callbacksRef.current.onTimeUpdate(cur, Number.isFinite(dur) && dur > 0 ? dur : 0);
        }
        emitVideoMeta(playerRef.current);
      } catch {
        // ignore
      }
    }, 200);
    return () => clearInterval(id);
  }, [activeSourceKey, isPlaying]);

  useEffect(() => {
    return () => {
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
        readyRef.current = false;
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed -left-[9999px] -top-[9999px] w-px h-px overflow-hidden pointer-events-none opacity-0"
    />
  );
}
