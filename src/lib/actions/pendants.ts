"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { slugify, suggestSlug } from "@/lib/slug";
import { extractYouTubeId } from "@/lib/youtube";

const MAX_AUDIO_BYTES = 6 * 1024 * 1024; // keep in sync with MusicUploader's client-side cap

export type PendantFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  success?: boolean;
};

const STATUSES = ["DRAFT", "PUBLISHED", "UNPUBLISHED", "ARCHIVED"] as const;
type Status = (typeof STATUSES)[number];

async function requireAdmin() {
  const session = await getSession();
  if (!session || typeof session.adminId !== "string") redirect("/login");
  return session;
}

type PhotoInput = { imageUrl: string; caption?: string };

function parsePhotos(formData: FormData): PhotoInput[] {
  const raw = formData.get("photosJson");
  if (typeof raw !== "string" || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (p): p is PhotoInput =>
          !!p &&
          typeof p.imageUrl === "string" &&
          (p.imageUrl.startsWith("https://") || p.imageUrl.startsWith("data:image/"))
      )
      .slice(0, 10)
      .map((p) => ({
        imageUrl: p.imageUrl,
        caption: typeof p.caption === "string" && p.caption ? p.caption : undefined,
      }));
  } catch {
    return [];
  }
}

const LABEL_COUNT = 8;
const MAX_LABEL_LENGTH = 60; // generous sanity cap — the page itself shrinks text to fit regardless

function parseLabels(formData: FormData): string[] {
  const raw = formData.get("labelsJson");
  if (typeof raw !== "string" || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .slice(0, LABEL_COUNT)
      .map((v) => (typeof v === "string" ? v.trim().slice(0, MAX_LABEL_LENGTH) : ""));
  } catch {
    return [];
  }
}

function parseMusic(formData: FormData): { musicSource: "UPLOAD" | "YOUTUBE" | null; musicUrl: string | null } {
  const source = String(formData.get("musicSource") || "");
  const url = String(formData.get("musicUrl") || "").trim();
  if (!url) return { musicSource: null, musicUrl: null };

  if (source === "UPLOAD") {
    if (!url.startsWith("data:audio/")) return { musicSource: null, musicUrl: null };
    // base64 encodes 3 bytes as 4 chars — roughly estimate the decoded size.
    const approxBytes = (url.length * 3) / 4;
    if (approxBytes > MAX_AUDIO_BYTES) return { musicSource: null, musicUrl: null };
    return { musicSource: "UPLOAD", musicUrl: url };
  }

  if (source === "YOUTUBE") {
    if (!extractYouTubeId(url)) return { musicSource: null, musicUrl: null };
    return { musicSource: "YOUTUBE", musicUrl: url };
  }

  return { musicSource: null, musicUrl: null };
}

function readFields(formData: FormData) {
  const statusRaw = String(formData.get("status") || "DRAFT");
  const status: Status = (STATUSES as readonly string[]).includes(statusRaw) ? (statusRaw as Status) : "DRAFT";

  return {
    customerName: String(formData.get("customerName") || "").trim(),
    recipientName: String(formData.get("recipientName") || "").trim(),
    title: String(formData.get("title") || "").trim(),
    subtitle: String(formData.get("subtitle") || "").trim() || null,
    message: String(formData.get("message") || "").trim(),
    endingMessage: String(formData.get("endingMessage") || "").trim() || null,
    signature: String(formData.get("signature") || "").trim() || null,
    specialDate: String(formData.get("specialDate") || "").trim() || null,
    musicEnabled: formData.get("musicEnabled") === "on",
    status,
    slug: slugify(String(formData.get("slug") || "")),
  };
}

function validate(fields: ReturnType<typeof readFields>) {
  const fieldErrors: Record<string, string> = {};
  if (!fields.customerName) fieldErrors.customerName = "Required";
  if (!fields.recipientName) fieldErrors.recipientName = "Required";
  if (!fields.title) fieldErrors.title = "Required";
  if (!fields.message) fieldErrors.message = "Required";
  if (!fields.slug) fieldErrors.slug = "Required — this becomes the page URL.";
  return fieldErrors;
}

export async function createPendant(_prev: PendantFormState, formData: FormData): Promise<PendantFormState> {
  await requireAdmin();
  const fields = readFields(formData);
  const fieldErrors = validate(fields);
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  const existing = await prisma.pendant.findUnique({ where: { slug: fields.slug } });
  if (existing) return { fieldErrors: { slug: "That URL is already taken — try a different one." } };

  const photos = parsePhotos(formData).map((p, i) => ({
    id: crypto.randomUUID(),
    imageUrl: p.imageUrl,
    position: i,
    caption: p.caption,
  }));
  const { musicSource, musicUrl } = parseMusic(formData);
  const labels = parseLabels(formData);

  let pendantId: string;
  try {
    const pendant = await prisma.pendant.create({
      data: {
        ...fields,
        musicEnabled: fields.musicEnabled && !!musicUrl,
        musicSource,
        musicUrl,
        templateId: "default",
        photos,
        labels,
        publishedAt: fields.status === "PUBLISHED" ? new Date() : null,
      },
    });
    pendantId = pendant.id;
  } catch {
    return { error: "Something went wrong saving this pendant. Please try again." };
  }

  revalidatePath("/dashboard");
  redirect(`/dashboard/pendants/${pendantId}/edit`);
}

export async function updatePendant(
  id: string,
  _prev: PendantFormState,
  formData: FormData
): Promise<PendantFormState> {
  await requireAdmin();
  const fields = readFields(formData);
  const fieldErrors = validate(fields);
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  const existing = await prisma.pendant.findUnique({ where: { slug: fields.slug } });
  if (existing && existing.id !== id) {
    return { fieldErrors: { slug: "That URL is already taken — try a different one." } };
  }

  const current = await prisma.pendant.findUnique({ where: { id } });
  if (!current) return { error: "This pendant no longer exists." };

  const photos = parsePhotos(formData).map((p, i) => ({
    id: crypto.randomUUID(),
    imageUrl: p.imageUrl,
    position: i,
    caption: p.caption,
  }));
  const { musicSource, musicUrl } = parseMusic(formData);
  const labels = parseLabels(formData);

  const nowPublishing = fields.status === "PUBLISHED" && current.status !== "PUBLISHED";

  try {
    await prisma.pendant.update({
      where: { id },
      data: {
        ...fields,
        musicEnabled: fields.musicEnabled && !!musicUrl,
        musicSource,
        musicUrl,
        photos,
        labels,
        publishedAt: nowPublishing ? new Date() : current.publishedAt,
      },
    });
  } catch {
    return { error: "Something went wrong saving this pendant. Please try again." };
  }

  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/pendants/${id}/edit`);
  revalidatePath(`/p/${fields.slug}`);
  return { success: true };
}

export async function duplicatePendant(id: string) {
  await requireAdmin();
  const source = await prisma.pendant.findUnique({ where: { id } });
  if (!source) return;

  let slug = suggestSlug(source.customerName, source.recipientName);
  for (let attempt = 0; attempt < 5; attempt++) {
    const clash = await prisma.pendant.findUnique({ where: { slug } });
    if (!clash) break;
    slug = suggestSlug(source.customerName, source.recipientName);
  }

  const duplicate = await prisma.pendant.create({
    data: {
      customerName: source.customerName,
      recipientName: source.recipientName,
      title: `${source.title} (copy)`,
      subtitle: source.subtitle,
      message: source.message,
      endingMessage: source.endingMessage,
      signature: source.signature,
      specialDate: source.specialDate,
      templateId: source.templateId,
      musicEnabled: source.musicEnabled,
      musicSource: source.musicSource,
      musicUrl: source.musicUrl,
      photos: source.photos,
      labels: source.labels,
      slug,
      status: "DRAFT",
      publishedAt: null,
    },
  });

  revalidatePath("/dashboard");
  redirect(`/dashboard/pendants/${duplicate.id}/edit`);
}

export async function deletePendant(id: string) {
  await requireAdmin();
  await prisma.pendant.delete({ where: { id } }).catch(() => null);
  revalidatePath("/dashboard");
}
