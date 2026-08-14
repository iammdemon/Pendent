const IMGBB_UPLOAD_URL = "https://api.imgbb.com/1/upload";
const UPLOAD_TIMEOUT_MS = 25_000;

export type UploadImageResult = { ok: true; url: string } | { ok: false; error: string };

/**
 * Uploads a data-URL image to ImgBB and returns the hosted URL. Server-only
 * (uses a server-side API key) — called from the /api/upload-image route
 * handler, not directly from client code.
 */
export async function uploadImageToImgbb(dataUrl: string): Promise<UploadImageResult> {
  const apiKey = process.env.IMGBB_API_KEY;
  if (!apiKey) {
    return { ok: false, error: "Image hosting isn't configured yet — add IMGBB_API_KEY to the environment." };
  }

  const commaIndex = dataUrl.indexOf(",");
  const base64 = commaIndex === -1 ? dataUrl : dataUrl.slice(commaIndex + 1);
  if (!base64) return { ok: false, error: "That image couldn't be read." };

  const body = new URLSearchParams();
  body.set("image", base64);

  let json: unknown;
  try {
    const res = await fetch(`${IMGBB_UPLOAD_URL}?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
    });
    json = await res.json();
  } catch (e) {
    // Logged server-side (visible in Vercel function logs) since the
    // client-facing message stays generic — the real cause (DNS failure,
    // timeout, bad gateway, etc.) is only useful for diagnosis, not the user.
    const timedOut = e instanceof Error && e.name === "TimeoutError";
    console.error("imgbb upload failed:", e);
    return {
      ok: false,
      error: timedOut
        ? "The image host took too long to respond — try again."
        : "Couldn't reach the image host — check your connection and try again.",
    };
  }

  const data = json as { success?: boolean; data?: { url?: string }; error?: { message?: string } };
  if (!data?.success || typeof data.data?.url !== "string") {
    return { ok: false, error: data?.error?.message || "Image upload failed — try again." };
  }
  return { ok: true, url: data.data.url };
}
