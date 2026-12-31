---
id: NEORA-PRODUCT-IDENTITY
type: product-brief
status: approved
owner: PM
created: 2026-12-30
updated: 2026-12-31
tags: [hris, product, identity]
---

# Identitas Produk Neora

## Konteks dan bukti

D-059 dalam [[DECISION-REGISTER]] menetapkan **NEOPRISM** sebagai perusahaan, **Neora** sebagai nama produk, dan **HRIS** (Human Resource Information System) sebagai kategori produk. Neoprism HRIS dan Neo HRIS adalah sebutan historis untuk produk yang sama. Gunakan Neora untuk nama produk dalam dokumen dan teks antarmuka. **NEORA** adalah perlakuan visual wordmark pada acuan kerja founder.

## Pengguna sasaran

Neora ditujukan bagi perusahaan calon klien dalam konteks HR Indonesia serta tim HR, manajer, dan karyawan yang menggunakan sistem. Ukuran sekitar 50 karyawan menggambarkan tenant demo sintetis (D-010). Segmentasi pasar dan pernyataan misi masih terbuka. Lihat [[HRIS-basic-knowledge]].

## Hasil yang diharapkan

Gunakan identitas yang konsisten untuk HRIS modular yang menghubungkan data karyawan dan organisasi dengan alur kehadiran dan cuti. Pertahankan strategi **MVP FIRST — REFINEMENT LATER**. [[HRIS-basic-knowledge]] memuat visi dan usulan komersial.

## Arah visual kerja yang disetujui founder

- D-060 menetapkan geometri, proporsi, dan komposisi simbol tiga figur vertikal membulat sebagai master kerja. Figur memiliki kepala lingkaran, tinggi berbeda, dan batas bawah sejajar.
- Gunakan acuan logo horizontal primer pada latar terang, logo horizontal inverse, wordmark NEORA dan simbol mandiri, serta ikon aplikasi Android varian terang dan gelap. Varian inverse memerlukan aset tersendiri. Dark mode aplikasi berada di luar cakupan pekerjaan ini.
- Gunakan [[NEORA-COLOR-PALETTE|Neora Color Palette V0.2 — Asset-Verified Working Baseline]] sesuai D-061. Gunakan biru untuk merek dan Midnight Navy untuk tindakan utama antarmuka, dengan permukaan netral terang dan aksen seperlunya.
- Gunakan Android ESS V3 sebagai referensi visual kerja terkini. [[NEORA-DESIGN-REFERENCE]] mencatat bukti referensi dan keterbatasannya. Ekspor kanonis dan spesifikasi yang disetujui menjadi masukan implementasi D-070.
- Neora Design System (NDS) adalah arah sistem desain bersama (D-062). WCAG 2.2 AA adalah target aksesibilitas yang disetujui (D-063). Pengukuran kontras dan evaluasi kepatuhan masih terbuka.

## Cakupan MVP dan urutan penyempurnaan

[[HRIS-MVP-demo]] dan Annex A tetap mengatur cakupan dan penerimaan demo. Penerimaan Controlled Demo Release Candidate berlaku sesuai [[DECISION-REGISTER#Controlled demo release approval]]. HR Administration dan Payroll berada di luar cakupan MVP.

Pertahankan urutan Web-first. Prioritaskan Dashboard, Karyawan dan pembuatan akun, persetujuan cuti, navigasi berbasis peran, serta keadaan umpan balik dan pemulihan yang relevan. Ikuti [[NEORA-UX-PARITY-PLAN]] untuk persiapan UX-01 dan UX-02. Usulan pilot Android-first dapat ditelusuri pada versi dokumen ini di baseline `0acb38e8627b2d75a4e292a967d03c31ff457207`. D-070 memulai UX-02 melalui increment fondasi Web. Review founder menggunakan UI yang berjalan dan hasil regresi paritas. Adaptasi Mobile mengikuti urutan Web-first dan otorisasinya sendiri.

## Batasan dan dependensi

TASK-PRODUCT-002 mencakup dokumentasi, inventaris referensi, dan penerimaan aset. Pertahankan pengenal teknis repositori, paket, aplikasi, basis data, API, OpenAPI, environment dan penyimpanan, serta bukti historis. Sepuluh ekspor asli telah lolos validasi teknis dan diterima founder sebagai master kerja. Inventaris tersedia di [[assets/brand/neora/README|Penyimpanan aset Neora]]. Pekerjaan yang membutuhkan presisi visual masih memerlukan referensi keadaan antarmuka dan token yang dapat diverifikasi.

## Keputusan ditunda dan verifikasi yang masih terbuka

| Topik | Status |
|---|---|
| Tipografi final | Disetujui di D-066. Lihat [[NEORA-DESIGN-TOKENS]]. |
| Posisi produk dan tagline | Ditunda ke tinjauan produk terpisah (D-064). Usulan sebelumnya adalah mendukung alur kerja HR Indonesia sehari-hari bagi tim HR, manajer, dan karyawan, dengan tagline “Absensi dan cuti, lebih mudah.” |
| Perlakuan atribusi | Usulan “Neora by NEOPRISM” pada area pengenalan atau atribusi kepemilikan. |
| Kepemilikan dan lisensi aset | Menunggu verifikasi. Status merek dagang, domain, dan izin hukum belum terverifikasi. |
| Verifikasi aksesibilitas | Pemeriksaan kontras dan evaluasi terhadap target WCAG 2.2 AA masih terbuka. |
| Spesifikasi token final antarmuka | Disetujui di D-065–D-067. Evaluasi penerapan mengikuti [[NEORA-DESIGN-VALIDATION]]. |

## Dokumen terkait

[[DECISION-REGISTER]] · [[HRIS-basic-knowledge]] · [[HRIS-MVP-demo]] · [[GLOSSARY]] · [[TASK-PRODUCT-001]] · [[TASK-PRODUCT-002]]

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-30 | Documented the approved identity and proposed branding and sequence. | orchestrator |
| 2026-12-31 | Mencatat acuan visual kerja founder, mempertahankan urutan Web-first, dan merinci keputusan yang masih terbuka. | PM |
| 2026-12-31 | Mencatat penerimaan ekspor dan memisahkan validasi teknis dari persetujuan visual. | orchestrator |
| 2026-12-31 | Mencatat master kerja, palet V0.2, arah NDS, target aksesibilitas, dan keputusan yang ditunda. | orchestrator |
| 2026-12-31 | Menyelaraskan ketentuan aktif dengan D-070. | orchestrator |
