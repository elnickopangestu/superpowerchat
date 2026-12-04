import bcrypt from "bcryptjs";
import { authed, readJson } from "@/lib/api";
import { db } from "@/lib/prisma";
import { linkPair, listLinked, unlinkPair } from "@/lib/accounts";

// GET: daftar akun tertaut (selain akun yang sedang dipakai)
export const GET = authed(async (userId) => ({ accounts: await listLinked(userId) }));

// POST { email, password }: tautkan akun lain (wajib tahu password-nya)
export const POST = authed(async (userId, req) => {
  const b = await readJson(req);
  const email = String(b.email ?? "").toLowerCase().trim();
  const password = String(b.password ?? "");
  const other = email ? await db.user.findUnique({ where: { email } }) : null;
  // Pesan sama untuk semua kegagalan agar tidak membocorkan email mana yang terdaftar.
  const fail = "Email atau password salah.";
  if (!other || !other.passwordHash || other.isBanned) throw new Error(fail);
  if (!(await bcrypt.compare(password, other.passwordHash))) throw new Error(fail);
  if (other.id === userId) throw new Error("Itu akun yang sedang kamu pakai.");
  await linkPair(userId, other.id);
  return { account: { id: other.id, username: other.username, name: other.name, isVerified: other.isVerified, isPro: other.isPro, blueForever: other.blueForever } };
});

// DELETE { userId }: lepas tautan
export const DELETE = authed(async (userId, req) => {
  const b = await readJson(req);
  await unlinkPair(userId, String(b.userId ?? ""));
  return {};
});
