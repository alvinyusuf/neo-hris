---
id: NDS-FOUNDATION-001
type: product-brief
status: approved
owner: orchestrator
created: 2026-12-31
updated: 2026-12-31
tags: [neora, nds, design, ux]
---

# Fondasi Neora Design System

## Tujuan dan bukti

**DESIGN FIRST — IMPLEMENTATION LATER. MVP FIRST — REFINEMENT LATER.** UX-02 mendefinisikan fondasi sistem desain untuk Neora HRIS milik NEOPRISM. Mulai dengan Dashboard, Karyawan/provisioning, dan approval cuti Web. Adaptasi Android ESS memakai pola semantik yang sama dengan interaksi native. D-060–D-064 dalam [[DECISION-REGISTER]] mengatur aset, V0.2, Web-first, target WCAG 2.2 AA, dan keputusan yang ditangguhkan. Fondasi NDS V0.1 disetujui melalui D-065–D-069. V0.2 tetap versi terpisah untuk master merek.

## Inventaris UX-02A

| Elemen dan sumber aktual | Klasifikasi | Keputusan usulan |
|---|---|---|
| Enam SVG, dua PNG ikon, dua PNG referensi di `assets/brand/neora/` | Reuse unchanged untuk master, referensi saja untuk papan PNG | Gunakan ekspor primer/invers sesuai konteks. Pertahankan geometri, proporsi, fills, path, dan latar kerja. Ikon invers tidak menetapkan tema gelap. |
| Android ESS V3 dan brand board PNG | Reference-only | Gunakan komposisi dan hierarki sebagai arahan. Welcome dan bottom navigation tetap referensi. `MOB-PAR-001` bukan layar implementasi. |
| Figma file Android ESS, key `tWVoUkFnnpSKZpS3H8xotT`, node awal `0:1` dari URL | Unverified untuk halaman/frame, component sets, variants, styles dan collections | Sesi berhasil dibuka. `get_metadata`, `get_libraries`, dan probe Plugin API `use_figma` mengembalikan batas panggilan Starter, `INVALID_ARGUMENT`. Inventaris aset Figma dan kemampuan tulis tidak dapat diverifikasi. |
| Community Task Management | Reference-only | Catat sebagai inspirasi historis, tanpa menyalin karya, mengimpor komponen, atau menerbitkan aset pihak ketiga. |
| `apps/web/app/globals.css:3–12,42–57,99–151,171–217` | Reuse with refinement dan consolidate duplicate | Pertahankan semantik HTML, skip link, fokus, status, dan reduced motion. Jadikan kelas card, stack, field, status, table wrapper, skeleton dan CSS variables bahan migrasi desain. Nilai CSS saat ini merekam baseline produk, sementara token NDS telah disetujui sebagai spesifikasi desain. |
| `apps/web/app/(app)/layout.tsx`, Dashboard, Employee, Leave, Settings | Platform-specific; replace presentation with proposed NDS components setelah otorisasi | Shell berbasis izin, tombol/form lokal, tabel dan page-level feedback. Katalog dapat menyatukan pola visual tanpa mengubah route, hak, atau callback aplikasi. |
| `apps/web/package.json` | Unverified untuk pustaka ikon eksternal yang mungkin tersedia di Figma | Manifest dependensi Web tidak mencantumkan pustaka ikon UI khusus. Evaluasi aset dan lisensi sebelum mengadopsi keluarga ikon baru. |
| `apps/mobile/lib/main.dart:25–33`, `apps/mobile/pubspec.yaml:27–28` | Platform-specific dan reuse with refinement | Baseline Material 3 dengan seed `#2E5AAC` dan Material icons. Tidak ada bundel font NDS atau sumber logo yang dinyatakan pada pubspec. Adaptasi kelak memakai ThemeData/ColorScheme/TextTheme, tanpa mengganti pola native yang sesuai. |
| Flutter Scaffold, AppBar, SafeArea, TextFormField, ListView, RefreshIndicator, Material date picker | Platform-specific; reuse with refinement | Pertahankan keyboard/insets, layar kecil, teks yang membesar, pilihan tanggal native, feedback izin OS, serta scope sesi. |
| Status, label, form feedback, pending/empty lintas platform | Consolidate duplicate pada level semantik | Gunakan label lokal, peran status, serta aturan aksesibilitas bersama. Perbedaan div dan widget, dimensi, fokus, dan lifecycle tetap di adapter masing-masing. |

[Figma Android ESS yang dirujuk founder](https://www.figma.com/design/tWVoUkFnnpSKZpS3H8xotT/NEOPRISM-HRIS-Android-ESS-V1?node-id=0-1) · [Inspirasi historis komunitas](https://www.figma.com/design/87UmGYuS6OXXPhhVPsT4nY/Task-management---to-do-list-app--Community-?node-id=1-87)

## Arsitektur dan batas komponen

Dependensi visual searah: **aset dan primitive → alias semantik → alias komponen jika diperlukan → shared specification → adapter Web/Android → komposisi**. Primitive menyimpan nilai; semantic menyatakan fungsi; component alias hanya dipakai jika scope dan kebutuhan override sudah terlihat. Aset logo tetap master sumber, sehingga perubahan token antarmuka tidak mewarnai ulang aset. Role, permission, tenant, business states dan API tetap dikendalikan kontrak aplikasi. Komponen menampilkan state yang diterima dari integrasi. Storage, network, dan rule bisnis berada di luar katalog.

Model Light tunggal. Pertahankan fon, warna, jarak, radius, border, elevasi, ikon, dan motion sebagai peran yang dapat dipetakan ke platform. Pertahankan selisih Web admin dengan kontrol touch/native Android. Jangan menduplikasi seluruh warna untuk perbedaan ukuran platform. Susunan halaman dan IA lengkap berada di UX-03.

## Spesifikasi authoring manual Figma

**Status: BLOCKED.** Belum ada file NDS baru, page, node, variable, style, component, variant atau composition Figma yang dibuat atau diverifikasi. Sesi Figma yang terbuka menunjukkan akses pembentukan sesi, sedangkan read/inventory dan Plugin API authoring masih tertahan oleh kuota. ID dari file referensi berasal dari URL. Publikasi library dan perubahan sharing di luar otorisasi.

| Page yang disetujui | Materi editable dan pemeriksaan |
|---|---|
| 00 — Cover & Documentation | Scope, versi spesifikasi, tautan empat spesifikasi, status penerimaan dan petunjuk penggunaan. |
| 01 — Brand Assets | Impor keenam SVG dan kedua PNG ikon secara utuh, dalam frame referensi dengan latar primer dan invers. Tempatkan kedua PNG papan sebagai referensi. Bandingkan dimensi/fill terhadap inventaris; jangan redraw. |
| 02 — Foundations | Koleksi `NDS Primitives` (Value), `NDS Semantics` (Light) dan opsional alias komponen jika benar-benar dibutuhkan. Tipe COLOR/FLOAT/STRING sesuai katalog; gaya teks berdasarkan family/size/weight/line-height; effect styles untuk peran elevasi. Gunakan nama token dot-path di spesifikasi, ubah titik menjadi slash di Figma dan simpan ID asli di deskripsi. |
| 03 — Shared Components | Master dan component sets dari [[NEORA-COMPONENT-CATALOG]]. Auto Layout, slot bernama, properti text/boolean/instance swap, variants hanya untuk kombinasi relevan. Bind warna, radius dan spacing ke variabel dengan scope yang sesuai. |
| 04 — Web Components | Adapter shell, metric, tabel/list, administrasi form, filter, pagination, dan feedback keputusan cuti sesuai [[NEORA-PLATFORM-ADAPTATION]]. |
| 05 — Mobile Components | Adapter AppBar, form auth keyboard-safe, interaksi GPS, list event, saldo/cuti, Profil dan recovery. Gunakan representasi native picker/dialog sebagai contoh kontrak. |
| 06 — Patterns & States | Loading vs disabled, empty vs denied, form validation, error recovery, status dengan teks, dan destructive feedback. |
| 07 — Accessibility | Pair kontras, ring fokus, target hit-area, urutan baca, reflow, text scale, dan status pemeriksaan. Rujuk [[NEORA-DESIGN-VALIDATION]]. |
| 08 — Playground | Instance editable untuk komposisi terbatas Dashboard, Employee/provisioning, leave approval, dan contoh adaptasi Android. |

Urutan kerja setelah akses pulih:

1. Inspeksi page dan node referensi secara read-only. Ambil daftar library target, cari asset/variant/style/variable yang relevan, lalu nilai kompatibilitas API properti, binding, dan status izin. Reuse komponen cocok; hindari duplikasi dan jangan menafsirkan lookup gagal sebagai library kosong.
2. Gunakan library NDS yang sesuai bila terbukti tersedia. Jika tidak, buat draf privat `Neora — Design System V1` pada plan yang terverifikasi. Pertahankan file referensi asli.
3. Buat koleksi primitive lalu alias Light. Periksa alias berulang dan scope binding; assign text/effect styles. Impor master dengan pengujian dimensi dan fill. Bangun komponen P0 berurutan form dan button, feedback/status, container dan konten. Tambahkan P1 yang punya bukti paritas. Platform-specific control menggunakan master native/semantik yang relevan.
4. Set auto-layout, hug/fill dan wrap dengan hierarki yang cocok. Gunakan `Label`, `Leading icon`, `Trailing icon`, `Helper`, dan `State` sebagai nama layer/properti saat sesuai spesifikasi. Periksa instance dengan label singkat/panjang, data kosong, status padat, kontrol saat fokus, dan penggantian slot; hindari memisahkan instance dari master untuk membuat contoh.
5. Inspeksi ulang tiap halaman lalu catat URL aktual, file key, page ID, collection/mode/variable/style ID, component/set ID, variant count, properti dan penggunaan ulang. Verifikasi binding, states valid dan editable instance di komposisi. Gate Figma tetap terbuka sampai artefak nyata terinspeksi.

## Paket keputusan founder

Tabel berikut merekam P1–P10 yang diterima founder melalui D-065–D-069. Pemetaan paket dan baseline publik tercatat di [[NEORA-NDS-FOUNDER-REVIEW]]. Gate authoring dan verifikasi tetap terbuka. Lihat [[NEORA-NDS-FIGMA-AUTHORING-GUIDE]].

| Usulan | Rekomendasi, alternatif dan trade-off | Bukti, dampak, dan gate |
|---|---|---|
| P1 — Hierarki token | Primitive + semantic Light, alias komponen selektif. Alternatif satu koleksi lebih simpel tetapi melemahkan isolasi peran. | [[NEORA-DESIGN-TOKENS]]. CSS/M3 mapping tetap konsep sampai implementasi diotorisasi. |
| P2 — Peran warna UI | Navy sebagai aksi utama, putih/biru muda pada surface, status berlabel, kontrol/fokus memakai kombinasi lulus kontras. V0.2 tetap master merek. | Hasil kontras membatasi konteks pemakaian. Pair yang gagal hanya dipertahankan sebagai referensi atau divider dekoratif sesuai katalog; validasi visual Figma dan browser masih terbuka. |
| P3 — Tipografi | Inter sebagai kandidat dengan fallback system/Roboto. Alternatif system-first mengurangi payload dan friksi font, dengan variasi metrik antar perangkat. | Skala dan lisensi dalam katalog token. Uji digit, pemenggalan ID/EN, dan text scaling sebelum implementasi. |
| P4 — Ukuran dan jarak | Basis 4 unit dengan target dan inset platform-specific. Adaptasi Web padat dan Android touch memiliki tujuan berbeda. | [[NEORA-PLATFORM-ADAPTATION]]. Periksa label panjang dan keyboard sebelum menetapkan density. |
| P5 — Bentuk, border, elevasi | Radius terbatas, stroke pembeda, bayangan terutama overlay. Alternatif kartu lebih menonjol mengurangi kepadatan visual dan membutuhkan pengukuran kontras tambahan. | Modal, fokus dan state tetap jelas, tanpa perubahan izin atau aksi. |
| P6 — Ikon dan motion | Pertahankan Material icons Android, gunakan semantik ikon Web yang selaras setelah audit lisensi, motion singkat dan reduced motion. | Aksi tidak bergantung pada ikon tanpa label. Tidak ada dependensi baru; pemilihan keluarga lintas platform masih terbuka. |
| P7 — Inventaris komponen | P0 dari alur prioritas; P1 setelah bukti; kontrol yang belum dipakai ditunda atau memakai platform. | [[NEORA-COMPONENT-CATALOG]] dan [[NEORA-DESIGN-VALIDATION]] menghubungkan state ke ID paritas. |
| P8 — Adaptasi platform | Web-first, semantic contract bersama plus native Android UI. Alternatif menyamakan layout lintas platform akan mengurangi kecocokan admin dan native. | Jaga scope Web dan Mobile. Welcome, bottom navigation dan daily summary tidak memperoleh otorisasi implementasi. |
| P9 — Struktur Figma | Reuse library yang sesuai atau draf privat V1 setelah discovery; pisahkan V3 dari authoring baru. | Rate limit menghalangi verifikasi. Founder meninjau target file dan hasil editable saat akses tersedia. |
| P10 — Aksesibilitas | Gunakan WCAG 2.2 AA untuk desain, tambah persyaratan native untuk Android. | Hitung kontras, inspeksi states dan fokus. Uji browser, Flutter, TalkBack dan perangkat dilakukan pada fase yang diotorisasi. |

## Cakupan dan dependensi

[[HRIS-MVP-demo]] mengendalikan fitur. Acuan [[NEORA-WEB-FUNCTIONAL-PARITY-AUDIT]] dan [[NEORA-MOBILE-FUNCTIONAL-PARITY-AUDIT]] tetap diterima. Tidak ada perubahan kebijakan, route, aset, QA, CI, aplikasi, atau IA. Founder telah menerima lima paket. Founder menjadi operator editor manual. Target dan kemampuan authoring harus dibuktikan, lalu slice memerlukan otorisasi tersendiri sebelum UX-02 diterima secara penuh.

## Dokumen terkait

[[TASK-UX-003]] · [[NEORA-PRODUCT-IDENTITY]] · [[NEORA-COLOR-PALETTE]] · [[NEORA-DESIGN-REFERENCE]] · [[NEORA-UX-PARITY-PLAN]] · [[NEORA-DESIGN-TOKENS]] · [[NEORA-COMPONENT-CATALOG]] · [[NEORA-PLATFORM-ADAPTATION]] · [[NEORA-DESIGN-VALIDATION]]

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Mencatat inventaris, arsitektur, prosedur manual Figma, dan paket usulan founder. | orchestrator |
| 2026-12-31 | Mencatat persetujuan founder atas spesifikasi desain NDS V0.1 dan batas verifikasi. | orchestrator |
