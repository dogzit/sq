/** True when the URL is an https file on our own Cloudinary cloud. */
export function isOurCloudinaryUrl(url: string): boolean {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  if (!cloudName) return false;
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      u.hostname === "res.cloudinary.com" &&
      u.pathname.startsWith(`/${cloudName}/`)
    );
  } catch {
    return false;
  }
}

/** Ask Cloudinary for a smaller copy. Anything that is not a plain Cloudinary upload comes back unchanged. */
function resized(url: string, change: string): string {
  // A plain upload has its version or our folder right after /upload/. Never stack a second change.
  return url.replace(
    /^(https:\/\/res\.cloudinary\.com\/[^/]+\/(?:image|video)\/upload\/)(?=v\d+\/|sidequest\/)/,
    `$1${change}/`,
  );
}

/** A square picture `px` wide. For a video it is a picture of the first frame. */
export function thumb(url: string, px: number, focus: "auto" | "face" = "auto"): string {
  if (url.includes("/video/upload/")) {
    const frame = resized(url, `so_0,c_fill,w_${px},h_${px},q_auto`);
    return frame === url ? url : frame.replace(/\.\w+$/, ".jpg");
  }
  return resized(url, `c_fill,g_${focus},w_${px},h_${px},f_auto,q_auto`);
}

/** The whole picture, never wider than `width`. Leaves videos alone. */
export function fitWidth(url: string, width = 1080): string {
  return url.includes("/video/upload/") ? url : resized(url, `c_limit,w_${width},f_auto,q_auto`);
}
