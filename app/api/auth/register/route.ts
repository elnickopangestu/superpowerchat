import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/prisma";

const RESERVED_USERNAMES = ["platform", "admin", "superpowerchat", "root", "support"];
const CATEGORIES = ["GAMING", "MASAK", "EDUKASI", "MUSIK", "BISNIS", "LAINNYA"];

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = (body.name || "").trim();
    const username = (body.username || "").trim();
    const email = (body.email || "").toLowerCase().trim();
    const password = body.password || "";
    const category = CATEGORIES.includes(body.category) ? body.category : "LAINNYA";

    if (name.length < 2 || name.length > 60) {
      return NextResponse.json({ error: "Nama harus 2-60 karakter." }, { status: 400 });
    }
    if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
      return NextResponse.json(
        { error: "Username hanya boleh huruf, angka, dan underscore (3-20 karakter, tanpa spasi)." },
        { status: 400 }
      );
    }
    if (RESERVED_USERNAMES.includes(username.toLowerCase())) {
      return NextResponse.json({ error: "Username tidak tersedia." }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Format email tidak valid." }, { status: 400 });
    }
    if (email.endsWith("@demo.superpowerchat.local")) {
      return NextResponse.json({ error: "Email tidak tersedia." }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "Password minimal 6 karakter." }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await db.user.create({
      data: { name, username, email, passwordHash, category },
    });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    if (e?.code === "P2002") {
      return NextResponse.json(
        { error: "Email atau username sudah dipakai. Coba yang lain." },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: e?.message ?? "Gagal daftar." }, { status: 400 });
  }
}
