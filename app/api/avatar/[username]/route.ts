import { db } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Menyajikan foto profil. URL memakai ?v=<waktu ubah>, jadi aman di-cache selamanya.
export async function GET(_req: Request, { params }: { params: { username: string } }) {
  const u = await db.user.findUnique({ where: { username: params.username }, select: { id: true, isBanned: true } });
  const a = u && !u.isBanned ? await db.userAvatar.findUnique({ where: { userId: u.id } }) : null;
  if (!a) return new Response(null, { status: 404, headers: { "Cache-Control": "public, max-age=60" } });
  return new Response(new Uint8Array(a.data), {
    headers: {
      "Content-Type": a.mime,
      "Cache-Control": "public, max-age=31536000, immutable",
      // Berkas ini hanya gambar: cegah tebak-tipe dan eksekusi apa pun bila dibuka langsung.
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
