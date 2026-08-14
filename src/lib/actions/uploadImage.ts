"use server";

const IMGBB_UPLOAD_URL = "https://api.imgbb.com/1/upload";

export type UploadImageResult = { ok: true; url: string } | { ok: false; error: string };

/**
 * Uploads a data-URL image to ImgBB and returns the hosted URL. Called
 * directly from the client PhotoUploader component (Next.js allows
 * invoking a "use server" function like a normal async function, no
 * <form action> needed) so each photo uploads as soon as it's picked,
 * before the pendant form itself is ever submitted.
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
    });
    json = await res.json();
  } catch {
    return { ok: false, error: "Couldn't reach the image host — check your connection and try again." };
  }

  const data = json as { success?: boolean; data?: { url?: string }; error?: { message?: string } };
  if (!data?.success || typeof data.data?.url !== "string") {
    return { ok: false, error: data?.error?.message || "Image upload failed — try again." };
  }
  return { ok: true, url: data.data.url };
}
