import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import prisma from "@/lib/prisma";
import MemoryExperience from "@/components/animation/MemoryExperience";

async function getPendant(slug: string) {
  return prisma.pendant.findUnique({ where: { slug } });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const pendant = await getPendant(slug);
  if (!pendant || pendant.status !== "PUBLISHED") return { title: "Pendant" };
  return {
    title: pendant.title || `${pendant.customerName} & ${pendant.recipientName}`,
    description: pendant.subtitle || undefined,
  };
}

function guessDeviceType(userAgent: string | null) {
  if (!userAgent) return "unknown";
  return /mobile|android|iphone/i.test(userAgent) ? "mobile" : "desktop";
}

export default async function PublicPendantPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const pendant = await getPendant(slug);

  if (!pendant) notFound();

  if (pendant.status !== "PUBLISHED") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black px-6 text-center">
        <p className="text-sm tracking-wide text-white/60">This page isn&apos;t available yet.</p>
      </main>
    );
  }

  try {
    const headerList = await headers();
    await prisma.viewEvent.create({
      data: {
        memoryId: pendant.id,
        userAgent: headerList.get("user-agent") || undefined,
        deviceType: guessDeviceType(headerList.get("user-agent")),
      },
    });
  } catch {
    // View analytics are best-effort — never block the page on this.
  }

  const photos = pendant.photos
    .slice()
    .sort((a, b) => a.position - b.position)
    .map((p) => p.imageUrl);

  return (
    <main className="fixed inset-0 h-[100dvh] w-full bg-black">
      <MemoryExperience
        names={{ first: pendant.customerName, second: pendant.recipientName }}
        photos={photos}
        endingCaption={pendant.endingMessage || "Endless Love"}
        labels={pendant.labels}
        music={pendant.musicSource && pendant.musicUrl ? { source: pendant.musicSource, url: pendant.musicUrl } : null}
        musicAutoPlay={pendant.musicEnabled}
      />
    </main>
  );
}
