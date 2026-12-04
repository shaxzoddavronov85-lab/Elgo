export const CATS = [["econom", "Econom", 1], ["komfort", "Komfort", 1.35], ["biznes", "Biznes", 1.9]] as const;
export const TAXI_STATUS: Record<string, string> = {
  searching: "Haydovchi qidirilmoqda…", accepted: "Haydovchi yoʻlda", arrived: "Haydovchi yetib keldi", completed: "Safar yakunlandi", cancelled: "Bekor qilingan",
};
const km = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
};
// Taxminiy narx (aniq narxni server hisoblaydi — request_taxi)
export function estimate(a: { lat: number; lng: number }, b: { lat: number; lng: number }, cat: string, base: number, perKm: number) {
  const k = Math.max(1, Math.round(km(a, b) * 1.3 * 10) / 10);
  const m = CATS.find((c) => c[0] === cat)?.[2] ?? 1;
  return { km: k, price: Math.round(((base + perKm * k) * m) / 1000) * 1000 };
}
