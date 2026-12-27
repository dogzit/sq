"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { isOffline } from "@/lib/report-error";
import { shrinkPhoto } from "@/lib/shrink-photo";
import AvatarFrame, { hasFrame } from "./AvatarFrame";

/** A round picture is never shown bigger than this */
const SIDE = 800;
/** The server takes no body above 4.5 MB */
const MAX_MB = 4;

interface Props {
  avatarUrl?: string | null;
  displayName?: string;
  size?: number;
  onUpload?: (url: string) => void;
  frameValue?: string | null;
  /** On the night scene, which is dark in both themes */
  onScene?: boolean;
}

export default function AvatarUpload({ avatarUrl, displayName = "?", size = 80, onUpload, frameValue, onScene = false }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error("Зөвхөн зураг сонгоно уу");
      return;
    }
    setPreview(URL.createObjectURL(file));
    setUploading(true);

    try {
      const small = await shrinkPhoto(file, SIDE);
      if (small.size > MAX_MB * 1024 * 1024) throw new Error(`Зураг ${MAX_MB}MB-аас бага байх ёстой`);
      const form = new FormData();
      form.append("file", small, "photo");
      const res = await fetch("/api/user/upload-pfp", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Алдаа гарлаа");
      toast.success("Профайл зураг шинэчлэгдлээ!");
      onUpload?.(data.avatarUrl);
      setPreview(null);
    } catch (e) {
      toast.error(isOffline(e) ? "Интернэт алга байна. Дахин оролдоно уу" : e instanceof SyntaxError || !(e instanceof Error) ? "Хуулж чадсангүй" : e.message);
      setPreview(null);
    } finally {
      setUploading(false);
    }
  }

  const src = preview ?? avatarUrl;
  const initials = displayName[0]?.toUpperCase() ?? "?";

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={() => !uploading && inputRef.current?.click()}
        className="relative group rounded-full"
        style={{ width: size, height: size }}
        aria-label="Профайл зураг солих"
      >
        {/* Avatar circle (wrapped in equipped frame if any) */}
        <AvatarFrame value={frameValue} size={size}>
          <div
            className={`w-full h-full rounded-full overflow-hidden transition-all ${
              hasFrame(frameValue)
                ? ""
                : "ring-4 ring-[#C8FF3D]"
            }`}
          >
            {src ? (
              <img
                src={src}
                alt={displayName}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-secondary flex items-center justify-center text-foreground font-display font-bold"
                style={{ fontSize: size * 0.35 }}
              >
                {initials}
              </div>
            )}
          </div>
        </AvatarFrame>

        {/* Overlay on hover / loading */}
        <div className={`absolute inset-0 rounded-full flex items-center justify-center transition-opacity ${
          uploading ? "opacity-100 bg-black/60" : "opacity-0 group-hover:opacity-100 bg-black/50"
        }`}>
          {uploading ? (
            <svg className="w-6 h-6 text-[#C8FF3D] animate-spin" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 100 16v-4l-3 3 3 3v-4a8 8 0 01-8-8z"/>
            </svg>
          ) : (
            <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
              <circle cx="12" cy="13" r="4"/>
            </svg>
          )}
        </div>
      </button>

      <button
        type="button"
        onClick={() => !uploading && inputRef.current?.click()}
        disabled={uploading}
        className={`-my-2 min-h-11 px-3 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${onScene ? "text-white [text-shadow:0_1px_6px_rgba(0,0,0,.8)]" : ""}`}
      >
        {uploading ? "Хуулж байна..." : "Зураг солих"}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}
