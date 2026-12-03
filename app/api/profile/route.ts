import { authed, readJson } from "@/lib/api";
import { db } from "@/lib/prisma";
import { BIO_MAX } from "@/lib/social";

export const POST = authed(async (userId, req) => {
  const b = await readJson(req);
  const name = String(b.name ?? "").trim();
  const bio = String(b.bio ?? "").trim();
  if (name.length < 2 || name.length > 50) throw new Error("Nama 2–50 karakter.");
  if (bio.length > BIO_MAX) throw new Error("Bio maksimal 500 karakter.");
  await db.user.update({ where: { id: userId }, data: { name, bio } });
  return {};
});
