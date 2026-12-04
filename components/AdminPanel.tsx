"use client";
import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { sum, STATUS } from "@/lib/format";

export default function AdminPanel() {
  const [sb] = useState(() => supabaseBrowser());
  const [tab, setTab] = useState<"s" | "r" | "o" | "d" | "t" | "c">("s");
  const [rests, setRests] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [taxi, setTaxi] = useState<any[]>([]);
  const [pct, setPct] = useState("12");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  const load = useCallback(async () => {
    const r = await sb.rpc("admin_restaurants");
    const o = await sb.from("orders").select("id,status,subtotal,commission,total,created_at,restaurants(name)").order("created_at", { ascending: false }).limit(200);
    const d = await sb.from("drivers").select("user_id,full_name,phone,car,plate,status,created_at").order("created_at", { ascending: false });
    const t = await sb.from("taxi_requests").select("id,status,price,commission,category,created_at").order("created_at", { ascending: false }).limit(100);
    setTaxi(t.data ?? []);
    const s = await sb.from("app_settings").select("commission_pct").eq("id", 1).single();
    setRests(r.data ?? []); setOrders(o.data ?? []); setDrivers(d.data ?? []);
    if (s.data) setPct(String(s.data.commission_pct));
  }, [sb]);
  useEffect(() => { load(); }, [load]);

  const run = async (p: PromiseLike<{ error: { message: string } | null }>, ok = "Saqlandi.") => {
    const { error } = await p; setMsg({ ok: !error, t: error?.message ?? ok }); load();
  };
  const done = orders.filter((o) => o.status === "delivered");
  const tot = done.reduce((a, o) => a + o.subtotal, 0);
  const com = done.reduce((a, o) => a + o.commission, 0);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {([["s", "Statistika"], ["r", "Restoranlar"], ["o", "Buyurtmalar"], ["d", "Haydovchilar"], ["t", "Taksi"], ["c", "Sozlamalar"]] as const).map(([k, l]) =>
          <button key={k} className={`chip ${tab === k ? "chip-on" : ""}`} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {msg && <p className={msg.ok ? "ok" : "err"} role="alert">{msg.t}</p>}

      {tab === "s" && (
        <div className="grid grid-cols-2 gap-3">
          <div className="card"><small className="text-slate-400">Jami buyurtmalar</small><b className="block text-xl">{orders.length}</b></div>
          <div className="card"><small className="text-slate-400">Yetkazilgan</small><b className="block text-xl">{done.length}</b></div>
          <div className="card"><small className="text-slate-400">Aylanma</small><b className="block text-xl">{sum(tot)}</b></div>
          <div className="card"><small className="text-slate-400">Sizning daromad</small><b className="block text-xl">{sum(com)}</b></div>
        </div>
      )}

      {tab === "r" && (
        <>
          {rests.map((r) => {
            const mine = done.filter((o: any) => o.restaurants?.name === r.name);
            return (
              <div key={r.id} className="card">
                <div className="flex items-center gap-2"><b className="flex-1">{r.emoji} {r.name}</b>
                  <button className={`chip ${r.is_blocked ? "" : "chip-on"}`} onClick={() => run(sb.rpc("admin_set_blocked", { p_id: r.id, p_blocked: !r.is_blocked }))}>{r.is_blocked ? "Bloklangan" : "Faol"}</button></div>
                <p className="mt-1 text-sm text-slate-400">Kirish kodi: <b className="select-all text-white">{r.code}</b> · {r.owner_id ? "faollashgan" : "hali kirmagan"}</p>
                <p className="text-sm text-slate-400">Yetkazilgan: {mine.length} · aylanma {sum(mine.reduce((a: number, o: any) => a + o.subtotal, 0))} · ulushingiz {sum(mine.reduce((a: number, o: any) => a + o.commission, 0))}</p>
              </div>
            );
          })}
          <h2 className="mt-2 font-bold">Yangi restoran qoʻshish</h2>
          <input className="inp" placeholder="Restoran nomi" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn" disabled={!name.trim()} onClick={async () => {
            const { data, error } = await sb.rpc("admin_create_restaurant", { p_name: name });
            setMsg({ ok: !error, t: error ? error.message : `Restoran qoʻshildi. Kirish kodi: ${data} — restoranga bering.` });
            if (!error) setName(""); load();
          }}>Restoran qoʻshish va kod olish</button>
        </>
      )}

      {tab === "o" && (!orders.length ? <p className="text-slate-400">Buyurtma yoʻq.</p> : orders.map((o: any) => (
        <div key={o.id} className="card flex items-center justify-between text-sm">
          <span><b>{o.restaurants?.name}</b><small className="block text-slate-400">{new Date(o.created_at).toLocaleString("uz-UZ")}</small></span>
          <span className="text-right"><b>{sum(o.total)}</b><small className="block text-slate-400">{STATUS[o.status]} · ulush {sum(o.commission)}</small></span>
        </div>
      )))}

      {tab === "d" && (!drivers.length ? <p className="text-slate-400">Haydovchi arizalari yoʻq.</p> : drivers.map((d) => (
        <div key={d.user_id} className="card">
          <b>{d.full_name}</b> <span className="text-sm text-slate-400">{d.phone}</span>
          <p className="text-sm text-slate-400">{d.car} · {d.plate} · holat: {d.status}</p>
          <div className="mt-2 flex gap-2">
            {d.status !== "approved" && <button className="chip chip-on" onClick={() => run(sb.rpc("admin_set_driver_status", { p_user: d.user_id, p_status: "approved" }))}>Tasdiqlash</button>}
            {d.status !== "rejected" && <button className="chip" onClick={() => run(sb.rpc("admin_set_driver_status", { p_user: d.user_id, p_status: "rejected" }))}>Rad etish</button>}
          </div>
        </div>
      )))}

      {tab === "t" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="card"><small className="text-slate-400">Yakunlangan safarlar</small><b className="block text-xl">{taxi.filter((x) => x.status === "completed").length}</b></div>
            <div className="card"><small className="text-slate-400">Taksidan daromad</small><b className="block text-xl">{sum(taxi.filter((x) => x.status === "completed").reduce((a, x) => a + x.commission, 0))}</b></div>
          </div>
          {taxi.map((x) => <div key={x.id} className="card flex justify-between text-sm"><span>{x.category} · {x.status}<small className="block text-slate-400">{new Date(x.created_at).toLocaleString("uz-UZ")}</small></span><b>{sum(x.price)}</b></div>)}
        </>
      )}

      {tab === "c" && (
        <>
          <label className="text-sm text-slate-400">ELGO foizi (buyurtma narxidan, 0–30%)</label>
          <input className="inp" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} />
          <button className="btn" onClick={() => { const v = parseFloat(pct.replace(",", ".")); run(sb.rpc("admin_set_commission", { p_pct: v }), "Foiz saqlandi. Yangi buyurtmalarga qoʻllanadi."); }}>Saqlash</button>
        </>
      )}
    </div>
  );
}
