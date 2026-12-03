import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { PageTitle } from "@/components/social/Tabs";
import { DEMO_PROFILES, DEMO_DOMAIN, demoEnabled } from "@/lib/demo";
import { DemoButton } from "./demo-button";

export const dynamic = "force-dynamic";

export default function DemoPage() {
  if (!demoEnabled()) notFound();
  return (
    <div className="mx-auto max-w-[640px]">
      <PageTitle>Mode demo</PageTitle>
      <p className="px-4 pt-2 text-sm text-ink-muted md:px-6">
        Pilih salah satu profil contoh untuk masuk sekali klik, tanpa password. Data di sini hanya contoh.
      </p>
      <ul className="mt-4">
        {DEMO_PROFILES.map((p) => (
          <li key={p.username} className="flex items-center gap-3 border-b border-border px-4 py-3 md:px-6">
            <Avatar name={p.name} username={p.username} size={44} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm md:text-[15px] font-bold text-ink">{p.name}</div>
              <div className="truncate text-sm text-ink-muted">@{p.username} · {p.tag}</div>
            </div>
            <DemoButton email={`${p.username}${DEMO_DOMAIN}`} />
          </li>
        ))}
      </ul>
    </div>
  );
}
