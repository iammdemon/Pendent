"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, X, ArrowUp, ArrowDown, Loader2, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { UploadImageResult } from "@/lib/imgbb";

export type PendantPhoto = { imageUrl: string; caption?: string };

type PendingPhoto = { id: string; file: File; previewUrl: string; error?: string; uploading: boolean };

const MAX_PHOTOS = 10;
const MAX_EDGE = 1000;
const JPEG_QUALITY = 0.8;

async function uploadImageToImgbb(dataUrl: string): Promise<UploadImageResult> {
  try {
    const res = await fetch("/api/upload-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dataUrl }),
    });
    return (await res.json()) as UploadImageResult;
  } catch {
    return { ok: false, error: "Couldn't reach the server — check your connection and try again." };
  }
}

function resizeToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = Math.min(1, MAX_EDGE / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas unavailable"));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", JPEG_QUALITY));
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read image"));
    };
    img.src = objectUrl;
  });
}

export default function PhotoUploader({
  value,
  onChange,
  onUploadingChange,
}: {
  value: PendantPhoto[];
  // Accepts a React-style functional update (not just the next array
  // outright) — multiple photos upload concurrently, so each completion
  // must append onto whatever the *latest* state is, not a stale closure
  // over `value` captured back when the upload started.
  onChange: (photos: PendantPhoto[] | ((prev: PendantPhoto[]) => PendantPhoto[])) => void;
  /** Fires whenever any photo is actively uploading — lets the parent form block submission until every photo has a real hosted URL. */
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<PendingPhoto[]>([]);
  const [error, setError] = useState<string | null>(null);

  const anyUploading = pending.some((p) => p.uploading);
  useEffect(() => {
    onUploadingChange?.(anyUploading);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anyUploading]);

  const upload = async (entry: PendingPhoto) => {
    setPending((prev) => prev.map((p) => (p.id === entry.id ? { ...p, uploading: true, error: undefined } : p)));
    try {
      const dataUrl = await resizeToDataUrl(entry.file);
      const result = await uploadImageToImgbb(dataUrl);
      if (!result.ok) {
        setPending((prev) => prev.map((p) => (p.id === entry.id ? { ...p, uploading: false, error: result.error } : p)));
        return;
      }
      setPending((prev) => prev.filter((p) => p.id !== entry.id));
      URL.revokeObjectURL(entry.previewUrl);
      onChange((prev) => [...prev, { imageUrl: result.url }]);
    } catch {
      setPending((prev) =>
        prev.map((p) => (p.id === entry.id ? { ...p, uploading: false, error: "Upload failed — try again." } : p))
      );
    }
  };

  const handleFiles = (files: FileList | null) => {
    if (!files || !files.length) return;
    setError(null);
    const room = MAX_PHOTOS - value.length - pending.length;
    if (room <= 0) {
      setError(`You can add up to ${MAX_PHOTOS} photos.`);
      return;
    }
    const picked = Array.from(files).slice(0, room);
    const entries: PendingPhoto[] = picked.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      uploading: true,
    }));
    setPending((prev) => [...prev, ...entries]);
    for (const entry of entries) upload(entry);
    if (inputRef.current) inputRef.current.value = "";
  };

  const removePending = (id: string) => {
    setPending((prev) => {
      const entry = prev.find((p) => p.id === id);
      if (entry) URL.revokeObjectURL(entry.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const remove = (index: number) => onChange(value.filter((_, i) => i !== index));
  const move = (index: number, dir: -1 | 1) => {
    const next = [...value];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };
  const setCaption = (index: number, caption: string) => {
    const next = [...value];
    next[index] = { ...next[index], caption: caption || undefined };
    onChange(next);
  };

  const totalCount = value.length + pending.length;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {value.map((photo, i) => (
          <div key={i} className="flex flex-col gap-1">
            <div className="group relative aspect-[4/5] overflow-hidden rounded-lg border border-border bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.imageUrl} alt={photo.caption ?? ""} className="h-full w-full object-cover" />
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-black/60 p-1">
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  className="rounded p-1 text-white/90 hover:bg-white/20 disabled:opacity-30"
                  aria-label="Move earlier"
                >
                  <ArrowUp className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === value.length - 1}
                  className="rounded p-1 text-white/90 hover:bg-white/20 disabled:opacity-30"
                  aria-label="Move later"
                >
                  <ArrowDown className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => remove(i)}
                  className="rounded p-1 text-white/90 hover:bg-white/20"
                  aria-label="Remove photo"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </div>
            <input
              value={photo.caption ?? ""}
              onChange={(e) => setCaption(i, e.target.value)}
              placeholder="Caption (optional)"
              className="w-full rounded-md border border-input bg-background px-2 py-1 text-xs outline-none focus:border-ring"
            />
          </div>
        ))}

        {pending.map((entry) => (
          <div key={entry.id} className="flex flex-col gap-1">
            <div className="relative aspect-[4/5] overflow-hidden rounded-lg border border-border bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={entry.previewUrl} alt="" className="h-full w-full object-cover opacity-60" />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/40 p-2 text-center">
                {entry.uploading ? (
                  <Loader2 className="size-5 animate-spin text-white" />
                ) : (
                  <>
                    <span className="text-[11px] leading-tight text-white">{entry.error}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => upload(entry)}
                        className="rounded p-1 text-white/90 hover:bg-white/20"
                        aria-label="Retry upload"
                      >
                        <RotateCw className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removePending(entry.id)}
                        className="rounded p-1 text-white/90 hover:bg-white/20"
                        aria-label="Remove"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        ))}

        {totalCount < MAX_PHOTOS && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex aspect-[4/5] flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border text-muted-foreground hover:bg-muted"
          >
            <ImagePlus className="size-5" />
            <span className="text-xs">Add photo</span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          {totalCount} / {MAX_PHOTOS} photos — empty slots use placeholder art on the page.
        </span>
        {totalCount < MAX_PHOTOS && (
          <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
            Choose files
          </Button>
        )}
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
