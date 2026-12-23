/** Short vibration for moments that matter. Does nothing where the device has no motor. */
export function buzz(pattern: number | number[] = 12): void {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
}
