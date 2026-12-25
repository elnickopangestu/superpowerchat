import { PageHeader } from "@/components/PageHeader";
export const metadata = { title: "Terms — Superpowerchat" };

export default function TermsPage() {
  return (
    <>
      <PageHeader title="Terms" fallback="/settings/preferences" />
      <div className="mx-auto max-w-3xl px-4 md:px-6 py-10">
      <div className="mt-6 space-y-5 text-sm leading-relaxed text-ink">
        <p>
          Superpowerchat adalah platform tempat Supporter mengirim Support kepada Creator sebagai pembayaran atas
          jasa balasan chat. Setiap Support wajib dibalas oleh Creator dalam 24 jam. Jika tidak dibalas, Support
          dikembalikan 100% secara otomatis ke Kredit Supporter.
        </p>
        <p>
          <b>Definisi Support.</b> &ldquo;Support di Superpowerchat adalah pembayaran atas jasa balasan chat dari
          Creator. Support bukan donasi, bukan sumbangan, bukan penggalangan dana sosial, dan bukan Pengumpulan
          Uang atau Barang (PUB) UU No. 9 Tahun 1961. Setiap Support wajib dibalas dalam 24 jam. Jika tidak
          dibalas, Support dikembalikan 100%.&rdquo;
        </p>
        <p>
          <b>Kredit.</b> Kredit adalah saldo digital di Superpowerchat yang dibeli dengan uang riil melalui
          penyedia pembayaran (DOKU). Kredit hanya digunakan untuk mengirim Support. Kredit yang terkunci
          (sedang menunggu balasan) tidak dapat digunakan sampai Support dibalas atau kedaluwarsa.
        </p>
        <p>
          <b>Fee Platform.</b> Dari setiap Support yang dibalas, platform menerima fee 20% dan Creator menerima
          80%. Setiap perubahan Kredit dicatat dalam Riwayat Kredit (Ledger).
        </p>
        <p>
          <b>Withdraw.</b> Creator yang sudah terverifikasi (KYC) dapat mencairkan Kredit minimal
          Rp100.000. Biaya pencairan dari bank dan payment gateway (termasuk PPN) ditanggung Creator, dipotong dari nominal,
          dan ditampilkan bersama jumlah yang diterima sebelum Creator mengonfirmasi (gratis untuk Creator PRO). Nama pemilik rekening harus
          sama dengan nama pada KTP.
        </p>
        <p>
          <b>Konten Terlarang.</b> Pesan Support dilarang mengandung konten judi, pornografi, dan tautan atau
          kontak di luar platform. Pesan yang melanggar otomatis ditolak oleh sistem filter.
        </p>
        <p>
          <b>Verifikasi.</b> Support di atas Rp500.000 hanya dapat dikirim ke Creator yang sudah terverifikasi
          (Centang Biru). Harga chat ditentukan bebas oleh Creator, minimal Rp1.000.
        </p>
      </div>
      </div>
    </>
  );
}
