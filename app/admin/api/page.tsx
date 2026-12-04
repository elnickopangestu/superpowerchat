import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, Flash, PageHeader } from "@/components/admin/ui";
import { saveApiSettingsAction, testApiAction } from "@/app/admin/actions";
import { credStatus, type Provider } from "@/lib/credentials";
import { topUpProvider } from "@/lib/payments";
import { payoutProvider } from "@/lib/payouts";

export const dynamic = "force-dynamic";

const fieldCls =
  "h-11 w-full rounded-md border border-border-strong bg-surface px-3 text-base text-ink focus:outline-none focus:ring-2 focus:ring-accent md:h-10 md:text-sm";

const PROVIDERS: { id: Provider; name: string; desc: string; hook?: (origin: string) => string; hookNote?: string }[] = [
  {
    id: "xendit",
    name: "Xendit",
    desc: "Top Up (QRIS dan metode lain) dan Withdraw ke rekening bank (aktifkan lewat \"Withdraw lewat Xendit\" = true; uji di mode test dulu).",
    hook: (o) => `${o}/api/payments/xendit/notify`,
    hookNote: "Pasang di dashboard Xendit → Webhooks, event Payment Session. Untuk Withdraw, pasang juga URL payout: <domain>/api/payments/xendit/payout-notify (event Payout).",
  },
  {
    id: "midtrans",
    name: "Midtrans (Snap)",
    desc: "Top Up cadangan. Dipakai bila Xendit belum diisi.",
    hook: (o) => `${o}/api/payments/midtrans/notify`,
    hookNote: "Pasang di Midtrans → Settings → Payment → Notification URL.",
  },
  {
    id: "iris",
    name: "Midtrans Iris",
    desc: "Withdraw (payout ke rekening bank kreator). Kosong = Withdraw mode mock.",
    hook: (o) => `${o}/api/payments/iris/notify?token=<token webhook Iris>`,
    hookNote: "Pasang di dashboard Iris sebagai Notification URL; ganti <token…> dengan token webhook di bawah.",
  },
];

const SOURCE = {
  panel: { label: "Dari panel", tone: "green" as const },
  env: { label: "Dari env server", tone: "blue" as const },
  none: { label: "Belum diisi", tone: "slate" as const },
};

export default async function AdminApiPage({ searchParams }: { searchParams: { ok?: string; err?: string } }) {
  const [status, topup, wd] = await Promise.all([credStatus(), topUpProvider(), payoutProvider()]);
  const origin = (process.env.NEXTAUTH_URL || "").replace(/\/$/, "") || "https://superpowerchat.com";
  const topupLabel = { XENDIT: "Xendit", MIDTRANS: "Midtrans", MOCK: "Mock (tanpa uang sungguhan)" }[topup];

  return (
    <>
      <PageHeader title="Pengaturan API" desc="Kunci gateway pembayaran. Isi di sini, tidak perlu lewat Vercel." />
      <Flash ok={searchParams.ok} err={searchParams.err} />

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Top Up aktif lewat</p>
          <p className="mt-1 text-lg font-extrabold text-ink">{topupLabel}</p>
        </div>
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Withdraw aktif lewat</p>
          <p className="mt-1 text-lg font-extrabold text-ink">{{ XENDIT: "Xendit", IRIS: "Midtrans Iris", MOCK: "Mock (tanpa uang sungguhan)" }[wd]}</p>
        </div>
      </div>

      <div className="mb-5 rounded-md border border-border bg-surface-sunken px-4 py-3 text-sm text-ink-muted">
        Kunci disimpan terenkripsi (AES-256-GCM) dan <b className="text-ink">tidak pernah ditampilkan lagi</b>; yang terlihat hanya 4 karakter terakhir.
        Nilai di panel menimpa env. Mengubah kunci perlu password admin dan tercatat di Log Aktivitas (tanpa nilainya).
        Perubahan berlaku dalam ±15 detik.
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {PROVIDERS.map((p) => {
          const rows = status.filter((s) => s.field.provider === p.id);
          return (
            <Card key={p.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle>{p.name}</CardTitle>
                    <CardDescription>{p.desc}</CardDescription>
                  </div>
                  <form action={testApiAction}>
                    <input type="hidden" name="provider" value={p.id} />
                    <Button type="submit" variant="outline" className="h-11 md:h-10">Tes koneksi</Button>
                  </form>
                </div>
              </CardHeader>
              <CardContent>
                <form action={saveApiSettingsAction} className="flex flex-col gap-4">
                  <input type="hidden" name="provider" value={p.id} />
                  {rows.map(({ field: f, source, broken, value, hint }) => (
                    <div key={f.id} className="text-sm">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <label htmlFor={f.id} className="font-semibold text-ink">{f.label}</label>
                        <Badge tone={SOURCE[source].tone}>{SOURCE[source].label}</Badge>
                        {hint && <span className="font-mono text-xs text-ink-muted">{hint}</span>}
                      </div>
                      <input
                        id={f.id}
                        name={f.id}
                        type={f.secret ? "password" : "text"}
                        autoComplete={f.secret ? "new-password" : "off"}
                        spellCheck={false}
                        maxLength={500}
                        defaultValue={f.secret ? "" : source === "panel" ? value : ""}
                        placeholder={f.secret ? (source === "none" ? "Tempel kunci di sini" : "Kosongkan = tidak diubah") : f.placeholder}
                        className={fieldCls}
                      />
                      <p className="mt-0.5 text-xs text-ink-muted">{f.hint}</p>
                      {broken && (
                        <p className="mt-0.5 text-xs font-semibold text-danger">
                          Nilai tersimpan tidak bisa dibaca (kunci enkripsi server berubah). Isi ulang.
                        </p>
                      )}
                      {source === "panel" && (
                        <label className="mt-1 flex min-h-11 items-center gap-2 text-xs text-ink-muted md:min-h-0">
                          <input type="checkbox" name={`clear:${f.id}`} className="h-4 w-4" /> Hapus dari panel (kembali ke env)
                        </label>
                      )}
                    </div>
                  ))}

                  {p.hook && (
                    <div className="rounded-md bg-surface-sunken p-3 text-xs">
                      <p className="mb-1 font-semibold text-ink">URL webhook</p>
                      <code className="block break-all text-ink">{p.hook(origin)}</code>
                      <p className="mt-1 text-ink-muted">{p.hookNote}</p>
                    </div>
                  )}

                  <label className="text-sm">
                    <span className="mb-1 block font-semibold text-ink">Password admin (konfirmasi)</span>
                    <input name="adminPassword" type="password" required autoComplete="current-password" className={fieldCls} />
                  </label>
                  <Button type="submit" className="h-11 md:h-10">Simpan {p.name}</Button>
                </form>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </>
  );
}
