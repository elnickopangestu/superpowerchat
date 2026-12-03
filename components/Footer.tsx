import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { LogoLockup } from "@/components/Logo";

// Footer WAJIB (PRD V1.3 section 6): definisi Support wajib ada di footer.
export function Footer() {
  const t = getT();
  return (
    <footer className="mt-10 border-t border-border">
      <div className="mx-auto max-w-content px-4 py-8 md:px-6">
        <LogoLockup size={28} textClassName="text-lg text-ink" />
        <p className="mt-4 max-w-3xl text-xs leading-relaxed text-ink-muted">&ldquo;{t("footer.definition")}&rdquo;</p>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <Link href="/terms" className="font-semibold text-ink-muted hover:text-ink">
            Terms
          </Link>
          <Link href="/privacy" className="font-semibold text-ink-muted hover:text-ink">
            Privacy
          </Link>
          <Link href="/leaderboard" className="font-semibold text-ink-muted hover:text-ink">
            {t("lb.title")}
          </Link>
          <Link href="/support-war" className="font-semibold text-ink-muted hover:text-ink">
            Support War
          </Link>
          <Link href="/global-support" className="font-semibold text-ink-muted hover:text-ink">
            {t("nav.global")}
          </Link>
        </div>
        <p className="mt-4 text-xs text-ink-muted">
          © {new Date().getFullYear()} Superpowerchat · {t("footer.fee")}
        </p>
      </div>
    </footer>
  );
}
