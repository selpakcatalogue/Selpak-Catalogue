"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";
import { imageUrl } from "@/lib/format";
import type { ProductImage } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Left/right swipe on a touch screen. Returns handlers for the element to swipe on. */
function useSwipe(onPrev: () => void, onNext: () => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (event: React.TouchEvent) => {
      const t = event.touches[0];
      start.current = { x: t.clientX, y: t.clientY };
    },
    onTouchEnd: (event: React.TouchEvent) => {
      const from = start.current;
      start.current = null;
      if (!from) return;
      const t = event.changedTouches[0];
      const dx = t.clientX - from.x;
      // A clear sideways move only; scrolling the page up or down is left alone.
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(t.clientY - from.y) * 1.5) (dx < 0 ? onNext : onPrev)();
    },
  };
}

/**
 * Product photos: one large photo with thumbnails to switch between them.
 * On a computer the photo zooms where the pointer is; tapping or clicking it opens a
 * full-screen viewer (arrow keys or swipe to move, Escape to close).
 */
export function Gallery({ images, title }: { images: ProductImage[]; title: string }) {
  const [active, setActive] = useState(0);
  const [viewer, setViewer] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const zoomImage = useRef<HTMLImageElement>(null);
  const list = images.length > 0 ? images : [{ path: "", alt: null }];
  const index = Math.min(active, list.length - 1);
  const current = list[index];
  const many = list.length > 1;

  const prev = () => setActive((i) => (i - 1 + list.length) % list.length);
  const next = () => setActive((i) => (i + 1) % list.length);
  const swipe = useSwipe(prev, next);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (viewer && !el.open) el.showModal();
    if (!viewer && el.open) el.close();
  }, [viewer]);

  // Zoom follows the pointer (mouse and pen only; touch screens use the viewer).
  const onPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const img = zoomImage.current;
    if (!img || event.pointerType === "touch") return;
    const box = event.currentTarget.getBoundingClientRect();
    img.style.transformOrigin = `${((event.clientX - box.left) / box.width) * 100}% ${((event.clientY - box.top) / box.height) * 100}%`;
    img.style.transform = "scale(2)";
  };
  const onPointerLeave = () => {
    if (zoomImage.current) zoomImage.current.style.transform = "";
  };

  const arrow = "grid size-11 place-items-center rounded-full bg-white/90 text-ink shadow-md hover:bg-white disabled:opacity-40";

  return (
    <div>
      <div className="media-well relative overflow-hidden rounded-xl border" {...swipe}>
        <button
          type="button"
          onClick={() => setViewer(true)}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          aria-label={`Open photo ${index + 1} of ${list.length} full size`}
          className="block w-full cursor-zoom-in p-6 sm:p-10"
        >
          <Image
            ref={zoomImage}
            src={imageUrl(current.path)}
            alt={current.alt ?? title}
            width={640}
            height={640}
            sizes="(max-width: 768px) 100vw, 520px"
            preload
            className="mx-auto aspect-square w-full max-w-lg object-contain mix-blend-multiply transition-transform duration-150 ease-out"
          />
        </button>
        <ZoomIn className="pointer-events-none absolute bottom-3 right-3 size-5 text-muted-foreground" aria-hidden />
        {many && (
          <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-white/85 px-2.5 py-0.5 text-xs font-semibold md:hidden" aria-hidden>
            {index + 1} / {list.length}
          </p>
        )}
      </div>

      {many && (
        <ul className="mt-4 flex gap-3 overflow-x-auto" aria-label="More photos">
          {list.map((image, i) => (
            <li key={image.path}>
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Show photo ${i + 1}`}
                aria-current={i === index}
                className={cn("rounded-md border-[1.5px] bg-card p-1.5", i === index ? "border-primary" : "border-input")}
              >
                <Image src={imageUrl(image.path)} alt="" width={72} height={72} className="size-16 object-contain" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <dialog
        ref={dialog}
        aria-label={`${title}, photos`}
        onClose={() => setViewer(false)}
        onClick={(event) => {
          // A click on the dark area around the photo closes the viewer.
          if (event.target === event.currentTarget) setViewer(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" && many) prev();
          if (event.key === "ArrowRight" && many) next();
        }}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-black/90 p-0 text-white backdrop:bg-black/60"
      >
        {viewer && (
          <div className="flex h-full flex-col" {...swipe}>
            <div className="flex items-center justify-between gap-4 p-3">
              <p className="text-sm font-semibold" aria-live="polite">
                Photo {index + 1} of {list.length}
              </p>
              <button type="button" onClick={() => setViewer(false)} aria-label="Close photos" className="grid size-11 place-items-center rounded-full hover:bg-white/15" autoFocus>
                <X className="size-6" aria-hidden />
              </button>
            </div>
            <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-6">
              <Image
                src={imageUrl(current.path)}
                alt={current.alt ?? title}
                width={1200}
                height={1200}
                sizes="100vw"
                className="h-full max-h-full w-auto max-w-full rounded-lg bg-white object-contain"
              />
              {many && (
                <>
                  <button type="button" onClick={prev} aria-label="Previous photo" className={cn(arrow, "absolute left-3 top-1/2 -translate-y-1/2")}>
                    <ChevronLeft className="size-6" aria-hidden />
                  </button>
                  <button type="button" onClick={next} aria-label="Next photo" className={cn(arrow, "absolute right-3 top-1/2 -translate-y-1/2")}>
                    <ChevronRight className="size-6" aria-hidden />
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
