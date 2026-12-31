---
id: NEORA-COMPONENT-CATALOG
type: product-brief
status: approved
owner: ui-ux-designer
created: 2026-12-31
updated: 2026-12-31
tags: [hris, ux, nds]
---

# Katalog Komponen Neora Design System

## Masalah dan bukti

Katalog UX-02 merangkum pola berulang dari matriks paritas Web dan Mobile. ID merujuk pada keluarga komponen, sedangkan ID audit di setiap baris menunjukkan contoh sumber.

## Pengguna

Desainer produk, BA, SA, serta tim Web dan Android pada tahap yang diotorisasi.

## Hasil yang diharapkan

Setiap pola dapat dipakai kembali dengan struktur, keadaan, dan perilaku aksesibel yang konsisten. Komponen menerima data dan status dari alur terkait.

## Spesifikasi yang disetujui

| ID / komponen | Struktur dan varian | Keadaan dan pedoman interaksi | Contoh paritas |
|---|---|---|---|
| NDS-C01 Button | Label, ikon opsional, indikator proses. Primary, secondary, text, destructive. | Default, fokus, hover Web, tekan, pending, disabled. Label menyebut tindakan. Saat pending pertahankan konteks dan cegah submit berulang sesuai alur. | WEB-PAR-012/017, MOB-PAR-009/014 |
| NDS-C02 Text field | Label, nilai, bantuan, pesan error. Teks, email, kata sandi, angka sesuai kontrak. | Kosong, terisi, fokus, invalid, disabled/read-only. Kaitkan bantuan dan error ke input. Kredensial tetap tersamar dan tidak muncul dalam feedback. | WEB-PAR-002/005/012, MOB-PAR-003/005 |
| NDS-C03 Select dan date field | Label, nilai atau placeholder, indikator pembuka, pesan; picker native sesuai platform. | Tertutup/terbuka, terpilih, kosong, gagal, invalid, disabled. Cancel picker mempertahankan nilai awal. Pertahankan tanggal lokal, struktur request, dan validasi server. | WEB-PAR-011/016, MOB-PAR-011/012 |
| NDS-C04 Card | Judul, nilai/isi, metadata, aksi opsional. Ringkasan, informasi, section. | Data, memuat, kosong, gagal. Angka nol yang sah dibedakan dari data belum dimuat. Kartu informasi tanpa aksi bukan kontrol fokus. | WEB-PAR-007, MOB-PAR-010/011/015 |
| NDS-C05 Navigation | Kelompok tujuan, label dan ikon opsional, penanda lokasi aktif. | Aktif, fokus, pending bila berlaku. Tampilan tujuan mengikuti permission dan guard. Pertahankan konteks parent pada detail dan jalur kembali sesuai platform. | WEB-PAR-003/004, MOB-PAR-007 |
| NDS-C06 Table/List | Heading, header kolom atau judul item, metadata dan aksi berlabel. | Data normal, loading, kosong, gagal, data parsial. Pertahankan urutan baca, hubungan kolom–nilai dan label aksi per baris ketika konten berubah ukuran. | WEB-PAR-008/014/015, MOB-PAR-010/013/016 |
| NDS-C07 Status badge | Label dan ikon opsional, peran semantik. | Status menggunakan teks dan konteks selain warna. Badge informatif tidak menerima fokus sendiri. Pertahankan arti status dari domain. | WEB-PAR-015/017/018, MOB-PAR-013/014 |
| NDS-C08 Feedback | Judul/pesan dan aksi pemulihan opsional. Inline per field, panel dan pesan sementara. | Informasi, sukses, peringatan, gagal. Umumkan perubahan relevan tanpa mengulang atau memindahkan fokus sembarangan. Pasang pesan pada konteks aksi. | WEB-PAR-006/012/017, MOB-PAR-003/009/014 |
| NDS-C09 Loading | Label, indikator atau skeleton. Layar, section dan aksi. | Loading awal, refresh dengan data tersedia, aksi tertunda. Indikator memiliki label semantik dan alternatif gerak terbatas. Jangan tampilkan kosong sebelum hasil diketahui. | WEB-PAR-003/007/008, MOB-PAR-002/010/011 |
| NDS-C10 Empty | Judul, penjelasan singkat dan aksi sah opsional. | Belum ada data dan filter tanpa hasil. Pertahankan filter, bedakan saldo nol dan data yang belum tersedia. | WEB-PAR-007/008, MOB-PAR-010/013 |
| NDS-C11 Access dan recovery | Status, penjelasan aman, dan aksi retry atau reauth bila sesuai. | Akses ditolak, sesi kedaluwarsa, gangguan sementara, GPS/perangkat. Retry mengikuti kontrak, tanpa menampilkan data tersembunyi atau mengulang mutasi otomatis. | WEB-PAR-003/007, MOB-PAR-004/008/009 |
| NDS-C12 Dialog | Judul, informasi, aksi dan Dismiss. | Pola opsional untuk pekerjaan desain terotorisasi. Fokus masuk ke dialog, kembali ke pemicu saat ditutup. Tombol Back pada Android mengikuti pola native. Dialog tidak menambah transisi bisnis. | WEB-PAR-017/018, MOB-PAR-012/014 |
| NDS-C13 Brand | Logo horizontal, wordmark atau simbol. Primary dan inverse dari aset asli. | Pilih pasangan latar sesuai master kanonis. Beri nama aksesibel jika identitas tidak sudah tertulis di sekitar aset. Ikon Welcome tetap referensi bersyarat. | WEB-PAR-004, MOB-PAR-001 |
| NDS-C14 Page header | Judul, konteks pendukung, aksi opsional. | Judul tetap terbaca pada teks besar. Aksi dibungkus atau mengalir mengikuti urutan baca dan permission. | WEB-PAR-007/010, MOB-PAR-007/015 |
| NDS-C15 Layout | Container, section, stack dan grid adaptif. | Konten tumbuh sesuai teks. Pertahankan satu urutan baca logis, overflow lokal untuk tabel, area sentuh dan safe area pada Android. | WEB-PAR-004/007/014, MOB-PAR-003/005/012 |
| NDS-C16 Pagination | Aksi muat berikutnya, indikator proses dan informasi akhir daftar bila diperlukan. | Tersedia, pending, gagal, akhir. Pertahankan halaman saat append gagal. Gunakan cursor dan scope dari backend. Jangan perluas pagination ke riwayat lain tanpa kontrak. | WEB-PAR-008 |

### Spesifikasi Figma yang dapat dibuat manual

- Buat komponen induk per keluarga di atas dengan nama `NDS-Cxx / Nama` dan properti `Variant` serta `State`. Gunakan properti teks, boolean atau instance swap untuk label, ikon opsional, pesan bantuan, dan komponen turunan.
- Gunakan Auto Layout dan teks yang dapat diedit. Tetapkan konten pembungkus pada lebar sempit dan perlihatkan keadaan fokus, pending, invalid, kosong atau gagal yang relevan. Tambahkan catatan semantik dan keterbatasan desain pada frame.
- Ikat nilai ke token yang sesuai di [[NEORA-DESIGN-TOKENS]]. Pertahankan hierarki koleksi Primitives dan Semantics dari [[NEORA-DESIGN-SYSTEM-FOUNDATION]]. Gunakan ekspor aset asli sebagai instance visual. Pertahankan garis besar, rasio, dan varian sumber.
- Simpan contoh sebagai instance yang dapat diedit. Tandai platform, ID audit asal, serta keadaan yang masih bersyarat. Prioritaskan Web lalu Android.

### Prioritas, properti, ukuran dan binding

Semua keluarga disetujui sebagai spesifikasi desain NDS V0.1 dalam D-067, dengan ID sebagai kontrak desain lintas platform. Satuan usulan adalah CSS px untuk Web dan dp untuk dimensi Android, dengan sp untuk teks. Ukuran kontrol menunjuk area interaksi dan merupakan minimum desain, sehingga wrap dan text scaling dapat memperbesar dimensi. Default Web 44 untuk kontrol utama dan Android 48; variasi ukuran tidak mengurangi target yang berlaku. Peran token mengikuti katalog. Hover hanya untuk pointer yang mendukungnya. Gunakan kontrol platform dan semantik native saat tersedia.

| ID / prioritas | Properti, sizing dan token | Adaptasi serta anti-pattern |
|---|---|---|
| NDS-C01 / P0 | `Variant=Primary/Secondary/Ghost/Destructive/IconOnly`, `State=Default/Hover/Focus/Pressed/Loading/Disabled`, text Label, icon swap, bool Leading/Trailing. Min 44/48, padding 12–16, radius 8. Bind `ui.primary`, `ui.action.*`, `ui.focus`, `ui.disabled.*`. | Web button HTML dan Android Filled/Outlined/Text/IconButton. Ikon dekoratif disembunyikan; icon-only memerlukan nama. Saat loading, label atau announcement proses tetap ada; disabled menyampaikan kondisi terpisah. Hindari aksi tanpa otorisasi dan duplikasi state. |
| NDS-C02 / P0 | `Kind=Text/Email/Password/Number/Search`, `State=Empty/Filled/Focus/Error/Disabled/ReadOnly`, slots Label, Value, Helper, Error. Min 44/48, padding 12, gap 4–8. `ui.surface`, `ui.border.control`, `ui.text.*`, `semantic.danger.foreground`. | Web label/input, Android TextFormField dengan IME dan masking. Search sebagai adaptasi Web untuk filter aktual. Label harus tetap tersedia saat terisi. Jangan menambah toggle visibility, field atau aturan validasi jika audit tidak mendukungnya. |
| NDS-C03 / P0 | `Kind=Select/Date`, `Open`, `Selected`, `Invalid`, `Disabled`, text Label/Value. Min 44/48 dan radius 8, `ui.border.control`, `ui.surface`, `ui.action.selected.*`. | Web select/date sesuai kontrak, Android picker Material. Popup mengikuti fokus dan keyboard platform. Jangan memaksakan picker lintas platform atau menghitung saldo di klien. |
| NDS-C04 / P0 | `Variant=Metric/Content/KeyValue`, `State=Data/Loading/Empty/Error`; Title, Meta, Value, Action slot. Padding 16–24, radius 12; `ui.surface`, `ui.surface.info`, `ui.border`, `type.numeric`. | Web metric/card dan Android ringkasan saldo/profil. Daftar nilai dan label tetap terkait; jangan menambah daily summary di Mobile atau menjadikan semua kartu tappable. |
| NDS-C05 / P1 | `Destination`, `Selected`, `Icon` opsional; 44/48, `ui.action.selected.*`, `ui.focus`. | Web landmark/header/sidebar sebagai alternatif banding UX-03; Android AppBar dan rute aktual. Jangan menganggap menu menentukan grant atau mengimplementasikan bottom nav. |
| NDS-C06 / P1 | `Kind=Table/List/Row`, header/item slots, row actions, `State=Data/Loading/Empty/Error/Partial`; gap 8–12, padding 8–16, `ui.surface`, `ui.border`, `ui.text.*`. | Web semantic table dengan pencarian/filter dan aksi sesuai data, Android list item untuk event/leave/contact. Overflow lokal yang dapat dijangkau. Jangan memotong nilai atau memaksa tabel Desktop ke Android. |
| NDS-C07 / P0 | `Tone=Success/Warning/Danger/Information/Neutral`, Label, icon opsional. Padding 4 × 8, radius penuh, pasangan `semantic.*`. | Web badge/Android Chip presentasi tanpa aksi. Narasi domain tetap asli; hindari warna sebagai satu-satunya penanda. |
| NDS-C08 / P0 | `Tone`, `Placement=Field/Inline/Transient`, Title/Message/Action. Padding 12–16 bila panel; `semantic.*`, `ui.text.primary`. | Web status/alert dan Android feedback semantik. Bedakan pesan biasa dari pengumuman mendesak. Jangan tampilkan rahasia atau ulangi pengumuman. |
| NDS-C09 / P0 | `Variant=Progress/Skeleton/Spinner`, `Scope=Action/Section/Page`, label. Ikon 16–24, `ui.link`, `ui.surface.info`. | Web acuan aria-busy, Android indikator native. Sediakan bentuk statis saat reduced motion. Jangan pakai skeleton sebagai empty state. |
| NDS-C10 / P0 | `Kind=NoData/Filtered`, title/message, action opsional. Padding 16–24, `ui.text.*`, `ui.surface`. | Web section/Android list placeholder. Pertahankan filter dan nilai nol. Hindari CTA yang belum punya route atau izin. |
| NDS-C11 / P0 | `Reason=Denied/Session/Temporary/Device/Error`, Message, Retry/SignIn slot kondisional; padding 16–24. `semantic.*`, `ui.surface`, `ui.action.*`. | Error state dapat dipakai sebagai panel denied, outage atau GPS. Bedakan tindakan yang benar-benar didukung dan server error yang ambigu. Jangan menambah automatic resubmission atau pemulihan tanpa kontrak. |
| NDS-C12 / P0 proposal | `Variant=Information/Confirmation`, title/body/actions, cancel. Padding 24, radius 16, `ui.scrim.base`, `elevation.dialog`. | Web modal terlabel dengan fokus kembali, Android dialog/native Back. Contoh destruktif opsional hanya bila disetujui sebagai pola; jangan menambah langkah konfirmasi yang mengubah aturan alur. |
| NDS-C13 / P0 | `Variant=Primary/Inverse`, `Kind=Logo/Wordmark/Symbol`; proporsi sumber, pasangan latar V0.2. | Nama sesuai konteks dan hindari label ganda. Jangan gunakan warna tema untuk recolor master. |
| NDS-C14 / P1 | Title, context, Action; gap 8–16, `type.title`, `ui.text.*`. | Heading hierarkis di Web dan judul/AppBar di Android. Bungkus isi panjang; jangan memperkenalkan breadcrumb yang membentuk hierarki route baru. |
| NDS-C15 / P1 | `Layout=Stack/Inline/Grid` dengan slot, breakpoint responsif, spacing 8–24 dan `ui.background`. | CSS flow/grid atau SafeArea/scroll Android. Jangan menetapkan tinggi yang menghalangi IME, zoom, atau scaling. |
| NDS-C16 / P1 | `State=Available/Pending/Error/End`, label, status, aksi. Min 44 untuk kontrol Web, `ui.action.*`. | Gunakan cursor wire-contract hanya pada daftar Web yang ada. Android tetap memakai pola load yang diimplementasikan. Jangan mengubah batas item. |

### Kandidat yang digabung atau ditunda

Label, helper, validation message, dan password masuk C02/C03; icon-only masuk C01; alert dan error/permission denial masuk C08/C11; confirmation masuk C12; skeleton masuk C09. Divider ringan memakai `ui.border` sebagai bagian layout/tabel. Attendance event dan leave request item memakai C06/C07; saldo dan nilai key-value memakai C04. Filter memakai C02/C03/C06. Checkbox, radio, tab, dan avatar belum memiliki kebutuhan MVP yang cukup untuk master baru; dokumentasikan kasus penggunaan bila muncul, dan gunakan primitif platform yang sesuai saat diotorisasi. Ringkasan harian Mobile tetap di luar scope. Bukti Figma tiap komponen masih **belum dibuat**.

## Lingkup MVP

Pola ini mempertahankan role, permission, cakupan objek, aturan bisnis, API, dan status QA. Komponen dapat menyembunyikan aksi menurut izin, sedangkan otorisasi tetap ditegakkan backend.

## Pengecualian

Tunda tema gelap dan komponen di luar alur audit, termasuk widget fitur administrasi HR dan payroll. Penggunaan C12 untuk konfirmasi bisnis baru dan C13 pada layar Welcome memerlukan otorisasi desain terpisah.

## Ukuran keberhasilan

Reviewer dapat menelusuri tiap komponen ke contoh paritas dan merakit contoh terbatas tanpa menambah API, hak akses, atau alur bisnis.

## Dependensi

[[NEORA-DESIGN-TOKENS]], [[NEORA-PLATFORM-ADAPTATION]], dan aset kanonis.

## Risiko dan pertimbangan

Penggunaan varian semantik tanpa label, penggabungan loading dan kosong, atau pemindahan aksi tanpa penanda konteks dapat mengubah pemahaman hasil. Ikat setiap keadaan pada hasil yang diperbolehkan kontrak.

## Pertanyaan terbuka

Validasi aksesibilitas pada komposisi nyata, termasuk fokus, teks besar, kontras, dan pengumuman perubahan.

## Keputusan yang diperlukan dari founder

Katalog disetujui. Workflows baru, penggunaan C12 yang bersyarat, desain layar dan implementasi memerlukan otorisasi sesuai tahap. Artefak editable Figma belum diverifikasi.

## Dokumen terkait

[[NEORA-WEB-FUNCTIONAL-PARITY-MATRIX]] · [[NEORA-MOBILE-FUNCTIONAL-PARITY-MATRIX]] · [[NEORA-UX-PARITY-PLAN]] · [[TASK-UX-003]]

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Menyusun katalog komponen untuk fondasi UX-02. | ui-ux-designer |
| 2026-12-31 | Mencatat persetujuan founder atas spesifikasi desain NDS V0.1 dan batas verifikasi. | orchestrator |
