Superpowerchat adalah platform chat berbayar untuk kreator dan penontonnya: penonton mengirim Super Chat yang tampil menyala di live chat, kreator menerima dukungan langsung. Satu sistem dipakai oleh aplikasi web (superpowerchat.com) dan aplikasi mobile, dalam dua tema: `dark` (tema utama) dan `light`. Setiap token warna punya nilai di kedua tema, jadi selalu tulis `var(--ink)`, jangan hex. Pasang tema dengan `data-theme="dark"` atau `data-theme="light"` pada `html`; ikuti pengaturan perangkat sebagai awal, lalu simpan pilihan pengguna.

## Isi dan nada

- Bahasa Indonesia yang santai dan hangat. Sapa pembaca dengan "kamu", sebut kreator dengan namanya. Hindari "Anda" dan istilah kaku.
- Kalimat aktif dan pendek. Judul dan tombol dalam sentence case; tombol berupa kata kerja: "Kirim Super Chat", "Tarik saldo", "Ikuti", "Masuk".
- Contoh yang dipakai di sistem ini: "Dukung kreator favoritmu", "Pesanmu tampil dengan warna sesuai nominal.", "Saldo masuk dalam 1 hari kerja." Pesan error menjelaskan apa yang terjadi dan cara memperbaikinya: "Pembayaran gagal. Cek saldo e-wallet, lalu coba lagi."
- Uang ditulis "Rp25.000" (titik ribuan, tanpa spasi), ringkasnya "Rp25rb" dan "Rp1,5jt". Jumlah orang: "3,2rb menonton", "12,4rb pengikut". Waktu relatif: "2 menit lalu"; jam: "21.32". Gunakan `SuperpowerChat.formatIDR` dan `formatCompact`.
- Tidak ada emoji di antarmuka (tombol, judul, label). Emoji hanya milik isi pesan pengguna.
- "Super Chat" selalu dua kata berkapital; "live chat" huruf kecil. Nama merek "Superpowerchat" satu kata. Belum ada logo: set nama dalam `display-md` sebagai teks (di sidebar 20px, 800) sampai aset resmi tersedia; jangan menggambar logo.

## Warna

- `primary` (koral) adalah identitas dan aksi utama: kirim Super Chat, ikuti, badge LIVE, gelembung pesan keluar, tab aktif. Satu tombol `primary` per layar atau per kartu. Teks di atasnya `on-primary` (gelap di tema dark, putih di tema light), bukan putih tetap.
- `accent` (biru listrik) untuk tautan, info, dan elemen sistem seperti Masuk dan garis fokus input. Jangan dipakai untuk aksi donasi.
- Permukaan bertingkat: `bg` lalu `surface` lalu `surface-raised`; kolom isian dan sumur memakai `surface-sunken`. Di dark, tingkat dibedakan oleh kecerahan dan `border`; di light oleh `shadow-md`.
- Teks: `ink` untuk isi utama, `ink-muted` untuk sekunder (caption, waktu, ikon nonaktif), `ink-subtle` hanya untuk placeholder. Teks berwarna: `primary-ink`, `accent-ink`, `success`, `warning`, `danger` pada permukaan yang disebut di catatan tokennya. Teks di atas isian: `on-primary`, `on-accent`, `on-tier-N`, `on-splash`, `ink-inverse`.
- Status (`success`, `warning`, `danger`) selalu disertai ikon dan kata. `danger` adalah vermilion agar tidak tertukar dengan koral `primary`.
- `tier-1` sampai `tier-7` hanya untuk Super Chat dan penanda nominal; sama di kedua tema. Nominal selalu tertulis karena beberapa tingkat (cyan, hijau, oranye) punya kecerahan yang mirip.
- `splash` (kobalt) untuk layar splash, onboarding, dan stage live. Di atasnya tombol utama berisi putih (`on-splash`) dengan teks `splash`, bukan koral, karena koral dan kobalt terlalu dekat kecerahannya di tema light.
- Tidak ada gradien dekoratif. Pada foto atau video yang menjadi latar teks, taruh `overlay` solid; `glass` (dengan blur) hanya di atas stage.

## Tipografi

- Plus Jakarta Sans untuk semua teks; JetBrains Mono khusus nominal (`amount-xl`, `amount-lg`, `amount`). Keduanya dimuat dari Google Fonts lewat `@import` di `components/bundle.css`; tanpa itu, tumpukan `system-ui` dan `ui-monospace` mengambil alih.
- Web: hero `display-xl` atau `display-lg`, judul halaman `h1`, judul bagian `h2`. Mobile: judul layar `h2` (22px), judul kartu `h3`, isi `body` (14px). Isi bacaan panjang `body-lg`.
- `label` untuk tombol dan navigasi, `caption` untuk waktu dan metadata, `overline` (kapital) hanya untuk badge dan eyebrow. Jangan di bawah 12px.

## Spacing, radius, elevasi

- Skala 4px: `space-1` sampai `space-16`. Gutter mobile `space-4`, web `space-6`. Celah antarkartu `space-6` di web dan `space-3` di mobile.
- Bentuk lembut dan bulat: kartu dan stage `radius-lg`, input dan pesan Super Chat `radius-md`, modal dan sheet `radius-xl`, tombol, chip, badge, composer, dan tab bar `radius-pill`, avatar 50%. Sudut ekor gelembung chat `radius-xs`.
- Dark: hampir tanpa bayangan, pakai `border` dan kecerahan. Light: `shadow-sm`, `shadow-md`, `shadow-lg` sesuai tingkat. `shadow-glow` hanya untuk pilihan nominal dan avatar live.
- Area sentuh minimal `touch-target` (44px). Tombol 36px hanya bila jarak antartombol 8px atau lebih.

## Gerak dan keadaan

- Hover dan tekan 150ms ease-out (tekan menyusut ke 98%). Sheet dan modal 240ms ease-out; Super Chat baru masuk dengan geser naik 240ms. Hormati `prefers-reduced-motion`: matikan semua gerak non-esensial.
- Fokus keyboard: `shadow-focus` pada `:focus-visible` (celah 2px warna halaman, lalu cincin biru 2px; 3:1 atau lebih di semua permukaan). Jangan dihapus.
- Nonaktif: `opacity-disabled`. Memuat: `aria-busy="true"` dan pemintal di dalam tombol, label tetap.

## Ikonografi

- Ikon garis 24px, tebal 2px, ujung dan sambungan bulat, memakai `currentColor`, gaya Lucide. `SuperpowerChat.icon(nama, ukuran)` menyediakan set dasar (home, compass, chart, user, send, heart, bell, search, plus, chat, sliders, wallet, bolt, check, x, chevron, back, sun, moon, alert, info, users). Ikon lain ambil dari Lucide (lisensi ISC) dengan gaya yang sama.
- `bolt` adalah ikon Super Chat; jangan dipakai untuk hal lain. Tidak ada emoji sebagai ikon. Ikon tanpa label wajib `aria-label`.
- Foto kreator dan thumbnail tidak disertakan di sistem ini; inisial di atas warna `tier-N` menjadi pengganti sementara pada avatar.

## Tema

- Dark adalah tema utama dan nilai cadangan; light diaktifkan lewat `data-theme="light"`. Dua tema boleh tampil berdampingan di satu halaman dengan memasang `data-theme` pada pembungkusnya (lihat kartu MobileScreens dan WebShell).
- Pasangan teks dan latar di semua komponen memenuhi kontras 4.5:1 (3:1 untuk garis kontrol, cincin fokus, dan ikon bermakna) di kedua tema.

## Komponen

Tombol, Input, Controls (switch, checkbox, radio, segmented, tabs), Chip dan badge, Avatar, Card, StatCard, SuperChat, ChatBubble, AmountPicker, ListRow, WebNav, TabBar, Overlay. Semuanya kelas CSS berawalan `spc-` di `components/bundle.css`; baca `components/<Nama>/README.md` sebelum memakai. Tata letak per platform ada di bagian "Aplikasi web" dan "Aplikasi mobile".
