"use client";

import { useRef, useState } from "react";
import { Music, Upload, Link2, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { extractYouTubeId, youtubeThumbnail, isYouTubeEmbeddable } from "@/lib/youtube";

export type PendantMusic = { source: "UPLOAD" | "YOUTUBE"; url: string } | null;

const MAX_AUDIO_BYTES = 6 * 1024 * 1024; // 6MB raw — see next.config.ts body size limit

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Could not read that file"));
    reader.readAsDataURL(file);
  });
}

export default function MusicUploader({
  value,
  onChange,
}: {
  value: PendantMusic;
  onChange: (music: PendantMusic) => void;
}) {
  const [mode, setMode] = useState<"none" | "upload" | "youtube">("none");
  const [youtubeInput, setYoutubeInput] = useState(value?.source === "YOUTUBE" ? value.url : "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setError(null);
    if (file.size > MAX_AUDIO_BYTES) {
      setError(`That file is too big — keep uploads under ${Math.round(MAX_AUDIO_BYTES / 1024 / 1024)}MB. For a full song, use a YouTube link instead.`);
      return;
    }
    setBusy(true);
    try {
      const dataUrl = await readAsDataUrl(file);
      onChange({ source: "UPLOAD", url: dataUrl });
    } catch {
      setError("Couldn't read that file — try a different one.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const applyYoutube = async () => {
    setError(null);
    const id = extractYouTubeId(youtubeInput);
    if (!id) {
      setError("That doesn't look like a valid YouTube link.");
      return;
    }
    setBusy(true);
    try {
      const embeddable = await isYouTubeEmbeddable(youtubeInput.trim());
      if (!embeddable) {
        setError(
          "This video can't be played outside YouTube (embedding is disabled) — try a lyric video, fan upload, or a different link."
        );
        return;
      }
      onChange({ source: "YOUTUBE", url: youtubeInput.trim() });
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    onChange(null);
    setMode("none");
    setYoutubeInput("");
    setError(null);
  };

  if (value?.source === "UPLOAD") {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2.5">
        <div className="flex items-center gap-2 text-sm">
          <Music className="size-4 text-muted-foreground" />
          <span>Uploaded audio file</span>
        </div>
        <Button type="button" variant="ghost" size="icon-sm" onClick={remove} aria-label="Remove music">
          <X className="size-3.5" />
        </Button>
      </div>
    );
  }

  if (value?.source === "YOUTUBE") {
    const id = extractYouTubeId(value.url);
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2.5">
        <div className="flex items-center gap-2.5 text-sm">
          {id ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={youtubeThumbnail(id)} alt="" className="h-9 w-16 rounded object-cover" />
          ) : (
            <Link2 className="size-4 text-muted-foreground" />
          )}
          <span className="max-w-[240px] truncate text-muted-foreground">{value.url}</span>
        </div>
        <Button type="button" variant="ghost" size="icon-sm" onClick={remove} aria-label="Remove music">
          <X className="size-3.5" />
        </Button>
      </div>
    );
  }

  if (mode === "upload") {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={busy}>
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
            {busy ? "Processing…" : "Choose audio file"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setMode("none");
              setError(null);
            }}
          >
            Cancel
          </Button>
        </div>
        <input ref={fileRef} type="file" accept="audio/*" className="hidden" onChange={(e) => handleFile(e.target.files)} />
        <p className="text-xs text-muted-foreground">Up to {Math.round(MAX_AUDIO_BYTES / 1024 / 1024)}MB. For a full song, use a YouTube link instead.</p>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
    );
  }

  if (mode === "youtube") {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Input
            value={youtubeInput}
            onChange={(e) => setYoutubeInput(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=…"
            className="max-w-sm"
            disabled={busy}
          />
          <Button type="button" size="sm" onClick={applyYoutube} disabled={busy}>
            {busy && <Loader2 className="size-3.5 animate-spin" />}
            {busy ? "Checking…" : "Use this link"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => {
              setMode("none");
              setError(null);
            }}
          >
            Cancel
          </Button>
        </div>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setMode("upload")}>
          <Upload className="size-3.5" />
          Upload a file
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => setMode("youtube")}>
          <Link2 className="size-3.5" />
          Use a YouTube link
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
