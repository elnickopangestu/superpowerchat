import { PageHeader } from "@/components/PageHeader";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { ProActions } from "./pro-actions";

export const dynamic = "force-dynamic";

export default async function ProSettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const me = await db.user.findUnique({ where: { id: session.user.id } });
  if (!me) redirect("/login");

  return (
    <>
      <PageHeader title="Creator PRO" fallback="/settings/preferences" />
      <div className="mx-auto max-w-2xl px-4 md:px-6 py-8">
      <div className="mt-6">
        <ProActions
          isPro={me.isPro}
          proUntil={me.proUntil ? me.proUntil.toISOString() : null}
          color={me.supportPageColor || "#FD5D01"}
          hasBanner={!!me.supportPageBanner}
        />
      </div>
      </div>
    </>
  );
}
