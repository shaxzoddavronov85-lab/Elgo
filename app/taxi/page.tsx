import Link from "next/link";
import Shell from "@/components/Shell";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Page() {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const { data: d } = await sb.from("drivers").select("status").eq("user_id", user!.id).maybeSingle();
  const t = !d ? ["Taksichi boʻlish", "Roʻyxatdan oʻting va ELGO bilan daromad qiling"] : d.status === "approved" ? ["Haydovchi paneli", "Buyurtmalarni qabul qiling"] : d.status === "pending" ? ["Ariza koʻrib chiqilmoqda", "Admin tasdiqlashini kuting"] : ["Ariza rad etilgan", "Admin bilan bogʻlaning"];
  return (
    <Shell title="Taksi">
      <div className="flex flex-col gap-3">
        <Link href="/taxi/call" className="card flex items-center gap-4"><span className="text-3xl">🚖</span><span className="flex-1"><b className="block text-lg">Taksi chaqirish</b><small className="text-slate-400">Xaritada manzilni belgilang, yaqin haydovchi keladi</small></span></Link>
        <Link href="/taxi/drive" className="card flex items-center gap-4"><span className="text-3xl">👨‍✈️</span><span className="flex-1"><b className="block text-lg">{t[0]}</b><small className="text-slate-400">{t[1]}</small></span></Link>
      </div>
    </Shell>
  );
}
