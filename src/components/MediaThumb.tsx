import { thumb } from "@/lib/media-url";

/** A square preview that fills its box: a small copy of a photo, or the first frame of a video. */
export default function MediaThumb({ url, type, alt = "", px = 400 }: { url: string; type: string; alt?: string; px?: number }) {
  const src = thumb(url, px);
  if (type === "VIDEO" && src === url) {
    return <video src={url} className="h-full w-full object-cover" muted playsInline preload="metadata" aria-label={alt || undefined} />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" decoding="async" className="h-full w-full object-cover" />;
}
