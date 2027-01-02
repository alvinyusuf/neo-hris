---
id: NEORA-DESIGN-TOKENS
type: system-design
status: approved
owner: ui-ux-designer
created: 2026-12-31
updated: 2027-01-02
tags: [neora, nds, design-tokens]
---

# Neora Design System — Spesifikasi Token V0.1

## Palet Web per 2027-01-02

Khusus Web, arahan founder pada [[TASK-UX-004#Web layout revision]] memperbarui radius V0.1. Pada ukuran dasar 16 px, gunakan 12 px untuk kontrol, 14 px untuk navigasi, 20 px untuk kartu dan dialog, 26 px untuk panel Dashboard dan login, serta 32 px untuk bingkai utama desktop. Nilai rem ada di `components/nds/tokens.css` dan dipetakan di `app/shadcn.css`. D-072 menyetujui baseline visual Web yang memakai radius dan pemetaan warna di bagian ini. Flutter mengikuti baseline Mobile yang berlaku.

Arahan founder untuk [[TASK-UX-004#Web palette]] menggantikan nilai warna V0.1 di bawah khusus untuk Web. Acuan implementasi ada di `apps/web/components/nds/tokens.css`. Gunakan `#F8FAFC` untuk latar aplikasi, `#FFFFFF` untuk konten, `#F1F5F9` untuk permukaan sekunder, `#111827` untuk teks utama dan `#31384B` untuk teks sekunder. Teks pendukung memakai `#475569` agar tetap terbaca di permukaan berwarna. Garis kontrol memakai `#64748B`. Garis dekoratif memakai `#E2E8F0` atau `#CBD5E1`.

Aksi utama memakai `#0832CE`, hover `#072BB5`, tekan `#062594`. Navigasi aktif memakai `#0832CE` di atas `#EEF2FF`. Fokus memakai `#5672E4` dengan jarak dari kontrol. Pertahankan pasangan status semantik dan latar logo inverse dari [[NEORA-COLOR-PALETTE]]. Perhitungan lama berlaku untuk V0.1. Untuk Web jalankan `node --test nds-tests/contrast.test.mjs` dari `apps/web`.

## Konteks dan batas

Web HR didahulukan, diikuti Android ESS. D-060–D-064 menetapkan master merek, acuan V0.2, urutan desain, target WCAG 2.2 AA dan tinjauan token. [[NEORA-COLOR-PALETTE]] tetap menjadi rujukan fill aset serta asal warna. Token NDS V0.1 berikut disetujui sebagai spesifikasi desain melalui D-065–D-067 untuk [[TASK-UX-003]]. Brand V0.2 tetap menjadi versi terpisah. Verifikasi implementasi mengikuti D-070.

## Lapisan warna

| Peran | Token | Nilai desain disetujui |
|---|---|---|
| Merek | `brand.*` | Ikuti persis enam fill V0.2 dan pasangan wordmark/latar kerja pada [[NEORA-COLOR-PALETTE]]. |
| Permukaan | `ui.background`, `ui.surface`, `ui.surface.subtle`, `ui.surface.info` | `#F1F4FF`, `#FFFFFF`, `#F9FBFC`, `#EDF2FE` |
| Aksi utama | `ui.primary`, `ui.action.primary.hover`, `ui.action.primary.pressed` | `#0F1827`, `#253247`, `#080F1C` |
| Teks | `ui.text.primary`, `ui.text.secondary`, `ui.text.inverse` | `#0F1827`, `#475569`, `#FFFFFF` |
| Garis | `ui.border`, `ui.border.control` | `#E2E8F0` dekoratif, `#64748B` untuk batas esensial |
| Navigasi | `ui.link`, `ui.focus`, `ui.focus.inverse` | `#1D4ED8`, `#1D4ED8`, `#FFFFFF` |
| Nonaktif | `ui.disabled.foreground`, `ui.disabled.background` | `#475569`, `#F1F5F9` |

Gunakan `ui.surface.info` untuk pilihan, dengan teks utama, penanda, dan state yang dapat dibaca teknologi bantu. Tautan dalam teks memakai garis bawah. Kontrol nonaktif tetap memakai label dan state disabled native, serta alasan terpisah jika keputusan pengguna bergantung padanya.

## Kontras statis

### Nilai primitive dan alias

Gunakan nama dot-path dengan namespace `primitive`, `ui`, `semantic`, atau `component`. Token primitive warna bertipe COLOR. Binding alias tidak menduplikasi nilai. Nama `ui`/ `semantic` dipertahankan agar mudah dipetakan dari V0.2.

| Primitive COLOR | Nilai |
|---|---|
| `primitive.navy.900` | `#0F1827` |
| `primitive.navy.800` | `#253247` |
| `primitive.navy.950` | `#080F1C` |
| `primitive.blue.50` | `#F1F4FF` |
| `primitive.blue.100` | `#EDF2FE` |
| `primitive.blue.150` | `#EFF6FF` |
| `primitive.blue.700` | `#1D4ED8` |
| `primitive.neutral.0` | `#FFFFFF` |
| `primitive.neutral.50` | `#F9FBFC` |
| `primitive.neutral.100` | `#F1F5F9` |
| `primitive.neutral.200` | `#E2E8F0` |
| `primitive.neutral.500` | `#64748B` |
| `primitive.neutral.600` | `#475569` |
| `primitive.green.50` | `#F0FDF4` |
| `primitive.green.700` | `#15803D` |
| `primitive.amber.50` | `#FFFBEB` |
| `primitive.amber.700` | `#B45309` |
| `primitive.red.50` | `#FEF2F2` |
| `primitive.red.700` | `#B91C1C` |
| `primitive.brand.royal` | `#0832CE` |
| `primitive.brand.graphite` | `#31384B` |
| `primitive.brand.indigo` | `#5672E4` |
| `primitive.brand.inverse-blue` | `#4169F5` |
| `primitive.brand.silver` | `#CBD5E1` |
| `primitive.brand.periwinkle` | `#8B9FFF` |
| `primitive.brand.inverse-wordmark` | `#F8FAFC` |
| `primitive.brand.inverse-backdrop` | `#111727` |

Primitive `primitive.brand.*` merekam fill V0.2 dan referensi latar invers. Latar primer merek memakai `primitive.neutral.50`. Aset SVG tetap menjadi sumber visual. Semua alias UI berikut disetujui untuk spesifikasi desain Light.

| Alias COLOR | Referensi |
|---|---|
| `ui.background` | `primitive.blue.50` |
| `ui.surface` | `primitive.neutral.0` |
| `ui.surface.subtle` | `primitive.neutral.50` |
| `ui.surface.info` | `primitive.blue.100` |
| `ui.primary` | `primitive.navy.900` |
| `ui.action.primary.hover` | `primitive.navy.800` |
| `ui.action.primary.pressed` | `primitive.navy.950` |
| `ui.text.primary` | `primitive.navy.900` |
| `ui.text.secondary` | `primitive.neutral.600` |
| `ui.text.muted` | `primitive.neutral.600` |
| `ui.text.inverse` | `primitive.neutral.0` |
| `ui.border` | `primitive.neutral.200` |
| `ui.border.control` | `primitive.neutral.500` |
| `ui.link` | `primitive.blue.700` |
| `ui.focus` | `primitive.blue.700` |
| `ui.focus.inverse` | `primitive.neutral.0` |
| `ui.disabled.foreground` | `primitive.neutral.600` |
| `ui.disabled.background` | `primitive.neutral.100` |
| `ui.action.secondary.foreground` | `primitive.navy.900` |
| `ui.action.secondary.background` | `primitive.neutral.0` |
| `ui.action.secondary.hover` | `primitive.neutral.50` |
| `ui.action.secondary.pressed` | `primitive.blue.100` |
| `ui.action.destructive.foreground` | `primitive.neutral.0` |
| `ui.action.destructive.background` | `primitive.red.700` |
| `ui.action.selected.background` | `primitive.blue.100` |
| `ui.action.selected.foreground` | `primitive.navy.900` |
| `ui.action.selected.indicator` | `primitive.blue.700` |
| `ui.scrim.base` | `primitive.navy.900` |
| `semantic.success.foreground` | `primitive.green.700` |
| `semantic.success.background` | `primitive.green.50` |
| `semantic.warning.foreground` | `primitive.amber.700` |
| `semantic.warning.background` | `primitive.amber.50` |
| `semantic.danger.foreground` | `primitive.red.700` |
| `semantic.danger.background` | `primitive.red.50` |
| `semantic.information.foreground` | `primitive.blue.700` |
| `semantic.information.background` | `primitive.blue.150` |
| `semantic.neutral.foreground` | `primitive.neutral.600` |
| `semantic.neutral.background` | `primitive.neutral.100` |

Overlay modal menggunakan `ui.scrim.base` dengan `opacity.scrim = 0.48` (FLOAT). Fungsi scrim adalah memisahkan modal, bukan permukaan teks. Ukur komposit aktual bila teks atau kontrol tetap terlihat di sekitarnya. Destructive menggunakan merah default, dengan penanda garis atau ukuran untuk interaksi; jangan mengurangi kontras dengan opacity. Untuk tombol secondary, gunakan batas esensial `ui.border.control`; selected memakai penanda `ui.action.selected.indicator` plus label/state programatik.

Contoh alias khusus komponen jika reuse membutuhkan override adalah `component.button.primary.background → ui.primary` dan `component.field.border.invalid → semantic.danger.foreground`. Gunakan alias semantik langsung bila perilaku sama. Tidak ada loop atau alias antarplatform.

### Pasangan yang diukur

Rasio dihitung dari luminansi relatif sRGB WCAG, yaitu `(Lterang + 0.05) / (Lgelap + 0.05)`. Pembulatan dua desimal hanya untuk tampilan. Ambang AA adalah 4.5:1 untuk teks biasa, 3:1 untuk teks besar dan bagian nonteks esensial, dinilai terhadap warna yang berdampingan. Hasil mencakup warna solid, tanpa komposit opacity. Uji fokus terlihat dan tidak tertutup, ukuran target, pembesaran, tema perangkat, dan semantik tetap diperlukan di platform. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

| Peran | Warna | Putih | Cloud | Ice | Info |
|---|---|---:|---:|---:|---:|
| Teks utama | `#0F1827` | 17.79 | 17.14 | 16.20 | 15.87 |
| Teks sekunder lama / garis kontrol baru | `#64748B` | 4.76 | 4.58 | 4.33 | 4.25 |
| Teks sekunder baru / ikon netral | `#475569` | 7.58 | 7.30 | 6.90 | 6.76 |
| Pemisah dekoratif | `#E2E8F0` | 1.23 | 1.19 | 1.12 | 1.10 |
| Fokus terang / tautan | `#1D4ED8` | 6.70 | 6.46 | 6.10 | 5.98 |
| Aksi utama hover | `#253247` | 12.92 | 12.44 | 11.76 | 11.52 |
| Aksi utama pressed | `#080F1C` | 19.17 | 18.47 | 17.46 | 17.10 |

Muted Slate lama gagal untuk teks biasa pada Ice dan Info. Slate Border gagal untuk batas esensial; pakai `ui.border.control`. Indikator fokus terang dan tautan lolos pada empat permukaan. Gunakan ring minimal 2 unit visual dengan jarak 2 unit; pada kontrol gelap di permukaan terang jarak memakai warna permukaan sehingga ring tetap terukur terhadap latar terang. Pada area navy pakai ring putih dengan jarak berwarna navy. Putih terhadap warna aksi default, hover dan pressed masing-masing 17.79, 12.92, dan 19.17. Perbedaan fill antar-state kecil, sehingga gunakan garis, ikon, atau perubahan bentuk yang jelas bila state perlu dibedakan; jangan turunkan opacity untuk tombol sedang diproses.

| `semantic.<role>.foreground/background` | Depan | Latar | Rasio | Makna |
|---|---|---|---:|---|
| `success` | `#15803D` | `#F0FDF4` | 4.79 | Aksi berhasil, cuti disetujui |
| `warning` | `#B45309` | `#FFFBEB` | 4.84 | Menunggu keputusan |
| `danger` | `#B91C1C` | `#FEF2F2` | 5.91 | Aksi gagal, cuti ditolak |
| `information` | `#1D4ED8` | `#EFF6FF` | 6.16 | Instruksi, termasuk perubahan kata sandi wajib |
| `neutral` | `#475569` | `#F1F5F9` | 6.92 | Informasi netral, dibatalkan, keadaan kosong |

Pakai pasangan semantik sebagai satu unit. Kelima pasangan **PASS** untuk teks biasa. Success dan Warning pada Info **FAIL** untuk teks biasa (4.47 dan 4.48), sehingga gunakan latar pasangan atau teks utama. Batas input Danger **PASS** nonteks pada keempat permukaan terang (6.47/6.23/5.89/5.77). Ikon status memakai warna depan pasangan dan label teks. Loading memakai label yang diumumkan dan alternatif statis untuk reduced motion.

| Penggunaan tambahan | Pasangan | Ambang | Rasio | Hasil |
|---|---|---:|---:|---|
| Putih pada destructive | `#FFFFFF` / `#B91C1C` | 4.5:1 | 6.47:1 | PASS |
| Boundary destructive pada Info | `#B91C1C` / `#EDF2FE` | 3:1 | 5.77:1 | PASS |
| Secondary teks pada pressed Info | `#0F1827` / `#EDF2FE` | 4.5:1 | 15.87:1 | PASS |
| Secondary boundary pada hover Cloud | `#64748B` / `#F9FBFC` | 3:1 | 4.58:1 | PASS |
| Selected indikator pada Info | `#1D4ED8` / `#EDF2FE` | 3:1 | 5.98:1 | PASS |
| Teks nonaktif pada neutral | `#475569` / `#F1F5F9` | 4.5:1 | 6.92:1 | PASS |
| Fokus invers terhadap Navy | `#FFFFFF` / `#0F1827` | 3:1 | 17.79:1 | PASS |

Kontrol disabled merupakan pengecualian yang berlaku untuk kontras WCAG. Rasio teks disabled di atas adalah sasaran keterbacaan desain. Read-only tetap memenuhi ambang sesuai isi dan fungsi. Label merek dalam logo mengikuti pengecualian logotype; label UI yang tampil sebagai teks biasa mengikuti ambang sesuai ukurannya.

Figur utama Royal Blue, Graphite dan Soft Indigo pada Cloud masing-masing 8.58, 11.25, 4.11. Figur invers Bright Blue, Silver dan Periwinkle pada `#111727` masing-masing 3.88, 12.03, 7.23, dan wordmark `#F8FAFC` 17.07. Angka bersifat informatif untuk merek; ekspor logo tetap utuh. Soft Indigo dan Bright Blue pada pasangan tersebut tidak memenuhi ambang teks biasa. Logo invers hanya varian aset.

## Tipografi

Inter disetujui sebagai arah tipografi untuk konsistensi Web dan Mobile, dengan fallback `system-ui, sans-serif` di Web dan font platform di Flutter. Sumber resmi Inter memakai SIL Open Font License 1.1. Sebelum bundling, pilih versi rilis dan sertakan pemberitahuan hak cipta serta lisensi distribusi tersebut. Jika memodifikasi, periksa syarat Reserved Font Name yang dinyatakan pada distribusi terpilih. [Lisensi resmi Inter](https://github.com/rsms/inter/blob/master/LICENSE.txt)

| Token | Ukuran / tinggi baris | Bobot | Pemakaian |
|---|---|---:|---|
| `type.display` | 32 / 40 | 700 | Judul pembuka yang sesuai |
| `type.title` | 24 / 32 | 600 | Judul halaman |
| `type.heading` | 20 / 28 | 600 | Judul kartu atau bagian |
| `type.component` | 16 / 24 | 500 | Judul komponen |
| `type.body` | 16 / 24 | 400 | Isi, input |
| `type.label` | 14 / 20 | 600 | Label kontrol dan tabel |
| `type.caption` | 12 / 16 | 400 | Metadata pendukung |
| `type.supporting` | 12 / 16 | 400 | Bantuan dan metadata hanya bila tetap terbaca saat uji skala |
| `type.numeric` | 24 / 32 | 600 | Metric; gunakan angka tabular jika tersedia |

Pertimbangkan 14/20 untuk metadata tabel Web yang padat dan pertahankan 16/24 sebagai default body/input yang mudah dibaca. Display 32/40 dievaluasi pada 600 dan 700; 700 disetujui untuk judul pembuka terbatas. Pakai letter spacing default font. Gunakan rem di Web dan ukuran teks yang mengikuti skala sistem di Flutter. Validasi nama/konten ID dan EN, angka, pembesaran, dan perubahan jarak baris tanpa memotong isi atau menyembunyikan aksi. Pakai angka tabular untuk pembandingan bila tersedia. Bandingkan Inter dengan fallback system-first untuk biaya loading dan perbedaan metrik. Web menggunakan WOFF2 lokal dengan fallback selama pemuatan. Bundel Android mengikuti increment terpisah.

## Tata letak, bentuk, ikon dan gerak

- `space.<n>` (FLOAT): 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Gunakan 4–8 inline, 12–16 antarfield, 16–24 isi kartu, 24–32 antarbagian, 16/24/40 padding kontainer berdasarkan lebar. Inset berasal dari platform. Kontrol Web ditargetkan ≥44 CSS px dan Android ≥48 dp, terpisah dari ukuran ikon. WCAG 2.2 AA 2.5.8 menilai target minimum 24 × 24 CSS px atau pengecualian kriterianya.
- `radius.<n>` (FLOAT): 0 untuk permukaan edge-to-edge, 4 untuk aksen kecil, 8 kontrol, 12 kartu, 16 panel/dialog, penuh untuk chip (setengah tinggi aktual). `border.default = 1`, `border.emphasis = 2` (FLOAT). Gunakan warna kontrol untuk batas esensial.
- `elevation.base` 0 (tanpa bayangan), `elevation.raised` efek Web offset 0/1, blur 2, navy 10% (Android 1 dp), `elevation.popover` 0/4 blur 16 navy 16% (Android 4 dp), `elevation.dialog` 0/8 blur 24 navy 20% (Android 8 dp), `elevation.overlay` scrim dan levelling di atas surface. Terapkan efek sebagai style, sesuai skala desain masing-masing platform. Selalu sediakan batas yang terukur saat diperlukan.
- `icon`: 16 pendukung, 20 aksi padat, 24 navigasi. Pakai ikon garis yang konsisten. Beri nama aksesibel pada tombol ikon dan sembunyikan ikon dekoratif dari pembaca layar. Pertahankan simbol merek asli.
- `motion`: 0 reduced, 120 ms feedback, 200 ms pergantian ringan dan 280 ms transisi panel. Hormati preferensi pengurangan gerak; status dan hasil aksi tersedia segera melalui teks, fokus dan pengumuman yang relevan.

## Pemetaan implementasi

Di Web, petakan token semantik ke CSS custom properties seperti `--ui-text-secondary`, `--ui-border-control`, dan `--semantic-danger-foreground`. Di Flutter Material 3, petakan `ui.primary`/invers ke `primary`/`onPrimary`, `ui.surface`/teks utama ke `surface`/`onSurface`, dan garis kontrol ke `outline`. Simpan warna status dan fokus khusus dalam ekstensi tema agar kontras pasangan tetap eksplisit. Periksa state overlay secara terpisah setelah komposit. Increment Web pertama menggunakan CSS custom properties dan Inter 4.1 lokal beserta SIL OFL 1.1. Integrasi platform mengikuti D-070 dan [[NEORA-UX-PARITY-PLAN]].

## Dokumen terkait

[[NEORA-COLOR-PALETTE]] · [[NEORA-PRODUCT-IDENTITY]] · [[NEORA-UX-PARITY-PLAN]] · [[DECISION-REGISTER]] · [[TASK-UX-003]]

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2027-01-02 | Memperbarui skala radius Web. | orchestrator |
| 2027-01-02 | Menautkan baseline visual Web yang disetujui pada D-072. | orchestrator |
| 2027-01-02 | Mencatat palet khusus Web untuk UX-04. | orchestrator |
| 2026-12-31 | Menyusun usulan token dan mengukur kontras warna solid. | SA |
| 2026-12-31 | Mencatat persetujuan founder atas spesifikasi desain NDS V0.1 dan batas verifikasi. | orchestrator |
| 2026-12-31 | Menyelaraskan ketentuan aktif dengan D-070. | orchestrator |
