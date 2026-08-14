"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { extractYouTubeId } from "@/lib/youtube";

export type PendantMusicValue = { source: "UPLOAD" | "YOUTUBE"; url: string } | null | undefined;

// ── YouTube IFrame API (loaded once, lazily) ─────────────────────────
interface YTPlayerInstance {
  mute(): void;
  unMute(): void;
  playVideo(): void;
  destroy(): void;
}
interface YTPlayerOptions {
  videoId: string;
  playerVars?: Record<string, number | string>;
  events?: {
    onReady?: (event: { target: YTPlayerInstance }) => void;
    onError?: (event: { data: number }) => void;
  };
}
interface YTNamespace {
  Player: new (el: HTMLElement, opts: YTPlayerOptions) => YTPlayerInstance;
}
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<void> | null = null;
function loadYouTubeApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(script);
  });
  return ytApiPromise;
}

// Positioned off-screen at full embed size rather than shrunk to ~0px —
// some players throttle or refuse to play at near-zero dimensions.
const HIDDEN_PLAYER_STYLE = {
  position: "fixed" as const,
  width: 220,
  height: 124,
  left: -9999,
  top: -9999,
  pointerEvents: "none" as const,
  overflow: "hidden" as const,
};

const YT_ERROR_MESSAGES: Record<number, string> = {
  2: "invalid video ID",
  5: "HTML5 player error",
  100: "video not found or private",
  101: "embedding disabled by the video owner",
  150: "embedding disabled by the video owner",
};

function UploadPlayer({ url, muted, started }: { url: string; muted: boolean; started: boolean }) {
  const ref = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !started) return;
    el.muted = muted;
    el.play().catch(() => {});
  }, [muted, started]);

  return <audio ref={ref} src={url} loop muted playsInline preload="auto" style={{ display: "none" }} />;
}

function YouTubePlayer({ videoId, muted, started }: { videoId: string; muted: boolean; started: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadYouTubeApi().then(() => {
      if (cancelled || !containerRef.current || !window.YT) return;
      playerRef.current = new window.YT.Player(containerRef.current, {
        videoId,
        playerVars: {
          mute: 1,
          autoplay: started ? 1 : 0,
          loop: 1,
          playlist: videoId,
          controls: 0,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
        },
        events: {
          onReady: () => setReady(true),
          onError: (e) => {
            console.warn(
              `[MusicPlayer] YouTube video ${videoId} failed to play: ${YT_ERROR_MESSAGES[e.data] || `error code ${e.data}`}`
            );
          },
        },
      });
    });
    return () => {
      cancelled = true;
      playerRef.current?.destroy();
      playerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId]);

  useEffect(() => {
    if (!ready || !started || !playerRef.current) return;
    if (muted) playerRef.current.mute();
    else playerRef.current.unMute();
    playerRef.current.playVideo();
  }, [muted, started, ready]);

  return <div ref={containerRef} style={HIDDEN_PLAYER_STYLE} />;
}

export default function MusicPlayer({ music, autoPlay }: { music: PendantMusicValue; autoPlay: boolean }) {
  const [muted, setMuted] = useState(true);
  const [started, setStarted] = useState(autoPlay);

  const videoId = music?.source === "YOUTUBE" ? extractYouTubeId(music.url) : null;
  if (!music || (music.source === "YOUTUBE" && !videoId)) return null;

  return (
    <>
      {music.source === "UPLOAD" && <UploadPlayer url={music.url} muted={muted} started={started} />}
      {music.source === "YOUTUBE" && videoId && <YouTubePlayer videoId={videoId} muted={muted} started={started} />}
      <button
        type="button"
        onClick={() => {
          setStarted(true);
          setMuted((m) => !m);
        }}
        aria-label={muted ? "Unmute music" : "Mute music"}
        style={{
          position: "fixed",
          right: "max(16px, env(safe-area-inset-right))",
          bottom: "max(16px, env(safe-area-inset-bottom))",
          zIndex: 50,
          width: 40,
          height: 40,
          borderRadius: "50%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "rgba(0,0,0,0.45)",
          border: "1px solid rgba(255,255,255,0.25)",
          backdropFilter: "blur(6px)",
          color: "#fff",
          cursor: "pointer",
        }}
      >
        {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>
    </>
  );
}
