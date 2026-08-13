import Link from "next/link";
import { logout } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-black">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/dashboard" className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Pendant Dashboard
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/dashboard/pendants/new">
              <Button size="sm">New Pendant</Button>
            </Link>
            <form action={logout}>
              <Button type="submit" size="sm" variant="ghost">
                Log out
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
