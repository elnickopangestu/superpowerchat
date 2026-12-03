"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Trash2 } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";

const VIEW = 240; // ukuran area pratinjau (px)
const OUT = 384; // ukuran hasil (px)
const MAX_BYTES = 380 * 1024;

type Img = { el: HTMLImageElement; w: number; h: number };

/**
 * Ubah foto profil (mobile first): pilih foto → geser dan zoom di dalam lingkaran → simpan.
 * Gambar dikecilkan di perangkat (384px, WebP/JPEG) sebelum diunggah.
 */
export function AvatarEditor({ name, username, avatarUrl }: { name: string; username: string; avatarUrl: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [current, setCurrent] = useState<string | null>(avatarUrl);
  const [img, setImg] = useState<Img | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 }); // pojok kiri-atas gambar di area pratinjau
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const drag = useRef<{ sx: number; sy: number; px: number; py: number } | null>(null);

  const base = img ? Math.max(VIEW / img.w, VIEW / img.h) : 1; // skala "cover"
  const scale = base * zoom;

  const clamp = (x: number, y: number, s: number) => {
    if (!img) return { x, y };
    return {
      x: Math.min(0, Math.max(VIEW - img.w * s, x)),
      y: Math.min(0, Math.max(VIEW - img.h * s, y)),
    };
  };

  // gambar ulang pratinjau
  useEffect(() => {
    const c = canvas.current;
    if (!c || !img) return;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, VIEW, VIEW);
    ctx.drawImage(img.el, pos.x, pos.y, img.w * scale, img.h * scale);
  }, [img, pos, scale]);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setErr("");
    if (!/^image\/(jpe?g|png|webp|heic|heif)$/i.test(f.type) && !f.type.startsWith("image/")) return setErr("Pilih berkas gambar.");
    const url = URL.createObjectURL(f);
    const el = new Image();
    el.onload = () => {
      const w = el.naturalWidth;
      const h = el.naturalHeight;
      const s = Math.max(VIEW / w, VIEW / h);
      setImg({ el, w, h });
      setZoom(1);
      setPos({ x: (VIEW - w * s) / 2, y: (VIEW - h * s) / 2 }); // rata tengah
    };
    el.onerror = () => setErr("Foto tidak bisa dibaca. Coba format JPG atau PNG.");
    el.src = url;
  }

  function onZoom(z: number) {
    if (!img) return;
    // zoom terhadap titik tengah area pratinjau
    const cx = (VIEW / 2 - pos.x) / scale;
    const cy = (VIEW / 2 - pos.y) / scale;
    const ns = base * z;
    setZoom(z);
    setPos(clamp(VIEW / 2 - cx * ns, VIEW / 2 - cy * ns, ns));
  }

  function down(e: React.PointerEvent) {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { sx: e.clientX, sy: e.clientY, px: pos.x, py: pos.y };
  }
  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    setPos(clamp(d.px + e.clientX - d.sx, d.py + e.clientY - d.sy, scale));
  }
  function up() {
    drag.current = null;
  }

  async function exportBlob(): Promise<Blob> {
    const out = document.createElement("canvas");
    out.width = out.height = OUT;
    const ctx = out.getContext("2d")!;
    const f = OUT / VIEW;
    ctx.drawImage(img!.el, pos.x * f, pos.y * f, img!.w * scale * f, img!.h * scale * f);
    for (const [type, q] of [["image/webp", 0.86], ["image/webp", 0.7], ["image/jpeg", 0.8], ["image/jpeg", 0.6]] as const) {
      const b: Blob | null = await new Promise((r) => out.toBlob(r, type, q));
      if (b && b.type === type && b.size <= MAX_BYTES) return b;
    }
    throw new Error("Foto terlalu besar. Coba foto lain.");
  }

  async function save() {
    if (!img) return;
    setBusy(true);
    setErr("");
    try {
      const blob = await exportBlob();
      const fd = new FormData();
      fd.append("file", blob, blob.type === "image/webp" ? "avatar.webp" : "avatar.jpg");
      const res = await fetch("/api/profile/avatar", { method: "POST", body: fd });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "Gagal menyimpan foto.");
      setCurrent(j.url);
      setImg(null);
      router.refresh();
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  }

  async function remove() {
    if (!confirm("Hapus foto profil?")) return;
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/profile/avatar", { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal menghapus foto.");
      setCurrent(null);
      router.refresh();
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  }

  return (
    <section aria-label="Foto profil" className="flex flex-col items-center gap-3 border-b border-border pb-5">
      {img ? (
        <>
          <div
            className="relative touch-none overflow-hidden rounded-full bg-surface-sunken ring-2 ring-border-strong"
            style={{ width: VIEW, height: VIEW }}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
          >
            <canvas ref={canvas} width={VIEW} height={VIEW} className="block cursor-grab active:cursor-grabbing" />
          </div>
          <p className="text-xs text-ink-muted">Geser untuk mengatur posisi, geser slider untuk zoom.</p>
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => onZoom(Number(e.target.value))}
            aria-label="Zoom"
            className="h-11 w-full max-w-[240px] accent-[var(--primary)]"
          />
          <div className="flex w-full max-w-[280px] gap-2">
            <Button type="button" onClick={save} disabled={busy} className="flex-1">
              {busy ? "Menyimpan…" : "Simpan foto"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setImg(null)} disabled={busy}>
              Batal
            </Button>
          </div>
        </>
      ) : (
        <>
          <Avatar name={name} username={username} src={current} size={96} />
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()} disabled={busy} className="h-11">
              <Camera size={16} /> {current ? "Ubah foto" : "Tambah foto"}
            </Button>
            {current && (
              <Button type="button" variant="ghost" size="sm" onClick={remove} disabled={busy} className="h-11 text-danger">
                <Trash2 size={16} /> Hapus
              </Button>
            )}
          </div>
        </>
      )}
      <input ref={input} type="file" accept="image/*" onChange={onPick} className="hidden" aria-hidden tabIndex={-1} />
      {err && <p role="alert" className="text-center text-sm font-semibold text-danger">{err}</p>}
    </section>
  );
}
