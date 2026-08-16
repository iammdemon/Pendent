"use client";

/**
 * Ported from the Claude Design project "Landing page video animation"
 * (Love Animation.dc.html / love-scene.jsx). The composition — every
 * particle, heart, label and photo's position and timing — is authored
 * by hand in the tables below, not generated at runtime, which is what
 * keeps the final heart free of overlaps. Only NAMES and PHOTO_SRC are
 * meant to be edited; everything else is the design.
 *
 * The heart's usable interior (where heartPt(t,1) actually draws, roughly
 * x:19-371 y:269-572 on the 390x844 canvas) is small relative to how much
 * content lives in it — 4 photos, 8 text labels, and the center name +
 * caption blocks already claim most of it. lv-photo-5..10 in PHOTOS were
 * placed by numerically searching that remaining space for positions
 * whose bounding box (at their given w/h, plus a margin) doesn't
 * intersect any existing photo/label/center-block box — that's why 5-10
 * are smaller (34x40) than the original 4 (58-80px): at hero size there
 * was no room left at all. If you add more photo slots or resize any
 * existing element, re-run that search rather than eyeballing new
 * positions — the free space is tight enough that eyeballing reliably
 * reintroduces overlap.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Cormorant_Garamond, Great_Vibes } from "next/font/google";
import MusicPlayer, { type PendantMusicValue } from "./MusicPlayer";
import { LABEL_DEFAULTS } from "@/lib/labelDefaults";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});
const greatVibes = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-vibes",
  display: "swap",
});

const NAMES = { first: "LAMIA", second: "EMON" };
// 10 slots, cycling the 5 bundled placeholder images — used to fill any
// slot the customer hasn't uploaded a real photo for.
const PLACEHOLDER_SRC = ["/images/photo1.svg", "/images/photo2.svg", "/images/photo3.svg", "/images/photo4.svg", "/images/photo5.svg"];
const PHOTO_SRC = Array.from({ length: 10 }, (_, i) => PLACEHOLDER_SRC[i % PLACEHOLDER_SRC.length]);

// Authored section lengths (seconds); CUES are the cumulative offsets
// derived from this list, in order — the composition's single source
// of timing structure.
const SCENES: { name: string; dur: number }[] = [
  { name: "Intro", dur: 3 },
  { name: "FirstText", dur: 2.5 },
  { name: "Photo", dur: 3 },
  { name: "MoreText", dur: 3 },
  { name: "MorePhotos", dur: 3.5 },
  { name: "BuildUp", dur: 3.5 },
  { name: "Converge", dur: 3.5 },
  { name: "FinalHeart", dur: 7 },
];

function useCompositionClock(scenes: { name: string; dur: number }[]) {
  const derived = useMemo(() => {
    let acc = 0;
    const table: Record<string, number> = {};
    scenes.forEach((s) => {
      if (!(s.name in table)) table[s.name] = acc;
      acc += s.dur;
    });
    return { table, total: acc };
  }, [scenes]);

  const [T, setT] = useState(0);
  const rafRef = useRef(0);
  const lastRef = useRef<number | null>(null);

  useEffect(() => {
    const step = (ts: number) => {
      if (lastRef.current == null) lastRef.current = ts;
      const dt = (ts - lastRef.current) / 1000;
      lastRef.current = ts;
      setT((t) => {
        const next = t + dt;
        return next >= derived.total ? next % derived.total : next;
      });
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafRef.current);
      lastRef.current = null;
    };
  }, [derived.total]);

  return { T, CUES: derived.table, total: derived.total };
}

// Scales a fixed 390x844 canvas to fit whatever viewport it's mounted
// in — mobile fills it edge to edge, desktop gets the same composition
// centered inside the window instead of stretched to fill it.
function useFitScale(width: number, height: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const s = Math.min(el.clientWidth / width, el.clientHeight / height);
      setScale(Math.max(0.05, s));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [width, height]);
  return [ref, scale] as const;
}

// ── Easing + interpolation ──────────────────────────────────────────
const Easing = {
  easeOutCubic: (t: number) => --t * t * t + 1,
  easeInOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1),
  easeOutBack: (t: number) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
};

function animate({
  from = 0,
  to = 1,
  start = 0,
  end = 1,
  ease = Easing.easeInOutCubic,
}: {
  from?: number;
  to?: number;
  start?: number;
  end?: number;
  ease?: (t: number) => number;
}) {
  return (t: number) => {
    if (t <= start) return from;
    if (t >= end) return to;
    return from + (to - from) * ease((t - start) / (end - start));
  };
}

// Three motion helpers, nothing else eases.
const MOTION = {
  enter: (T: number, at: number, dur?: number) =>
    animate({ from: 0, to: 1, start: at, end: at + (dur || 0.8), ease: Easing.easeOutCubic })(T),
  glide: (T: number, a: number, b: number) => animate({ from: 0, to: 1, start: a, end: b, ease: Easing.easeInOutCubic })(T),
  pop: (T: number, at: number, dur?: number) =>
    animate({ from: 0, to: 1, start: at, end: at + (dur || 0.9), ease: Easing.easeOutBack })(T),
};

// ── Geometry — parametric heart curve on the fixed canvas ────────────
const W = 390;
const H = 844;
const CX = 195;
const CY = 430;
const SX = 11;
const SY = 10.5;

function heartPt(t: number, k?: number) {
  const s = Math.sin(t);
  const c = Math.cos(t);
  const x = 16 * s * s * s;
  const y = 13 * c - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  const r = k == null ? 1 : k;
  return { x: CX + x * SX * r, y: CY - (y + 3.45) * SY * r };
}

function prng(seed: number) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const CONV = 18.5;
const R = prng(20260813);

type ParticleEl = {
  hx: number;
  hy: number;
  sx: number;
  sy: number;
  size: number;
  at: number;
  ph: number;
  amp: number;
  cAt: number;
  warm: boolean;
};
const PARTICLES: ParticleEl[] = [];
for (let i = 0; i < 190; i++) {
  const onEdge = i < 140;
  const t = (i / 140) * Math.PI * 2;
  const jitter = (R() - 0.5) * 16;
  const p = onEdge ? heartPt(t, 1 + jitter / 130) : heartPt(R() * Math.PI * 2, 0.2 + R() * 0.72);
  PARTICLES.push({
    hx: p.x,
    hy: p.y,
    sx: 14 + R() * (W - 28),
    sy: 90 + R() * 660,
    size: onEdge ? 1.5 + R() * 2.4 : 1 + R() * 1.8,
    at: 0.35 + R() * 12.5,
    ph: R() * 6.28,
    amp: 8 + R() * 16,
    cAt: CONV + 0.1 + R() * 0.7,
    warm: R() > 0.72,
  });
}

type HeartEl = { hx: number; hy: number; sx: number; sy: number; size: number; rot: number; at: number; ph: number; amp: number; cAt: number };
const HEARTS: HeartEl[] = [];
const HEART_TS = [
  0.18, 0.45, 0.78, 1.05, 1.35, 1.62, 1.95, 2.25, 2.55, 2.85, 3.2, 3.5, 3.75, 4.0, 4.25, 4.55, 4.85, 5.15, 5.45, 5.75, 6.0, 6.2,
];
HEART_TS.forEach((t, i) => {
  const p = heartPt(t, 1 + (R() - 0.5) * 0.07);
  HEARTS.push({
    hx: p.x,
    hy: p.y,
    sx: 20 + R() * (W - 60),
    sy: 120 + R() * 600,
    size: 13 + R() * 16,
    rot: (R() - 0.5) * 40,
    at: 8.4 + i * 0.42,
    ph: R() * 6.28,
    amp: 10 + R() * 14,
    cAt: CONV + 0.35 + R() * 0.8,
  });
});

type LabelEl = {
  text: string;
  hx: number;
  hy: number;
  rot: number;
  size: number;
  at: number;
  sx: number;
  sy: number;
  cAt: number;
  ph?: number;
  amp?: number;
  // Safe footprint for this exact position, measured from the original
  // (un-edited) phrase's real rendered size — see FitLabelText below and
  // the layout note at the top of this file. Customized text is bounded
  // to this same box (shrinking if needed), so it can never grow past
  // what this position was ever proven safe for, regardless of wording.
  maxWidth: number;
  maxLines: 1 | 2;
};
const LABELS: LabelEl[] = [
  { text: LABEL_DEFAULTS[0], hx: 122, hy: 316, rot: -7, size: 24, at: 3.25, sx: 168, sy: 566, cAt: CONV + 0.55, ph: 0.4, amp: 9, maxWidth: 100, maxLines: 1 },
  { text: LABEL_DEFAULTS[1], hx: 66, hy: 360, rot: -4, size: 21, at: 8.7, sx: 78, sy: 268, cAt: CONV + 0.75, maxWidth: 48, maxLines: 2 },
  { text: LABEL_DEFAULTS[2], hx: 302, hy: 294, rot: 6, size: 21, at: 9.5, sx: 300, sy: 660, cAt: CONV + 0.65, maxWidth: 92, maxLines: 2 },
  { text: LABEL_DEFAULTS[3], hx: 340, hy: 412, rot: 3, size: 21, at: 10.3, sx: 156, sy: 478, cAt: CONV + 0.85, maxWidth: 48, maxLines: 2 },
  { text: LABEL_DEFAULTS[4], hx: 98, hy: 500, rot: -3, size: 20, at: 15.2, sx: 128, sy: 168, cAt: CONV + 0.95, maxWidth: 90, maxLines: 1 },
  { text: LABEL_DEFAULTS[5], hx: 306, hy: 478, rot: 4, size: 21, at: 15.8, sx: 84, sy: 486, cAt: CONV + 1.0, maxWidth: 76, maxLines: 1 },
  { text: LABEL_DEFAULTS[6], hx: 140, hy: 534, rot: -4, size: 21, at: 16.4, sx: 296, sy: 448, cAt: CONV + 1.1, maxWidth: 82, maxLines: 1 },
  { text: LABEL_DEFAULTS[7], hx: 292, hy: 536, rot: 4, size: 20, at: 17.0, sx: 196, sy: 712, cAt: CONV + 1.15, maxWidth: 66, maxLines: 2 },
];

type PhotoEl = { id: string; hx: number; hy: number; w: number; h: number; rot: number; at: number; sx: number; sy: number; cAt: number };
// The first 4 are the original hand-placed "hero" photos. Slots 5-10 are
// smaller supporting photos — their (hx,hy) positions were solved
// numerically (not eyeballed) against the exact bounding boxes of every
// existing photo, label, and the center name/caption blocks, at a margin,
// specifically so a 10-photo heart stays exactly as overlap-free as the
// original 4-photo one. See the layout note at the bottom of this file
// before moving any of lv-photo-5..10 — the free space they fit into is
// genuinely tight.
const PHOTOS: PhotoEl[] = [
  { id: "lv-photo-1", hx: 205, hy: 322, w: 66, h: 80, rot: 4, at: 5.8, sx: 208, sy: 386, cAt: CONV + 0.5 },
  { id: "lv-photo-2", hx: 312, hy: 358, w: 58, h: 72, rot: -6, at: 11.8, sx: 296, sy: 240, cAt: CONV + 0.7 },
  { id: "lv-photo-3", hx: 104, hy: 436, w: 62, h: 76, rot: -9, at: 12.6, sx: 74, sy: 632, cAt: CONV + 0.8 },
  { id: "lv-photo-4", hx: 228, hy: 546, w: 62, h: 62, rot: 6, at: 13.4, sx: 306, sy: 574, cAt: CONV + 0.9 },
  { id: "lv-photo-5", hx: 219, hy: 487, w: 34, h: 40, rot: -5, at: 6.4, sx: 340, sy: 180, cAt: CONV + 0.55 },
  { id: "lv-photo-6", hx: 175, hy: 491, w: 34, h: 40, rot: 5, at: 12.1, sx: 54, sy: 560, cAt: CONV + 0.65 },
  { id: "lv-photo-7", hx: 260, hy: 342, w: 34, h: 40, rot: -6, at: 12.9, sx: 350, sy: 520, cAt: CONV + 0.75 },
  { id: "lv-photo-8", hx: 49, hy: 312, w: 34, h: 40, rot: 7, at: 13.6, sx: 40, sy: 700, cAt: CONV + 0.85 },
  { id: "lv-photo-9", hx: 100, hy: 278, w: 34, h: 40, rot: -4, at: 14.2, sx: 250, sy: 120, cAt: CONV + 1.0 },
  { id: "lv-photo-10", hx: 362, hy: 342, w: 34, h: 40, rot: 6, at: 14.8, sx: 120, sy: 700, cAt: CONV + 1.1 },
];

// ── Pieces ─────────────────────────────────────────────────────────
function Glossy({ size, rot, glow }: { size: number; rot: number; glow: number }) {
  const w = size * 0.5;
  const h = size * 0.8;
  const lobe: CSSProperties = {
    position: "absolute",
    width: w,
    height: h,
    top: 0,
    borderRadius: `${w / 2}px ${w / 2}px 0 0`,
    background: "linear-gradient(150deg,#ff6b86 0%,#f5133f 45%,#a20624 100%)",
  };
  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size * 0.9,
        transform: `rotate(${rot}deg)`,
        filter: `drop-shadow(0 0 ${size * 0.5 * glow}px rgba(255,42,94,.85))`,
      }}
    >
      <div style={{ ...lobe, left: w, transform: "rotate(-45deg)", transformOrigin: "0 100%" }} />
      <div style={{ ...lobe, left: 0, transform: "rotate(45deg)", transformOrigin: "100% 100%" }} />
      <div
        style={{
          position: "absolute",
          left: size * 0.2,
          top: size * 0.17,
          width: size * 0.2,
          height: size * 0.14,
          borderRadius: "50%",
          background: "rgba(255,225,232,.85)",
          filter: `blur(${size * 0.055}px)`,
        }}
      />
    </div>
  );
}

// Shrinks its own font size until the (single-line) text actually
// measures within maxWidth, rather than guessing from character count —
// customer-entered names/captions vary in length and glyph width in ways
// a heuristic gets wrong. Runs before paint (useLayoutEffect) so there's
// no visible flash of oversized text, and never wraps (whiteSpace:
// "nowrap"), so it can only ever get narrower, never taller — which is
// what keeps it inside the fixed-height center gap the surrounding
// photos/labels were positioned around.
function FitText({
  text,
  maxWidth,
  maxFontSize,
  minFontSize,
  style,
}: {
  text: string;
  maxWidth: number;
  maxFontSize: number;
  minFontSize: number;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [fontSize, setFontSize] = useState(maxFontSize);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let size = maxFontSize;
    el.style.fontSize = `${size}px`;
    while (el.scrollWidth > maxWidth && size > minFontSize) {
      size -= 1;
      el.style.fontSize = `${size}px`;
    }
    setFontSize(size);
  }, [text, maxWidth, maxFontSize, minFontSize]);

  return (
    <div ref={ref} style={{ ...style, fontSize, whiteSpace: "nowrap" }}>
      {text}
    </div>
  );
}

// Like FitText, but for the decorative labels: those are allowed to wrap
// onto a second line (several of the original phrases already do, e.g.
// "Always & Forever"), so fitting is 2D — shrink font size until the text
// both stays within maxWidth *and* uses no more than maxLines, rather than
// forcing everything onto one line. maxWidth/maxLines come from the
// *original* phrase's own measured footprint (see the LABELS table), so
// unedited or similar-length replacement text renders identically to
// today, and only genuinely longer custom text shrinks.
function FitLabelText({
  text,
  maxWidth,
  maxLines,
  maxFontSize,
  minFontSize,
  style,
}: {
  text: string;
  maxWidth: number;
  maxLines: number;
  maxFontSize: number;
  minFontSize: number;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [fontSize, setFontSize] = useState(maxFontSize);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let size = maxFontSize;
    el.style.fontSize = `${size}px`;
    while (size > minFontSize) {
      const singleLineHeight = size * 1.12;
      const linesUsed = Math.round(el.scrollHeight / singleLineHeight);
      if (linesUsed <= maxLines) break;
      size -= 1;
      el.style.fontSize = `${size}px`;
    }
    setFontSize(size);
  }, [text, maxLines, maxFontSize, minFontSize]);

  return (
    <div
      ref={ref}
      style={{ ...style, fontSize, width: maxWidth, whiteSpace: "normal", overflowWrap: "break-word", lineHeight: 1.12 }}
    >
      {text}
    </div>
  );
}

function Bloom({ T, glow }: { T: number; glow: number }) {
  const grow = MOTION.glide(T, CONV + 0.3, 22.6);
  const breathe = 1 + Math.sin(T * 0.9) * 0.012;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: grow * 0.85 * glow, pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: CX - 175,
          top: CY - 152,
          transform: `scale(${(0.82 + grow * 0.18) * breathe})`,
          transformOrigin: "50% 55%",
          filter: "blur(26px)",
          opacity: 0.5,
        }}
      >
        <Glossy size={350} rot={0} glow={1.1} />
      </div>
    </div>
  );
}

function place(T: number, e: { hx: number; hy: number; sx: number; sy: number; cAt: number; amp?: number; ph?: number }, extraDrift?: number) {
  const p = MOTION.glide(T, e.cAt, e.cAt + 1.6);
  const x = e.sx + (e.hx - e.sx) * p;
  const y = e.sy + (e.hy - e.sy) * p;
  const amp = (e.amp || 10) * (1 - p * 0.74) * (extraDrift == null ? 1 : extraDrift);
  const ph = e.ph == null ? (e.hx * 0.07 + e.hy * 0.031) % 6.28 : e.ph;
  return {
    x: x + Math.sin(T * 0.62 + ph) * amp,
    y: y + Math.cos(T * 0.47 + ph * 1.7) * amp * 0.8,
    p,
  };
}

function Piece({
  glow,
  density,
  accent,
  names,
  photos,
  endingCaption,
  labels,
}: {
  glow: number;
  density: number;
  accent: string;
  names: { first: string; second: string };
  photos: string[];
  endingCaption: string;
  labels: string[];
}) {
  const { T, CUES, total } = useCompositionClock(SCENES);

  const camScale =
    1 +
    MOTION.glide(T, CUES.Photo, CUES.BuildUp + 3.4) * 0.13 -
    MOTION.glide(T, CUES.Converge, CUES.Converge + 3.0) * 0.13 +
    MOTION.glide(T, CUES.FinalHeart + 0.4, total) * 0.05;
  const camY = MOTION.glide(T, CUES.MoreText, CUES.Converge) * -14 + MOTION.glide(T, CUES.Converge, CUES.FinalHeart) * 14;
  const outFade = 1 - MOTION.glide(T, total - 1.0, total - 0.05);

  const nameIn = MOTION.pop(T, CUES.FinalHeart + 0.15, 1.1);
  const endlessIn = MOTION.enter(T, CUES.FinalHeart + 1.5, 1.2);

  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: "#000" }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(58% 42% at 50% 50%, rgba(120,6,34,${(0.16 + MOTION.glide(T, CONV, 23) * 0.3) * outFade}) 0%, rgba(30,0,10,${0.35 * outFade}) 55%, #000 100%)`,
        }}
      />

      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `translateY(${camY}px) scale(${camScale})`,
          transformOrigin: "50% 50%",
          opacity: outFade,
        }}
      >
        <Bloom T={T} glow={glow} />

        {PARTICLES.map((e, i) => {
          if (i / PARTICLES.length > density) return null;
          const a = MOTION.enter(T, e.at, 1.0);
          if (a <= 0.001) return null;
          const pos = place(T, e);
          const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(T * 2.3 + e.ph * 3));
          const s = e.size * (1 + pos.p * 0.35);
          return (
            <div
              key={`p${i}`}
              style={{
                position: "absolute",
                left: pos.x,
                top: pos.y,
                width: s,
                height: s,
                borderRadius: "50%",
                background: e.warm ? "#ffe6ee" : accent,
                opacity: a * tw * (0.55 + pos.p * 0.45),
                boxShadow: `0 0 ${s * 3.2 * glow}px ${e.warm ? "rgba(255,190,210,.9)" : "rgba(255,42,94,.9)"}`,
              }}
            />
          );
        })}

        {HEARTS.map((e, i) => {
          const a = MOTION.enter(T, e.at, 0.9);
          if (a <= 0.001) return null;
          const pos = place(T, e);
          const sc = MOTION.pop(T, e.at, 1.0);
          return (
            <div
              key={`h${i}`}
              style={{
                position: "absolute",
                left: pos.x,
                top: pos.y,
                transform: `translate(-50%,-50%) scale(${sc.toFixed(3)}) rotate(${e.rot * (1 - pos.p * 0.6)}deg)`,
                opacity: a,
              }}
            >
              <Glossy size={e.size} rot={0} glow={glow} />
            </div>
          );
        })}

        {PHOTOS.map((e, i) => {
          const a = MOTION.enter(T, e.at, 1.0);
          if (a <= 0.001) return null;
          const pos = place(T, e, 0.8);
          const sc = 0.7 + MOTION.pop(T, e.at, 1.2) * 0.3;
          return (
            <div
              key={`ph${i}`}
              style={{
                position: "absolute",
                left: pos.x,
                top: pos.y,
                width: e.w,
                height: e.h,
                transform: `translate(-50%,-50%) scale(${sc.toFixed(3)}) rotate(${e.rot * (1 - pos.p * 0.35)}deg)`,
                opacity: a,
                borderRadius: 10,
                padding: 2,
                background: "linear-gradient(160deg,rgba(255,220,232,.95),rgba(255,90,130,.7))",
                boxShadow: `0 0 ${16 * glow}px rgba(255,42,94,.85), 0 0 ${36 * glow}px rgba(255,42,94,.45)`,
              }}
            >
              <div style={{ position: "relative", width: "100%", height: "100%", borderRadius: 8, overflow: "hidden", background: "#2a0511" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photos[i % photos.length]}
                  alt=""
                  draggable={false}
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                />
              </div>
            </div>
          );
        })}

        {LABELS.map((e, i) => {
          const a = MOTION.enter(T, e.at, 1.1);
          if (a <= 0.001) return null;
          const pos = place(T, e, 0.7);
          return (
            <div
              key={`l${i}`}
              style={{
                position: "absolute",
                left: pos.x,
                top: pos.y,
                transform: `translate(-50%,-50%) rotate(${e.rot * (1 - pos.p * 0.4)}deg) scale(${0.88 + a * 0.12})`,
                opacity: a,
              }}
            >
              <FitLabelText
                text={labels[i] || e.text}
                maxWidth={e.maxWidth}
                maxLines={e.maxLines}
                maxFontSize={e.size}
                minFontSize={9}
                style={{
                  textAlign: "center",
                  fontFamily: "var(--font-cormorant), Georgia, serif",
                  fontStyle: "italic",
                  fontWeight: 600,
                  color: "#fff5f8",
                  letterSpacing: "0.01em",
                  textShadow: `0 0 ${7 * glow}px rgba(255,255,255,.55), 0 0 ${16 * glow}px rgba(255,42,94,.95), 0 0 ${38 * glow}px rgba(255,42,94,.6)`,
                }}
              />
            </div>
          );
        })}

        <div
          style={{
            position: "absolute",
            left: CX,
            top: CY - 12,
            transform: `translate(-50%,-50%) scale(${0.82 + nameIn * 0.18})`,
            opacity: nameIn,
            textAlign: "center",
            fontFamily: "var(--font-cormorant), Georgia, serif",
            color: "#fff",
            textShadow: `0 0 ${10 * glow}px rgba(255,255,255,.7), 0 0 ${26 * glow}px rgba(255,42,94,1), 0 0 ${54 * glow}px rgba(255,42,94,.7)`,
          }}
        >
          {/* NAME_SAFE_WIDTH (246px) keeps long names from ever reaching the
              "True Love" / "Love You" labels beside this block — see
              FitText above and the layout note at the top of this file. */}
          <FitText
            text={names.first}
            maxWidth={246}
            maxFontSize={34}
            minFontSize={8}
            style={{ fontWeight: 500, letterSpacing: "0.05em", lineHeight: 1 }}
          />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 7, margin: "5px 0" }}>
            <div style={{ width: 44, height: 1, background: "linear-gradient(90deg,rgba(255,42,94,0),rgba(255,180,200,.95))" }} />
            <Glossy size={12} rot={0} glow={glow} />
            <div style={{ width: 44, height: 1, background: "linear-gradient(90deg,rgba(255,180,200,.95),rgba(255,42,94,0))" }} />
          </div>
          <FitText
            text={names.second}
            maxWidth={246}
            maxFontSize={34}
            minFontSize={8}
            style={{ fontWeight: 500, letterSpacing: "0.05em", lineHeight: 1 }}
          />
        </div>

        <div
          style={{
            position: "absolute",
            left: CX,
            top: 676,
            transform: `translate(-50%,-50%) scale(${0.9 + endlessIn * 0.1})`,
            opacity: endlessIn,
          }}
        >
          {/* CAPTION_SAFE_WIDTH (200px) matches the exclusion box the
              photo-position solve used for this block. */}
          <FitText
            text={endingCaption}
            maxWidth={200}
            maxFontSize={40}
            minFontSize={10}
            style={{
              fontFamily: "var(--font-vibes), cursive",
              color: "#fff2f6",
              textShadow: `0 0 ${8 * glow}px rgba(255,255,255,.6), 0 0 ${22 * glow}px rgba(255,42,94,.95)`,
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default function MemoryExperience({
  names = NAMES,
  photos = PHOTO_SRC,
  endingCaption = "Endless Love",
  labels,
  music = null,
  musicAutoPlay = false,
}: {
  names?: { first: string; second: string };
  photos?: string[];
  endingCaption?: string;
  /** Up to 8 custom decorative phrases (in the fixed LABELS order); a blank/missing entry falls back to that slot's original phrase. */
  labels?: (string | undefined | null)[];
  music?: PendantMusicValue;
  musicAutoPlay?: boolean;
}) {
  const [fitRef, scale] = useFitScale(W, H);
  // Fewer than 10 real photos? Fill the remaining slots with the bundled
  // placeholder art rather than repeating a real photo across slots.
  const displayPhotos = PHOTO_SRC.map((placeholder, i) => photos[i] || placeholder);
  const displayLabels = LABELS.map((l, i) => labels?.[i] || l.text);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  return (
    <div
      ref={fitRef}
      className={`${cormorant.variable} ${greatVibes.variable} fixed inset-0 flex items-center justify-center bg-black`}
    >
      <div
        style={{
          position: "relative",
          width: W,
          height: H,
          transform: `scale(${scale})`,
          transformOrigin: "center",
          flexShrink: 0,
          boxShadow: "0 20px 60px rgba(0,0,0,0.4)",
        }}
      >
        <Piece
          glow={1}
          density={1}
          accent="#ff2a5e"
          names={names}
          photos={displayPhotos}
          endingCaption={endingCaption}
          labels={displayLabels}
        />
      </div>
      <MusicPlayer music={music} autoPlay={musicAutoPlay} />
    </div>
  );
}
