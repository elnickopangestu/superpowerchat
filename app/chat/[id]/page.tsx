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
      sender: { select: { id: true, username: true, name: true } },
      receiver: { select: { id: true, username: true, name: true } },
    },
  });
  if (!support) notFound();

  const session = await getServerSession(authOptions);
  const meId = session?.user?.id;
  const isParticipant = meId === support.senderId || meId === support.receiverId;
  if (!isParticipant) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-xl font-bold">Chat ini privat</h1>
        <p className="mt-2 text-sm text-slate-500">Hanya pengirim dan Creator yang bisa melihat chat ini.</p>
        <Link href="/dashboard" className="mt-4 inline-block font-semibold text-primary hover:underline">
          Ke Dashboard
        </Link>
      </div>
    );
  }

  const isReceiver = meId === support.receiverId;
  const canReply = isReceiver && support.status === "WAITING" && support.expiresAt.getTime() > Date.now();

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="text-sm text-slate-500">
            Support #{support.id.slice(-8).toUpperCase()} · {formatRupiah(support.amount)} ·{" "}
            <span className="font-semibold text-slate-700">
              {support.type === "GLOBAL_SUPPORT" ? "Global Support" : support.type === "SUPPORT_PAGE" ? "Support Page" : "Personal Chat"}
            </span>
          </div>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLOR[support.status]}`}>
            {STATUS_LABEL[support.status]}
          </span>
        </div>

        {/* Pesan Support dari sender */}
        <div className="mt-5 flex gap-3">
          <Avatar name={support.sender.name} username={support.sender.username} size={36} />
          <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-slate-100 px-4 py-3">
            <div className="text-xs font-semibold text-slate-500">
              <Link href={`/profile/${support.sender.username}`} className="hover:underline">
                @{support.sender.username}
              </Link>{" "}
              · {formatTanggalWaktu(support.createdAt)}
            </div>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{support.message}</p>
          </div>
        </div>

        {/* Balasan receiver */}
        {support.status === "REPLIED" && support.replyMessage && (
          <div className="mt-4 flex justify-end gap-3">
            <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-primary-soft px-4 py-3">
              <div className="text-right text-xs font-semibold text-slate-500">
                <Link href={`/profile/${support.receiver.username}`} className="hover:underline">
                  @{support.receiver.username}
                </Link>{" "}
                · {formatTanggalWaktu(support.repliedAt!)}
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{support.replyMessage}</p>
            </div>
            <Avatar name={support.receiver.name} username={support.receiver.username} size={36} />
          </div>
        )}

        {support.status === "EXPIRED" && (
          <div className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">
            Tidak dibalas dalam 24 jam. Support <span className="font-bold">{formatRupiah(support.amount)}</span> sudah
            dikembalikan 100% ke Kredit @{support.sender.username}.
          </div>
        )}

        {/* Countdown + form balas */}
        {support.status === "WAITING" && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-medium text-slate-600">
                Deadline balas: {formatTanggalWaktu(support.expiresAt)}
              </span>
              <CountdownTimer target={support.expiresAt.toISOString()} />
            </div>
            {canReply && <ReplyForm supportId={support.id} />}
            {!canReply && isReceiver && (
              <p className="text-sm text-slate-400">Menunggu kamu membalas sebelum deadline — atau uang kembali 100% ke pengirim.</p>
            )}
            {!canReply && !isReceiver && (
              <p className="text-sm text-slate-400">
                Menunggu balasan dari @{support.receiver.username}. Kalau lewat 24 jam, Kredit kamu kembali 100% otomatis.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
