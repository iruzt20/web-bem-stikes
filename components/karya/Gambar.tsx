"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { tombol } from "@/components/kegiatan/gaya";

type Props = {
  url: string | null;
  alt: string;
  className: string;
  /** False inside a link, where a button cannot stand. */
  bisaMuatUlang?: boolean;
};

/**
 * A work image from a signed URL. A plain <img>: no image optimization, so no
 * copy of a work is kept elsewhere. A URL that no longer works is replaced by a
 * message and a button that reads the page again.
 */
export function Gambar({ url, alt, className, bisaMuatUlang = false }: Props) {
  const router = useRouter();
  const [memuat, mulai] = useTransition();
  const [gagalUrl, setGagalUrl] = useState<string | null>(null);
  const ref = useRef<HTMLImageElement>(null);
  // The image can fail before React listens for its error.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) setGagalUrl(url);
  }, [url]);

  if (!url || gagalUrl === url) {
    return (
      <span className="flex min-h-40 w-full flex-col items-center justify-center gap-3 rounded-box border border-border bg-surface p-4 text-center">
        <span className="text-label text-ink-muted">Gambar tidak dapat dimuat.</span>
        {bisaMuatUlang && (
          // Tries the image again too: within a cache window the page returns
          // the same URL, and a failure can be a passing network problem.
          <button
            type="button"
            aria-disabled={memuat}
            onClick={() =>
              mulai(() => {
                setGagalUrl(null);
                router.refresh();
              })
            }
            className={tombol}
          >
            {memuat ? "Memuat ulang…" : "Muat ulang gambar"}
          </button>
        )}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- private signed URL, not to be optimized
    <img ref={ref} src={url} alt={alt} loading="lazy" decoding="async" onError={() => setGagalUrl(url)} className={className} />
  );
}
