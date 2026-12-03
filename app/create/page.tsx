import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { CreateForm } from "./create-form";
import { PageTitle } from "@/components/social/Tabs";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function CreatePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const t = getT();
  const u = await db.user.findUnique({ where: { id: session.user.id }, select: { kreditTersedia: true } });
  return (
    <div className="mx-auto max-w-[640px]">
      <PageTitle>{t("c.title")}</PageTitle>
      <CreateForm balance={u?.kreditTersedia ?? 0} />
    </div>
  );
}
