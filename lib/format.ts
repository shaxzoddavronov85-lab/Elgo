export const sum = (n: number) => new Intl.NumberFormat("ru-RU").format(n).replace(/\u00a0/g, " ") + " soʻm";
export const STATUS: Record<string, string> = {
  new: "Yangi", preparing: "Tayyorlanmoqda", ready: "Tayyor", delivering: "Yoʻlda", delivered: "Yetkazildi", cancelled: "Bekor qilingan",
};
export const NEXT: Record<string, { to: string; label: string }> = {
  new: { to: "preparing", label: "Qabul qilish" },
  preparing: { to: "ready", label: "Tayyor" },
  ready: { to: "delivering", label: "Kuryerga berildi" },
  delivering: { to: "delivered", label: "Yetkazildi" },
};
export const mapLink = (lat?: number | null, lng?: number | null) =>
  lat != null && lng != null ? `https://yandex.com/maps/?pt=${lng},${lat}&z=17&l=map` : null;
