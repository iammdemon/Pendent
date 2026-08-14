const YOUTUBE_ID_PATTERNS = [
  /(?:youtube\.com\/watch\?v=)([\w-]{11})/,
  /(?:youtu\.be\/)([\w-]{11})/,
  /(?:youtube\.com\/embed\/)([\w-]{11})/,
  /(?:youtube\.com\/shorts\/)([\w-]{11})/,
];

export function extractYouTubeId(url: string): string | null {
  const trimmed = url.trim();
  for (const pattern of YOUTUBE_ID_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match) return match[1];
  }
  return null;
}

export function youtubeThumbnail(videoId: string) {
  return `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`;
}

// Videos with embedding disabled by the owner (common for official music
// videos) fail silently in the IFrame player — no error UI, audio just
// never plays. YouTube's keyless oEmbed endpoint 404s/401s for exactly
// those, so we can catch it up front instead of failing silently later.
export async function isYouTubeEmbeddable(url: string): Promise<boolean> {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`
    );
    return res.ok;
  } catch {
    // Network hiccup checking — don't block the admin over it.
    return true;
  }
}
