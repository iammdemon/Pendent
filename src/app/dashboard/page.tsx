import Link from "next/link";
import prisma from "@/lib/prisma";
import PendantTable, { type PendantRow } from "@/components/dashboard/PendantTable";

// This list must always reflect the current database, never a build-time
// snapshot — pendants are created/edited/deleted continuously.
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const pendants = await prisma.pendant.findMany({ orderBy: { createdAt: "desc" } });

  const viewCounts = pendants.length
    ? await prisma.viewEvent.groupBy({
        by: ["memoryId"],
        where: { memoryId: { in: pendants.map((p) => p.id) } },
        _count: { _all: true },
      })
    : [];
  const viewsById = new Map(viewCounts.map((v) => [v.memoryId, v._count._all]));

  const rows: PendantRow[] = pendants.map((p) => ({
    id: p.id,
    customerName: p.customerName,
    recipientName: p.recipientName,
    slug: p.slug,
    status: p.status,
    createdAtLabel: p.createdAt.toLocaleDateString(),
    views: viewsById.get(p.id) ?? 0,
  }));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">Pendants</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {pendants.length} page{pendants.length === 1 ? "" : "s"}
        </p>
      </div>

      {pendants.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          No pendants yet.{" "}
          <Link href="/dashboard/pendants/new" className="font-medium text-foreground underline underline-offset-4">
            Create the first one
          </Link>
          .
        </div>
      ) : (
        <PendantTable rows={rows} />
      )}
    </div>
  );
}
