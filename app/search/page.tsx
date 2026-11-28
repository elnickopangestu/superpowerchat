import Link from "next/link";
import { Search } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { searchUsers, SEARCH_CATEGORIES } from "@/lib/search";
import { cn, formatRupiah, KATEGORI_LABEL } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = { title: "Cari Creator · Superpowerchat" };

type SP = { q?: string; category?: string };

export default async function SearchPage({ searchParams }: { searchParams: SP }) {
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
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Cari Creator</h1>
      <p className="mt-1 text-sm text-slate-500">Cari berdasarkan nama atau @username.</p>

      <form action="/search" method="get" className="mt-5 flex gap-2" role="search">
        {category && <input type="hidden" name="category" value={category} />}
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="mis. budi atau @budi"
            autoFocus
            maxLength={60}
            aria-label="Cari creator"
            className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>
        <button
          type="submit"
          className="h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark"
        >
          Cari
        </button>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-400">Kategori:</span>
        <Link href={catHref("")} className={cn("tab-link", !category && "tab-link-active")}>
          Semua
        </Link>
        {SEARCH_CATEGORIES.map((c) => (
          <Link key={c} href={catHref(c)} className={cn("tab-link", category === c && "tab-link-active")}>
            {KATEGORI_LABEL[c] ?? c}
          </Link>
        ))}
      </div>

      <div className="mt-6">
        {!hasQuery ? (
          <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
            Ketik nama atau username, atau pilih kategori untuk mulai mencari.
          </p>
        ) : results.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
            Tidak ada creator yang cocok{q ? <> dengan &ldquo;{q}&rdquo;</> : null}.
          </p>
        ) : (
          <>
            <p className="mb-3 text-xs font-semibold text-slate-400">
              {results.length} hasil{results.length === 30 ? " teratas" : ""}
            </p>
            <ul className="flex flex-col gap-2">
              {results.map((u) => (
                <li key={u.username}>
                  <Link
                    href={`/profile/${u.username}`}
                    className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition-colors hover:bg-slate-50 sm:p-4"
                  >
                    <Avatar name={u.name} username={u.username} size={44} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span className="truncate font-bold text-slate-900">{u.name}</span>
                        {u.isVerified && (
                          <span title="Terverifikasi" aria-label="Centang Biru" className="text-blue-500">
                            ✓
                          </span>
                        )}
                        {u.isPro && <span className="text-xs font-bold text-gold">PRO</span>}
                      </div>
                      <div className="truncate text-xs text-slate-400">
                        @{u.username} · {KATEGORI_LABEL[u.category] ?? u.category}
                      </div>
                      {u.bio && <p className="mt-1 line-clamp-1 text-sm text-slate-600">{u.bio}</p>}
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-sm font-bold text-slate-900">{formatRupiah(u.chatPrice)}</div>
                      <div className="text-[11px] text-slate-400">per chat</div>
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
