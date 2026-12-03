"use client";

import { Logo } from "@/components/Logo";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/form";

const CATEGORIES = [
  ["LAINNYA", "Lainnya"],
  ["GAMING", "Gaming"],
  ["MASAK", "Masak"],
  ["EDUKASI", "Edukasi"],
  ["MUSIK", "Musik"],
  ["BISNIS", "Bisnis"],
];

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [category, setCategory] = useState("LAINNYA");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, email, password, category }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal daftar.");
        setLoading(false);
        return;
      }
      // Setelah daftar, langsung masuk ke /dashboard (tidak perlu KYC dulu)
      const login = await signIn("credentials", { redirect: false, email, password });
      if (login?.error) {
        router.push("/login");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Terjadi kesalahan jaringan.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-md card p-6 shadow-sm">
      <Logo size={44} className="mb-4" />
      <h1 className="text-xl md:text-2xl font-extrabold">Daftar</h1>
      <p className="mt-1 text-sm text-ink-muted">Gratis. Tidak perlu KYC dulu — langsung bisa mulai.</p>

      <div className="mt-5 space-y-4">
        <div>
          <Label htmlFor="name">Nama</Label>
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required placeholder="Nama kamu" />
        </div>
        <div>
          <Label htmlFor="username">Username (tanpa spasi)</Label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-bold text-ink-muted">@</span>
            <Input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value.replace(/[^A-Za-z0-9_]/g, ""))}
              required
              className="pl-8"
              placeholder="username_kamu"
            />
          </div>
          <p className="mt-1 text-xs text-ink-muted">Hanya huruf, angka, dan underscore (3-20 karakter).</p>
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="nama@email.com" />
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Minimal 6 karakter" />
        </div>
        <div>
          <Label htmlFor="category">Kategori konten (opsional)</Label>
          <Select id="category" value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {error && <div className="mt-4 rounded-md bg-danger-soft p-3 text-sm font-medium text-danger">{error}</div>}

      <Button type="submit" size="lg" className="mt-5 w-full" disabled={loading}>
        {loading ? "Mendaftarkan..." : "Daftar Sekarang"}
      </Button>

      <p className="mt-4 text-center text-sm text-ink-muted">
        Sudah punya akun?{" "}
        <a href="/login" className="font-semibold text-primary-ink hover:underline">
          Masuk
        </a>
      </p>
    </form>
  );
}
