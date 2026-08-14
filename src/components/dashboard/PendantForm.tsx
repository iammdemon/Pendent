"use client";

import { useActionState, useMemo, useState } from "react";
import type { Pendant } from "@prisma/client";
import { createPendant, updatePendant, type PendantFormState } from "@/lib/actions/pendants";
import { suggestSlug, slugify } from "@/lib/slug";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import PhotoUploader, { type PendantPhoto } from "./PhotoUploader";
import MusicUploader, { type PendantMusic } from "./MusicUploader";

const STATUS_OPTIONS = [
  { value: "DRAFT", label: "Draft (only visible via admin preview)" },
  { value: "PUBLISHED", label: "Published (live at the public URL)" },
  { value: "UNPUBLISHED", label: "Unpublished (was live, now hidden)" },
  { value: "ARCHIVED", label: "Archived" },
];

const initialState: PendantFormState = {};

export default function PendantForm({ pendant }: { pendant?: Pendant }) {
  const isEdit = !!pendant;
  const action = isEdit ? updatePendant.bind(null, pendant.id) : createPendant;
  const [state, formAction, pending] = useActionState(action, initialState);

  const [customerName, setCustomerName] = useState(pendant?.customerName ?? "");
  const [recipientName, setRecipientName] = useState(pendant?.recipientName ?? "");
  const [slug, setSlug] = useState(pendant?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [photos, setPhotos] = useState<PendantPhoto[]>(
    () => pendant?.photos.map((p) => ({ imageUrl: p.imageUrl, caption: p.caption ?? undefined })) ?? []
  );
  const [photosUploading, setPhotosUploading] = useState(false);
  const [music, setMusic] = useState<PendantMusic>(() =>
    pendant?.musicSource && pendant?.musicUrl ? { source: pendant.musicSource, url: pendant.musicUrl } : null
  );
  const [musicEnabled, setMusicEnabled] = useState(pendant?.musicEnabled ?? false);

  const publicUrl = useMemo(() => (slug ? `/p/${slug}` : ""), [slug]);

  const handleNameChange = (which: "customer" | "recipient", value: string) => {
    if (which === "customer") setCustomerName(value);
    else setRecipientName(value);
    if (!slugTouched) {
      const nextCustomer = which === "customer" ? value : customerName;
      const nextRecipient = which === "recipient" ? value : recipientName;
      if (nextCustomer && nextRecipient) setSlug(suggestSlug(nextCustomer, nextRecipient));
    }
  };

  return (
    <form action={formAction} className="flex flex-col gap-8">
      <input type="hidden" name="photosJson" value={JSON.stringify(photos)} />
      <input type="hidden" name="musicSource" value={music?.source ?? ""} />
      <input type="hidden" name="musicUrl" value={music?.url ?? ""} />

      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Names</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="customerName">Name 1 (top)</Label>
            <Input
              id="customerName"
              name="customerName"
              value={customerName}
              onChange={(e) => handleNameChange("customer", e.target.value)}
              required
            />
            {state.fieldErrors?.customerName && (
              <p className="text-xs text-destructive">{state.fieldErrors.customerName}</p>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="recipientName">Name 2 (bottom)</Label>
            <Input
              id="recipientName"
              name="recipientName"
              value={recipientName}
              onChange={(e) => handleNameChange("recipient", e.target.value)}
              required
            />
            {state.fieldErrors?.recipientName && (
              <p className="text-xs text-destructive">{state.fieldErrors.recipientName}</p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="slug">Page URL</Label>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">/p/</span>
            <Input
              id="slug"
              name="slug"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(slugify(e.target.value));
              }}
              required
            />
          </div>
          {state.fieldErrors?.slug && <p className="text-xs text-destructive">{state.fieldErrors.slug}</p>}
          {publicUrl && <p className="text-xs text-muted-foreground">{publicUrl}</p>}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Photos</h2>
        <PhotoUploader value={photos} onChange={setPhotos} onUploadingChange={setPhotosUploading} />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Music (optional)</h2>
        <MusicUploader
          value={music}
          onChange={(m) => {
            setMusic(m);
            setMusicEnabled(!!m);
          }}
        />
        {music && (
          <div className="flex items-center gap-2.5">
            <Switch id="musicEnabled" name="musicEnabled" checked={musicEnabled} onCheckedChange={setMusicEnabled} />
            <Label htmlFor="musicEnabled">Play on page load (visitors can always mute)</Label>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Page closing message</h2>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="endingMessage">Closing caption (shown at the end, defaults to &ldquo;Endless Love&rdquo;)</Label>
          <Input id="endingMessage" name="endingMessage" defaultValue={pendant?.endingMessage ?? ""} placeholder="Endless Love" />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Admin notes (not shown on the page)</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="title">Internal title</Label>
            <Input id="title" name="title" defaultValue={pendant?.title ?? ""} required />
            {state.fieldErrors?.title && <p className="text-xs text-destructive">{state.fieldErrors.title}</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="subtitle">Subtitle</Label>
            <Input id="subtitle" name="subtitle" defaultValue={pendant?.subtitle ?? ""} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="signature">Signature</Label>
            <Input id="signature" name="signature" defaultValue={pendant?.signature ?? ""} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="specialDate">Special date</Label>
            <Input id="specialDate" name="specialDate" defaultValue={pendant?.specialDate ?? ""} placeholder="e.g. Aug 13, 2026" />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="message">Message</Label>
          <Textarea id="message" name="message" defaultValue={pendant?.message ?? ""} rows={4} required />
          {state.fieldErrors?.message && <p className="text-xs text-destructive">{state.fieldErrors.message}</p>}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Publishing</h2>
        <div className="flex flex-col gap-1.5 sm:max-w-xs">
          <Label htmlFor="status">Status</Label>
          <select
            id="status"
            name="status"
            defaultValue={pendant?.status ?? "DRAFT"}
            className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm"
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state.success && <p className="text-sm text-emerald-600 dark:text-emerald-400">Saved.</p>}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending || photosUploading}>
          {photosUploading ? "Uploading photos…" : pending ? "Saving…" : isEdit ? "Save changes" : "Create pendant"}
        </Button>
        {isEdit && pendant && (
          <a
            href={`/dashboard/pendants/${pendant.id}/preview`}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "outline" })}
          >
            Preview
          </a>
        )}
      </div>
    </form>
  );
}
