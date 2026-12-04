"use client";
import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { sum, mapLink } from "@/lib/format";

export default function DriverPanel() {
  const [sb] = useState(() => supabaseBrowser());
  const [uid, setUid] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [drv, setDrv] = useState<any>(null);
  const [f, setF] = useState({ full_name: "", phone: "", car: "", plate: "", license_no: "" });
  const [online, setOnline] = useState(false);
  const [reqs, setReqs] = useState<any[]>([]);
  const [cur, setCur] = useState<any>(null);
  const [stats, setStats] = useState({ n: 0, sum: 0, com: 0 });
  const [err, setErr] = useState("");

  const loadDrv = useCallback(async () => {
    const { data: { user } } = await sb.auth.getUser();
    setUid(user!.id);
    const { data } = await sb.from("drivers").select("user_id,full_name,phone,car,plate,status,is_online").eq("user_id", user!.id).maybeSingle();
    setDrv(data); setOnline(!!data?.is_online); setLoaded(true);
  }, [sb]);
  useEffect(() => { loadDrv(); }, [loadDrv]);

  const push = useCallback(() => new Promise<void>((res, rej) => {
    if (!navigator.geolocation) return rej(new Error("Brauzer joylashuvni qoʻllamaydi"));
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { error } = await sb.rpc("driver_set_status", { p_online: true, p_lat: pos.coords.latitude, p_lng: pos.coords.longitude });
      error ? rej(error) : res();
    }, () => rej(new Error("Joylashuvga ruxsat bering")), { enableHighAccuracy: true, timeout: 10000 });
  }), [sb]);

  const refresh = useCallback(async () => {
    if (!uid) return;
    const c = await sb.from("taxi_requests").select("id,from_text,to_text,from_lat,from_lng,to_lat,to_lng,price,km,status").eq("driver_id", uid).in("status", ["accepted", "arrived"]).limit(1);
    setCur(c.data?.[0] ?? null);
    const d = await sb.from("taxi_requests").select("price,commission").eq("driver_id", uid).eq("status", "completed");
    const rows = d.data ?? [];
    setStats({ n: rows.length, sum: rows.reduce((a, r) => a + r.price, 0), com: rows.reduce((a, r) => a + r.commission, 0) });
    if (!c.data?.length) { const n = await sb.rpc("taxi_nearby"); setReqs(n.data ?? []); } else setReqs([]);
  }, [sb, uid]);

  useEffect(() => {
    if (drv?.status !== "approved") return;
    refresh();
    if (!online) return;
    const t = setInterval(() => { push().catch((e) => setErr(e.message)).then(refresh); }, 15000);
    return () => clearInterval(t);
  }, [drv?.status, online, push, refresh]);

  async function toggle() {
    setErr("");
    try {
      if (!online) { await push(); setOnline(true); }
      else { const { error } = await sb.rpc("driver_set_status", { p_online: false, p_lat: null, p_lng: null }); if (error) throw error; setOnline(false); setReqs([]); }
      refresh();
    } catch (e: any) { setErr(e.message); }
  }
  const act = async (p: PromiseLike<{ error: { message: string } | null }>) => { const { error } = await p; setErr(error?.message ?? ""); refresh(); };

  if (!loaded) return <p className="text-slate-400">Yuklanmoqda…</p>;
  if (!drv) return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-slate-400">Ariza admin tomonidan tekshiriladi. ELGO har safardan foiz oladi, qolgani sizniki.</p>
      {([["full_name", "Ism familiya"], ["phone", "Telefon: +998 ..."], ["car", "Mashina (marka, model)"], ["plate", "Davlat raqami (01 A 123 BC)"], ["license_no", "Haydovchilik guvohnomasi raqami"]] as const).map(([k, ph]) =>
        <input key={k} className="inp" placeholder={ph} maxLength={80} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />)}
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" disabled={Object.values(f).some((v) => !v.trim())} onClick={async () => {
        const { error } = await sb.from("drivers").insert({ ...f, plate: f.plate.toUpperCase() });
        if (error) setErr(error.message); else loadDrv();
      }}>Ariza yuborish</button>
    </div>
  );
  if (drv.status === "pending") return <p className="card">Arizangiz koʻrib chiqilmoqda. Tasdiqlansa, bildirishnoma keladi.</p>;
  if (drv.status === "rejected") return <p className="err">Arizangiz rad etilgan. Admin bilan bogʻlaning.</p>;

  return (
    <div className="flex flex-col gap-3">
      <div className="card flex items-center justify-between">
        <span><b>{drv.full_name}</b><small className="block text-slate-400">{drv.car} · {drv.plate}</small></span>
        <button className={`chip ${online ? "chip-on" : ""}`} onClick={toggle}>{online ? "Onlayn" : "Oflayn"}</button>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      {cur ? (
        <div className="card">
          <small className="text-slate-400">Joriy safar · {cur.status === "accepted" ? "yoʻlovchiga ketyapsiz" : "yoʻlovchi bilan"}</small>
          <p className="mt-1 font-bold">{cur.from_text} → {cur.to_text}</p>
          <p className="text-sm text-slate-400">~{cur.km} km · {sum(cur.price)} (naqd)</p>
          <div className="mt-1 flex gap-3 text-sm">
            <a className="lnk" href={mapLink(cur.from_lat, cur.from_lng)!} target="_blank" rel="noreferrer">📍 Olish</a>
            <a className="lnk" href={mapLink(cur.to_lat, cur.to_lng)!} target="_blank" rel="noreferrer">🏁 Manzil</a>
          </div>
          <div className="mt-2 flex gap-2">
            <button className="btn flex-1" onClick={() => act(sb.rpc("taxi_set_status", { p_id: cur.id, p_status: cur.status === "accepted" ? "arrived" : "completed" }))}>{cur.status === "accepted" ? "Yetib keldim" : "Safarni yakunlash"}</button>
            <button className="lnk" onClick={() => act(sb.rpc("taxi_set_status", { p_id: cur.id, p_status: "cancelled" }))}>Rad etish</button>
          </div>
        </div>
      ) : online ? (
        <>
          <h2 className="font-bold">Yaqin buyurtmalar</h2>
          {!reqs.length && <p className="text-slate-400">Hozircha 7 km ichida buyurtma yoʻq.</p>}
          {reqs.map((r) => (
            <div key={r.id} className="card flex items-center gap-3">
              <span className="min-w-0 flex-1"><b className="block truncate">{r.from_text} → {r.to_text}</b><small className="text-slate-400">{r.dist_km} km uzoqlikda · ~{r.km} km · {sum(r.price)}</small></span>
              <button className="btn !px-4 !py-2 text-sm" onClick={() => act(sb.rpc("taxi_accept", { p_id: r.id }))}>Qabul</button>
            </div>
          ))}
        </>
      ) : <p className="text-slate-400">Oflayn — buyurtma kelmaydi. Onlayn boʻling (joylashuvga ruxsat kerak).</p>}
      <div className="grid grid-cols-2 gap-3">
        <div className="card"><small className="text-slate-400">Safarlar</small><b className="block text-xl">{stats.n}</b></div>
        <div className="card"><small className="text-slate-400">Sizga qoladi</small><b className="block text-xl">{sum(stats.sum - stats.com)}</b></div>
        <div className="card"><small className="text-slate-400">Jami</small><b className="block text-xl">{sum(stats.sum)}</b></div>
        <div className="card"><small className="text-slate-400">ELGO ulushi</small><b className="block text-xl">{sum(stats.com)}</b></div>
      </div>
    </div>
  );
}
