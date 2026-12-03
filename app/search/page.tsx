import Link from "next/link";
import { Search } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { getT } from "@/lib/i18n/server";
import { searchUsers, SEARCH_CATEGORIES } from "@/lib/search";
import { cn, formatRupiah, KATEGORI_LABEL } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = { title: "Cari kreator · Superpowerchat" };

type SP = { q?: string; category?: string };

export default async function SearchPage({ searchParams }: { searchParams: SP }) {
  const t = getT();
  const q = (searchParams.q || "").trim();
  const category = SEARCH_CATEGORIES.includes(searchParams.category || "") ? searchParams.category! : "";
  const results = await searchUsers({ q, category });
  const hasQuery = Boolean(q || category);

  const catHref = (c: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (c) p.set("category", c);
    const s = p.toString();
    return `/search${s ? `?${s}` : ""}`;
  };

  return (
    <div className="mx-auto max-w-3xl px-4 md:px-6 py-8">
      <h1 className="text-[28px] font-extrabold leading-[34px] tracking-[-0.015em]">{t("search.title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("search.sub")}</p>

      <form action="/search" method="get" className="mt-5 flex gap-2" role="search">
        {category && <input type="hidden" name="category" value={category} />}
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder={t("search.ph")}
            autoFocus
            maxLength={60}
            aria-label={t("search.title")}
            className="h-12 w-full rounded-full border border-border-strong bg-surface-sunken pl-11 pr-4 text-[15px] text-ink placeholder:text-ink-subtle hover:border-ink-muted focus:border-accent focus:outline-none focus:shadow-focus"
          />
        </div>
        <button
          type="submit"
          className="h-12 rounded-full bg-primary px-6 text-sm font-bold text-on-primary hover:bg-primary-hover"
        >
          {t("search.go")}
        </button>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-ink-muted">{t("search.category")}</span>
        <Link href={catHref("")} className={cn("tab-link", !category && "tab-link-active")}>
          {t("search.all")}
        </Link>
        {SEARCH_CATEGORIES.map((c) => (
          <Link key={c} href={catHref(c)} className={cn("tab-link", category === c && "tab-link-active")}>
            {KATEGORI_LABEL[c] ?? c}
          </Link>
        ))}
      </div>

      <div className="mt-6">
        {!hasQuery ? (
          <p className="rounded-lg border border-dashed border-border-strong p-8 text-center text-sm text-ink-muted">
            {t("search.hint")}
          </p>
        ) : results.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border-strong p-8 text-center text-sm text-ink-muted">
            {t("search.none")}{q ? <> dengan &ldquo;{q}&rdquo;</> : null}.
          </p>
        ) : (
          <>
            <p className="mb-3 text-xs font-semibold text-ink-muted">
              {t("search.results", { n: results.length })}{results.length === 30 ? ` · ${t("search.top")}` : ""}
            </p>
            <ul className="flex flex-col gap-2">
              {results.map((u) => (
                <li key={u.username}>
                  <Link
                    href={`/profile/${u.username}`}
                    className="card card-hover flex items-center gap-3 p-3 sm:p-4"
                  >
                    <Avatar name={u.name} username={u.username} size={44} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span className="truncate font-bold text-ink">{u.name}</span>
                        {u.isVerified && (
                          <VerifiedBadge size={14} />
                        )}
                        {u.isPro && <span className="text-xs font-bold text-warning">PRO</span>}
                      </div>
                      <div className="truncate text-xs text-ink-muted">
                        @{u.username} · {KATEGORI_LABEL[u.category] ?? u.category}
                      </div>
                      {u.bio && <p className="mt-1 line-clamp-1 text-sm text-ink-muted">{u.bio}</p>}
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono text-sm font-semibold text-ink">{formatRupiah(u.chatPrice)}</div>
                      <div className="text-[11px] text-ink-muted">{t("search.perChat")}</div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
