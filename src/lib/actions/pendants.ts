"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { slugify } from "@/lib/slug";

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
        (p): p is PhotoInput => !!p && typeof p.imageUrl === "string" && p.imageUrl.startsWith("data:image/")
      )
      .slice(0, 4)
      .map((p) => ({
        imageUrl: p.imageUrl,
        caption: typeof p.caption === "string" && p.caption ? p.caption : undefined,
      }));
  } catch {
    return [];
  }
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

  let pendantId: string;
  try {
    const pendant = await prisma.pendant.create({
      data: {
        ...fields,
        templateId: "default",
        photos,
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

  const nowPublishing = fields.status === "PUBLISHED" && current.status !== "PUBLISHED";

  try {
    await prisma.pendant.update({
      where: { id },
      data: {
        ...fields,
        photos,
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

export async function deletePendant(id: string) {
  await requireAdmin();
  await prisma.pendant.delete({ where: { id } }).catch(() => null);
  revalidatePath("/dashboard");
}
