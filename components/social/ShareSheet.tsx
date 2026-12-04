"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Check, Globe2, Instagram, Link2, MessageCircle, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, formatRupiah } from "@/lib/utils";

export type ShareInfo = {
  statusId: string;
  username: string;
  body: string;
  isMine: boolean;
  isGlobal: boolean;
  globalState: string;
};

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || "Gagal.");
  return j;
}

type Step = "menu" | "global" | "story";

/**
 * Lembar Bagikan ala Threads (bottom sheet di mobile, dialog di desktop).
 * Pilihan: Global (support Global untuk menaikkan engagement, hanya pemilik), Instagram Story (prioritas),
 * WhatsApp, Salin link, dan menu bagikan bawaan HP.
 */
export function ShareSheet({ info, onClose }: { info: ShareInfo; onClose: () => void }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("menu");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [per, setPer] = useState(100);
  const [count, setCount] = useState(100);
  const [file, setFile] = useState<File | null>(null);
  const [imgUrl, setImgUrl] = useState("");

  const url = typeof window !== "undefined" ? `${window.location.origin}/status/${info.statusId}` : `/status/${info.statusId}`;
  const text = info.body.length > 140 ? info.body.slice(0, 137).trimEnd() + "…" : info.body;
  const canNative = typeof navigator !== "undefined" && typeof navigator.share === "function";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const flash = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(""), 2200);
  };

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      flash("Link disalin");
    } catch {
      window.prompt("Salin link ini:", url);
    }
  }

  function whatsapp() {
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, "_blank", "noopener");
  }

  async function native() {
    try {
      await navigator.share({ title: `@${info.username} di Superpowerchat`, text, url });
    } catch {}
  }

  // Gambar Story disiapkan di latar begitu lembar terbuka, supaya satu ketukan langsung membuka menu bagikan
  // (izin berbagi harus dipakai tepat setelah ketukan; menunggu unduhan dulu bisa membuatnya ditolak di iOS).
  const [imgState, setImgState] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    let dead = false;
    let obj = "";
    fetch(`/api/status/${info.statusId}/share-image`)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error("Gambar gagal dibuat."))))
      .then((blob) => {
        if (dead) return;
        obj = URL.createObjectURL(blob);
        setFile(new File([blob], `superpowerchat-${info.statusId}.png`, { type: "image/png" }));
        setImgUrl(obj);
        setImgState("ready");
      })
      .catch((e) => {
        if (dead) return;
        setErr(e.message || "Gambar gagal dibuat.");
        setImgState("error");
      });
    return () => {
      dead = true;
      if (obj) URL.revokeObjectURL(obj);
    };
  }, [info.statusId]);

  async function openStory() {
    // Siap + HP mendukung berbagi berkas: langsung buka menu bagikan (pilih Instagram, lalu Story).
    if (file && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], url });
      } catch {}
      return;
    }
    // Desktop / belum siap: tampilkan pratinjau dengan Simpan gambar.
    setStep("story");
  }

  function download() {
    if (!imgUrl || !file) return;
    const a = document.createElement("a");
    a.href = imgUrl;
    a.download = file.name;
    a.click();
    flash("Gambar disimpan. Buka Instagram, lalu tambahkan ke Story");
  }

  async function shareStory() {
    if (!file) return;
    // Web Share dengan berkas: di HP muncul pilihan aplikasi, pilih Instagram lalu Story.
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], url });
      } catch {}
      return;
    }
    download();
  }

  async function sendGlobal() {
    setBusy(true);
    setErr("");
    try {
      const endpoint = info.isGlobal ? "boost" : "global";
      await post(`/api/status/${info.statusId}/${endpoint}`, { perClaimAmount: per, targetCount: count });
      onClose();
      router.refresh();
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  }

  // Mode simpan: unduh gambar lalu buka Instagram (pilih dari galeri). Dipakai tombol "Buka Instagram".
  function openInstagram() {
    download();
    setTimeout(() => { window.location.href = "instagram://story-camera"; }, 400);
  }

  const total = per * count;
  const globalBlocked = info.isGlobal && info.globalState === "ACTIVE";
  const item = "flex w-[76px] shrink-0 flex-col items-center gap-2 text-center text-[13px] font-semibold text-ink";
  const circle = "flex h-[60px] w-[60px] items-center justify-center rounded-full bg-surface-sunken text-ink";

  const sheet = (
    <div className="fixed inset-0 z-[100] flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label="Bagikan">
      <button type="button" aria-label="Tutup" className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-[520px] rounded-t-3xl bg-surface px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl md:rounded-3xl md:pb-5">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border-strong md:hidden" />
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-ink">
            {step === "global" ? "Kirim ke Global" : "Bagikan"}
          </h2>
          <button type="button" onClick={step === "menu" ? onClose : () => setStep("menu")} aria-label={step === "menu" ? "Tutup" : "Kembali"} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface-sunken">
            <X size={20} />
          </button>
        </div>

        {step === "menu" && (
          <>
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2">
              <button type="button" onClick={openStory} className={item}>
                <span className={cn(circle, "bg-gradient-to-tr from-[#FEDA75] via-[#D62976] to-[#4F5BD5] text-white")}><Instagram size={26} /></span>
                Instagram Story
              </button>
              <button type="button" onClick={whatsapp} className={item}>
                <span className={cn(circle, "bg-[#25D366] text-white")}><MessageCircle size={26} /></span>
                WhatsApp
              </button>
              <button type="button" onClick={copyLink} className={item}>
                <span className={circle}><Link2 size={24} /></span>
                Salin link
              </button>
              {info.isMine && (
                <button type="button" onClick={() => setStep("global")} className={item}>
                  <span className={cn(circle, "bg-primary-soft text-primary-ink")}><Globe2 size={26} /></span>
                  Global
                </button>
              )}
              {canNative && (
                <button type="button" onClick={native} className={item}>
                  <span className={circle}><Share size={24} /></span>
                  Lainnya
                </button>
              )}
            </div>
            {msg && <p className="mt-2 flex items-center justify-center gap-1 text-sm font-semibold text-success"><Check size={16} /> {msg}</p>}
          </>
        )}

        {step === "global" && (
          <div className="flex flex-col gap-2">
            {globalBlocked ? (
              <p className="rounded-lg bg-surface-sunken p-3 text-sm text-ink-muted">Status ini masih aktif di Global. Boost lagi setelah slotnya penuh atau berakhir.</p>
            ) : (
              <>
                <p className="text-xs text-ink-muted">Support Global menaikkan engagement: orang yang membalas mendapat bagian Kredit dari anggaran. Saldo dipotong di muka, sisa yang tidak di-claim kembali setelah 24 jam.</p>
                <label className="text-xs font-semibold text-ink-muted">
                  Per orang (Rp)
                  <input type="text" inputMode="numeric" value={per || ""} onChange={(e) => setPer(Number(e.target.value.replace(/\D/g, "").slice(0, 9)))} className="mt-1 h-11 w-full rounded-md border border-border-strong bg-surface-sunken px-3 text-sm text-ink" />
                </label>
                <label className="text-xs font-semibold text-ink-muted">
                  Jumlah orang
                  <input type="text" inputMode="numeric" value={count || ""} onChange={(e) => setCount(Number(e.target.value.replace(/\D/g, "").slice(0, 6)))} className="mt-1 h-11 w-full rounded-md border border-border-strong bg-surface-sunken px-3 text-sm text-ink" />
                </label>
                <p className="text-sm font-bold text-ink">Total: {formatRupiah(total)}</p>
                {err && <p className="text-xs font-semibold text-danger">{err}</p>}
                <Button type="button" size="lg" onClick={sendGlobal} disabled={busy || per < 100 || count < 100 || total < 10000}>
                  <Globe2 size={16} /> {info.isGlobal ? "Boost ke Global" : "Kirim ke Global"}
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );

  // Layar penuh "Tambahkan ke Instagram Story" ala Threads: Batal, judul, pratinjau 9:16, Tambah, Buka Instagram.
  const story = (
    <div className="fixed inset-0 z-[110] flex flex-col bg-surface" role="dialog" aria-modal="true" aria-label="Tambahkan ke Instagram Story">
      <div className="relative flex items-start justify-center px-4 pb-2 pt-4 text-center">
        <button type="button" onClick={() => setStep("menu")} className="absolute left-4 top-3 flex h-11 items-center text-[15px] font-semibold text-ink">
          Batal
        </button>
        <div>
          <h2 className="text-base font-extrabold text-ink">Tambahkan ke Instagram Story</h2>
          <p className="text-xs text-ink-subtle">@{info.username} · Publik</p>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center px-8 py-3">
        <div className="flex aspect-[9/16] max-h-full max-w-full items-center justify-center overflow-hidden rounded-3xl border border-border bg-[#F2F2F5]">
          {imgState === "loading" ? (
            <span className="text-sm text-ink-muted">Membuat gambar…</span>
          ) : imgUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imgUrl} alt="Pratinjau Story" className="h-full w-full object-contain" />
          ) : (
            <span className="px-4 text-center text-sm text-danger">{err}</span>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-3 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2">
        {msg && <p className="text-center text-sm font-semibold text-success">{msg}</p>}
        <button type="button" disabled={!file} onClick={shareStory} className="h-14 w-full rounded-full bg-ink text-base font-bold text-bg disabled:opacity-50">
          Tambah
        </button>
        <button type="button" disabled={!file} onClick={openInstagram} className="h-14 w-full rounded-full border border-border-strong bg-surface text-base font-bold text-ink disabled:opacity-50">
          Buka Instagram
        </button>
      </div>
    </div>
  );
  return createPortal(step === "story" ? story : sheet, document.body);
}
