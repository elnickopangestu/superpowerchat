import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { replySupport } from "@/lib/ledger";

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Kamu harus masuk dulu." }, { status: 401 });
    }
    const body = await req.json();
    const replyMessage = (body.replyMessage || "").trim();

    // Hanya receiver Support yang boleh membalas
    const support = await (await import("@/lib/prisma")).db.support.findUnique({
      where: { id: params.id },
    });
    if (!support) {
      return NextResponse.json({ error: "Support tidak ditemukan." }, { status: 404 });
    }
    if (support.receiverId !== session.user.id) {
      return NextResponse.json({ error: "Bukan Support yang harus kamu balas." }, { status: 403 });
    }

    const result = await replySupport(params.id, replyMessage);
    return NextResponse.json({ ok: true, ...result });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Gagal membalas." }, { status: 400 });
  }
}
