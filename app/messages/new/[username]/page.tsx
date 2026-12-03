import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { NewMessageForm } from "./new-message-form";
import { PageTitle } from "@/components/social/Tabs";
import { formatRupiah } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function NewMessagePage({ params }: { params: { username: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const u = await db.user.findUnique({ where: { username: params.username }, select: { id: true, username: true, chatPrice: true } });
  if (!u || u.id === session.user.id) notFound();
  return (
    <div className="mx-auto max-w-[640px]">
      <PageTitle>@{u.username}</PageTitle>
      <NewMessageForm username={u.username} price={formatRupiah(u.chatPrice)} />
    </div>
  );
}
