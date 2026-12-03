import type { Config } from "tailwindcss";

// Semua warna merujuk token desain sistem (app/tokens.css), jadi otomatis
// mengikuti tema dark/light. Jangan memakai hex langsung.
const v = (name: string) => `var(--${name})`;

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: v("bg"),
        surface: { DEFAULT: v("surface"), raised: v("surface-raised"), sunken: v("surface-sunken") },
        border: { DEFAULT: v("border"), strong: v("border-strong") },
        ink: { DEFAULT: v("ink"), muted: v("ink-muted"), subtle: v("ink-subtle"), inverse: v("ink-inverse") },
        primary: {
          DEFAULT: v("primary"),
          hover: v("primary-hover"),
          pressed: v("primary-pressed"),
          soft: v("primary-soft"),
          ink: v("primary-ink"),
        },
        brand: v("brand"),
        "on-primary": v("on-primary"),
        accent: { DEFAULT: v("accent"), hover: v("accent-hover"), soft: v("accent-soft"), ink: v("accent-ink") },
        "on-accent": v("on-accent"),
        success: { DEFAULT: v("success"), soft: v("success-soft") },
        warning: { DEFAULT: v("warning"), soft: v("warning-soft") },
        danger: { DEFAULT: v("danger"), soft: v("danger-soft") },
        splash: v("splash"),
        "on-splash": v("on-splash"),
        tier: {
          1: v("tier-1"),
          2: v("tier-2"),
          3: v("tier-3"),
          4: v("tier-4"),
          5: v("tier-5"),
          6: v("tier-6"),
          7: v("tier-7"),
        },
        "on-tier": {
          1: v("on-tier-1"),
          2: v("on-tier-2"),
          3: v("on-tier-3"),
          4: v("on-tier-4"),
          5: v("on-tier-5"),
          6: v("on-tier-6"),
          7: v("on-tier-7"),
        },
      },
      borderRadius: {
        xs: v("radius-xs"),
        sm: v("radius-sm"),
        md: v("radius-md"),
        lg: v("radius-lg"),
        xl: v("radius-xl"),
      },
      boxShadow: {
        sm: v("shadow-sm"),
        md: v("shadow-md"),
        lg: v("shadow-lg"),
        glow: v("shadow-glow"),
        focus: v("shadow-focus"),
      },
      fontFamily: {
        sans: v("font-sans").split(",").length ? [v("font-sans")] : [],
        mono: [v("font-mono")],
      },
      maxWidth: { content: "1200px" },
    },
  },
  plugins: [],
};

export default config;
