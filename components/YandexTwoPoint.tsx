"use client";
import { useEffect, useRef, useState } from "react";
import { loadYmaps } from "@/lib/ymaps";

export type Pt = { lat: number; lng: number; text: string };

export default function YandexTwoPoint({ mode, onPick }: { mode: "a" | "b"; onPick: (m: "a" | "b", p: Pt) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const marks = useRef<Record<string, any>>({});
  const modeRef = useRef(mode);
  const cb = useRef(onPick);
  modeRef.current = mode; cb.current = onPick;
  const [err, setErr] = useState("");

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_YANDEX_MAPS_KEY;
    if (!key) { setErr("NEXT_PUBLIC_YANDEX_MAPS_KEY kiritilmagan."); return; }
    let dead = false;
    loadYmaps(key).then(() => window.ymaps.ready(() => {
      if (dead || map.current || !box.current) return;
      const m = new window.ymaps.Map(box.current, { center: [38.861, 65.789], zoom: 13, controls: ["zoomControl", "geolocationControl"] });
      map.current = m;
      m.events.add("click", async (e: any) => {
        const [lat, lng] = e.get("coords");
        const k = modeRef.current;
        if (marks.current[k]) marks.current[k].geometry.setCoordinates([lat, lng]);
        else {
          marks.current[k] = new window.ymaps.Placemark([lat, lng], { iconCaption: k === "a" ? "Qayerdan" : "Qayerga" }, { preset: k === "a" ? "islands#blueDotIconWithCaption" : "islands#redDotIconWithCaption" });
          m.geoObjects.add(marks.current[k]);
        }
        let text = "Xaritadagi nuqta";
        try { const r = await window.ymaps.geocode([lat, lng]); text = r.geoObjects.get(0)?.getAddressLine() || text; } catch { /* manzil matni topilmadi */ }
        cb.current(k, { lat, lng, text });
      });
    })).catch((e) => setErr(e.message));
    return () => { dead = true; map.current?.destroy(); map.current = null; marks.current = {}; };
  }, []);

  if (err) return <p className="err">{err}</p>;
  return <div ref={box} className="h-72 w-full overflow-hidden rounded-2xl border border-blue-500/30" />;
}
