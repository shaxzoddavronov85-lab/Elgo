import { redirect } from "next/navigation";
import Shell from "@/components/Shell";
import AdminPanel from "@/components/AdminPanel";
import { supabaseServer } from "@/lib/supabase/server";

// Faqat role = 'admin' boʻlganlar kiradi. Ma'lumotlarni esa baza (RLS/RPC) ham himoya qiladi.
export default async function Page() {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const { data: p } = await sb.from("profiles").select("role").eq("id", user!.id).single();
  if (p?.role !== "admin") redirect("/");
  return <Shell title="Admin panel"><AdminPanel /></Shell>;
}
