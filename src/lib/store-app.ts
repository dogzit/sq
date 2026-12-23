/**
 * True inside the Android app from Google Play. Play allows digital goods only through its own
 * billing, so the pay buttons stay hidden there.
 */
export function inStoreApp(): boolean {
  if (typeof document === "undefined") return false;
  try {
    if (document.referrer.startsWith("android-app://")) sessionStorage.setItem("store-app", "1");
    return sessionStorage.getItem("store-app") === "1";
  } catch {
    return false;
  }
}
