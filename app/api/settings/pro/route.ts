import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { subscribePro } from "@/lib/pro-server";

// PRO (harga di lib/pro.ts) / 30 hari, dibayar dari Kredit (lib/pro-server.ts).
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
      const r = await subscribePro(me.id); // dibayar dari Kredit
      return NextResponse.json({ ok: true, proUntil: r.proUntil });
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
      const color = (body.color || "#FD5D01").trim();
      const banner = (body.banner || "").trim();
      await db.user.update({
        where: { id: me.id },
        data: {
          supportPageColor: /^#[0-9A-Fa-f]{6}$/.test(color) ? color : "#FD5D01",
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
