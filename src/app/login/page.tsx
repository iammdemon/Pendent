import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import LoginForm from "./LoginForm";

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect("/dashboard");

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 dark:bg-black">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">Pendant Dashboard</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Sign in to manage pendants</p>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
