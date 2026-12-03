// Foto profil: validasi dan penyimpanan. Hanya JPEG/PNG/WebP (SVG sengaja ditolak: bisa memuat skrip).
import { db } from "@/lib/prisma";

export const AVATAR_MAX_BYTES = 400 * 1024; // klien mengecilkan ke ~384px, biasanya < 60KB

/** Kenali tipe gambar dari byte awal (bukan dari nama file / header klien yang bisa dipalsukan). */
export function sniffImage(b: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 12 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (
    b.length > 12 &&
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && // RIFF
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50 // WEBP
  )
    return "image/webp";
  return null;
}

export async function saveAvatar(userId: string, username: string, bytes: Uint8Array) {
  if (bytes.length === 0) throw new Error("File kosong.");
  if (bytes.length > AVATAR_MAX_BYTES) throw new Error("Foto terlalu besar (maks. 400 KB setelah dikecilkan).");
  const mime = sniffImage(bytes);
  if (!mime) throw new Error("Format foto harus JPG, PNG, atau WebP.");
  const data = Buffer.from(bytes);
  await db.userAvatar.upsert({
    where: { userId },
    update: { mime, data },
    create: { userId, mime, data },
  });
  // ?v= membuat cache browser dan CDN langsung berganti saat foto diubah
  const url = `/api/avatar/${encodeURIComponent(username)}?v=${Date.now()}`;
  await db.user.update({ where: { id: userId }, data: { avatarUrl: url } });
  return url;
}

export async function removeAvatar(userId: string) {
  await db.userAvatar.deleteMany({ where: { userId } });
  await db.user.update({ where: { id: userId }, data: { avatarUrl: null } });
}
