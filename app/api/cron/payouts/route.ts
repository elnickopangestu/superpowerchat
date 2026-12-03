import { NextResponse } from "next/server";
import { reconcilePayouts } from "@/lib/payouts";

export const dynamic = "force-dynamic";

// Rekonsiliasi harian: tanya Iris untuk payout yang masih PROCESSING (cadangan bila notifikasi terlewat).
async function run(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const r = await reconcilePayouts();
  return NextResponse.json({ ok: true, ...r, checkedAt: new Date().toISOString() });
}
export const GET = run;
export const POST = run;
