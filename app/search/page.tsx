import Link from "next/link";
import { X } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { FollowButton } from "@/components/social/FollowButton";
import { SearchBar } from "@/components/search/SearchBar";
import { RecentSearches } from "@/components/search/RecentSearches";
import { ResultLink } from "@/components/search/ResultLink";
import { followingIds } from "@/lib/feed";
import { getT } from "@/lib/i18n/server";
import { searchUsers, suggestedUsers, SEARCH_CATEGORIES, type SearchResult } from "@/lib/search";
import { KATEGORI_LABEL } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = { title: "Cari · Superpowerchat" };

type SP = { q?: string; category?: string };

const nf = (n: number) => new Intl.NumberFormat("id-ID").format(n);

function Row({ u, q, me, following }: { u: SearchResult; q: string; me: string | null; following: boolean }) {
  return (
    <li className="flex items-center gap-3 border-b border-border px-4 py-3 md:px-6">
      <ResultLink href={`/profile/${u.username}`} term={q} className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar name={u.name} username={u.username} src={u.avatarUrl} size={44} />
        <span className="min-w-0">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-sm md:text-[15px] font-bold text-ink">{u.username}</span>
            {u.isVerified && <VerifiedBadge size={14} pro={u.isPro || u.blueForever} />}
            {u.isPro && <span className="text-[11px] font-bold text-warning">PRO</span>}
          </span>
          <span className="block truncate text-sm text-ink-muted">{u.name}</span>
          <span className="block truncate text-xs text-ink-subtle">
            {nf(u.followers)} follower · {KATEGORI_LABEL[u.category] ?? u.category}
          </span>
        </span>
      </ResultLink>
      {me !== u.id && <FollowButton username={u.username} initial={following} loggedIn={!!me} size="sm" className="shrink-0" />}
    </li>
  );
}

export default async function SearchPage({ searchParams }: { searchParams: SP }) {
  const t = getT();
  const session = await getServerSession(authOptions);
  const me = session?.user?.id ?? null;
  const q = (searchParams.q || "").trim();
  const category = SEARCH_CATEGORIES.includes(searchParams.category || "") ? searchParams.category! : "";
  const hasQuery = Boolean(q || category);

  const [rows, mine] = await Promise.all([
    hasQuery ? searchUsers({ q, category }) : suggestedUsers({ excludeId: me }),
    me ? followingIds(me) : Promise.resolve([] as string[]),
  ]);
  const following = new Set(mine);
  const categories = SEARCH_CATEGORIES.map((c) => ({ value: c, label: KATEGORI_LABEL[c] ?? c }));

  return (
    <div className="mx-auto w-full max-w-[640px]">
      {/* Mobile: header global disembunyikan di halaman ini, bilah cari menempel di atas */}
      <div className="sticky top-0 z-20 bg-bg px-2 py-2 md:top-16 md:px-4">
        <SearchBar q={q} category={category} categories={categories} placeholder={t("nav.search")} />
      </div>

      {category && (
        <div className="px-4 pb-1 pt-2 md:px-6">
          <Link
            href={q ? `/search?q=${encodeURIComponent(q)}` : "/search"}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary-soft px-3.5 text-sm font-bold text-primary-ink"
            aria-label="Hapus filter kategori"
          >
            {KATEGORI_LABEL[category] ?? category}
            <X size={14} />
          </Link>
        </div>
      )}

      {!hasQuery && <RecentSearches category={category} />}

      <h2 className="px-4 pb-1 pt-5 text-sm md:text-[15px] font-extrabold text-ink md:px-6">
        {hasQuery ? t("search.results", { n: rows.length }) : "Disarankan untuk kamu"}
      </h2>

      {rows.length === 0 ? (
        <p className="px-6 py-14 text-center text-sm text-ink-muted">
          {hasQuery ? <>{t("search.none")}{q ? <> untuk &ldquo;{q}&rdquo;</> : null}.</> : "Belum ada saran."}
        </p>
      ) : (
        <ul>
          {rows.map((u) => (
            <Row key={u.id} u={u} q={q} me={me} following={following.has(u.id)} />
          ))}
        </ul>
      )}
    </div>
  );
}
