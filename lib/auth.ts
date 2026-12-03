import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { db } from "@/lib/prisma";
import { DEMO_EMAILS, demoEnabled } from "@/lib/demo";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  secret: process.env.NEXTAUTH_SECRET,
  pages: { signIn: "/login" },
  // Kompatibel iframe preview (mis. z.ai space-z.ai): default cookie SameSite=Lax
  // tidak dikirim/di-set di dalam iframe cross-site, jadi login tidak menempel.
  // Aktifkan dengan PREVIEW_COOKIES=1 hanya saat di-host di belakang preview https.
  ...(process.env.PREVIEW_COOKIES === "1"
    ? {
        cookies: {
          sessionToken: {
            name: "next-auth.session-token",
            options: {
              httpOnly: true,
              path: "/",
              sameSite: "none",
              secure: true,
              maxAge: 2592000,
            },
          },
          csrfToken: {
            name: "next-auth.csrf-token",
            options: { httpOnly: true, path: "/", sameSite: "none", secure: true },
          },
        },
      }
    : {}),
  providers: [
    CredentialsProvider({
      name: "Email & Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = (credentials?.email || "").toLowerCase().trim();
        const password = credentials?.password || "";
        if (!email || !password) return null;
        const user = await db.user.findUnique({ where: { email } });
        if (!user?.passwordHash || user.isBanned) return null;
        const ok = await bcrypt.compare(password, user.passwordHash);
        if (!ok) return null;
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          username: user.username,
          role: user.role,
          isPro: user.isPro,
        };
      },
    }),
    // Login demo sekali klik: hanya bila DEMO_MODE=1 dan hanya 6 email demo yang terdaftar.
    ...(demoEnabled()
      ? [
          CredentialsProvider({
            id: "demo",
            name: "Demo",
            credentials: { email: { label: "Email", type: "text" } },
            async authorize(credentials) {
              const email = (credentials?.email || "").toLowerCase().trim();
              if (!DEMO_EMAILS.includes(email)) return null;
              const user = await db.user.findUnique({ where: { email } });
              if (!user) return null;
              return { id: user.id, email: user.email, name: user.name, username: user.username, role: user.role, isPro: user.isPro };
            },
          }),
        ]
      : []),
    // Login Google aktif otomatis kalau env diisi di produksi.
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [
          GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          }),
        ]
      : []),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.username = (user as any).username ?? "";
        token.role = (user as any).role ?? "USER";
        token.isPro = (user as any).isPro ?? false;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.username = token.username;
        session.user.role = token.role;
        session.user.isPro = token.isPro;
      }
      return session;
    },
  },
};
