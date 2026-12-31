---
id: NEORA-BRAND-ASSETS
type: product-brief
status: approved
owner: UI/UX Designer
created: 2026-12-31
updated: 2026-12-31
tags: [neora, brand, assets]
---

# Aset Merek Neora

## Tujuan dan pengguna

Direktori ini menyimpan master merek Neora untuk tim desain dan seluruh platform. Founder memasukkan ekspor asli secara manual. Simpan master sesuai geometri, proporsi, dan komposisi desain sumber. Simpan varian primer dan invers sebagai berkas terpisah dengan warna ekspor masing-masing.

## Inventaris ekspor yang diterima

Seluruh berkas berikut merupakan ekspor Figma yang diserahkan founder. Nama berkas aktual adalah segmen terakhir pada setiap path. Dimensi SVG adalah ukuran deklaratif dan dimensi PNG dalam piksel.

| Path relatif repositori | Format | Dimensi | Penggunaan | Verifikasi | Persetujuan visual |
|---|---|---|---|---|---|
| `assets/brand/neora/logo/neora-logo-primary.svg` | SVG | 365 × 128 | Logo horizontal primer | Terverifikasi teknis | Diterima founder sebagai master kerja |
| `assets/brand/neora/logo/neora-logo-inverse.svg` | SVG | 365 × 128 | Logo horizontal invers | Terverifikasi teknis | Diterima founder sebagai master kerja |
| `assets/brand/neora/wordmark/neora-wordmark-primary.svg` | SVG | 227 × 77 | Wordmark primer mandiri | Terverifikasi teknis | Diterima founder sebagai master kerja |
| `assets/brand/neora/wordmark/neora-wordmark-inverse.svg` | SVG | 227 × 77 | Wordmark invers mandiri | Terverifikasi teknis | Diterima founder sebagai master kerja |
| `assets/brand/neora/icon/neora-symbol-primary.svg` | SVG | 512 × 512 | Simbol primer mandiri | Terverifikasi teknis | Diterima founder sebagai master kerja |
| `assets/brand/neora/icon/neora-symbol-inverse.svg` | SVG | 512 × 512 | Simbol invers mandiri | Terverifikasi teknis | Diterima founder sebagai master kerja |
| `assets/brand/neora/icon/neora-app-icon-light.png` | PNG | 512 × 512 | Master ikon Android varian terang | Terverifikasi teknis | Diterima founder sebagai master kerja |
| `assets/brand/neora/icon/neora-app-icon-dark.png` | PNG | 512 × 512 | Master ikon Android varian gelap | Terverifikasi teknis | Diterima founder sebagai master kerja |
| `assets/brand/neora/references/neora-brand-board-v0.1.png` | PNG | 1580 × 736 | Referensi papan merek V0.1 | Terverifikasi teknis | Diterima founder sebagai master kerja |
| `assets/brand/neora/references/neora-android-ess-v3.png` | PNG | 1816 × 716 | Referensi visual Android ESS V3 | Terverifikasi teknis | Diterima founder sebagai master kerja |

Enam SVG berhasil diparse sebagai XML dengan elemen akar SVG dan empat PNG memiliki signature PNG yang valid serta dapat didekode. Kedua ikon PNG memiliki kanvas transparan. Seluruh ekspor yang diharapkan telah diterima di direktori kanonis.

Gunakan SVG untuk master logo, wordmark, dan simbol. Gunakan PNG lossless untuk ekspor ikon raster dan referensi visual. Direktori `logo/` juga menampung varian monokrom jika disetujui di kemudian hari. Direktori `references/` menyimpan papan merek dan ekspor referensi berversi.

## Sumber, dependensi, dan persetujuan founder

Sumber desain berasal dari founder. Sepuluh ekspor dipublikasikan pada commit fitur `2f66230977bcdc07dac55b47c3434edba63ea6c7` dan diterima founder sebagai master kerja (D-060 dalam [[DECISION-REGISTER]]). Kecocokan dengan node sumber, tanggal ekspor di Figma, kepemilikan aset, lisensi penggunaan, dan status merek dagang menunggu verifikasi. Integrasi platform memerlukan otorisasi tersendiri. Acuan warna saat ini adalah [[NEORA-COLOR-PALETTE|Neora Color Palette V0.2 — Asset-Verified Working Baseline]]. Lihat [[NEORA-DESIGN-REFERENCE]] untuk cakupan dan keterbatasan bukti.

[Figma — NEOPRISM HRIS Android ESS](https://www.figma.com/design/tWVoUkFnnpSKZpS3H8xotT/NEOPRISM-HRIS-Android-ESS-V1?node-id=0-1)

## Cakupan dan ukuran keberhasilan

Tahap ini menyiapkan direktori, konvensi, dan status penerimaan. Ikon launcher, splash, favicon, deklarasi aset Flutter, aset publik Next.js, serta otomasi sinkronisasi berada di luar cakupan. Pada tahap implementasi terpisah setelah disetujui, turunkan aset platform dari master yang telah disetujui. Persiapan Android adaptive icon mencakup layer foreground dan background terpisah serta pemeriksaan area aman dan cropping dengan mask launcher.

## Dokumen terkait

- [[NEORA-PRODUCT-IDENTITY]]
- [[TASK-PRODUCT-002]]

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-31 | Menyiapkan kebijakan penyimpanan dan inventaris aset yang menunggu founder. | orchestrator |
| 2026-12-31 | Mencatat penerimaan dan validasi teknis sepuluh ekspor Figma dari founder. | orchestrator |
| 2026-12-31 | Mencatat persetujuan founder atas sepuluh ekspor sebagai master kerja. | orchestrator |
