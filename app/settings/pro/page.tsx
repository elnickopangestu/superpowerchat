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
    <div className="mx-auto max-w-2xl px-4 md:px-6 py-8">
      <h1 className="text-[22px] md:text-[28px] font-extrabold leading-7 md:leading-[34px] tracking-[-0.015em]">Creator PRO</h1>
      <div className="mt-6">
        <ProActions
          isPro={me.isPro}
          proUntil={me.proUntil ? me.proUntil.toISOString() : null}
          color={me.supportPageColor || "#FD5D01"}
          hasBanner={!!me.supportPageBanner}
        />
      </div>
    </div>
  );
}
