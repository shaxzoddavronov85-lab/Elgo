import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import SignOut from "./SignOut";

export default async function Shell({ children, title }: { children: React.ReactNode; title?: string }) {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");
  const { data: p } = await sb.from("profiles").select("role").eq("id", user.id).single();
  const { count } = await sb.from("notifications").select("id", { count: "exact", head: true }).eq("is_read", false);
  return (
    <div className="mx-auto min-h-dvh max-w-2xl px-4 pb-10 pt-4">
      <header className="mb-4 flex items-center justify-between">
        <Link href="/" className="text-2xl font-extrabold tracking-tight">ELGO</Link>
        <SignOut />
      </header>
      <nav className="mb-5 flex flex-wrap gap-2 text-sm">
        <Link className="chip" href="/">Restoranlar</Link>
        <Link className="chip" href="/taxi">Taksi</Link>
        <Link className="chip" href="/orders">Buyurtmalar</Link>
        <Link className="chip" href="/addresses">Manzillar</Link>
        <Link className="chip" href="/restaurant">Restoran paneli</Link>
        <Link className="chip" href="/notifications">Bildirishnomalar{count ? <b className="ml-1 rounded-full bg-red-500 px-1.5 text-xs text-white">{count}</b> : null}</Link>
        {p?.role === "admin" && <Link className="chip" href="/admin">Admin</Link>}
      </nav>
      {title && <h1 className="mb-4 text-2xl font-extrabold">{title}</h1>}
      {children}
    </div>
  );
}
