import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { startTopUp } from "@/lib/payments";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Kamu harus masuk dulu." }, { status: 401 });
    }
    const body = await req.json();
    const origin = process.env.NEXTAUTH_URL || new URL(req.url).origin;
    const result = await startTopUp(session.user.id, Number(body.amount), origin);
    return NextResponse.json({ ok: true, ...result });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Gagal Top Up." }, { status: 400 });
  }
}
