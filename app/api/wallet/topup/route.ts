import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { topUp } from "@/lib/ledger";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Kamu harus masuk dulu." }, { status: 401 });
    }
    const body = await req.json();
    const amount = Number(body.amount);
    const result = await topUp(session.user.id, amount);
    return NextResponse.json({ ok: true, ...result });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Gagal beli Kredit." }, { status: 400 });
  }
}
