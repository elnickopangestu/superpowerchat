import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { syncPayout } from "@/lib/payouts";

export const dynamic = "force-dynamic";

// GET: cek status payout milik sendiri ke Iris lalu terapkan (idempotent)
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Kamu harus masuk dulu." }, { status: 401 });
  try {
    const p = await syncPayout(params.id, session.user.id);
    return NextResponse.json({ ok: true, status: p.status });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Gagal cek status." }, { status: 400 });
  }
}
