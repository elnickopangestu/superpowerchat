import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

/** Bungkus handler API: wajib login, tangkap error bisnis jadi JSON 400. */
export function authed(fn: (userId: string, req: Request, ctx: any) => Promise<unknown>) {
  return async (req: Request, ctx: any) => {
    try {
      const session = await getServerSession(authOptions);
      if (!session?.user?.id) return NextResponse.json({ error: "Kamu harus masuk dulu." }, { status: 401 });
      const data = await fn(session.user.id, req, ctx);
      return NextResponse.json({ ok: true, ...(data as object) });
    } catch (e: any) {
      return NextResponse.json({ error: e?.message ?? "Terjadi kesalahan." }, { status: 400 });
    }
  };
}

export async function readJson(req: Request): Promise<any> {
  try {
    return await req.json();
  } catch {
    return {};
  }
}
