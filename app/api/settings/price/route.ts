import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { MIN_SUPPORT, HIGH_AMOUNT_THRESHOLD } from "@/lib/ledger";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Kamu harus masuk dulu." }, { status: 401 });
    }
    const body = await req.json();
    const chatPrice = Number(body.chatPrice);
    const different = Boolean(body.differentSupportPagePrice);
    const supportPagePrice = different ? Number(body.supportPagePrice) : null;

    const me = await db.user.findUnique({ where: { id: session.user.id } });
    if (!me) return NextResponse.json({ error: "User tidak ditemukan." }, { status: 404 });

    if (!Number.isInteger(chatPrice) || chatPrice < MIN_SUPPORT) {
      return NextResponse.json(
        { error: "Harga chat minimal Rp 1.000." },
        { status: 400 }
      );
    }
    if (chatPrice > HIGH_AMOUNT_THRESHOLD && !me.isVerified) {
      return NextResponse.json(
        { error: "Verifikasi KTP dulu untuk set harga di atas Rp 500.000" },
        { status: 400 }
      );
    }
    if (supportPagePrice !== null) {
      if (!Number.isInteger(supportPagePrice) || supportPagePrice < MIN_SUPPORT) {
        return NextResponse.json(
          { error: "Harga Support Page minimal Rp 1.000." },
          { status: 400 }
        );
      }
      if (supportPagePrice > HIGH_AMOUNT_THRESHOLD && !me.isVerified) {
        return NextResponse.json(
          { error: "Verifikasi KTP dulu untuk set harga di atas Rp 500.000" },
          { status: 400 }
        );
      }
    }

    await db.user.update({
      where: { id: me.id },
      data: {
        chatPrice,
        supportPagePrice: supportPagePrice ?? chatPrice,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Gagal simpan harga." }, { status: 400 });
  }
}
