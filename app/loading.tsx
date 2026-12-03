// Kerangka tampil instan saat halaman berikutnya masih mengambil data (navigasi terasa langsung).
export default function Loading() {
  return (
    <div className="mx-auto max-w-[640px] animate-pulse" aria-busy="true" aria-label="Memuat">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex gap-3 border-b border-border px-4 py-4 md:px-6">
          <div className="h-10 w-10 shrink-0 rounded-full bg-surface-sunken" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-1/3 rounded bg-surface-sunken" />
            <div className="h-3 w-full rounded bg-surface-sunken" />
            <div className="h-3 w-2/3 rounded bg-surface-sunken" />
          </div>
        </div>
      ))}
    </div>
  );
}
