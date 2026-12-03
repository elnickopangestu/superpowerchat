import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { Avatar } from "@/components/Avatar";
import { CountdownTimer } from "@/components/CountdownTimer";
import { ReplyForm } from "./reply-form";
import { formatRupiah, formatTanggalWaktu, STATUS_COLOR, STATUS_LABEL } from "@/lib/utils";

export const dynamic = "force-dynamic";

// Halaman chat/thread 1 Support: pesan Support + balasan Creator.
export default async function ChatPage({ params }: { params: { id: string } }) {
  const support = await db.support.findUnique({
    where: { id: params.id },
    include: {
      sender: { select: { id: true, username: true, name: true, avatarUrl: true } },
      receiver: { select: { id: true, username: true, name: true, avatarUrl: true } },
    },
  });
  if (!support) notFound();

  const session = await getServerSession(authOptions);
  const meId = session?.user?.id;
  const isParticipant = meId === support.senderId || meId === support.receiverId;
  if (!isParticipant) {
    return (
      <div className="mx-auto max-w-lg px-4 md:px-6 py-16 text-center">
        <h1 className="text-xl font-bold">Chat ini privat</h1>
        <p className="mt-2 text-sm text-ink-muted">Hanya pengirim dan Creator yang bisa melihat chat ini.</p>
        <Link href="/dashboard" className="mt-4 inline-block font-semibold text-primary-ink hover:underline">
          Ke Dashboard
        </Link>
      </div>
    );
  }

  const isReceiver = meId === support.receiverId;
  const canReply = isReceiver && support.status === "WAITING" && support.expiresAt.getTime() > Date.now();

  return (
    <div className="mx-auto max-w-2xl px-4 md:px-6 py-8">
      <div className="card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
          <div className="text-sm text-ink-muted">
            Support #{support.id.slice(-8).toUpperCase()} · {formatRupiah(support.amount)} ·{" "}
            <span className="font-semibold text-ink">
              {support.type === "GLOBAL_SUPPORT" ? "Global Support" : support.type === "SUPPORT_PAGE" ? "Support Page" : "Personal Chat"}
            </span>
          </div>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLOR[support.status]}`}>
            {STATUS_LABEL[support.status]}
          </span>
        </div>

        {/* Pesan Support dari sender */}
        <div className="mt-5 flex gap-3">
          <Avatar name={support.sender.name} username={support.sender.username} src={support.sender.avatarUrl} size={36} />
          <div className="max-w-[85%] rounded-lg rounded-tl-sm bg-surface-sunken px-4 md:px-6 py-3">
            <div className="text-xs font-semibold text-ink-muted">
              <Link href={`/profile/${support.sender.username}`} className="hover:underline">
                @{support.sender.username}
              </Link>{" "}
              · {formatTanggalWaktu(support.createdAt)}
            </div>
            <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{support.message}</p>
          </div>
        </div>

        {/* Balasan receiver */}
        {support.status === "REPLIED" && support.replyMessage && (
          <div className="mt-4 flex justify-end gap-3">
            <div className="max-w-[85%] rounded-lg rounded-tr-sm bg-primary-soft px-4 md:px-6 py-3">
              <div className="text-right text-xs font-semibold text-ink-muted">
                <Link href={`/profile/${support.receiver.username}`} className="hover:underline">
                  @{support.receiver.username}
                </Link>{" "}
                · {formatTanggalWaktu(support.repliedAt!)}
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{support.replyMessage}</p>
            </div>
            <Avatar name={support.receiver.name} username={support.receiver.username} src={support.receiver.avatarUrl} size={36} />
          </div>
        )}

        {support.status === "EXPIRED" && (
          <div className="mt-4 rounded-md bg-danger-soft p-4 text-sm text-danger">
            Tidak dibalas dalam 24 jam. Support <span className="font-bold">{formatRupiah(support.amount)}</span> sudah
            dikembalikan 100% ke Kredit @{support.sender.username}.
          </div>
        )}

        {/* Countdown + form balas */}
        {support.status === "WAITING" && (
          <div className="mt-5 border-t border-border pt-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-medium text-ink-muted">
                Deadline balas: {formatTanggalWaktu(support.expiresAt)}
              </span>
              <CountdownTimer target={support.expiresAt.toISOString()} />
            </div>
            {canReply && <ReplyForm supportId={support.id} />}
            {!canReply && isReceiver && (
              <p className="text-sm text-ink-muted">Menunggu kamu membalas sebelum deadline — atau uang kembali 100% ke pengirim.</p>
            )}
            {!canReply && !isReceiver && (
              <p className="text-sm text-ink-muted">
                Menunggu balasan dari @{support.receiver.username}. Kalau lewat 24 jam, Kredit kamu kembali 100% otomatis.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
