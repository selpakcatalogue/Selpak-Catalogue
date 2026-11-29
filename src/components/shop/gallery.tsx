"use client";

import { useState } from "react";
import Image from "next/image";
import { imageUrl } from "@/lib/format";
import type { ProductImage } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Product photos: one large photo and, when there are more, a row of thumbnails to switch between them. */
export function Gallery({ images, title }: { images: ProductImage[]; title: string }) {
  const [active, setActive] = useState(0);
  const list = images.length > 0 ? images : [{ path: "", alt: null }];
  const current = list[Math.min(active, list.length - 1)];

  return (
    <div>
      <div className="media-well rounded-xl border p-6 sm:p-10">
        <Image
          src={imageUrl(current.path)}
          alt={current.alt ?? title}
          width={640}
          height={640}
          sizes="(max-width: 768px) 100vw, 520px"
          preload
          className="mx-auto aspect-square w-full max-w-lg object-contain mix-blend-multiply"
        />
      </div>
      {list.length > 1 && (
        <ul className="mt-4 flex gap-3 overflow-x-auto" aria-label="More photos">
          {list.map((image, index) => (
            <li key={image.path}>
              <button
                type="button"
                onClick={() => setActive(index)}
                aria-label={`Show photo ${index + 1}`}
                aria-current={index === active}
                className={cn("rounded-md border-[1.5px] bg-card p-1.5", index === active ? "border-primary" : "border-input")}
              >
                <Image src={imageUrl(image.path)} alt="" width={72} height={72} className="size-16 object-contain" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
