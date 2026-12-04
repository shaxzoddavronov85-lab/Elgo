import Shell from "@/components/Shell";
import CancelButton from "@/components/CancelButton";
import { supabaseServer } from "@/lib/supabase/server";
import { sum, STATUS } from "@/lib/format";

export default async function Orders() {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const { data: list } = await sb.from("orders")
    .select("id,status,total,created_at,restaurants(name,emoji),order_items(name,qty)")
    .eq("customer_id", user!.id).order("created_at", { ascending: false });
  return (
    <Shell title="Buyurtmalarim">
      {!list?.length && <p className="text-slate-400">Hali buyurtma yoʻq.</p>}
      <div className="flex flex-col gap-3">
        {list?.map((o: any) => (
          <div key={o.id} className="card">
            <div className="flex justify-between"><b>{o.restaurants?.emoji} {o.restaurants?.name}</b><b>{sum(o.total)}</b></div>
            <p className="mt-1 text-sm text-slate-400">{o.order_items.map((i: any) => `${i.name} ×${i.qty}`).join(", ")}</p>
            <p className="mt-2 text-sm"><span className="font-bold text-cyan-300">{STATUS[o.status]}</span> · {new Date(o.created_at).toLocaleString("uz-UZ")} {o.status === "new" && <span className="ml-2"><CancelButton id={o.id} /></span>}</p>
          </div>
        ))}
      </div>
    </Shell>
  );
}
