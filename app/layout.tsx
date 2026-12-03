import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ChromeGate } from "@/components/ChromeGate";
import "./globals.css";

export const metadata: Metadata = {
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
      select: { username: true, name: true, isVerified: true, isPro: true, role: true },
    });
    if (u) navSession = u;
  }

  return (
    <html lang="id">
      <body className="flex min-h-screen flex-col bg-slate-50 text-slate-900 antialiased">
        <ChromeGate>
          <Navbar session={navSession} />
        </ChromeGate>
        <main className="flex-1">{children}</main>
        <ChromeGate>
          <Footer />
        </ChromeGate>
      </body>
    </html>
  );
}
