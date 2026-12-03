import Link from "next/link";
import { cn } from "@/lib/utils";

export type TabItem = { href: string; label: React.ReactNode; active: boolean; ariaLabel?: string };

/** Tab navigasi kategori (server-rendered), garis bawah aktif seperti Threads. */
export function Tabs({ items }: { items: TabItem[] }) {
  return (
    <nav className="sticky top-16 z-20 flex border-b border-border bg-bg" aria-label="Kategori">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={i.active ? "page" : undefined}
          aria-label={i.ariaLabel}
          title={i.ariaLabel}
          className={cn(
            "flex h-12 min-w-0 flex-1 items-center justify-center whitespace-nowrap border-b-2 px-2 text-[13px] font-bold transition-colors md:text-sm",
            i.active ? "border-ink text-ink" : "border-transparent text-ink-subtle hover:text-ink"
          )}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

export function SearchBar({ placeholder, q, hidden }: { placeholder: string; q?: string; hidden?: Record<string, string> }) {
  return (
    <form method="get" role="search" className="px-4 pb-3 pt-2 md:px-6">
      {Object.entries(hidden ?? {}).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <input
        type="search"
        name="q"
        defaultValue={q ?? ""}
        placeholder={placeholder}
        aria-label={placeholder}
        maxLength={60}
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        className="h-11 w-full rounded-full border border-transparent bg-surface-sunken px-4 text-sm md:text-[15px] text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:shadow-focus [&::-webkit-search-cancel-button]:hidden"
      />
    </form>
  );
}

export function PageTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-4 pt-4 md:px-6">
      <h1 className="text-lg font-extrabold tracking-tight text-ink md:text-xl">{children}</h1>
      {right}
    </div>
  );
}
