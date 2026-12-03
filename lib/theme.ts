export type ThemePref = "dark" | "light" | "device";
export const THEME_KEY = "spc-theme";

/** Terapkan tema ke <html data-theme> dan simpan pilihan (device = ikuti sistem). */
export function applyTheme(pref: ThemePref) {
  const resolved =
    pref === "device"
      ? matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark"
      : pref;
  document.documentElement.dataset.theme = resolved;
  try {
    if (pref === "device") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, pref);
  } catch {}
  window.dispatchEvent(new Event("spc-theme-change"));
}

export function readThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : "device";
  } catch {
    return "device";
  }
}
