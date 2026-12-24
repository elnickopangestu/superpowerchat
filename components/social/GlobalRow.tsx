import Link from "next/link";
import { Plus } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { db } from "@/lib/prisma";
import { rupiahSingkat } from "@/lib/utils";

/**
 * Baris "Global 24 jam" ala story: satu lingkaran per status Global yang masih aktif.
 * Cincin = slot yang sudah terisi (claimedCount / targetCount). Ketuk = buka status untuk Claim.
 * Mobile first: baris digeser ke samping, tiap item 68px, label nominal tidak menimpa nama.
 */
export async function GlobalRow({ loggedIn }: { loggedIn: boolean }) {
  const now = new Date();
  const items = await db.status.findMany({
    where: { isGlobal: true, globalState: "ACTIVE", globalExpiresAt: { gt: now } },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      perClaimAmount: true,
      targetCount: true,
      claimedCount: true,
      author: { select: { username: true, name: true, avatarUrl: true } },
    },
  });
  if (!items.length && !loggedIn) return null;
  return (
    <nav aria-label="Global 24 jam" className="flex gap-3.5 overflow-x-auto border-b border-border px-4 pb-3 pt-3.5 [scrollbar-width:none] md:px-6 [&::-webkit-scrollbar]:hidden">
      {loggedIn && (
        <Link href="/create" className="flex w-[68px] shrink-0 flex-col items-center gap-1.5">
          <span className="flex h-[68px] w-[68px] items-center justify-center rounded-full border-2 border-dashed border-border-strong text-ink">
            <Plus size={26} />
          </span>
          <span className="w-full truncate text-center text-xs text-ink">Kirim Global</span>
        </Link>
      )}
      {items.map((s) => {
        const pct = s.targetCount > 0 ? Math.min(100, Math.round((s.claimedCount / s.targetCount) * 100)) : 0;
        return (
          <Link key={s.id} href={`/status/${s.id}`} className="flex w-[68px] shrink-0 flex-col items-center gap-1" aria-label={`Global @${s.author.username}, ${rupiahSingkat(s.perClaimAmount)} per orang, ${pct}% slot terisi`}>
            <span
              className="flex h-[68px] w-[68px] items-center justify-center rounded-full p-[3px]"
              style={{ background: `conic-gradient(var(--ink) ${pct * 3.6}deg, var(--border-strong) 0)` }}
            >
              <span className="rounded-full border-[3px] border-bg">
                <Avatar name={s.author.name} username={s.author.username} src={s.author.avatarUrl} size={56} />
              </span>
            </span>
            <span className="-mt-3 rounded-full bg-ink px-1.5 font-mono text-[11px] font-bold leading-4 text-ink-inverse">{rupiahSingkat(s.perClaimAmount)}</span>
            <span className="w-full truncate text-center text-xs text-ink">{s.author.username}</span>
          </Link>
        );
      })}
    </nav>
  );
}
