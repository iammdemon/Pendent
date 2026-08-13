"use client";

import { Trash2 } from "lucide-react";
import { deletePendant } from "@/lib/actions/pendants";
import { Button } from "@/components/ui/button";

export default function DeletePendantButton({ id, label }: { id: string; label: string }) {
  return (
    <form
      action={deletePendant.bind(null, id)}
      onSubmit={(e) => {
        if (!confirm(`Delete "${label}"? This can't be undone.`)) e.preventDefault();
      }}
    >
      <Button type="submit" size="icon-sm" variant="ghost" aria-label="Delete" title="Delete">
        <Trash2 className="size-3.5" />
      </Button>
    </form>
  );
}
