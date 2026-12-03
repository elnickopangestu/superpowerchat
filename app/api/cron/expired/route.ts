import { NextResponse } from "next/server";
import { checkExpiredSupports } from "@/lib/ledger";
import { runExpiry } from "@/lib/social";

export const dynamic = "force-dynamic";

// Cron Job tiap 5 menit via Vercel Cron (vercel.json).
// Isinya cuma panggil checkExpiredSupports().
async function run(req: Request) {
  // Kalau CRON_SECRET diset (produksi), wajib header "Authorization: Bearer <secret>"
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }
  const result = await checkExpiredSupports();
  await runExpiry();
  return NextResponse.json({ ok: true, ...result, checkedAt: new Date().toISOString() });
}

export async function GET(req: Request) {
  return run(req);
}

export async function POST(req: Request) {
  return run(req);
}
