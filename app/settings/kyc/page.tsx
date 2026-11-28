import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { KycForm } from "./kyc-form";

export const dynamic = "force-dynamic";

export default async function KycSettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const me = await db.user.findUnique({ where: { id: session.user.id } });
  if (!me) redirect("/login");

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Verifikasi KTP (KYC)</h1>
      <p className="mt-1 text-sm text-slate-500">
        Dapat Centang Biru ✓, bisa menerima Support di atas Rp 500.000, dan bisa Cairkan Kredit.
      </p>
      <div className="mt-6">
        <KycForm verified={me.kycStatus === "VERIFIED"} />
      </div>
    </div>
  );
}
