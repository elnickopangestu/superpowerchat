"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import { formatTanggal } from "@/lib/utils";

function toDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Settings KYC (PRD 5.11). MVP: auto-approved setelah submit → langsung VERIFIED + Centang Biru.
export function KycForm({ verified }: { verified: boolean }) {
  const router = useRouter();
  const [ktpNumber, setKtpNumber] = useState("");
  const [ktpPhoto, setKtpPhoto] = useState<string>("");
  const [selfie, setSelfie] = useState<string>("");
  const [ktpName, setKtpName] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankAccount, setBankAccount] = useState("");
  const [bankHolder, setBankHolder] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const errRef = useRef<HTMLDivElement>(null);
  const fail = (m: string) => {
    setError(m);
    // Pesan yang sama berulang tidak terlihat berubah; gulir ke pesan supaya jelas tombol sudah bekerja.
    setTimeout(() => errRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 0);
  };
  const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

  // Foto dari kamera HP biasanya 2-5MB: kecilkan otomatis (maks 1400px, JPEG) alih-alih menolak.
  async function shrink(file: File): Promise<string> {
    const src = await toDataUrl(file);
    if (file.size <= 400_000) return src;
    const img = await new Promise<HTMLImageElement>((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => no(new Error("Foto tidak bisa dibaca. Pakai JPG atau PNG."));
      i.src = src;
    });
    let scale = Math.min(1, 1400 / Math.max(img.width, img.height));
    for (let q = 0.8; ; q -= 0.1) {
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      const out = c.toDataURL("image/jpeg", Math.max(q, 0.4));
      if (out.length * 0.75 <= 380_000) return out;
      if (q <= 0.45) scale *= 0.8;
      if (scale < 0.2) throw new Error("Foto terlalu besar. Pakai foto lain.");
    }
  }

  async function pickFile(file: File | undefined, setter: (v: string) => void) {
    if (!file) return;
    try {
      setter(await shrink(file));
      setError(null);
    } catch (e) {
      setter("");
      fail(e instanceof Error ? e.message : "Foto gagal diproses.");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\d{16}$/.test(ktpNumber)) {
      fail("Nomor KTP harus 16 digit angka.");
      return;
    }
    if (!ktpPhoto || !selfie) {
      fail("Upload foto KTP dan selfie wajib.");
      return;
    }
    if (!bankName || !bankAccount || !bankHolder) {
      fail("Lengkapi data rekening.");
      return;
    }
    if (ktpName && norm(bankHolder) !== norm(ktpName)) {
      fail("Nama pemilik rekening harus sama dengan nama KTP.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/settings/kyc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ktpNumber, ktpPhotoUrl: ktpPhoto, selfieUrl: selfie, ktpName, bankName, bankAccount, bankHolder }),
      });
      const data = await res.json();
      if (!res.ok) fail(data.error ?? "Gagal submit KYC.");
      else {
        setSuccess(true);
        router.refresh();
      }
    } catch {
      fail("Terjadi kesalahan jaringan.");
    } finally {
      setLoading(false);
    }
  }

  if (verified) {
    return (
      <div className="rounded-lg border border-success bg-success-soft p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-success text-bg"><Check size={18} strokeWidth={3} /></span>
          <div>
            <div className="text-lg font-extrabold text-success">Terverifikasi (VERIFIED)</div>
            <div className="text-sm text-ink-muted">
              Centang Biru aktif. Kamu bisa menerima Support di atas Rp500.000 dan Withdraw.
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card p-5 shadow-sm">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="ktpNumber">Nomor KTP (16 digit)</Label>
          <Input id="ktpNumber" value={ktpNumber} onChange={(e) => setKtpNumber(e.target.value.replace(/\D/g, "").slice(0, 16))} placeholder="3271234567890001" />
        </div>
        <div>
          <Label htmlFor="ktpName">Nama Sesuai KTP</Label>
          <Input id="ktpName" value={ktpName} onChange={(e) => setKtpName(e.target.value)} placeholder="Nama kamu di KTP" />
        </div>
        <div>
          <Label htmlFor="ktpPhoto">Upload Foto KTP</Label>
          <Input id="ktpPhoto" type="file" accept="image/*" onChange={(e) => pickFile(e.target.files?.[0], setKtpPhoto)} />
          {ktpPhoto && <p className="mt-1 text-xs text-success">Foto KTP siap</p>}
        </div>
        <div>
          <Label htmlFor="selfie">Upload Selfie dengan KTP</Label>
          <Input id="selfie" type="file" accept="image/*" onChange={(e) => pickFile(e.target.files?.[0], setSelfie)} />
          {selfie && <p className="mt-1 text-xs text-success">Selfie siap</p>}
        </div>
        <div>
          <Label htmlFor="bankName">Nama Bank</Label>
          <Input id="bankName" list="bank-suggestions" value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="BCA / BRI / Mandiri..." autoComplete="off" />
          <datalist id="bank-suggestions">
            {["BCA", "BNI", "BRI", "Mandiri", "Permata", "CIMB Niaga", "Danamon", "BTN", "BSI", "Jago", "SeaBank"].map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        </div>
        <div>
          <Label htmlFor="bankAccount">Nomor Rekening</Label>
          <Input id="bankAccount" value={bankAccount} onChange={(e) => setBankAccount(e.target.value)} placeholder="1234567890" />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="bankHolder">Nama Pemilik Rekening (harus sama dengan nama KTP)</Label>
          <Input id="bankHolder" value={bankHolder} onChange={(e) => setBankHolder(e.target.value)} placeholder="Sama persis dengan nama di KTP" />
        </div>
      </div>

      {error && <div ref={errRef} role="alert" className="mt-4 rounded-md bg-danger-soft p-3 text-sm font-medium text-danger">{error}</div>}

      <Button type="submit" size="lg" className="mt-4 w-full sm:w-auto" disabled={loading}>
        {loading ? "Memproses..." : "Submit KYC"}
      </Button>
      <p className="mt-3 text-xs text-ink-muted">
        MVP: KYC auto-approved setelah submit — status langsung VERIFIED dan Centang Biru aktif. Di produksi, data
        ini masuk antrian review manual.
      </p>
    </form>
  );
}

export function KycStatusCard({ status, verifiedAt }: { status: string; verifiedAt?: string }) {
  if (status === "VERIFIED") return null;
  return (
    <div className="rounded-lg bg-surface-sunken p-4 text-sm text-ink-muted">
      Status KYC saat ini: <b>{status}</b>
      {verifiedAt && <> · diverifikasi {formatTanggal(verifiedAt)}</>}
    </div>
  );
}
