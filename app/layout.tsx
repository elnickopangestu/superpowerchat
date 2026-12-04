import { otherAccountsUnread } from "@/lib/accounts";
import type { Metadata, Viewport } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { AppShell } from "@/components/AppShell";
import { I18nProvider } from "@/components/I18nProvider";
import { getLang } from "@/lib/i18n/server";
import "./tokens.css";
import "./globals.css";

// Keyboard HP mengecilkan area halaman, jadi kolom ketik chat naik di atas keyboard (bukan tertutup).
export const viewport: Viewport = { width: "device-width", initialScale: 1, interactiveWidget: "resizes-content" };

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://superpowerchat.com"),
  title: "Superpowerchat — Chat Siapapun Yang Kamu Mau",
  description:
    "Support Creator favoritmu, dibalas dalam 24 jam atau uang kembali 100%. Personal Chat, Support Page, Global Support.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  let navSession = null;
  if (session?.user?.id) {
    const u = await db.user.findUnique({
      where: { id: session.user.id },
      select: { username: true, name: true, isVerified: true, isPro: true, blueForever: true, kreditTersedia: true, role: true, avatarUrl: true },
    });
    if (u) {
      const unread = await db.notification.count({ where: { userId: session.user.id, readAt: null } }).catch(() => 0);
      const { kreditTersedia, ...rest } = u;
      const otherUnread = await otherAccountsUnread(session.user.id).catch(() => 0);
      navSession = { ...rest, unread, balance: kreditTersedia, otherUnread };
    }
  }

  const lang = getLang();
  return (
    <html lang={lang} data-theme="dark" suppressHydrationWarning>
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
