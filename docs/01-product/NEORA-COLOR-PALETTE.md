---
id: NEORA-COLOR-PALETTE
type: product-brief
status: proposed
owner: ui-ux-designer
created: 2026-12-31
updated: 2026-12-31
tags: [hris, product, design, brand]
---

# Neora Color Palette V0.1 — Working Baseline

## Masalah dan bukti

Founder menetapkan arah visual Neora untuk eksplorasi desain dan dokumentasi. Nilai HEX di bawah berasal dari estimasi tangkapan layar dan rekomendasi reviewer strategis yang disampaikan founder. Atribusi per nilai dan nilai fill Figma yang persis masih menunggu verifikasi. Lihat [[NEORA-DESIGN-REFERENCE]] untuk cakupan bukti.

## Pengguna

Tim produk dan desain menggunakan acuan ini untuk menyiapkan desain Web HR dan Android ESS dalam lingkup [[HRIS-MVP-demo]].

## Hasil yang diharapkan

Biru menandai identitas merek. Midnight Navy menjadi warna utama antarmuka, dengan permukaan netral terang dan bernuansa biru serta aksen jenuh yang digunakan secara terbatas. Pertahankan tampilan profesional, jelas, ramah, dan minimal. Pilih warna komponen sesuai perannya.

## Usulan

### Palet merek utama

| Token | Nama | HEX |
|---|---|---|
| `brand.primary` | Royal Blue | `#0831CE` |
| `brand.neutral` | Graphite | `#30384A` |
| `brand.secondary` | Soft Indigo | `#5772E4` |

Latar logo utama menggunakan `#F9FBFC` dan wordmark utama menggunakan `#30384A`.

### Palet merek inverse

| Token | Nama | HEX |
|---|---|---|
| `brand.inverse.primary` | Bright Blue | `#416AF5` |
| `brand.inverse.neutral` | Silver | `#CCD5E2` |
| `brand.inverse.secondary` | Periwinkle | `#8BA0FF` |

Latar logo inverse pada palet kerja menggunakan `#111727` dan wordmark inverse menggunakan `#F9FBFC`. Gunakan ekspor asli sesuai variannya. Hindari filter CSS dan transformasi warna pada saat aplikasi berjalan.

### Rekonsiliasi fill ekspor SVG

Enam SVG dari founder berhasil diparse. Tabel membandingkan angka V0.1 dari estimasi tangkapan layar dan rekomendasi reviewer dengan atribut `fill` eksplisit pada berkas. Kolom terakhir adalah calon koreksi untuk palet merek, menunggu persetujuan founder.

| Peran | V0.1 | Fill SVG terverifikasi / calon koreksi |
|---|---|---|
| `brand.primary` | `#0831CE` | `#0832CE` |
| `brand.neutral` dan wordmark primer | `#30384A` | `#31384B` |
| `brand.secondary` | `#5772E4` | `#5672E4` |
| `brand.inverse.primary` | `#416AF5` | `#4169F5` |
| `brand.inverse.neutral` | `#CCD5E2` | `#CBD5E1` |
| `brand.inverse.secondary` | `#8BA0FF` | `#8B9FFF` |
| Wordmark invers | `#F9FBFC` | `#F8FAFC` |

Logo horizontal dan simbol mandiri memakai tiga fill figur yang sama per varian. Wordmark di logo horizontal cocok dengan ekspor wordmark mandiri per varian. SVG tidak memuat bidang latar berwarna. Latar kerja `#F9FBFC` dan `#111727` serta token antarmuka dan semantik tidak dapat diverifikasi dari SVG ini. Verifikasi terbatas pada berkas ekspor, sementara nilai di node Figma dan pengukuran kontras masih menunggu.

### Palet antarmuka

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

V0.1 boleh digunakan untuk eksplorasi desain dan dokumentasi alur di [[HRIS-MVP-demo]]. Pemetaan keadaan per layar mengikuti [[NEORA-UX-PARITY-PLAN]].

## Pengecualian

Token produksi, tema gelap aplikasi, integrasi aset per platform, dan perubahan kode berada di luar lingkup tugas ini. Varian inverse berlaku untuk aset merek sesuai konteks latarnya.

## Ukuran keberhasilan

Perbandingan awal dengan fill ekspor SVG sudah tercatat. Untuk UX-02, catat pasangan warna dan hasil pengukuran kontras pada teks dan elemen nonteks yang relevan, termasuk indikator fokus, batas kontrol, dan feedback status di atas permukaan aktual. WCAG 2.2 AA merupakan target usulan yang memerlukan persetujuan founder. Pengukuran kontras belum dilakukan.

## Dependensi

Ekspor asli telah tersedia. Konfirmasi nilai dari sumber desain dan hasil audit UX-01 menjadi masukan untuk pembahasan token final. Ketentuan penyimpanan tercantum di [[assets/brand/neora/README|Penyimpanan aset Neora]].

## Risiko dan pertimbangan

Nilai dari tangkapan layar dapat berbeda dari fill di sumber desain. Ukur kontras berdasarkan pasangan aktual, termasuk perubahan permukaan dan keadaan interaksi, sebelum memakai token untuk implementasi.

## Pertanyaan terbuka

Nilai fill Figma, pasangan warna yang memenuhi target aksesibilitas, dan spesifikasi token yang siap diimplementasikan masih menunggu verifikasi.

## Keputusan yang diperlukan dari founder

Setujui target aksesibilitas dan spesifikasi token final secara terpisah setelah hasil rekonsiliasi dan pemeriksaan kontras tersedia.

## Dokumen terkait

[[NEORA-PRODUCT-IDENTITY]] · [[NEORA-DESIGN-REFERENCE]] · [[NEORA-UX-PARITY-PLAN]] · [[TASK-PRODUCT-002]]

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Mendokumentasikan palet kerja V0.1, sumber estimasi, dan verifikasi yang diperlukan. | ui-ux-designer |
| 2026-12-31 | Mencatat selisih fill SVG dari V0.1 untuk ditinjau founder. | orchestrator |
