import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { sendSupport } from "@/lib/ledger";
import { supportFromProfile } from "@/lib/social";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Kamu harus masuk dulu." }, { status: 401 });
    }
    const body = await req.json();
    const receiverUsername = (body.receiverUsername || "").trim();
    const amount = Number(body.amount);
    const message = (body.message || "").trim();
    const type = ["PERSONAL_CHAT", "SUPPORT_PAGE", "GLOBAL_SUPPORT"].includes(body.type)
      ? body.type
      : "PERSONAL_CHAT";

    // Support dari profil/Support Page: status bertarget (claim 2 kata, 24 jam, tampil di feeds).
    if (type === "SUPPORT_PAGE") {
      const r = await supportFromProfile(session.user.id, receiverUsername, amount, message);
      return NextResponse.json({ ok: true, ...r });
    }

    const receiver = await db.user.findUnique({ where: { username: receiverUsername } });
    if (!receiver) {
      return NextResponse.json({ error: "Creator tidak ditemukan." }, { status: 404 });
    }

    const result = await sendSupport(session.user.id, receiver.id, amount, message, type);
    return NextResponse.json({ ok: true, ...result });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Gagal kirim Support." }, { status: 400 });
  }
}
