import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { Avatar } from "@/components/Avatar";
import { MessageForm } from "./message-form";
import { lazyExpire } from "@/lib/feed";
import { getT } from "@/lib/i18n/server";
import { formatRupiah, cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ConversationPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const me = session.user.id;
  const t = getT();
  await lazyExpire();
  const c = await db.conversation.findUnique({
    where: { id: params.id },
    include: {
      initiator: { select: { username: true, name: true, avatarUrl: true } },
      recipient: { select: { username: true, name: true, chatPrice: true, avatarUrl: true } },
      messages: { orderBy: { createdAt: "asc" }, take: 200 },
    },
  });
  if (!c || (c.initiatorId !== me && c.recipientId !== me)) notFound();
  const other = c.initiatorId === me ? c.recipient : c.initiator;
  const iAmInitiator = c.initiatorId === me;
  // Bisa mengetik: penerima selalu (request/vip); pengirim hanya di VIP (bayar rate card) atau setelah kedaluwarsa.
  const canSend = c.state === "VIP" || (c.state === "REQUEST" && !iAmInitiator) || (c.state === "EXPIRED" && iAmInitiator);
  const hint =
    c.state === "VIP" && iAmInitiator
      ? t("msg.vipHint", { amt: formatRupiah(c.recipient.chatPrice) })
      : c.state === "REQUEST" && !iAmInitiator
      ? t("msg.reqHint")
      : c.state === "EXPIRED" && iAmInitiator
      ? t("msg.vipHint", { amt: formatRupiah(c.recipient.chatPrice) })
      : "";
  return (
    <div className="mx-auto flex max-w-[640px] flex-col">
      <div className="sticky top-16 z-20 flex items-center gap-3 border-b border-border bg-bg px-4 py-3">
        <Link href="/messages" aria-label="Kembali" className="text-ink">
          <ArrowLeft size={22} />
        </Link>
        <Avatar name={other.name} username={other.username} src={other.avatarUrl} size={36} />
        <Link href={`/profile/${other.username}`} className="font-bold text-ink">
          {other.username}
        </Link>
        <span className="ml-auto rounded-full bg-surface-raised px-2 py-0.5 text-[11px] font-bold text-ink-muted">{c.state}</span>
      </div>
      <div className="flex flex-col gap-2 px-4 py-4">
        {c.messages.map((m) => {
          const mine = m.authorId === me;
          return (
            <div key={m.id} className={cn("max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2 text-sm md:text-[15px]", mine ? "ml-auto bg-primary text-on-primary" : "bg-surface-raised text-ink")}>
              {m.body}
            </div>
          );
        })}
      </div>
      {canSend && <MessageForm conversationId={c.id} hint={hint} />}
    </div>
  );
}
