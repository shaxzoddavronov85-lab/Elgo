import Link from "next/link";
import Shell from "@/components/Shell";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Home() {
  const sb = supabaseServer();
  const { data: list } = await sb.from("restaurants").select("id,name,emoji,is_open,eta").eq("is_blocked", false).order("name");
  return (
    <Shell title="Restoranlar">
      {!list?.length && <p className="text-slate-400">Hozircha restoranlar yoʻq.</p>}
      <div className="flex flex-col gap-3">
        {list?.map((r) =>
          r.is_open ? (
            <Link key={r.id} href={`/r/${r.id}`} className="card flex items-center gap-4">
              <span className="text-3xl">{r.emoji}</span>
              <span className="flex-1"><b className="block text-lg">{r.name}</b><small className="text-slate-400">{r.eta}</small></span>
              <span className="text-slate-500">›</span>
            </Link>
          ) : (
            <div key={r.id} className="card flex items-center gap-4 opacity-50">
              <span className="text-3xl">{r.emoji}</span>
              <span className="flex-1"><b className="block text-lg">{r.name}</b><small>Hozir yopiq</small></span>
            </div>
          )
        )}
      </div>
    </Shell>
  );
}
