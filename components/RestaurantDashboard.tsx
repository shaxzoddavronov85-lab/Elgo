"use client";
import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { sum, STATUS, NEXT, mapLink } from "@/lib/format";

type R = { id: string; name: string; emoji: string; is_open: boolean };

export default function RestaurantDashboard({ restaurant }: { restaurant: R }) {
  const [sb] = useState(() => supabaseBrowser());
  const [tab, setTab] = useState<"o" | "m" | "h">("o");
  const [open, setOpen] = useState(restaurant.is_open);
  const [orders, setOrders] = useState<any[]>([]);
  const [menu, setMenu] = useState<any[]>([]);
  const [err, setErr] = useState("");
  const [nn, setNn] = useState(""); const [np, setNp] = useState(""); const [ne, setNe] = useState("");

  const load = useCallback(async () => {
    const o = await sb.from("orders").select("id,status,subtotal,commission,total,address_text,lat,lng,note,created_at,order_items(name,qty)")
      .eq("restaurant_id", restaurant.id).order("created_at", { ascending: false });
    const m = await sb.from("menu_items").select("id,name,price,emoji,is_available").eq("restaurant_id", restaurant.id).order("created_at");
    setOrders(o.data ?? []); setMenu(m.data ?? []);
  }, [sb, restaurant.id]);

  useEffect(() => {
    load();
    const ch = sb.channel("orders-" + restaurant.id)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `restaurant_id=eq.${restaurant.id}` }, () => load())
      .subscribe();
    return () => { sb.removeChannel(ch); };
  }, [sb, restaurant.id, load]);

  const run = async (p: PromiseLike<{ error: { message: string } | null }>) => { const { error } = await p; setErr(error?.message ?? ""); load(); };
  const done = orders.filter((o) => o.status === "delivered");
  const tot = done.reduce((a, o) => a + o.subtotal, 0);
  const com = done.reduce((a, o) => a + o.commission, 0);
  const active = orders.filter((o) => !["delivered", "cancelled"].includes(o.status)).length;

  return (
    <div className="flex flex-col gap-3">
      <div className="card flex items-center justify-between">
        <span><b>Buyurtma qabul qilish</b><small className="block text-slate-400">{open ? "Ochiq" : "Yopiq — mijozlarga koʻrinmaydi"}</small></span>
        <button className={`chip ${open ? "chip-on" : ""}`} onClick={async () => { const v = !open; setOpen(v); await run(sb.from("restaurants").update({ is_open: v }).eq("id", restaurant.id)); }}>{open ? "Ochiq" : "Yopiq"}</button>
      </div>
      <div className="flex gap-2">
        {([["o", `Buyurtmalar (${active})`], ["m", "Menyu"], ["h", "Hisobot"]] as const).map(([k, l]) => <button key={k} className={`chip ${tab === k ? "chip-on" : ""}`} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {err && <p className="err" role="alert">{err}</p>}

      {tab === "o" && (!orders.length ? <p className="text-slate-400">Hali buyurtma yoʻq.</p> : orders.map((o) => (
        <div key={o.id} className="card">
          <div className="flex justify-between"><b>{new Date(o.created_at).toLocaleString("uz-UZ")}</b><b>{sum(o.subtotal)}</b></div>
          <p className="mt-1 text-sm text-slate-400">{o.order_items.map((i: any) => `${i.name} ×${i.qty}`).join(", ")}</p>
          <p className="mt-1 text-sm">Manzil: {o.address_text ?? "Xaritadagi nuqta"} {mapLink(o.lat, o.lng) && <a className="lnk" href={mapLink(o.lat, o.lng)!} target="_blank" rel="noreferrer">📍 xaritada</a>}</p>
          {o.note && <p className="text-sm text-slate-400">Izoh: {o.note}</p>}
          <div className="mt-2 flex items-center gap-2">
            <span className="chip chip-on">{STATUS[o.status]}</span>
            {NEXT[o.status] && <button className="btn ml-auto !px-4 !py-2 text-sm" onClick={() => run(sb.rpc("set_order_status", { p_order: o.id, p_status: NEXT[o.status].to }))}>{NEXT[o.status].label}</button>}
            {["new", "preparing"].includes(o.status) && <button className="lnk" onClick={() => run(sb.rpc("set_order_status", { p_order: o.id, p_status: "cancelled" }))}>Bekor</button>}
          </div>
        </div>
      )))}

      {tab === "m" && (
        <>
          {menu.map((m) => (
            <div key={m.id} className="card flex items-center gap-2">
              <span className="text-xl">{m.emoji}</span>
              <span className="min-w-0 flex-1 truncate font-bold">{m.name}</span>
              <input className="inp !w-28 !py-2" inputMode="numeric" defaultValue={m.price} aria-label="Narx"
                onBlur={(e) => { const v = parseInt(e.target.value); if (v !== m.price) run(sb.from("menu_items").update({ price: v }).eq("id", m.id)); }} />
              <button className={`chip ${m.is_available ? "chip-on" : ""}`} onClick={() => run(sb.from("menu_items").update({ is_available: !m.is_available }).eq("id", m.id))}>{m.is_available ? "Bor" : "Yoʻq"}</button>
              <button className="lnk" onClick={() => run(sb.from("menu_items").delete().eq("id", m.id))}>Oʻchirish</button>
            </div>
          ))}
          <h2 className="mt-3 font-bold">Mahsulot qoʻshish</h2>
          <input className="inp" placeholder="Nomi" maxLength={80} value={nn} onChange={(e) => setNn(e.target.value)} />
          <input className="inp" inputMode="numeric" placeholder="Narxi (soʻm, kamida 1 000)" value={np} onChange={(e) => setNp(e.target.value)} />
          <input className="inp" placeholder="Emoji (ixtiyoriy) 🍜" maxLength={4} value={ne} onChange={(e) => setNe(e.target.value)} />
          <button className="btn" onClick={async () => {
            await run(sb.from("menu_items").insert({ restaurant_id: restaurant.id, name: nn.trim(), price: parseInt(np), emoji: ne.trim() || "🍽️" }));
            setNn(""); setNp(""); setNe("");
          }} disabled={!nn.trim() || !(parseInt(np) >= 1000)}>Qoʻshish</button>
        </>
      )}

      {tab === "h" && (
        <div className="grid grid-cols-2 gap-3">
          <div className="card"><small className="text-slate-400">Yetkazilgan</small><b className="block text-xl">{done.length}</b></div>
          <div className="card"><small className="text-slate-400">Jarayonda</small><b className="block text-xl">{active}</b></div>
          <div className="card"><small className="text-slate-400">Aylanma</small><b className="block text-xl">{sum(tot)}</b></div>
          <div className="card"><small className="text-slate-400">ELGO ulushi</small><b className="block text-xl">{sum(com)}</b></div>
          <div className="card col-span-2"><small className="text-slate-400">Sizga qoladi</small><b className="block text-xl">{sum(tot - com)}</b></div>
        </div>
      )}
    </div>
  );
}
