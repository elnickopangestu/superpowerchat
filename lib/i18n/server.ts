import { cookies } from "next/headers";
import { DEFAULT_LANG, LANG_COOKIE, translate, type Key, type Lang } from "./dict";

export function getLang(): Lang {
  const v = cookies().get(LANG_COOKIE)?.value;
  return v === "en" ? "en" : DEFAULT_LANG;
}

/** Untuk server component: `const t = getT(); t("nav.home")`. */
export function getT() {
  const lang = getLang();
  const t = (key: Key, vars?: Record<string, string | number>) => translate(lang, key, vars);
  return Object.assign(t, { lang });
}
