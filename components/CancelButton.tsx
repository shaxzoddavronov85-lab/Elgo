"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function CancelButton({ id }: { id: string }) {
  const router = useRouter();
  const [err, setErr] = useState("");
  return (
    <>
      <button className="lnk" onClick={async () => {
        const { error } = await supabaseBrowser().rpc("set_order_status", { p_order: id, p_status: "cancelled" });
        if (error) setErr(error.message); else router.refresh();
      }}>Bekor qilish</button>
      {err && <span className="err ml-2">{err}</span>}
    </>
  );
}
