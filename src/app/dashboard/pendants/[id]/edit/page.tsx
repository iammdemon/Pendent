import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import PendantForm from "@/components/dashboard/PendantForm";

export default async function EditPendantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pendant = await prisma.pendant.findUnique({ where: { id } });
  if (!pendant) notFound();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">
          {pendant.customerName} &amp; {pendant.recipientName}
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">/p/{pendant.slug}</p>
      </div>
      <PendantForm pendant={pendant} />
    </div>
  );
}
