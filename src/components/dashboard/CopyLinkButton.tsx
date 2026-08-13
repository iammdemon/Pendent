"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function CopyLinkButton({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    const url = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard permission denied — silently no-op, the URL is still visible in the row
    }
  };

  return (
    <Button type="button" size="icon-sm" variant="ghost" onClick={copy} aria-label="Copy link" title="Copy link">
      {copied ? <Check className="size-3.5" /> : <Link2 className="size-3.5" />}
    </Button>
  );
}
