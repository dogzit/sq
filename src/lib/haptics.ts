/** Short vibration for moments that matter. Does nothing where the device has no motor. */
export function buzz(pattern: number | number[] = 12): void {
  if (typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  // Chrome refuses, and logs an error, until the person has touched the page
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  navigator.vibrate(pattern);
}
