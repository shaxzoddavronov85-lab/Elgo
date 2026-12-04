"use client";
import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { sum, mapLink } from "@/lib/format";
import { CATS, estimate, TAXI_STATUS } from "@/lib/taxi";
import YandexTwoPoint, { type Pt } from "./YandexTwoPoint";

const ACTIVE = ["searching", "accepted", "arrived"];

export default function TaxiCall() {
  const [sb] = useState(() => supabaseBrowser());
  const [a, setA] = useState<Pt | null>(null);
  const [b, setB] = useState<Pt | null>(null);
  const [mode, setMode] = useState<"a" | "b">("a");
  const [cat, setCat] = useState("econom");
  const [cfg, setCfg] = useState({ base: 4000, perKm: 2500 });
  const [ride, setRide] = useState<any>(null);
  const [drv, setDrv] = useState<any>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const loadRide = useCallback(async () => {
    const { data: { user } } = await sb.auth.getUser();
    const { data } = await sb.from("taxi_requests").select("id,from_text,to_text,from_lat,from_lng,to_lat,to_lng,price,km,status")
      .eq("rider_id", user!.id).order("created_at", { ascending: false }).limit(1);
    const r = data?.[0];
    setRide((old: any) => (r && (ACTIVE.includes(r.status) || (old && old.id === r.id)) ? r : null));
  }, [sb]);

  useEffect(() => {
    sb.from("app_settings").select("taxi_base,taxi_per_km").eq("id", 1).single().then(({ data }) => data && setCfg({ base: data.taxi_base, perKm: data.taxi_per_km }));
    loadRide();
    let ch: any;
    sb.auth.getUser().then(({ data: { user } }) => {
      ch = sb.channel("taxi-rider").on("postgres_changes", { event: "*", schema: "public", table: "taxi_requests", filter: `rider_id=eq.${user!.id}` }, () => loadRide()).subscribe();
    });
    return () => { if (ch) sb.removeChannel(ch); };
  }, [sb, loadRide]);

  useEffect(() => {
    if (ride && ["accepted", "arrived", "completed"].includes(ride.status))
      sb.rpc("taxi_driver_info", { p_id: ride.id }).then(({ data }) => setDrv(data?.[0] ?? null));
    else setDrv(null);
  }, [sb, ride?.id, ride?.status]);

  const est = a && b ? estimate(a, b, cat, cfg.base, cfg.perKm) : null;

  async function request() {
    if (!a || !b) return;
    setErr(""); setBusy(true);
    const { error } = await sb.rpc("request_taxi", { p_from_text: a.text, p_from_lat: a.lat, p_from_lng: a.lng, p_to_text: b.text, p_to_lat: b.lat, p_to_lng: b.lng, p_category: cat });
    setBusy(false);
    if (error) return setErr(error.message);
    loadRide();
  }
  async function cancel() {
    const { error } = await sb.rpc("taxi_set_status", { p_id: ride.id, p_status: "cancelled" });
    if (error) setErr(error.message); else loadRide();
  }

  if (ride) {
    const done = !ACTIVE.includes(ride.status);
    return (
      <div className="flex flex-col gap-3">
        <div className="card">
          <b className="text-lg">{TAXI_STATUS[ride.status]}</b>
          <p className="mt-1 text-sm text-slate-400">{ride.from_text} → {ride.to_text}</p>
          <p className="mt-1 text-sm">~{ride.km} km · <b>{sum(ride.price)}</b> (naqd)</p>
          {mapLink(ride.from_lat, ride.from_lng) && <a className="lnk" href={mapLink(ride.from_lat, ride.from_lng)!} target="_blank" rel="noreferrer">📍 Olish nuqtasi</a>}
        </div>
        {drv && <div className="card"><b>{drv.full_name}</b><p className="text-sm text-slate-400">{drv.car} · {drv.plate}</p><a className="lnk" href={`tel:${drv.phone}`}>📞 {drv.phone}</a></div>}
        {err && <p className="err" role="alert">{err}</p>}
        {!done && ride.status !== "arrived" && <button className="btn" onClick={cancel}>Bekor qilish</button>}
        {done && <button className="btn" onClick={() => { setRide(null); setA(null); setB(null); setMode("a"); }}>Yangi buyurtma</button>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <button className={`chip ${mode === "a" ? "chip-on" : ""}`} onClick={() => setMode("a")}>📍 Qayerdan</button>
        <button className={`chip ${mode === "b" ? "chip-on" : ""}`} onClick={() => setMode("b")}>🏁 Qayerga</button>
      </div>
      <p className="text-sm text-slate-400">Tugmani tanlang va xaritaga bosing.</p>
      <YandexTwoPoint mode={mode} onPick={(m, p) => { if (m === "a") { setA(p); setMode("b"); } else setB(p); }} />
      <div className="card text-sm"><div>📍 {a?.text ?? "Boshlangʻich nuqta belgilanmagan"}</div><div className="mt-1">🏁 {b?.text ?? "Yakuniy nuqta belgilanmagan"}</div></div>
      <div className="flex gap-2">
        {CATS.map(([id, name]) => <button key={id} className={`chip flex-1 ${cat === id ? "chip-on" : ""}`} onClick={() => setCat(id)}>{name}{a && b && <small className="block">{sum(estimate(a, b, id, cfg.base, cfg.perKm).price)}</small>}</button>)}
      </div>
      {est && <p className="text-sm text-slate-400">Masofa ~{est.km} km. Narx taxminiy, aniq narx buyurtmada serverda hisoblanadi. Toʻlov naqd.</p>}
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" disabled={!a || !b || busy} onClick={request}>Taksi chaqirish{est ? ` · ${sum(est.price)}` : ""}</button>
    </div>
  );
}
