import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { StatusCard, timeAgo } from "@/components/social/StatusCard";
import { CommentActions, CommentComposer } from "@/components/social/CommentActions";
import { claimedSet, engagementMap, lazyExpire, statusInclude } from "@/lib/feed";
import { PageTitle } from "@/components/social/Tabs";
import { formatRupiah } from "@/lib/utils";

export const dynamic = "force-dynamic";

type C = { id: string; authorId: string; parentId: string | null; body: string; isClaim: boolean; createdAt: Date };
const MAX_INDENT = 3; // lebih dalam dari ini dirender sejajar agar tetap terbaca di layar kecil

export async function generateMetadata({ params }: { params: { id: string } }) {
  const s = await db.status.findUnique({ where: { id: params.id }, select: { body: true, author: { select: { username: true } } } });
  if (!s) return {};
  const desc = s.body.length > 160 ? s.body.slice(0, 157).trimEnd() + "…" : s.body;
  return {
    title: `@${s.author.username} di Superpowerchat`,
    description: desc,
    openGraph: { title: `@${s.author.username} di Superpowerchat`, description: desc, type: "article" as const },
  };
}

export default async function StatusPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const me = session?.user?.id ?? null;
  await lazyExpire();
  const s = await db.status.findUnique({ where: { id: params.id }, include: statusInclude });
  if (!s) notFound();

  const comments: C[] = await db.comment.findMany({ where: { statusId: s.id }, orderBy: { createdAt: "asc" }, take: 500 });
  const authors = await db.user.findMany({
    where: { id: { in: [...new Set(comments.map((c) => c.authorId))] } },
    select: { id: true, username: true, name: true, isVerified: true, isPro: true, blueForever: true, avatarUrl: true },
  });
  const am = new Map(authors.map((a) => [a.id, a]));
  const claims = await db.claim.findMany({ where: { statusId: s.id }, select: { claimerId: true, amount: true } });
  const paid = new Map(claims.map((c) => [c.claimerId, c.amount]));
  const eng = await engagementMap([s.id], me);
  const claimed = await claimedSet(me, [s.id]);

  const kids = new Map<string | null, C[]>();
  for (const c of comments) {
    const key = c.parentId && comments.some((p) => p.id === c.parentId) ? c.parentId : null;
    kids.set(key, [...(kids.get(key) ?? []), c]);
  }

  function Node({ c, depth }: { c: C; depth: number }) {
    const a = am.get(c.authorId);
    const children = kids.get(c.id) ?? [];
    return (
      <div className={depth > 0 && depth <= MAX_INDENT ? "ml-4 border-l border-border pl-3 md:ml-6" : ""}>
        <div className="flex gap-3 py-3">
          <Link href={`/profile/${a?.username ?? ""}`}>
            <Avatar name={a?.name ?? "?"} username={a?.username ?? "?"} src={a?.avatarUrl} size={32} />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link href={`/profile/${a?.username ?? ""}`} className="truncate text-sm font-bold text-ink hover:underline">
                {a?.username ?? "akun dihapus"}
              </Link>
              {a?.isVerified && <VerifiedBadge size={13} pro={a.isPro || a.blueForever} />}
              <span className="text-xs text-ink-subtle">{timeAgo(c.createdAt)}</span>
              {c.isClaim && (
                <span className="rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-bold text-success">
                  Claim{paid.get(c.authorId) ? ` · ${formatRupiah(paid.get(c.authorId)!)}` : ""}
                </span>
              )}
            </div>
            <p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-5 md:text-[15px] md:leading-6 text-ink">{c.body}</p>
            <CommentActions
              statusId={s!.id}
              commentId={c.id}
              loggedIn={!!me}
              canDelete={!c.isClaim && (me === c.authorId || me === s!.author.id)}
              replyTo={a?.username ?? ""}
            />
          </div>
        </div>
        {children.map((k) => (
          <Node key={k.id} c={k} depth={depth + 1} />
        ))}
      </div>
    );
  }

  const top = kids.get(null) ?? [];
  return (
    <div className="mx-auto max-w-[640px]">
      <PageTitle>Status</PageTitle>
      <StatusCard s={s} viewerId={me} claimed={claimed.has(s.id)} eng={eng.get(s.id)} />
      <div className="border-b border-border px-4 py-4 md:px-6">
        <CommentComposer statusId={s.id} loggedIn={!!me} placeholder="Balas status ini…" />
      </div>
      <section className="px-4 md:px-6" aria-label="Komentar">
        {top.length === 0 ? (
          <p className="py-12 text-center text-sm text-ink-muted">Belum ada komentar. Jadilah yang pertama.</p>
        ) : (
          top.map((c) => <Node key={c.id} c={c} depth={0} />)
        )}
      </section>
    </div>
  );
}
