import { NextResponse } from "next/server";
import { encode, getToken } from "next-auth/jwt";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";

const MAX_AGE = 30 * 24 * 60 * 60;

/**
 * POST { userId }: pindah sesi ke akun tertaut.
 * Aturan:
 *  - harus ada tautan dari akun sekarang ke target, target tidak diblokir;
 *  - akun non-admin TIDAK boleh pindah ke akun ADMIN, kecuali itu akun asal sesi
 *    (supaya akun lain, mis. akun demo ber-password publik, tidak bisa dipakai masuk ke admin).
 */
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Kamu harus masuk dulu." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const targetId = String(body.userId ?? "");

  const link = await db.linkedAccount.findUnique({
    where: { userId_linkedUserId: { userId: session.user.id, linkedUserId: targetId } },
  });
  const target = link ? await db.user.findUnique({ where: { id: targetId } }) : null;
  if (!target || target.isBanned) return NextResponse.json({ error: "Akun tidak tersedia." }, { status: 403 });

  const secret = process.env.NEXTAUTH_SECRET;
  const current = await getToken({ req: req as any, secret });
  const originId = (current as any)?.originId ?? session.user.id;
  const me = await db.user.findUnique({ where: { id: session.user.id }, select: { role: true } });
  if (target.role === "ADMIN" && me?.role !== "ADMIN" && target.id !== originId) {
    return NextResponse.json({ error: "Masuk ke akun ini dengan password-nya." }, { status: 403 });
  }

  const jwt = await encode({
    secret: secret!,
    maxAge: MAX_AGE,
    token: {
      sub: target.id,
      id: target.id,
      name: target.name,
      email: target.email,
      username: target.username,
      role: target.role,
      isPro: target.isPro,
      originId: target.id === originId ? undefined : originId,
    } as any,
  });

  const custom = authOptions.cookies?.sessionToken;
  const secure = (process.env.NEXTAUTH_URL ?? "").startsWith("https://");
  const name = custom?.name ?? `${secure ? "__Secure-" : ""}next-auth.session-token`;
  const res = NextResponse.json({ ok: true, username: target.username });
  res.cookies.set(name, jwt, {
    httpOnly: true,
    path: "/",
    sameSite: (custom?.options as any)?.sameSite ?? "lax",
    secure: (custom?.options as any)?.secure ?? secure,
    maxAge: MAX_AGE,
  });
  return res;
}
