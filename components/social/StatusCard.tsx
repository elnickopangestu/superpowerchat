import Link from "next/link";
import { Pin, Globe2, Eye, Repeat2 } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { ClaimBox, SendToGlobal } from "@/components/social/StatusActions";
import { StatusBar } from "@/components/social/StatusBar";
import { EMPTY_ENG, type Eng } from "@/lib/engage";
import { getT } from "@/lib/i18n/server";
import { formatRupiah } from "@/lib/utils";

export type CardStatus = {
  id: string;
  body: string;
  createdAt: Date;
  viewCount: number;
  isGlobal: boolean;
  targetUserId?: string | null;
  perClaimAmount: number;
  targetCount: number;
  claimedCount: number;
  globalState: string;
  globalExpiresAt: Date | null;
  boostOfId?: string | null;
  author: { id: string; username: string; name: string; isVerified: boolean; isPro?: boolean; blueForever?: boolean; avatarUrl?: string | null };
};

export function timeAgo(d: Date): string {
  const s = Math.max(1, Math.floor((Date.now() - new Date(d).getTime()) / 1000));
  if (s < 60) return `${s}d`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}j`;
  return `${Math.floor(s / 86400)}h`;
}

/** Kartu status ala Threads: avatar di kiri, isi di kanan, garis pemisah tipis. */
export function StatusCard({
  s,
  viewerId,
  claimed,
  pinned,
  showClaim = true,
  eng,
  repostedBy,
}: {
  s: CardStatus;
  viewerId?: string | null;
  claimed?: boolean;
  pinned?: boolean;
  showClaim?: boolean;
  eng?: Eng;
  repostedBy?: string;
}) {
  const t = getT();
  const isMine = viewerId === s.author.id;
  const targeted = !!s.targetUserId;
  const active = (s.isGlobal || targeted) && s.globalState === "ACTIVE" && s.globalExpiresAt && new Date(s.globalExpiresAt) > new Date();
  const left = Math.max(0, s.targetCount - s.claimedCount);
  return (
    <article className="flex gap-3 border-b border-border px-4 py-4 md:px-6">
      <Link href={`/profile/${s.author.username}`} aria-label={s.author.username}>
        <Avatar name={s.author.name} username={s.author.username} src={s.author.avatarUrl} size={40} />
      </Link>
      <div className="min-w-0 flex-1">
        {repostedBy && (
          <p className="mb-1 flex items-center gap-1 text-xs font-semibold text-ink-subtle">
            <Repeat2 size={12} /> {repostedBy} me-repost
          </p>
        )}
        {pinned && (
          <p className="mb-1 flex items-center gap-1 text-xs font-semibold text-ink-subtle">
            <Pin size={12} /> {t("s.pinned")}
          </p>
        )}
        <div className="flex items-center gap-1.5">
          <Link href={`/profile/${s.author.username}`} className="truncate text-sm md:text-[15px] font-bold text-ink hover:underline">
            {s.author.username}
          </Link>
          {s.author.isVerified && <VerifiedBadge size={14} pro={s.author.isPro || s.author.blueForever} />}
          <Link href={`/status/${s.id}`} className="text-[13px] text-ink-subtle hover:underline md:text-sm">{timeAgo(s.createdAt)}</Link>
          {s.isGlobal && (
            <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-bold text-primary-ink">
              <Globe2 size={12} /> {t("s.global")}
            </span>
          )}
        </div>
        <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-[22px] text-ink">{s.body}</p>

        {(s.isGlobal || targeted) && (
          // Kotak Global di dalam kartu: harga per orang, sisa slot, bar progres, lalu Claim.
          <div className="mt-2 rounded-lg border border-border bg-surface p-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-sm font-bold text-ink">{formatRupiah(s.perClaimAmount)}/orang</span>
              <span className="ml-auto text-xs font-semibold text-ink-muted">
                {active
                  ? t("s.slots", { n: left, amt: new Intl.NumberFormat("id-ID").format(s.perClaimAmount) })
                  : s.globalState === "FULL"
                  ? t("s.full")
                  : t("s.ended")}
              </span>
            </div>
            {s.targetCount > 0 && (
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-primary-soft" role="progressbar" aria-valuemin={0} aria-valuemax={s.targetCount} aria-valuenow={s.claimedCount} aria-label="Slot terisi">
                <div className="h-full rounded-full bg-ink" style={{ width: `${Math.min(100, Math.round((s.claimedCount / s.targetCount) * 100))}%` }} />
              </div>
            )}
            {showClaim && active && !isMine && !claimed && (!targeted || viewerId === s.targetUserId) && <ClaimBox statusId={s.id} loggedIn={!!viewerId} />}
            {claimed && !isMine && (
              <p className="mt-2 text-xs font-bold text-success">
                {t("s.claimed")} · +{formatRupiah(s.perClaimAmount)}
              </p>
            )}
          </div>
        )}
        <StatusBar statusId={s.id} eng={eng ?? EMPTY_ENG} loggedIn={!!viewerId} isMine={isMine} canBoost={isMine && s.isGlobal && s.globalState !== "ACTIVE"} share={{ username: s.author.username, body: s.body, isGlobal: s.isGlobal, globalState: s.globalState }} />
        <div className="mt-1 flex items-center gap-3 text-xs text-ink-subtle">
          <span className="inline-flex items-center gap-1">
            <Eye size={14} /> {new Intl.NumberFormat("id-ID").format(s.viewCount)} {t("s.views")}
          </span>
          {isMine && !s.isGlobal && <SendToGlobal statusId={s.id} />}
        </div>
      </div>
    </article>
  );
}
