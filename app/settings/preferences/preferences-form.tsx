"use client";

import { useEffect, useState } from "react";
import { Moon, Sun, MonitorSmartphone } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";
import { applyTheme, readThemePref, type ThemePref } from "@/lib/theme";
import type { Key, Lang } from "@/lib/i18n/dict";
import { cn } from "@/lib/utils";

function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { key: T; label: string; icon?: React.ReactNode }[];
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-full bg-surface-sunken p-1">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={value === o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold transition-colors",
            value === o.key ? "bg-surface-raised text-ink shadow-sm" : "text-ink-muted hover:text-ink"
          )}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function PreferencesForm() {
  const { t, lang, setLang } = useI18n();
  const [theme, setTheme] = useState<ThemePref>("dark");
  useEffect(() => setTheme(readThemePref()), []);

  return (
    <div className="space-y-4">
      <section className="card p-5 md:p-6">
        <h2 className="text-base font-bold md:text-lg">{t("pref.theme")}</h2>
        <p className="mb-4 mt-1 text-sm text-ink-muted">{t("pref.themeDesc")}</p>
        <Segmented<ThemePref>
          label={t("pref.theme")}
          value={theme}
          onChange={(v) => {
            setTheme(v);
            applyTheme(v);
          }}
          options={[
            { key: "dark", label: t("pref.dark"), icon: <Moon size={16} /> },
            { key: "light", label: t("pref.light"), icon: <Sun size={16} /> },
            { key: "device", label: t("pref.device"), icon: <MonitorSmartphone size={16} /> },
          ]}
        />
      </section>

      <section className="card p-5 md:p-6">
        <h2 className="text-base font-bold md:text-lg">{t("pref.language")}</h2>
        <p className="mb-4 mt-1 text-sm text-ink-muted">{t("pref.languageDesc")}</p>
        <Segmented<Lang>
          label={t("pref.language")}
          value={lang}
          onChange={setLang}
          options={[
            { key: "id", label: "Bahasa Indonesia" },
            { key: "en", label: "English" },
          ]}
        />
      </section>
    </div>
  );
}
