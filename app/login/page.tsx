"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

function normPhone(v: string) {
  let d = v.replace(/\D/g, "");
  if (d.length === 9) d = "998" + d;
  return d.length === 12 && d.startsWith("998") ? "+" + d : null;
}

export default function Login() {
  const router = useRouter();
  const [sb] = useState(() => supabaseBrowser());
  const [step, setStep] = useState<"menu" | "phone" | "code">("menu");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("error")) setErr("Google orqali kirish rad etildi. Qayta urinib koʻring.");
  }, []);

  async function google() {
    setErr(""); setBusy(true);
    const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin + "/auth/callback" } });
    if (error) { setErr("Google bilan kirib boʻlmadi."); setBusy(false); }
  }
  async function sendCode() {
    const p = normPhone(phone);
    if (!p) return setErr("Telefon raqam notoʻgʻri. Masalan: +998 90 123 45 67");
    setErr(""); setBusy(true);
    const { error } = await sb.auth.signInWithOtp({ phone: p });
    setBusy(false);
    if (error) return setErr("Kod yuborib boʻlmadi. Keyinroq urinib koʻring.");
    setStep("code");
  }
  async function verify() {
    const p = normPhone(phone)!;
    setErr(""); setBusy(true);
    const { error } = await sb.auth.verifyOtp({ phone: p, token: code.trim(), type: "sms" });
    setBusy(false);
    if (error) return setErr("Kod notoʻgʻri yoki muddati tugagan.");
    router.replace("/"); router.refresh();
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
      <div className="text-center">
        <h1 className="text-4xl font-extrabold tracking-tight">ELGO</h1>
        <p className="mt-1 text-slate-400">Har doim yoningizda</p>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      {step === "menu" && (
        <>
          <button className="card flex items-center justify-center gap-3 font-bold" onClick={google} disabled={busy}>Google bilan davom etish</button>
          <button className="btn" onClick={() => { setErr(""); setStep("phone"); }}>Telefon raqam bilan kirish</button>
        </>
      )}
      {step === "phone" && (
        <>
          <input className="inp" inputMode="tel" placeholder="+998 90 123 45 67" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <button className="btn" onClick={sendCode} disabled={busy}>Kod yuborish</button>
          <button className="lnk" onClick={() => setStep("menu")}>‹ Orqaga</button>
        </>
      )}
      {step === "code" && (
        <>
          <p className="text-center text-sm text-slate-400">Kod {normPhone(phone)} raqamiga yuborildi</p>
          <input className="inp text-center tracking-[.4em]" inputMode="numeric" placeholder="Kod" value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="btn" onClick={verify} disabled={busy || code.length < 4}>Tasdiqlash</button>
          <button className="lnk" onClick={() => { setCode(""); setStep("phone"); }}>Raqamni oʻzgartirish</button>
        </>
      )}
    </main>
  );
}
