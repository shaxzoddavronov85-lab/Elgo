"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { sum } from "@/lib/format";

type Item = { id: string; name: string; price: number; emoji: string };
type Addr = { id: string; label: string; text: string | null; lat: number | null; lng: number | null };

export default function Checkout({ restaurantId, menu, addresses, deliveryFee }: { restaurantId: string; menu: Item[]; addresses: Addr[]; deliveryFee: number }) {
  const router = useRouter();
  const [sb] = useState(() => supabaseBrowser());
  const [cart, setCart] = useState<Record<string, number>>({});
  const [addrId, setAddrId] = useState(addresses[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const sub = menu.reduce((a, m) => a + (cart[m.id] ?? 0) * m.price, 0);
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const add = (id: string, d: number) => setCart((c) => ({ ...c, [id]: Math.max(0, (c[id] ?? 0) + d) }));

  async function order() {
    const a = addresses.find((x) => x.id === addrId);
    if (!a) return setErr("Avval yetkazish manzilini qoʻshing.");
    setErr(""); setBusy(true);
    const items = Object.entries(cart).filter(([, q]) => q > 0).map(([item_id, qty]) => ({ item_id, qty }));
    const { error } = await sb.rpc("place_food_order", {
      p_restaurant: restaurantId, p_address_text: a.text ?? "Xaritada belgilangan nuqta", p_lat: a.lat, p_lng: a.lng, p_items: items, p_note: note || null,
    });
    setBusy(false);
    if (error) return setErr(error.message);
    router.push("/orders");
  }

  return (
    <div className="flex flex-col gap-3">
      {!menu.length && <p className="text-slate-400">Menyu hali toʻldirilmagan.</p>}
      {menu.map((m) => (
        <div key={m.id} className="card flex items-center gap-3">
          <span className="text-2xl">{m.emoji}</span>
          <span className="flex-1"><b className="block">{m.name}</b><small className="text-slate-400">{sum(m.price)}</small></span>
          <button className="chip" aria-label="Kamaytirish" onClick={() => add(m.id, -1)}>−</button>
          <b className="w-5 text-center">{cart[m.id] ?? 0}</b>
          <button className="chip" aria-label="Koʻpaytirish" onClick={() => add(m.id, 1)}>+</button>
        </div>
      ))}
      {count > 0 && (
        <>
          {addresses.length ? (
            <select className="inp" value={addrId} onChange={(e) => setAddrId(e.target.value)}>
              {addresses.map((a) => <option key={a.id} value={a.id}>{a.label}: {a.text ?? "Xaritadagi nuqta"}</option>)}
            </select>
          ) : <p className="err">Yetkazish manzili yoʻq. <Link className="underline" href="/addresses">Manzil qoʻshing</Link></p>}
          <Link href="/addresses" className="lnk">+ Yangi manzil (xaritada)</Link>
          <input className="inp" placeholder="Izoh (ixtiyoriy)" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          <p className="font-bold">Jami: {sum(sub + deliveryFee)} <span className="text-sm font-normal text-slate-400">(yetkazish {sum(deliveryFee)} bilan, naqd toʻlov)</span></p>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn" onClick={order} disabled={busy}>Buyurtma berish</button>
        </>
      )}
    </div>
  );
}
