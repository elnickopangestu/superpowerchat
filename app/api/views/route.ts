import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { recordViews } from "@/lib/social";
import { readJson } from "@/lib/api";

export async function POST(req: Request) {
  const b = await readJson(req);
  const ids = Array.isArray(b.ids) ? b.ids.filter((x: unknown) => typeof x === "string") : [];
  const session = await getServerSession(authOptions);
  let key = session?.user?.id ?? "";
  const res = NextResponse.json({ ok: true });
  if (!key) {
    let anon = cookies().get("spc-anon")?.value;
    if (!anon) {
      anon = crypto.randomUUID();
      res.cookies.set("spc-anon", anon, { path: "/", maxAge: 31536000, sameSite: "lax", httpOnly: true });
    }
    key = "anon:" + anon;
  }
  await recordViews(ids, key).catch(() => {});
  return res;
}
