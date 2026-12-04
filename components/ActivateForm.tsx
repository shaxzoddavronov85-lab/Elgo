"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function ActivateForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function go() {
    setErr(""); setBusy(true);
    const { error } = await supabaseBrowser().rpc("claim_restaurant", { p_code: code });
    setBusy(false);
    if (error) return setErr(error.message);
    router.refresh();
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-slate-400">ELGO sizga bergan restoran kodini kiriting.</p>
      <input className="inp uppercase" placeholder="MILLIY-AB12CD" value={code} onChange={(e) => setCode(e.target.value)} />
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" onClick={go} disabled={busy || code.trim().length < 5}>Faollashtirish</button>
    </div>
  );
}
