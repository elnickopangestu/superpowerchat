import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { syncOrder } from "@/lib/payments";

export const dynamic = "force-dynamic";

// GET: cek status order milik sendiri ke Midtrans lalu terapkan (idempotent)
export async function GET(_req: Request, { params }: { params: { orderId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Kamu harus masuk dulu." }, { status: 401 });
  try {
    const o = await syncOrder(session.user.id, params.orderId);
    return NextResponse.json({ ok: true, status: o.status, amount: o.amount });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Gagal cek status." }, { status: 400 });
  }
}
