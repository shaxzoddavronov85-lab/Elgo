declare global { interface Window { ymaps: any } }
let p: Promise<void> | null = null;

export function loadYmaps(key: string): Promise<void> {
  if (typeof window !== "undefined" && window.ymaps) return Promise.resolve();
  if (!p) p = new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = `https://api-maps.yandex.ru/2.1/?apikey=${key}&lang=ru_RU`;
    s.onload = () => res(); s.onerror = () => { p = null; rej(new Error("Yandex xarita yuklanmadi")); };
    document.head.appendChild(s);
  });
  return p;
}
