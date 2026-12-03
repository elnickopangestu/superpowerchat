export const metadata = { title: "Privacy — Superpowerchat" };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 md:px-6 py-10">
      <h1 className="text-[22px] md:text-[28px] font-extrabold leading-7 md:leading-[34px] tracking-[-0.015em]">Privacy — Kebijakan Privasi</h1>
      <div className="mt-6 space-y-5 text-sm leading-relaxed text-ink">
        <p>
          Kami menghormati privasi kamu. Data yang kami kumpulkan hanya yang diperlukan untuk menjalankan
          layanan Superpowerchat: nama, username, email, dan untuk Creator yang menerima Support — data
          verifikasi identitas (KYC) serta data rekening bank untuk pencairan Kredit.
        </p>
        <p>
          <b>Data KYC.</b> Nomor KTP, foto KTP, dan selfie hanya digunakan untuk verifikasi identitas dan
          pencocokan nama pemilik rekening. Di MVP, KYC disetujui otomatis setelah submit. Data ini tidak
          ditampilkan publik.
        </p>
        <p>
          <b>Isi Pesan.</b> Pesan Support dan balasannya bersifat privat antara Supporter dan Creator. Pesan
          yang sudah dibalas dapat ditampilkan di profil Creator sebagai bukti sosial. Semua pesan melewati
          filter konten otomatis.
        </p>
        <p>
          <b>Pembayaran.</b> Transaksi pembayaran diproses oleh penyedia pembayaran (DOKU). Kami tidak pernah
          menyimpan data kartu kamu. Setiap mutasi Kredit dicatat transparan di Riwayat Kredit (Ledger) yang
          bisa kamu lihat kapan saja.
        </p>
      </div>
    </div>
  );
}
