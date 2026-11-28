import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { CountdownTimer } from "@/components/CountdownTimer";
import { Badge } from "@/components/ui/form";
import { formatRupiah, formatTanggalWaktu, STATUS_COLOR, STATUS_LABEL } from "@/lib/utils";

export type SupportCardData = {
  id: string;
  type: string;
  message: string;
  amount: number;
  status: string;
  createdAt: string;
  expiresAt: string;
  replyMessage: string | null;
  globalSupportId: string | null;
  sender: { username: string; name: string };
  receiver: { username: string; name: string };
};

// Kartu Support untuk daftar "Support Masuk" & "Support Terkirim" di Dashboard.
export function ChatCard({
  support,
  context,
}: {
  support: SupportCardData;
  context: "inbox" | "sent";
}) {
  const other = context === "inbox" ? support.sender : support.receiver;
  const label = context === "inbox" ? "Dari" : "Ke";
  const isGlobal = support.type === "GLOBAL_SUPPORT";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={other.name} username={other.username} size={40} />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900">
              {label}{" "}
              <Link href={`/profile/${other.username}`} className="text-primary hover:underline">
                @{other.username}
              </Link>
            </div>
            <div className="text-xs text-slate-400">{formatTanggalWaktu(support.createdAt)}</div>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="text-sm font-bold text-slate-900">{formatRupiah(support.amount)}</span>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLOR[support.status] ?? "bg-slate-100"}`}>
            {STATUS_LABEL[support.status] ?? support.status}
          </span>
        </div>
      </div>
      <p className="mt-3 line-clamp-2 text-sm text-slate-600">{support.message}</p>
      {support.status === "REPLIED" && support.replyMessage && (
        <p className="mt-2 line-clamp-2 rounded-xl bg-emerald-50 p-2 text-sm text-emerald-800">
          <span className="font-semibold">Balasan:</span> {support.replyMessage}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isGlobal && <Badge tone="blue">Global Support</Badge>}
          {support.status === "WAITING" && <CountdownTimer target={support.expiresAt} />}
        </div>
        <Link
          href={`/chat/${support.id}`}
          className="rounded-xl px-3 py-1.5 text-sm font-semibold text-primary hover:bg-primary-soft"
        >
          {support.status === "WAITING" && context === "inbox" ? "Balas" : "Lihat Chat"}
        </Link>
      </div>
    </div>
  );
}
