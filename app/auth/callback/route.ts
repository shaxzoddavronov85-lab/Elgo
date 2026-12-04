import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

// Google dan qaytgach kod sessiyaga almashtiriladi. Xato boʻlsa — kirish rad etiladi.
export async function GET(req: Request) {
  const { searchParams, origin } = new URL(req.url);
  const code = searchParams.get("code");
  if (code) {
    const { error } = await supabaseServer().auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(origin + "/");
  }
  return NextResponse.redirect(origin + "/login?error=1");
}
