import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { ProfileForm } from "./profile-form";
import { PageTitle } from "@/components/social/Tabs";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function EditProfilePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const t = getT();
  const u = await db.user.findUnique({ where: { id: session.user.id }, select: { name: true, bio: true, username: true, avatarUrl: true } });
  if (!u) redirect("/login");
  return (
    <div className="mx-auto max-w-[640px]">
      <PageTitle>{t("p.edit")}</PageTitle>
      <ProfileForm name={u.name} bio={u.bio ?? ""} username={u.username} avatarUrl={u.avatarUrl} />
    </div>
  );
}
