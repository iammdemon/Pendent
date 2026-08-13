import PendantForm from "@/components/dashboard/PendantForm";

export default function NewPendantPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">New Pendant</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Create a personalized page for a customer.</p>
      </div>
      <PendantForm />
    </div>
  );
}
