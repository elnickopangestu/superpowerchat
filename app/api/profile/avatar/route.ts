import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { AVATAR_MAX_BYTES, removeAvatar, saveAvatar } from "@/lib/avatar";

async function me() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;
  return db.user.findUnique({ where: { id: session.user.id }, select: { id: true, username: true, isBanned: true } });
}

// POST multipart/form-data, field "file": ganti foto profil sendiri
export async function POST(req: Request) {
  const u = await me();
  if (!u || u.isBanned) return NextResponse.json({ error: "Kamu harus masuk dulu." }, { status: 401 });
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new Error("Pilih foto dulu.");
    if (file.size > AVATAR_MAX_BYTES) throw new Error("Foto terlalu besar (maks. 400 KB setelah dikecilkan).");
    const url = await saveAvatar(u.id, u.username, new Uint8Array(await file.arrayBuffer()));
    return NextResponse.json({ ok: true, url });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Gagal menyimpan foto." }, { status: 400 });
  }
}

// DELETE: hapus foto (kembali ke inisial)
export async function DELETE() {
  const u = await me();
  if (!u) return NextResponse.json({ error: "Kamu harus masuk dulu." }, { status: 401 });
  await removeAvatar(u.id);
  return NextResponse.json({ ok: true });
}
