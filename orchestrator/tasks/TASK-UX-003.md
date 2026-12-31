---
id: TASK-UX-003
type: task
status: blocked
owner: orchestrator
created: 2026-12-31
updated: 2026-12-31
priority: medium
tags: [neora, nds, ux, task]
---

# TASK-UX-003 — UX-02 Neora Design System Foundation

## Tujuan dan cakupan

**DESIGN FIRST — IMPLEMENTATION LATER. MVP FIRST — REFINEMENT LATER.** Tetapkan usulan fondasi NDS, dengan parity Web dan Android ESS sebagai guardrail serta implementasi Web-first. Scope mencakup inventaris, spesifikasi token/komponen, adaptasi, authoring Figma yang dapat diperiksa, dan validasi desain. Perubahan aplikasi, policy, API, aset, data, CI, publikasi, atau dimulainya UX-03 berada di luar cakupan.

## Baseline

Working tree awal bersih pada `feat/neora-mobile-ux-parity-audit` di `e844cb666d813bd91066301c31c42cfcf69ad6f1`. Fetch mengonfirmasi `origin/main` di `c816d3e11607d6ba03d84c75eef1a394db5d9a0a`, merge [PR #6](https://github.com/alvinyusuf/neo-hris/pull/6). ID dan nama branch tersedia. Branch `feat/neora-design-system-foundation` dibuat dari remote main tersebut. Local main tetap di `0acb38e8627b2d75a4e292a967d03c31ff457207`. Pemeriksaan job [CI PR 52952337151](https://github.com/alvinyusuf/neo-hris/actions/runs/52952337151) dan lookup exact-SHA push [CI main 52955363129](https://github.com/alvinyusuf/neo-hris/actions/runs/52955363129) masing-masing menunjukkan 4/4 sukses.

[[TASK-UX-002]] dan [[TASK-UX-001]] tetap DONE dan terintegrasi melalui PR #6 dan #5. [[TASK-UAT-001]], [[TASK-QA-001]], [[TASK-PRODUCT-001]], TASK-PRODUCT-001b, serta [[TASK-PRODUCT-002]] tetap DONE. Controlled Demo RC, keputusan founder, delapan gap Web, tujuh gap Mobile, dan disposisi QA tetap berlaku.

## Delegasi

| Agen | Kontribusi |
|---|---|
| Orchestrator | Verifikasi baseline dan akses Figma, dokumentasi fondasi, paket keputusan, konsolidasi. |
| PM | Tinjauan scope MVP, prioritas dan wording peran/otorisasi. |
| BA | Pemetaan 21 Web dan 17 Mobile serta rencana validasi. |
| UI/UX Designer | Katalog komponen dan adaptasi platform dengan komposisi terbatas. |
| SA | Arsitektur token, skala, lisensi Inter, pemetaan CSS/M3, dan kontras. |
| QA | Hitung ulang sampel kontras dan tinjau aksesibilitas secara statis. |
| Reviewer | Review independen terhadap deliverable dan guardrail. |

## Deliverable dan gate

- UX-02A inventaris repository dan arsitektur usulan: [[NEORA-DESIGN-SYSTEM-FOUNDATION]].
- UX-02B katalog token dan perhitungan kontras statis: [[NEORA-DESIGN-TOKENS]].
- UX-02C spesifikasi shared components: [[NEORA-COMPONENT-CATALOG]].
- UX-02D adaptasi Web-first dan Android: [[NEORA-PLATFORM-ADAPTATION]].
- UX-02E traceability, pemeriksaan statis dan kriteria validasi: [[NEORA-DESIGN-VALIDATION]].

## Status dan tindakan selanjutnya

**BLOCKED — spesifikasi usulan tersedia; authoring editable Figma tertahan.** Connector berhasil membuat sesi untuk file referensi. `get_metadata`, `get_libraries`, dan probe read-only `use_figma` mengembalikan pesan batas panggilan Figma MCP pada Starter plan, `INVALID_ARGUMENT`. Tidak ada file, page, node, variable, style, component, variant, atau instance NDS yang dibuat atau diverifikasi. Langkah manual dan kriteria verifikasi setelah akses pulih tercatat di fondasi. Founder dapat meninjau paket usulan tanpa menganggap gate Figma terpenuhi.

Review independen spesifikasi PASS dengan nol temuan Critical, High, Medium, atau Low yang belum terselesaikan. Koreksi mencakup status WCAG yang sudah disetujui, status master aset, batas eligibility pada contoh cuti, dan whitespace EOF. Pemeriksaan memverifikasi 11 path Markdown, 68 wikilink baru, 27 primitive warna, 38 alias, 16 keluarga komponen, pemetaan 38 entri paritas, 10 master/aset referensi yang identik, path terlindungi, Git index kosong, dan whitespace tracked/untracked. QA serta reviewer mengulang sampel kontras. Tidak ada pengujian aplikasi, perangkat, emulator, atau CI baru.

Setelah authoring dan pemeriksaan artefak, tinjau hasil dan minta penerimaan founder. UX-03 — Web Information Architecture and Wireframes menunggu penerimaan UX-02, publikasi/integrasi terverifikasi, dan otorisasi terpisah.

## Milestone internal setelah publikasi spesifikasi

Founder mengotorisasi pemisahan review spesifikasi dari authoring Figma dalam TASK-UX-003. Working tree bersih saat mulai. Fetch mengonfirmasi branch lokal dan remote `feat/neora-design-system-foundation` di `e1c38db2f959968df951f0ec6588602bafafbe1e`, satu commit di depan dan nol di belakang `origin/main` `c816d3e11607d6ba03d84c75eef1a394db5d9a0a`. Sebelas path spesifikasi telah dipublikasikan pada feature. Berdasarkan laporan strategis, belum ada PR dan tidak ada workflow push atau pull_request pada feature SHA. Actions 52955363129 tetap bukti historis main.

| Milestone | Status | Gate berikutnya |
|---|---|---|
| UX-02.1 — Design Specification Review and Approval | REVIEW | Beralih dari IN PROGRESS setelah lima paket usulan siap. Founder dapat menyetujui atau meminta revisi tiap paket secara independen. |
| UX-02.2 — Editable Figma Library Authoring and Verification | BLOCKED | Tunjukkan metode authoring dan verifikasi yang layak, lalu dapatkan otorisasi untuk slice. Blocker MCP sebelumnya tidak diuji ulang. |
| TASK-UX-003 — UX-02 keseluruhan | BLOCKED | Penerimaan spesifikasi dan penyelesaian authoring editable masih diperlukan. |

[[NEORA-NDS-FOUNDER-REVIEW]] mengonsolidasikan P1–P10 menjadi lima paket PENDING, membandingkan MCP, editor manual, dan plugin lokal, serta mengusulkan slice editable untuk menguji fondasi dan empat metric Dashboard. Lima spesifikasi terbit tetap usulan. Rekomendasi awal adalah slice manual jika editor dan hak akses telah diverifikasi, dengan MCP sebagai alternatif setelah akses dipulihkan. Tidak ada plugin, authoring Figma, atau UX-03 yang dimulai.

Review independen delta UX-02.1 PASS. Tidak ada temuan Critical, High, Medium, atau Low yang belum terselesaikan. Lima paket, nilai katalog, 16 keluarga, dependensi alias slice, tujuh path dokumentasi, metadata, wikilink, perlindungan path, Git index kosong dan whitespace diperiksa. Kelima spesifikasi terbit tetap identik dengan commit fitur. Gate UX-02.2 tetap terbuka.

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Mendaftarkan spesifikasi UX-02 pada baseline PR #6 dan mencatat blocker Figma. | orchestrator |
| 2026-12-31 | Mencatat publikasi spesifikasi, memisahkan gate milestone, dan menyiapkan lima paket tinjauan founder. | orchestrator |
