"use client";
import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { mapLink } from "@/lib/format";
import YandexPicker from "./YandexPicker";

type Addr = { id: string; label: string; text: string | null; lat: number | null; lng: number | null };

export default function AddressManager() {
  const [sb] = useState(() => supabaseBrowser());
  const [list, setList] = useState<Addr[]>([]);
  const [label, setLabel] = useState("Uy");
  const [text, setText] = useState("");
  const [pt, setPt] = useState<{ lat: number; lng: number } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const load = useCallback(async () => {
    const { data } = await sb.from("addresses").select("id,label,text,lat,lng").order("created_at");
    setList(data ?? []);
  }, [sb]);
  useEffect(() => { load(); }, [load]);
  const onPick = useCallback((p: { lat: number; lng: number }) => setPt(p), []);

  async function save() {
    if (!text.trim() && !pt) return setMsg({ ok: false, t: "Xaritada nuqta belgilang yoki manzilni yozing." });
    const { error } = await sb.from("addresses").insert({ label, text: text.trim() || null, lat: pt?.lat ?? null, lng: pt?.lng ?? null });
    if (error) return setMsg({ ok: false, t: error.message });
    setText(""); setMsg({ ok: true, t: "Manzil saqlandi." }); load();
  }
  async function del(id: string) { await sb.from("addresses").delete().eq("id", id); load(); }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-slate-400">Xaritaga bosib nuqtani belgilang va/yoki manzilni qoʻlda yozing.</p>
      <YandexPicker onChange={onPick} />
      <p className="text-sm text-slate-400">{pt ? "📍 Nuqta belgilandi" : "Nuqta hali belgilanmagan"}</p>
      <div className="flex gap-2">{["Uy", "Ish", "Boshqa"].map((l) => <button key={l} className={`chip ${label === l ? "chip-on" : ""}`} onClick={() => setLabel(l)}>{l}</button>)}</div>
      <input className="inp" placeholder="Koʻcha, uy raqami, moʻljal" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} />
      {msg && <p className={msg.ok ? "ok" : "err"} role="alert">{msg.t}</p>}
      <button className="btn" onClick={save}>Manzilni saqlash</button>
      <h2 className="mt-4 text-lg font-bold">Saqlangan manzillar</h2>
      {!list.length && <p className="text-slate-400">Hali manzil yoʻq.</p>}
      {list.map((a) => (
        <div key={a.id} className="card flex items-center gap-3">
          <span className="flex-1"><b>{a.label}</b>: {a.text ?? "Xaritadagi nuqta"} {mapLink(a.lat, a.lng) && <a className="lnk" href={mapLink(a.lat, a.lng)!} target="_blank" rel="noreferrer">📍</a>}</span>
          <button className="lnk" onClick={() => del(a.id)}>Oʻchirish</button>
        </div>
      ))}
    </div>
  );
}
