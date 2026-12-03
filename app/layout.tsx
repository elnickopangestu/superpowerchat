import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { AppShell } from "@/components/AppShell";
import { I18nProvider } from "@/components/I18nProvider";
import { getLang } from "@/lib/i18n/server";
import "./tokens.css";
import "./globals.css";

const fSans = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], display: "swap", variable: "--f-sans" });
const fMono = JetBrains_Mono({ subsets: ["latin"], weight: ["500", "600", "700"], display: "swap", variable: "--f-mono" });

export const metadata: Metadata = {
  title: "Superpowerchat — Chat Siapapun Yang Kamu Mau",
  description:
    "Support Creator favoritmu, dibalas dalam 24 jam atau uang kembali 100%. Personal Chat, Support Page, Global Support.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  let navSession = null;
  if (session?.user?.id) {
    // Dua query independen: jalankan bersamaan (hemat satu round-trip ke database).
    const [u, unread] = await Promise.all([
      db.user.findUnique({
        where: { id: session.user.id },
        select: { username: true, name: true, isVerified: true, isPro: true, kreditTersedia: true },
      }),
      db.notification.count({ where: { userId: session.user.id, readAt: null } }).catch(() => 0),
    ]);
    if (u) {
      const { kreditTersedia, ...rest } = u;
      navSession = { ...rest, unread, balance: kreditTersedia };
    }
  }

  const lang = getLang();
  return (
    <html lang={lang} data-theme="dark" className={`${fSans.variable} ${fMono.variable}`} suppressHydrationWarning>
      <head>
        {/* Tema: ikuti pengaturan perangkat, lalu pakai pilihan pengguna yang tersimpan */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('spc-theme');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}document.documentElement.dataset.theme=t}catch(e){}",
          }}
        />
      </head>
      <body className="min-h-screen bg-bg text-ink antialiased">
        <I18nProvider lang={lang}>
        <AppShell session={navSession}>
          {children}
        </AppShell>
        </I18nProvider>
      </body>
    </html>
  );
}
