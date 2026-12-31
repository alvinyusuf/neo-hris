---
id: NEORA-COLOR-PALETTE
type: product-brief
status: approved
owner: ui-ux-designer
created: 2026-12-31
updated: 2026-12-31
tags: [hris, product, design, brand]
---

# Neora Color Palette V0.2 — Asset-Verified Working Baseline

## Masalah dan bukti

Founder menyetujui fill eksplisit dari enam SVG sebagai warna merek kerja (D-061 dalam [[DECISION-REGISTER]]). Warna aplikasi tetap merupakan acuan kerja dan warna semantik tetap berupa usulan. Nilai pada node Figma dan pengukuran kontras masih menunggu verifikasi. Lihat [[NEORA-DESIGN-REFERENCE]] untuk cakupan bukti.

## Pengguna

Tim produk dan desain menggunakan acuan ini untuk menyiapkan desain Web HR dan Android ESS dalam lingkup [[HRIS-MVP-demo]].

## Hasil yang diharapkan

Biru menandai identitas merek. Midnight Navy menjadi warna utama antarmuka, dengan permukaan netral terang dan bernuansa biru serta aksen jenuh yang digunakan secara terbatas. Pertahankan tampilan profesional, jelas, ramah, dan minimal. Pilih warna komponen sesuai perannya.

## Palet kerja

### Palet merek utama

| Token | Nama | HEX |
|---|---|---|
| `brand.primary` | Royal Blue | `#0832CE` |
| `brand.neutral` | Graphite | `#31384B` |
| `brand.secondary` | Soft Indigo | `#5672E4` |

Latar kerja logo utama menggunakan `#F9FBFC` dan wordmark utama menggunakan `#31384B`.

### Palet merek inverse

| Token | Nama | HEX |
|---|---|---|
| `brand.inverse.primary` | Bright Blue | `#4169F5` |
| `brand.inverse.neutral` | Silver | `#CBD5E1` |
| `brand.inverse.secondary` | Periwinkle | `#8B9FFF` |

Latar kerja logo inverse menggunakan `#111727` dan wordmark inverse menggunakan `#F8FAFC`. Gunakan ekspor asli sesuai variannya. Hindari filter CSS dan transformasi warna pada saat aplikasi berjalan.

### Bukti historis rekonsiliasi V0.1 ke V0.2

Tabel menyimpan angka V0.1 dari estimasi tangkapan layar dan rekomendasi reviewer, beserta atribut `fill` eksplisit yang diverifikasi dan disetujui untuk V0.2.

| Peran | V0.1 historis | V0.2 disetujui |
|---|---|---|
| `brand.primary` | `#0831CE` | `#0832CE` |
| `brand.neutral` dan wordmark primer | `#30384A` | `#31384B` |
| `brand.secondary` | `#5772E4` | `#5672E4` |
| `brand.inverse.primary` | `#416AF5` | `#4169F5` |
| `brand.inverse.neutral` | `#CCD5E2` | `#CBD5E1` |
| `brand.inverse.secondary` | `#8BA0FF` | `#8B9FFF` |
| Wordmark invers | `#F9FBFC` | `#F8FAFC` |

Logo horizontal dan simbol mandiri memakai tiga fill figur yang sama per varian. Wordmark di logo horizontal cocok dengan ekspor wordmark mandiri per varian. SVG tidak memuat bidang latar berwarna. Latar kerja `#F9FBFC` dan `#111727` serta token antarmuka dan semantik tidak dapat diverifikasi dari SVG ini. Verifikasi terbatas pada berkas ekspor, sementara nilai di node Figma dan pengukuran kontras masih menunggu.

### Palet kerja antarmuka

| Token | Nama | HEX | Penggunaan |
|---|---|---|---|
| `ui.primary` | Midnight Navy | `#0F1827` | Aksi utama, kartu utama, navigasi aktif |
| `ui.background` | Ice Blue | `#F1F4FF` | Latar aplikasi |
| `ui.surface` | Pure White | `#FFFFFF` | Kartu, input, tabel, dialog modal |
| `ui.surface.subtle` | Cloud White | `#F9FBFC` | Permukaan dengan penekanan ringan |
| `ui.surface.info` | Soft Blue | `#EDF2FE` | Panel informasi dan permukaan terpilih |
| `ui.border` | Slate Border | `#E2E8F0` | Garis tepi dan pemisah |
| `ui.text.primary` | Midnight Navy | `#0F1827` | Teks utama |
| `ui.text.secondary` | Muted Slate | `#64748B` | Informasi pendukung |
| `ui.text.inverse` | Pure White | `#FFFFFF` | Teks pada permukaan utama gelap |

### Palet semantik usulan

| Peran | Warna depan | Latar | Contoh penerapan pada keadaan yang sudah ada |
|---|---|---|---|
| Success | `#15803D` | `#F0FDF4` | Konfirmasi aksi berhasil atau cuti disetujui |
| Warning | `#B45309` | `#FFFBEB` | Indikator pengajuan cuti menunggu keputusan |
| Danger | `#B91C1C` | `#FEF2F2` | Pesan kegagalan atau penolakan cuti |
| Information | `#1D4ED8` | `#EFF6FF` | Informasi atau instruksi ganti kata sandi wajib |
| Neutral | `#475569` | `#F1F5F9` | Informasi netral atau keadaan daftar kosong |

Pisahkan token merek, warna antarmuka, dan warna semantik. Pertahankan arti status dan aturan bisnis yang berlaku. Sertakan label teks yang jelas untuk setiap status, dengan ikon pendukung jika sesuai.

## Lingkup MVP

V0.2 menjadi acuan kerja untuk desain dan dokumentasi alur di [[HRIS-MVP-demo]]. Pemetaan keadaan per layar mengikuti [[NEORA-UX-PARITY-PLAN]].

## Pengecualian

Token produksi, tema gelap aplikasi, integrasi aset per platform, dan perubahan kode berada di luar lingkup tugas ini. Varian inverse berlaku untuk aset merek sesuai konteks latarnya.

## Ukuran keberhasilan

Untuk UX-02, catat pasangan warna dan hasil pengukuran kontras pada teks dan elemen nonteks yang relevan, termasuk indikator fokus, batas kontrol, dan feedback status di atas permukaan aktual. WCAG 2.2 AA adalah target yang disetujui (D-063). Pengukuran kontras dan evaluasi kepatuhan belum dilakukan.

## Dependensi

Ekspor asli telah tersedia. Konfirmasi nilai dari sumber desain dan hasil audit UX-01 menjadi masukan untuk pembahasan token final. Ketentuan penyimpanan tercantum di [[assets/brand/neora/README|Penyimpanan aset Neora]].

## Risiko dan pertimbangan

Nilai dari tangkapan layar dapat berbeda dari fill di sumber desain. Ukur kontras berdasarkan pasangan aktual, termasuk perubahan permukaan dan keadaan interaksi, sebelum memakai token untuk implementasi.

## Pertanyaan terbuka

Nilai fill Figma, pasangan warna yang memenuhi target aksesibilitas, dan spesifikasi token yang siap diimplementasikan masih menunggu verifikasi.

## Keputusan yang diperlukan dari founder

Keputusan token final antarmuka ditunda ke UX-02 (D-064). Spesifikasi token yang siap diimplementasikan memerlukan tinjauan tersendiri.

## Dokumen terkait

[[NEORA-PRODUCT-IDENTITY]] · [[NEORA-DESIGN-REFERENCE]] · [[NEORA-UX-PARITY-PLAN]] · [[TASK-PRODUCT-002]]

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Mendokumentasikan palet kerja V0.1, sumber estimasi, dan verifikasi yang diperlukan. | ui-ux-designer |
| 2026-12-31 | Mencatat selisih fill SVG dari V0.1 untuk ditinjau founder. | orchestrator |
| 2026-12-31 | Menetapkan V0.2 sesuai D-061, mempertahankan nilai V0.1 pada tabel rekonsiliasi historis, dan mencatat target D-063. | orchestrator |
