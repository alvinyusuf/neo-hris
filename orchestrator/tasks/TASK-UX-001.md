---
id: TASK-UX-001
type: task
status: done
owner: orchestrator
created: 2026-12-31
updated: 2026-12-31
priority: medium
tags: [neora, web, ux, task]
---

# TASK-UX-001 — UX-01A Web Functional Parity Audit

## Tujuan dan konteks

Siapkan baseline fungsi Web melalui inspeksi sumber dan bukti historis. **MVP FIRST — REFINEMENT LATER.** Urutan Web-first dan arah NDS mengikuti D-059 sampai D-064 dalam [[DECISION-REGISTER]]. [[TASK-UAT-001]], [[TASK-QA-001]], [[TASK-PRODUCT-001]], TASK-PRODUCT-001b, dan [[TASK-PRODUCT-002]] tetap DONE.

## Cakupan dan pengecualian

Inventaris semua rute Web yang diimplementasikan, prioritas Dashboard, Karyawan dan provisioning, keputusan cuti, dan pengalaman lintas rute. Termasuk analisis API, permission, state, dan keterlacakan QA. Perubahan kode, kontrak, data, aset, CI, Figma, desain pengganti, serta UX-01B dan UX-02 berada di luar cakupan.

## Baseline dan dependensi

Working tree awal bersih pada `feat/neora-design-foundation` di `c3cd921994084a27cae4efe7bb453d25028610d7`. Local main berada pada `0acb38e8627b2d75a4e292a967d03c31ff457207`. Fetch mengonfirmasi `origin/main` di `6fc6eb7aa443244319430856bf68827cb7c80773`, merge [PR #4](https://github.com/alvinyusuf/neo-hris/pull/4). ID tugas dan branch tersedia. Branch `feat/neora-ux-parity-audit` dibuat dari SHA remote tersebut. Lookup exact-SHA push dan daftar job mengonfirmasi [Actions 52904697973](https://github.com/alvinyusuf/neo-hris/actions/runs/52904697973) sukses untuk Node, integrasi backend, Chromium, dan Flutter.

## Delegasi dan keluaran

| Agen | Tanggung jawab | Keluaran |
|---|---|---|
| Orchestrator | Baseline, koordinasi, konflik sumber, dan kontinuitas | [[NEORA-WEB-FUNCTIONAL-PARITY-AUDIT]] dan rekam tugas |
| PM | Konfirmasi batas dan prioritas alur | Masukan tinjauan produk |
| BA | Inventaris tindakan dan keterlacakan | [[NEORA-WEB-FUNCTIONAL-PARITY-MATRIX]] |
| UI/UX Designer | Struktur informasi, state, dan batas desain | [[NEORA-WEB-REDESIGN-CONSTRAINTS]] |
| SA | Scope otorisasi, dependensi, dan selisih kontrak | Masukan analisis sumber dan kontrak |
| QA | Pemetaan bukti yang sudah dieksekusi dan keterbatasannya | Masukan keterlacakan QA |
| Reviewer | Review independen baca-saja | Disposisi review |

## Kriteria penerimaan dan verifikasi

- Sembilan rute Web dan aksi material ditelusuri ke sumber, backend, state, dan bukti.
- Selisih kontrak atau kebijakan dicatat tanpa mengubah sumber otoritatif dan disposisi QA.
- Pemeriksaan mencakup scope berkas, metadata, ID, wikilink, dan whitespace. Bukti historis CI dan UAT digunakan kembali. Tes aplikasi atau verifikasi runtime baru berada di luar pelaksanaan ini.
- Founder menerima hasil audit sebelum penutupan. UX-01B, UX-02, dan tahap berikutnya memerlukan otorisasi terpisah.

## Log review sebelumnya

Pada publikasi audit, tugas berada dalam **REVIEW** dan menunggu penerimaan founder. Controlled Demo RC, disposisi QA, dan prasyarat produksi tetap berlaku.

Reviewer independen memverifikasi sembilan rute dan sembilan path dokumentasi. Tiga temuan Medium pada pemetaan bukti daftar, edit, dan kontak darurat diselesaikan dengan rujukan skenario atau test yang sesuai. Pemeriksaan ulang menyatakan PASS dengan nol temuan Critical, High, atau Medium yang belum terselesaikan. Pemeriksaan lokal mengonfirmasi 21 ID matriks, metadata, wikilink baru, path terlindungi, whitespace tracked/untracked, dan Git index kosong. Audit tidak menjalankan pengujian aplikasi atau CI baru.

## Penutupan founder

**DONE.** Founder menerima sembilan rute, WEB-PAR-001 sampai WEB-PAR-021, pemetaan peran dan izin beserta scope, dependensi API, keadaan interaksi, klasifikasi bukti dan keterlacakan QA, serta batas desain ulang Web. Audit yang diterima membedakan perilaku terimplementasi, kebutuhan terdokumentasi, dan UI yang belum tersedia. Ini adalah acuan kerja paritas fungsional untuk desain Web berikutnya. Penerimaan administratif dicatat di sini tanpa keputusan produk baru di [[DECISION-REGISTER]].

WEB-GAP-01 sampai WEB-GAP-08 tetap **OPEN** dengan bukti dan klasifikasi asli. D-058 tetap otoritatif. TC-ATT-018, TC-ATT-013, TC-LEV-033, dan TC-EMP-037 tetap **BLOCKED**. Disposisi QA lain, Controlled Demo RC, prasyarat produksi, dan status DONE tugas sebelumnya tetap berlaku. Inspeksi statis, pengujian otomatis historis, dan UAT historis tetap merupakan kelas bukti yang berbeda. Verifikasi runtime tambahan, aksesibilitas, dan kebijakan masih memerlukan pekerjaan terpisah.

Working tree bersih saat penutupan dimulai pada `feat/neora-ux-parity-audit`. Setelah fetch, HEAD lokal dan remote fitur cocok di `17fcec0f59f06cdf017373a256e4d2b8e1c16fc8`, satu commit di depan dan nol commit di belakang remote main `6fc6eb7aa443244319430856bf68827cb7c80773`. Kesembilan path audit telah dipublikasikan pada commit fitur. Reviewer strategis melaporkan **NO WORKFLOW FOUND** untuk event `push` dan `pull_request` pada SHA tersebut, serta belum ada PR. Actions 52904697973 adalah CI historis main. Penerimaan tugas selesai, sementara delta penutupan tetap lokal untuk publikasi dan integrasi PR manual.

Pekerjaan berikut yang direkomendasikan adalah UX-01B — Mobile ESS Functional Parity Audit, dengan baseline Web yang sudah diterima, bukti Mobile dan Android ESS V3 yang tersedia, serta otorisasi founder terpisah. UX-02 mengikuti hasil audit paritas yang ditinjau. UX-03 dan implementasi juga memerlukan otorisasi tersendiri.

Review independen atas delta penutupan menghasilkan PASS dengan nol temuan Critical, High, atau Medium yang belum terselesaikan. Baris sembilan rute, 21 entri paritas, dan delapan gap tetap identik dengan commit fitur. Pemeriksaan meliputi empat disposisi BLOCKED, metadata, wikilink, sembilan path dokumentasi, path terlindungi, whitespace, dan Git index kosong. Penutupan ini tidak menjalankan tes aplikasi, QA, atau CI baru.

## Dokumen terkait

[[NEORA-UX-PARITY-PLAN]] · [[HRIS-MVP-demo]] · [[QA-SCENARIO-TRACEABILITY]] · [[NEORA-WEB-FUNCTIONAL-PARITY-AUDIT]] · [[NEORA-WEB-FUNCTIONAL-PARITY-MATRIX]] · [[NEORA-WEB-REDESIGN-CONSTRAINTS]]

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Mendaftarkan UX-01A, merekam baseline, dan menyiapkan gate REVIEW. | orchestrator |
| 2026-12-31 | Mencatat penerimaan founder, bukti publikasi audit, dan status DONE. | orchestrator |
