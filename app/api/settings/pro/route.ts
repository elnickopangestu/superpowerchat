import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { dokuRecurring } from "@/lib/doku-mock";

// PRO Rp 50.000 / bulan via Mock DOKU Recurring.
// Body: { action: "subscribe" | "cancel" | "customize", color?, banner? }
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Kamu harus masuk dulu." }, { status: 401 });
    }
    const body = await req.json();
    const action = body.action || "subscribe";
    const me = await db.user.findUnique({ where: { id: session.user.id } });
    if (!me) return NextResponse.json({ error: "User tidak ditemukan." }, { status: 404 });

    if (action === "subscribe") {
      if (me.isPro && me.proUntil && me.proUntil.getTime() > Date.now()) {
        return NextResponse.json({ error: "PRO masih aktif sampai " + me.proUntil.toISOString() }, { status: 400 });
      }
      const rec = await dokuRecurring(50000); // Mock DOKU Recurring
      if (!rec.success) throw new Error("Pembayaran PRO gagal. Coba lagi.");
      const startAt = new Date();
      const endAt = new Date(startAt.getTime() + 30 * 24 * 60 * 60 * 1000);
      await db.proSubscription.create({
        data: {
          userId: me.id,
          amount: 50000,
          status: "ACTIVE",
          startAt,
          endAt,
          dokuRecurringId: rec.recurringId,
        },
      });
      // Pembayaran PRO via DOKU (di luar Kredit), dicatat di Ledger tanpa mengubah saldo.
      const tersedia = me.kreditTersedia;
      await db.ledger.create({
        data: {
          userId: me.id,
          type: "PRO_PAYMENT",
          amount: -50000,
          balanceAfter: tersedia,
          description: `Langganan PRO Rp 50.000/bulan via DOKU (${rec.recurringId})`,
        },
      });
      await db.user.update({
        where: { id: me.id },
        data: { isPro: true, proUntil: endAt },
      });
      return NextResponse.json({ ok: true, proUntil: endAt });
    }

    if (action === "cancel") {
      await db.user.update({
        where: { id: me.id },
        data: { isPro: false },
      });
      await db.proSubscription.updateMany({
        where: { userId: me.id, status: "ACTIVE" },
        data: { status: "EXPIRED" },
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "customize") {
      if (!me.isPro) {
        return NextResponse.json(
          { error: "Kustomisasi Support Page khusus Creator PRO." },
          { status: 403 }
        );
      }
      const color = (body.color || "#1E90FF").trim();
      const banner = (body.banner || "").trim();
      await db.user.update({
        where: { id: me.id },
        data: {
          supportPageColor: /^#[0-9A-Fa-f]{6}$/.test(color) ? color : "#1E90FF",
          supportPageBanner: banner || null,
        },
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Aksi tidak dikenal." }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Gagal memproses PRO." }, { status: 400 });
  }
}
