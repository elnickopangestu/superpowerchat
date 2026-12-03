"use client";

import { Logo } from "@/components/Logo";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";

const DEMO = [
  { email: "budi@demo.id", label: "Creator PRO @budi" },
  { email: "andi@demo.id", label: "Supporter @andi" },
];

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await signIn("credentials", { redirect: false, email, password });
    setLoading(false);
    if (res?.error) {
      setError("Email atau password salah.");
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="mx-auto w-full max-w-sm">
      <form onSubmit={submit} className="card p-6 shadow-sm">
        <Logo size={44} className="mb-4" />
        <h1 className="text-xl md:text-2xl font-extrabold">Masuk</h1>
        <p className="mt-1 text-sm text-ink-muted">Lanjutkan Support ke Creator favoritmu.</p>

        <div className="mt-5 space-y-4">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="nama@email.com" />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="••••••" />
          </div>
        </div>

        {error && <div className="mt-4 rounded-md bg-danger-soft p-3 text-sm font-medium text-danger">{error}</div>}

        <Button type="submit" size="lg" className="mt-5 w-full" disabled={loading}>
          {loading ? "Memproses..." : "Masuk"}
        </Button>

        <p className="mt-4 text-center text-sm text-ink-muted">
          Belum punya akun?{" "}
          <a href="/register" className="font-semibold text-primary-ink hover:underline">
            Daftar
          </a>
        </p>
      </form>

      {/* Akun demo (data seed) */}
      <div className="mt-4 rounded-lg border border-dashed border-border-strong bg-surface p-4">
        <div className="text-xs font-bold uppercase tracking-wide text-ink-muted">Akun demo (password: password123)</div>
        <ul className="mt-2 space-y-1 text-sm text-ink-muted">
          {DEMO.map((d) => (
            <li key={d.email} className="flex items-center justify-between gap-2">
              <span>
                <span className="font-mono">{d.email}</span> · {d.label}
              </span>
              <button
                type="button"
                onClick={() => {
                  setEmail(d.email);
                  setPassword("password123");
                }}
                className="text-xs font-semibold text-primary-ink hover:underline"
              >
                Isi otomatis
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
