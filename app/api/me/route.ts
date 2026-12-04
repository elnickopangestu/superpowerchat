import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Info user yang sedang login + saldo — dipakai untuk pengujian & form.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
  }
  const me = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      username: true,
      name: true,
      email: true,
      role: true,
      isVerified: true,
      isPro: true,
      blueForever: true,
      proUntil: true,
      kycStatus: true,
      chatPrice: true,
      supportPagePrice: true,
      kreditTersedia: true,
      kreditTerkunci: true,
      totalEarned: true,
      totalSupported: true,
    },
  });
  const waitingCount = await db.support.count({
    where: { senderId: session.user.id, status: "WAITING" },
  });
  return NextResponse.json({ ok: true, user: me, waitingCount });
}
