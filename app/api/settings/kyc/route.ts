import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";

// MVP: KYC auto-approved setelah submit (tidak ada review manual).
// Langsung dapat status VERIFIED + Centang Biru.
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Kamu harus masuk dulu." }, { status: 401 });
    }
    const body = await req.json();
    const ktpNumber = (body.ktpNumber || "").trim();
    const ktpPhotoUrl = (body.ktpPhotoUrl || "").trim();
    const selfieUrl = (body.selfieUrl || "").trim();
    const bankName = (body.bankName || "").trim();
    const bankAccount = (body.bankAccount || "").trim();
    const bankHolder = (body.bankHolder || "").trim();

    if (!/^\d{16}$/.test(ktpNumber)) {
      return NextResponse.json({ error: "Nomor KTP harus 16 digit angka." }, { status: 400 });
    }
    if (!ktpPhotoUrl || !selfieUrl) {
      return NextResponse.json({ error: "Upload foto KTP dan selfie wajib." }, { status: 400 });
    }
    if (!bankName || !bankAccount || !bankHolder) {
      return NextResponse.json({ error: "Lengkapi data rekening." }, { status: 400 });
    }
    const norm = (v: string) => String(v).trim().replace(/\s+/g, " ").toLowerCase();
    if (norm(bankHolder) !== norm(body.ktpName || bankHolder)) {
      // Nama pemilik rekening harus sama dengan nama KTP (KTP name = name akun di MVP)
      return NextResponse.json(
        { error: "Nama pemilik rekening harus sama dengan nama KTP." },
        { status: 400 }
      );
    }

    await db.user.update({
      where: { id: session.user.id },
      data: {
        ktpNumber,
        ktpPhotoUrl,
        selfieUrl,
        bankName,
        bankAccount,
        bankHolder,
        kycStatus: "VERIFIED", // MVP: auto-approved
        isVerified: true, // Centang Biru langsung aktif
      },
    });

    return NextResponse.json({ ok: true, kycStatus: "VERIFIED" });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Gagal submit KYC." }, { status: 400 });
  }
}
