import Link from "next/link";
import prisma from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import CopyLinkButton from "@/components/dashboard/CopyLinkButton";
import DeletePendantButton from "@/components/dashboard/DeletePendantButton";

// This list must always reflect the current database, never a build-time
// snapshot — pendants are created/edited/deleted continuously.
export const dynamic = "force-dynamic";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline"> = {
  PUBLISHED: "default",
  DRAFT: "secondary",
  UNPUBLISHED: "outline",
  ARCHIVED: "outline",
};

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
        <div className="overflow-hidden rounded-xl border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Names</TableHead>
                <TableHead>URL</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Views</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pendants.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">
                    {p.customerName} &amp; {p.recipientName}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1 text-muted-foreground">
                      <span className="max-w-[160px] truncate">/p/{p.slug}</span>
                      <CopyLinkButton path={`/p/${p.slug}`} />
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_VARIANT[p.status] ?? "outline"}>{p.status}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{viewsById.get(p.id) ?? 0}</TableCell>
                  <TableCell className="text-muted-foreground">{p.createdAt.toLocaleDateString()}</TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <Link
                        href={`/dashboard/pendants/${p.id}/edit`}
                        className="text-sm font-medium text-foreground underline underline-offset-4"
                      >
                        Edit
                      </Link>
                      <DeletePendantButton id={p.id} label={`${p.customerName} & ${p.recipientName}`} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
