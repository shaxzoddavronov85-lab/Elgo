import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import Checkout from "@/components/Checkout";
import { supabaseServer } from "@/lib/supabase/server";

export default async function RestaurantPage({ params }: { params: { id: string } }) {
  const sb = supabaseServer();
  const { data: r } = await sb.from("restaurants").select("id,name,emoji,is_open,eta").eq("id", params.id).eq("is_blocked", false).maybeSingle();
  if (!r) notFound();
  const [{ data: menu }, { data: addrs }, { data: st }] = await Promise.all([
    sb.from("menu_items").select("id,name,price,emoji").eq("restaurant_id", r.id).eq("is_available", true).order("created_at"),
    sb.from("addresses").select("id,label,text,lat,lng").order("created_at"),
    sb.from("app_settings").select("delivery_fee").eq("id", 1).single(),
  ]);
  return (
    <Shell title={`${r.emoji} ${r.name}`}>
      {!r.is_open ? <p className="err">Restoran hozir buyurtma qabul qilmayapti.</p> :
        <Checkout restaurantId={r.id} menu={menu ?? []} addresses={addrs ?? []} deliveryFee={st?.delivery_fee ?? 0} />}
    </Shell>
  );
}
