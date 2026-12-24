export type Spot = readonly [number, number];

/** Ask the phone where it is, once. A rough answer is enough. */
export function findMe(): Promise<Spot> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Энэ төхөөрөмж байршлаа мэдэхгүй байна"));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve([p.coords.latitude, p.coords.longitude]),
      (e) => reject(new Error(e.code === e.PERMISSION_DENIED ? "Байршлын зөвшөөрөл хаалттай байна. Хөтчийн тохиргооноос нээгээрэй" : "Байршил олдсонгүй. Дахин оролдоорой")),
      { enableHighAccuracy: false, timeout: 12_000, maximumAge: 300_000 },
    );
  });
}
