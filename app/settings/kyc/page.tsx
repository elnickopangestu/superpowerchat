import { PageHeader } from "@/components/PageHeader";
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
    <>
      <PageHeader title="Verifikasi KTP (KYC)" fallback="/settings/preferences" />
      <div className="mx-auto max-w-2xl px-4 md:px-6 py-8">
      <p className="mt-1 text-sm text-ink-muted">
        Dapat Centang Biru ✓, bisa menerima Support di atas Rp500.000, dan bisa Withdraw.
      </p>
      <div className="mt-6">
        <KycForm verified={me.kycStatus === "VERIFIED"} />
      </div>
      </div>
    </>
  );
}
