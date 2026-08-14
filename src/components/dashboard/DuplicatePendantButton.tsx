"use client";

import { Copy } from "lucide-react";
import { duplicatePendant } from "@/lib/actions/pendants";
import { Button } from "@/components/ui/button";

export default function DuplicatePendantButton({ id }: { id: string }) {
  return (
    <form action={duplicatePendant.bind(null, id)}>
      <Button type="submit" size="icon-sm" variant="ghost" aria-label="Duplicate" title="Duplicate">
        <Copy className="size-3.5" />
      </Button>
    </form>
  );
}
