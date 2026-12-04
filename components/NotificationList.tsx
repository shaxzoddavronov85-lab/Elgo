"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function NotificationList() {
  const router = useRouter();
  const [sb] = useState(() => supabaseBrowser());
  const [list, setList] = useState<any[]>([]);
  const load = useCallback(async () => {
    const { data } = await sb.from("notifications").select("id,title,body,is_read,created_at").order("created_at", { ascending: false }).limit(50);
    setList(data ?? []); router.refresh();
  }, [sb, router]);
  useEffect(() => {
    load();
    let ch: any;
    sb.auth.getUser().then(({ data: { user } }) => {
      ch = sb.channel("notes").on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user!.id}` }, () => load()).subscribe();
    });
    return () => { if (ch) sb.removeChannel(ch); };
  }, [sb, load]);
  const unread = list.filter((n) => !n.is_read).length;
  return (
    <div className="flex flex-col gap-2">
      {unread > 0 && <button className="lnk self-end" onClick={async () => { await sb.from("notifications").update({ is_read: true }).eq("is_read", false); load(); }}>Hammasini oʻqilgan qilish</button>}
      {!list.length && <p className="text-slate-400">Bildirishnomalar yoʻq.</p>}
      {list.map((n) => (
        <button key={n.id} className={`card text-left ${n.is_read ? "opacity-60" : ""}`} onClick={async () => { if (!n.is_read) { await sb.from("notifications").update({ is_read: true }).eq("id", n.id); load(); } }}>
          <b>{!n.is_read && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-cyan-400" />}{n.title}</b>
          {n.body && <span className="block text-sm text-slate-400">{n.body}</span>}
          <small className="text-slate-500">{new Date(n.created_at).toLocaleString("uz-UZ")}</small>
        </button>
      ))}
    </div>
  );
}
