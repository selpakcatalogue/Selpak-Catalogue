"use client";

import { useEffect, useRef, useState } from "react";
import { formatBytes } from "@/lib/image-trim";
import { preparePhoto } from "@/lib/photo-process";
import { inputClass } from "./ui";

interface Picked {
  key: number;
  original: File;
  /** Cut away the plain background around the product. */
  trim: boolean;
  status: "working" | "ready" | "failed";
  prepared?: File;
  width?: number;
  height?: number;
  trimmed?: boolean;
  preview?: string;
  error?: string;
}

/**
 * Picks photos and gets them ready before the form is saved: each one is straightened,
 * cropped to the product, shrunk and shown with its new size. The form sends the prepared
 * files, never the originals, so a large phone photo is no problem.
 */
export function PhotoPicker({
  id,
  label,
  hint,
  maxFiles,
  multiple = true,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  /** How many more photos may be added. */
  maxFiles: number;
  multiple?: boolean;
  /** Called whenever the prepared photos change. `busy` is true while one is still being prepared. */
  onChange: (files: File[], busy: boolean) => void;
}) {
  const [picked, setPicked] = useState<Picked[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const nextKey = useRef(1);
  const previews = useRef(new Set<string>());
  const report = useRef(onChange);

  useEffect(() => {
    report.current = onChange;
  });

  useEffect(() => {
    report.current(
      picked.flatMap((item) => (item.status === "ready" && item.prepared ? [item.prepared] : [])),
      picked.some((item) => item.status === "working"),
    );
  }, [picked]);

  // Free the preview pictures when the picker goes away.
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  async function prepare(key: number, original: File, trim: boolean) {
    try {
      const result = await preparePhoto(original, { trim });
      const preview = URL.createObjectURL(result.file);
      previews.current.add(preview);
      setPicked((current) =>
        current.map((item) =>
          item.key === key
            ? { ...item, trim, status: "ready", prepared: result.file, width: result.width, height: result.height, trimmed: result.trimmed, preview, error: undefined }
            : item,
        ),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "This photo could not be prepared.";
      setPicked((current) => current.map((item) => (item.key === key ? { ...item, status: "failed", error: message } : item)));
    }
  }

  function add(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = ""; // the same photo can be picked again after removing it
    if (files.length === 0) return;
    const room = Math.max(0, (multiple ? maxFiles : 1) - (multiple ? picked.length : 0));
    setNote(files.length > room ? (room === 0 ? "No more photos can be added here. Remove one first." : `Only ${room} more ${room === 1 ? "photo fits" : "photos fit"}, so the rest were left out.`) : null);
    const fresh = files.slice(0, room).map((original) => ({ key: nextKey.current++, original, trim: true, status: "working" as const }));
    setPicked((current) => (multiple ? [...current, ...fresh] : fresh));
    // One at a time, so a phone does not run out of memory on several large photos.
    void (async () => {
      for (const item of fresh) await prepare(item.key, item.original, true);
    })();
  }

  function setTrim(item: Picked, trim: boolean) {
    setPicked((current) => current.map((p) => (p.key === item.key ? { ...p, trim, status: "working" } : p)));
    void prepare(item.key, item.original, trim);
  }

  function remove(key: number) {
    setPicked((current) => current.filter((item) => item.key !== key));
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {label}
      </label>
      {/* No name on purpose: the browser must never send the original files with the form. */}
      <input id={id} type="file" accept="image/png,image/jpeg,image/webp" multiple={multiple} onChange={add} aria-describedby={`${id}-hint`} className={`${inputClass} h-auto py-2`} />
      <p id={`${id}-hint`} className="mt-1 text-xs text-muted-foreground">
        {hint}
      </p>
      {note && (
        <p role="status" className="mt-2 text-sm font-medium text-warning">
          {note}
        </p>
      )}

      {picked.length > 0 && (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2" aria-label="Photos to be added">
          {picked.map((item) => (
            <li key={item.key} className="flex gap-3 rounded-md border p-2.5">
              <div className="media-well flex size-20 shrink-0 items-center justify-center overflow-hidden rounded">
                {item.preview ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a local preview of a file that is not uploaded yet
                  <img src={item.preview} alt="" className="max-h-full max-w-full object-contain" />
                ) : (
                  <span className="text-xs text-muted-foreground">{item.status === "failed" ? "No preview" : "Preparing"}</span>
                )}
              </div>
              <div className="min-w-0 flex-1 text-sm">
                <p className="truncate font-semibold" title={item.original.name}>
                  {item.original.name}
                </p>
                {item.status === "working" && (
                  <p role="status" className="text-muted-foreground">
                    Preparing the photo
                  </p>
                )}
                {item.status === "ready" && item.prepared && (
                  <p className="tabular text-muted-foreground">
                    {formatBytes(item.original.size)} to {formatBytes(item.prepared.size)}, {item.width} x {item.height}
                  </p>
                )}
                {item.status === "failed" && (
                  <p role="alert" className="font-medium text-destructive">
                    {item.error}
                  </p>
                )}
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
                  {item.status !== "failed" && (
                    <label className="flex items-center gap-1.5 text-xs">
                      <input type="checkbox" checked={!item.trim} disabled={item.status === "working"} onChange={(event) => setTrim(item, !event.target.checked)} className="size-4 accent-primary" />
                      Keep the whole picture
                    </label>
                  )}
                  <button type="button" onClick={() => remove(item.key)} className="text-xs font-semibold text-destructive hover:underline">
                    Remove<span className="sr-only"> {item.original.name}</span>
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
