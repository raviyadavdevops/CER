import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, FileText, X } from "lucide-react";
import { isImageUrl, mediaFileName } from "@/lib/upload-media";

/**
 * Evidence attached to a progress update: images as thumbnails that open in a
 * lightbox, other files as named links.
 *
 * The previous rendering was a row of "Attachment 1 / Attachment 2" links —
 * you had to open every one in a new tab to find out what was in it, which is
 * why photographic evidence on an update was effectively invisible.
 */
export function MediaGallery({ urls, className }: { urls: string[]; className?: string }) {
  const images = urls.filter(isImageUrl);
  const files = urls.filter((u) => !isImageUrl(u));
  const [open, setOpen] = useState<number | null>(null);

  const close = useCallback(() => setOpen(null), []);
  const step = useCallback(
    (d: number) => setOpen((i) => (i === null ? null : (i + d + images.length) % images.length)),
    [images.length],
  );

  // Arrow keys and Escape while the lightbox is open. Bound on document so it
  // works without having to focus anything inside the overlay first.
  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close, step]);

  if (urls.length === 0) return null;

  return (
    <div className={className}>
      {images.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {images.map((u, i) => (
            <button
              key={u}
              type="button"
              onClick={() => setOpen(i)}
              className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-md border bg-muted transition hover:border-primary"
              title="View"
            >
              <img
                src={u}
                alt={`Attachment ${i + 1}`}
                loading="lazy"
                className="h-full w-full object-cover transition group-hover:scale-105"
              />
            </button>
          ))}
        </div>
      )}

      {files.length > 0 && (
        <div className={`flex flex-wrap gap-2 ${images.length > 0 ? "mt-2" : ""}`}>
          {files.map((u) => (
            <a
              key={u}
              href={u}
              target="_blank"
              rel="noreferrer"
              className="inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition hover:border-primary hover:bg-muted/50"
            >
              <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate">{mediaFileName(u)}</span>
            </a>
          ))}
        </div>
      )}

      {open !== null && images[open] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={close}
          role="dialog"
          aria-modal="true"
          aria-label="Attachment viewer"
        >
          <button
            type="button"
            onClick={close}
            className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  step(-1);
                }}
                className="absolute left-4 rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"
                aria-label="Previous"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  step(1);
                }}
                className="absolute right-4 top-1/2 rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"
                aria-label="Next"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}

          {/* Stop propagation so clicking the image itself doesn't close it. */}
          <img
            src={images[open]}
            alt={`Attachment ${open + 1}`}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-full rounded-lg object-contain"
          />

          {images.length > 1 && (
            <div className="absolute bottom-4 rounded-full bg-black/60 px-3 py-1 text-xs text-white">
              {open + 1} / {images.length}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
