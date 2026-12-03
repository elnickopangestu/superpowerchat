"use client";

import { createContext, useCallback, useContext, useMemo } from "react";
import { useRouter } from "next/navigation";
import { LANG_COOKIE, translate, type Key, type Lang } from "@/lib/i18n/dict";

type Ctx = {
  lang: Lang;
  t: (key: Key, vars?: Record<string, string | number>) => string;
  setLang: (l: Lang) => void;
};

const I18nContext = createContext<Ctx>({
  lang: "id",
  t: (k, v) => translate("id", k, v),
  setLang: () => {},
});

export function I18nProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const router = useRouter();
  const setLang = useCallback(
    (l: Lang) => {
      document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
      document.documentElement.lang = l;
      router.refresh();
    },
    [router]
  );
  const value = useMemo<Ctx>(
    () => ({ lang, t: (k, v) => translate(lang, k, v), setLang }),
    [lang, setLang]
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);
