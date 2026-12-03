import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { PriceSetter } from "@/components/PriceSetter";

export const dynamic = "force-dynamic";

export default async function PriceSettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const me = await db.user.findUnique({ where: { id: session.user.id } });
  if (!me) redirect("/login");

  return (
    <div className="mx-auto max-w-2xl px-4 md:px-6 py-8">
      <h1 className="text-[22px] md:text-[28px] font-extrabold leading-7 md:leading-[34px] tracking-[-0.015em]">Berapa harga chat kamu?</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Harga bebas, minimal Rp1.000. Simpan dan langsung aktif, tidak perlu approval admin.
      </p>
      <div className="mt-6">
        <PriceSetter chatPrice={me.chatPrice} supportPagePrice={me.supportPagePrice} isVerified={me.isVerified} />
      </div>
    </div>
  );
}
