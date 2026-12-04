"use client";
import { useEffect, useRef, useState } from "react";

declare global { interface Window { ymaps: any } }
type Pt = { lat: number; lng: number };

// Yandex Maps JS API 2.1. Qarshi markazi: 38.861, 65.789
export default function YandexPicker({ onChange }: { onChange: (p: Pt) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const mark = useRef<any>(null);
  const [noKey, setNoKey] = useState(false);

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_YANDEX_MAPS_KEY;
    if (!key) { setNoKey(true); return; }
    const init = () => window.ymaps.ready(() => {
      if (map.current || !box.current) return;
      const m = new window.ymaps.Map(box.current, { center: [38.861, 65.789], zoom: 13, controls: ["zoomControl", "geolocationControl"] });
      map.current = m;
      m.events.add("click", (e: any) => {
        const [lat, lng] = e.get("coords");
        if (mark.current) mark.current.geometry.setCoordinates([lat, lng]);
        else { mark.current = new window.ymaps.Placemark([lat, lng]); m.geoObjects.add(mark.current); }
        onChange({ lat, lng });
      });
    });
    if (window.ymaps) init();
    else {
      const s = document.createElement("script");
      s.src = `https://api-maps.yandex.ru/2.1/?apikey=${key}&lang=ru_RU`;
      s.onload = init;
      document.head.appendChild(s);
    }
    return () => { map.current?.destroy(); map.current = null; mark.current = null; };
  }, [onChange]);

  if (noKey) return <p className="err">NEXT_PUBLIC_YANDEX_MAPS_KEY kiritilmagan. Hozircha manzilni matn bilan yozing.</p>;
  return <div ref={box} className="h-72 w-full overflow-hidden rounded-2xl border border-blue-500/30" />;
}
