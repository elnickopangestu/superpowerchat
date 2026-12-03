import { getServerSession } from "next-auth";
import { notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";

/**
 * Guard admin. Role dicek ulang ke database (bukan dari JWT) supaya
 * pencabutan akses admin / ban langsung berlaku tanpa menunggu token habis.
 * Non-admin mendapat 404 agar keberadaan panel tidak terlihat.
 */
export async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) notFound();
  const me = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, username: true, role: true, isBanned: true, passwordHash: true },
  });
  if (!me || me.role !== "ADMIN" || me.isBanned) notFound();
  return me;
}

export async function audit(adminId: string, action: string, detail: string, targetId?: string) {
  await db.auditLog.create({ data: { adminId, action, detail, targetId: targetId ?? null } });
}
