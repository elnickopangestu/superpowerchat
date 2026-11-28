import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { createGlobalSupport } from "@/lib/ledger";

const CATEGORIES = ["ALL", "GAMING", "MASAK", "EDUKASI", "MUSIK", "BISNIS", "PRO_ONLY", "RANDOM"];

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Kamu harus masuk dulu." }, { status: 401 });
    }
    const body = await req.json();
    const totalBudget = Number(body.totalBudget);
    const perCreatorAmount = Number(body.perCreatorAmount);
    const targetCount = Number(body.totalBudget); // dihitung server: floor(total / perCreator)
    const targetCategory = CATEGORIES.includes(body.targetCategory) ? body.targetCategory : "ALL";
    const message = (body.message || "").trim();

    const result = await createGlobalSupport(
      session.user.id,
      totalBudget,
      perCreatorAmount,
      targetCount,
      targetCategory,
      message
    );
    return NextResponse.json({ ok: true, ...result });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Gagal kirim Global Support." }, { status: 400 });
  }
}
