import { useEffect, useState } from "react";
import { toFile } from "@/lib/canvas";

interface Drawing {
  key: string;
  canvas: HTMLCanvasElement;
  file: File;
  url: string;
}

/** A picture that is painted in the browser, again whenever `key` changes. Null while it is not ready: until then `last` is the one before it. */
export function useDrawing(key: string, paint: () => Promise<HTMLCanvasElement>, name: string): { drawing: Drawing | null; last: Drawing | null; failed: boolean } {
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    let url = "";
    paint()
      .then(async (canvas) => ({ canvas, file: await toFile(canvas, name) }))
      .then(({ canvas, file }) => {
        if (!current) return;
        url = URL.createObjectURL(file);
        setDrawing({ key, canvas, file, url });
      })
      .catch(() => current && setFailed(key));
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` says when the picture is another one
  }, [key]);

  return { drawing: drawing?.key === key ? drawing : null, last: drawing, failed: failed === key };
}
