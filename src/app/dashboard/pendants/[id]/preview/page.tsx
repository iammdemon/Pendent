import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import MemoryExperience from "@/components/animation/MemoryExperience";

export default async function PendantPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pendant = await prisma.pendant.findUnique({ where: { id } });
  if (!pendant) notFound();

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
