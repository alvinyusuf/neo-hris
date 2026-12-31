---
id: TASK-UX-001
type: task
status: review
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

## Log dan hasil

**REVIEW.** Menunggu penerimaan founder. Controlled Demo RC, disposisi QA, dan prasyarat produksi tetap berlaku.

Reviewer independen memverifikasi sembilan rute dan sembilan path dokumentasi. Tiga temuan Medium pada pemetaan bukti daftar, edit, dan kontak darurat diselesaikan dengan rujukan skenario atau test yang sesuai. Pemeriksaan ulang menyatakan PASS dengan nol temuan Critical, High, atau Medium yang belum terselesaikan. Pemeriksaan lokal mengonfirmasi 21 ID matriks, metadata, wikilink baru, path terlindungi, whitespace tracked/untracked, dan Git index kosong. Audit tidak menjalankan pengujian aplikasi atau CI baru.

## Dokumen terkait

[[NEORA-UX-PARITY-PLAN]] · [[HRIS-MVP-demo]] · [[QA-SCENARIO-TRACEABILITY]] · [[NEORA-WEB-FUNCTIONAL-PARITY-AUDIT]] · [[NEORA-WEB-FUNCTIONAL-PARITY-MATRIX]] · [[NEORA-WEB-REDESIGN-CONSTRAINTS]]

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Mendaftarkan UX-01A, merekam baseline, dan menyiapkan gate REVIEW. | orchestrator |
