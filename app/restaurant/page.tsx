import Shell from "@/components/Shell";
import ActivateForm from "@/components/ActivateForm";
import RestaurantDashboard from "@/components/RestaurantDashboard";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Page() {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const { data } = await sb.from("restaurants").select("id,name,emoji,is_open").eq("owner_id", user!.id).limit(1);
  const r = data?.[0];
  return <Shell title={r ? `${r.emoji} ${r.name}` : "Restoran paneli"}>{r ? <RestaurantDashboard restaurant={r} /> : <ActivateForm />}</Shell>;
}
