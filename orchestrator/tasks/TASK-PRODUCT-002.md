---
id: TASK-PRODUCT-002
type: task
status: done
owner: orchestrator
created: 2026-12-31
updated: 2026-12-31
priority: medium
tags: [neora, product, brand, task]
---

# TASK-PRODUCT-002 — Arah Merek dan Bukti Referensi Neora

## Tujuan dan konteks

**MVP FIRST — REFINEMENT LATER.** Dokumentasikan desain founder yang sedang dikerjakan dan siapkan penyimpanan master. Ikuti D-059 dalam [[DECISION-REGISTER]], [[HRIS-MVP-demo]], dan [[HRIS-basic-knowledge]].

## Cakupan dan pengecualian

Dokumentasi merek, palet kerja, inventaris referensi, direktori aset, dan rencana UX-01/UX-02. Desain baru, integrasi platform, kode, kontrak, basis data, CI, Figma writes, dan publikasi berada di luar otorisasi.

## Baseline dan kontinuitas

Awal sesi pada `main` dengan working tree bersih. Setelah fetch, `main` dan `origin/main` sama-sama menunjuk ke `0acb38e8627b2d75a4e292a967d03c31ff457207`. ID tugas dan nama branch tersedia. Branch lokal `feat/neora-design-foundation` dibuat dari SHA tersebut. Merge commit mengonfirmasi [PR #3](https://github.com/alvinyusuf/neo-hris/pull/3). Pengambilan bukti Actions berdasarkan SHA untuk event push menemukan [run 52886438898](https://github.com/alvinyusuf/neo-hris/actions/runs/52886438898) dengan empat job sukses: Node, integrasi backend, Chromium, dan Flutter.

[[TASK-PRODUCT-001]] beserta penutupan TASK-PRODUCT-001b, [[TASK-QA-001]], dan [[TASK-UAT-001]] tetap DONE. Persetujuan Controlled Demo RC, disposisi [[QA-SCENARIO-TRACEABILITY]], dan prasyarat produksi tetap berlaku.

## Delegasi

| Agen | Tanggung jawab | Hasil yang ditinjau |
|---|---|---|
| PM | Identitas dan persetujuan founder | [[NEORA-PRODUCT-IDENTITY]] |
| BA | Paritas fungsional dan keterlacakan QA | [[NEORA-UX-PARITY-PLAN]] |
| UI/UX Designer | Bukti desain dan palet kerja | [[NEORA-DESIGN-REFERENCE]], [[NEORA-COLOR-PALETTE]] |
| SA | Pemeriksaan batas platform dan kontrak | Catatan pemetaan kontrak di bawah |
| Reviewer | Verifikasi independen | Inventaris perubahan dan temuan review |

## Kriteria penerimaan dan berkas

- Arah logo tiga figur, wordmark NEORA, palet V0.1, dan referensi Android ESS V3 tercatat pada dokumen produk terkait.
- [[assets/brand/neora/README|Direktori aset Neora]] menyediakan kebijakan dan empat subdirektori. Sepuluh ekspor yang semula tercatat sebagai `PENDING_FOUNDER_ASSET` telah diterima dan lolos validasi teknis.
- UX-01 dan UX-02 terbatas pada persiapan dengan urutan Web-first. Bukti QA digunakan sebagai rujukan.
- [[INDEX]], [[CURRENT-STATE]], [[ACTIVE-WORK]], [[MEMORY-CHANGELOG]], dan [[AGENT-HANDOFF]] menautkan hasil dan bukti baseline.

## Verifikasi sebelum persetujuan founder

Validasi mencakup metadata, ID, wikilink, diff, batas platform, dan cakupan berkas berubah. Run Actions di atas adalah bukti historis baseline. Pemeriksaan ini tidak menjalankan suite aplikasi.

Reviewer independen menyatakan PASS untuk persiapan dokumentasi dan direktori, dengan nol temuan Critical, High, atau Medium yang masih terbuka. Temuan Medium pada keterlacakan Dashboard diselesaikan dengan mencantumkan cakupan pengujian Chromium yang sudah ada. Reviewer memverifikasi 15 path perubahan, 11 dokumen Markdown, metadata dan ID, tautan baru, pemeriksaan whitespace termasuk berkas untracked, serta integritas kode, kontrak, dan bukti QA yang dilindungi. Git index kosong.

Pada tahap ini, nilai fill ekspor SVG telah dicatat dan WCAG 2.2 AA masih berupa usulan. Verifikasi node Figma dan pengukuran kontras masih tertunda. Lihat bagian penutupan untuk keputusan berikutnya.

### Catatan pemetaan kontrak

Pemetaan izin yang terdampak ditahan untuk UX-01. Ringkasan detail lokasi kerja di `docs/03-architecture/API-CONTRACT.md:64–66` dan metadata `docs/03-architecture/openapi.yaml:807–821` hanya mencantumkan izin referensi administratif. Akses ESS untuk lokasi yang ditetapkan tercantum di `API-CONTRACT.md:101` dan `docs/02-business/PERMISSION-MATRIX.md:105,152` serta dibatasi pada implementasi saat ini. Label izin kehadiran dan cuti di ringkasan `API-CONTRACT.md:71–74,82–84` juga perlu dicocokkan dengan kunci runtime dan batas akses di matriks. Implikasinya adalah label ringkasan tersebut belum dapat dijadikan spesifikasi penjagaan rute. UX-01 dapat mempertahankan pemetaan ini sebagai belum terverifikasi, lalu BA dan SA dapat mengusulkan penyelarasan dokumentasi dalam tindak lanjut terpisah. Perubahan hak akses memerlukan persetujuan founder.

## Log dan hasil penerimaan aset sebelum penutupan

**REVIEW.** Founder telah menyerahkan enam SVG dan empat PNG di path kanonis. Referensi raster dan kategori aset diperiksa. Nama dan isi berkas dipertahankan, demikian juga empat `.gitkeep` dari inventaris awal sesuai permintaan untuk menjaga 15 path awal. Semua berkas menunggu publikasi manual. Founder masih perlu menerima hasil tugas dan meninjau persetujuan visual serta usulan rekonsiliasi palet. Audit UX-01A dan UX-02 memerlukan otorisasi terpisah.

Pada penerimaan aset, pemeriksaan ref langsung mengonfirmasi main remote masih di SHA baseline. Working tree memuat 25 path: enam dokumen tracked yang berubah dan 19 path untracked. Sepuluh aset baru tidak terkena aturan ignore, berukuran total 488.921 byte, dan memiliki SHA-256 yang sama sebelum dan sesudah perubahan dokumentasi. Pemeriksaan metadata, ID, wikilink baru, path inventaris, whitespace tracked dan untracked serta integritas path yang dilindungi berhasil. Git index kosong. Suite aplikasi dan CI tidak dijalankan untuk penerimaan aset.

Reviewer independen menyatakan PASS untuk penerimaan aset, dengan nol temuan Critical, High, atau Medium yang masih terbuka. Pemeriksaan mencakup seluruh 25 path, enam SVG beserta dimensi dan fill, empat PNG beserta isi referensi, serta pemisahan palet kerja dari calon koreksi.

## Penutupan founder

**DONE.** Founder menerima arah merek kerja, penyimpanan kanonis, penerimaan dan validasi sepuluh ekspor, rekonsiliasi V0.2, bukti referensi, dan persiapan penyempurnaan UX. Persetujuan tercatat sebagai D-060 sampai D-064 di [[DECISION-REGISTER]]. D-070 menutup inspeksi node Figma. Verifikasi hak atas aset dan pengujian aksesibilitas runtime tetap mengikuti ruang lingkup masing-masing.

Setelah fetch, HEAD lokal dan remote `feat/neora-design-foundation` cocok di `2f66230977bcdc07dac55b47c3434edba63ea6c7`. Remote main tetap di `0acb38e8627b2d75a4e292a967d03c31ff457207`. Commit fitur sudah memuat 25 path awal termasuk sepuluh ekspor. Reviewer strategis melaporkan **NO WORKFLOW FOUND** pada SHA fitur untuk event `push`, `pull_request`, dan `workflow_dispatch`. Run 52886438898 adalah bukti historis main. Delta penutupan disiapkan lokal untuk publikasi dan integrasi PR secara manual.

Review independen atas delta penutupan menghasilkan PASS dengan nol temuan Critical, High, atau Medium. Pemeriksaan mencakup keunikan ID keputusan, kecocokan tujuh nilai merek V0.2 dengan fill SVG, kesamaan 14 baris antarmuka dan semantik, integritas sepuluh ekspor terhadap commit fitur, 12 dokumen Markdown yang berubah, metadata, tautan, path yang dilindungi, dan whitespace. Git index kosong. Suite aplikasi dan CI tidak dijalankan pada penutupan.

UX-01A — Web Functional Parity Audit adalah pekerjaan berikut yang direkomendasikan. UX-01A, UX-01B, UX-02, dan implementasi menunggu otorisasi terpisah.

## Dokumen terkait

- [[NEORA-PRODUCT-IDENTITY]]
- [[NEORA-DESIGN-REFERENCE]]
- [[NEORA-COLOR-PALETTE]]
- [[NEORA-UX-PARITY-PLAN]]
- [[assets/brand/neora/README|Penyimpanan master merek]]

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-31 | Mencatat baseline, bukti CI, cakupan dokumentasi, dan status REVIEW. | orchestrator |
| 2026-12-31 | Mencatat penerimaan sepuluh ekspor, validasi teknis, dan kesiapan tinjauan founder. | orchestrator |
| 2026-12-31 | Mencatat keputusan D-060 sampai D-064, bukti publikasi fitur, dan status DONE. | orchestrator |
| 2026-12-31 | Menyelaraskan ketentuan aktif dengan D-070. | orchestrator |
