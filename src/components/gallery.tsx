"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { imageUrl } from "@/lib/supabase/env";

/** A swipeable, one-photo-per-view track. Image paths are storage paths. */
export function Gallery({ images, name }: { images: string[]; name: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  function go(to: number) {
    const el = track.current;
    if (!el) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: to * el.clientWidth, behavior: calm ? "auto" : "smooth" });
  }

  return (
    <div className="gallery" role="group" aria-roledescription="carousel" aria-label={`${name} photos`}>
      <div
        ref={track}
        className="gallery-track"
        onScroll={(event) => {
          const el = event.currentTarget;
          setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
      >
        {images.map((path, i) => (
          <div key={path} className="gallery-slide">
            <Image
              src={imageUrl(path)}
              alt={`${name}, image ${i + 1}`}
              width={800}
              height={1000}
              loading={i === 0 ? "eager" : "lazy"}
              unoptimized
            />
          </div>
        ))}
      </div>
      {images.length > 1 && (
        <div className="gallery-controls">
          <button type="button" className="secondary" aria-label="Previous image" disabled={index === 0} onClick={() => go(index - 1)}>
            ‹
          </button>
          <div className="gallery-status">
            <span className="hint" aria-live="polite">
              {index + 1} / {images.length}
            </span>
            <span className="gallery-dots" aria-hidden="true">
              {images.map((path, i) => (
                <span key={path} className={i === index ? "on" : undefined} />
              ))}
            </span>
          </div>
          <button type="button" className="secondary" aria-label="Next image" disabled={index === images.length - 1} onClick={() => go(index + 1)}>
            ›
          </button>
        </div>
      )}
    </div>
  );
}
