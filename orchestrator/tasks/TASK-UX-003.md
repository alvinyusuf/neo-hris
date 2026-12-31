---
id: TASK-UX-003
type: task
status: done
owner: orchestrator
created: 2026-12-31
updated: 2026-12-31
priority: medium
tags: [neora, nds, ux, task]
---

# TASK-UX-003 — UX-02 Neora Design System Foundation

## Penutupan MVP (D-071)

**DONE** — founder menerima increment Web NDS V0.1. Review visual tetap **APPROVED**. D-071 memindahkan verifikasi manual pembaca layar NDS-V03 dengan status **NOT RUN** ke [[NEORA-DESIGN-VALIDATION#Final QA & Accessibility Acceptance]].

| Aktivitas | Disposisi |
|---|---|
| UX-02.1 — Design Specification | DONE; D-065–D-068 tetap berlaku. |
| Review visual founder — fondasi Web dan komponen awal | APPROVED pada 2026-12-31 untuk implementasi yang dirender. |
| UX-02.2 — Editable Figma Library Authoring | SUPERSEDED — diganti implementasi code-first. |
| Figma MCP access blocker | CLOSED — tidak berlaku. |
| Manual Figma preflight | SUPERSEDED — dibatalkan. |
| Manual Figma vertical slice | SUPERSEDED — dibatalkan. |
| Full editable Figma library | SUPERSEDED — dibatalkan. |
| Custom Figma Plugin | CLOSED — tidak dilanjutkan. |
| Verifikasi dan acceptance khusus Figma | SUPERSEDED oleh gate runtime D-070. |

## Penerimaan dan serah terima

Increment Web-first mencakup Inter, Button, Text Field, Metric Card, dan playground development. Founder menerima implementasi visual pada 2026-12-31 tanpa meminta penyempurnaan visual tambahan. Bukti teknis dan review independen memenuhi gate increment sesuai D-071. Branch siap untuk integrasi yang dikendalikan founder. Web Dashboard Redesign adalah increment berikutnya setelah otorisasi terpisah. Prasyarat rilis produksi dan disposisi QA serta gap paritas tetap berlaku. Lihat [[NEORA-DESIGN-VALIDATION]].

### Baseline penutupan

Fetch mengonfirmasi HEAD lokal dan remote feature di `061fc6c4311325ded0328274a505b4d6f8e299bd` dan `origin/main` di `c816d3e11607d6ba03d84c75eef1a394db5d9a0a`. Feature lima commit di depan dan nol di belakang main. Working tree dan index bersih saat mulai. Delta dari kandidat teruji `0ea268803f3316de264bd41f670d0cce15f90164` hanya dokumentasi. Bukti di bawah tetap berlaku dan suite tidak dijalankan ulang.

## Bukti increment Web

- CSS memetakan 27 primitive dan 38 alias Light serta skala NDS V0.1. Inter 4.1 dimuat lokal dengan SIL OFL 1.1. Button (C01), Text Field (C02), dan Metric Card (C04) tersedia sebagai komponen reusable.
- Playground sintetis tersedia di [loopback development](http://127.0.0.1:3100/nds-playground). Jalankan `pnpm --filter @neo-hris/web dev --hostname 127.0.0.1 --port 3100`. Screenshot desktop dan layar sempit tersimpan di `.local-acceptance/nds/`.
- Chromium 8/8 PASS, termasuk aksesibilitas dasar, fokus dan pemulihan, target 44 px, reflow 320 px, font 200%, reduced motion, jalur login, dan regresi tanggal cuti. TypeScript, ESLint, dan build Web lulus. Build production mengembalikan HTTP 404 untuk playground.
- Reviewer independen menemukan dua isu dokumentasi High dan satu isu fokus/status Medium. Re-review mengonfirmasi penutupan ketiganya. Baris roadmap Low diperbarui mengikuti D-070.
- Pada increment awal, suite paritas autentikasi belum dijalankan karena API lokal dan Docker engine tidak tersedia. Lihat verifikasi kandidat akhir berikut untuk status terbaru.

## Verifikasi kandidat akhir (2026-12-31)

- `git fetch origin` berhasil. HEAD lokal dan remote feature sama di `0ea268803f3316de264bd41f670d0cce15f90164`. `origin/main` ada di `c816d3e11607d6ba03d84c75eef1a394db5d9a0a`. Feature 4 commit di depan dan 0 di belakang main. Working tree dan index bersih saat mulai.
- **Web 13/13 PASS.** Playwright config aplikasi dijalankan pada snapshot HEAD, Web produksi :3300, dan API QA :3301. Database `neo_hris_test` yang kosong pada PostgreSQL QA loopback diisi dengan `seed:demo --insert-only`. `E2E_SEED=0`. Cakupan mencakup login, pemulihan sesi dan outage refresh, hitungan Dashboard, pembatasan peran, visibilitas absensi, pengajuan dan persetujuan cuti, dan redirect.
- **API 25/25 PASS** dari tiga suite Jest yang ada: `emp.e2e-spec.ts`, `tenant-context.e2e-spec.ts` dan `tenant-integrity.e2e-spec.ts`. Database terpisah `neo_hris_ux003_test` menjalankan 14 migrasi yang ada. Bukti API mencakup akses karyawan, otorisasi dan isolasi tenant. Database development tidak dipakai.
- **Komponen dan build PASS.** Playwright NDS 8/8, TypeScript, ESLint, dan build API/Web lulus. HTTP produksi `/nds-playground` adalah 404. Kode dan tes tetap sesuai HEAD yang diterima.
- **Browser accessibility PASS untuk pemeriksaan yang dijalankan.** Walkthrough Chromium memeriksa Tab, Shift+Tab, fokus terlihat, nama dan asosiasi error field, perbedaan disabled/read-only, perubahan live region, dan reflow 320 CSS px dengan teks 200%. Screenshot fokus disimpan di `.local-acceptance/ux003-final-0ea2688/keyboard-focus.png`.
- **NDS-V03 pembaca layar NOT RUN.** Windows Narrator terpasang, tetapi sesi verifikasi tidak dapat mengamati keluaran suara pembaca layar. Pembuktian DOM dan semantik browser mencakup aktivasi/fokus dan perubahan live region, dengan verifikasi audio yang masih terbuka. Tidak ada klaim konformansi WCAG menyeluruh.
- Reviewer independen mengonfirmasi 27 primitive, 38 alias dan sembilan skala tipografi sesuai spesifikasi. Sepuluh aset asli identik byte dengan main. Perubahan aplikasi terbatas pada playground dan komponen isolasinya. Tidak ada temuan Critical, High atau Medium terbuka. Status frontmatter Low diselaraskan dengan disposisi gate.
- Pada checkpoint ini NDS-V03 masih menjadi gate increment. D-071 kemudian memindahkan gate manual tersebut ke Final QA & Accessibility Acceptance.

## Arsip sebelum D-070

> **Riwayat.** D-070 menggantikan seluruh instruksi, gate, dan pekerjaan Figma di bawah ini. Bagian ini dipertahankan sebagai bukti historis.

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
| UX-02.1 — Design Specification Review and Approval | DONE | Founder menyetujui lima paket melalui D-065–D-069. |
| UX-02.2 — Editable Figma Library Authoring and Verification | BLOCKED — Preflight pending | Founder memilih editor manual dan menjadi operator. Buktikan target, kemampuan editor, dan pemeriksaan independen lalu dapatkan otorisasi authoring slice. |
| TASK-UX-003 — UX-02 keseluruhan | BLOCKED | Authoring editable, verifikasi slice, dan gate ekspansi masih terbuka. |

[[NEORA-NDS-FOUNDER-REVIEW]] mengonsolidasikan P1–P10 menjadi lima paket PENDING, membandingkan MCP, editor manual, dan plugin lokal, serta mengusulkan slice editable untuk menguji fondasi dan empat metric Dashboard. Lima spesifikasi terbit tetap usulan. Rekomendasi awal adalah slice manual jika editor dan hak akses telah diverifikasi, dengan MCP sebagai alternatif setelah akses dipulihkan. Tidak ada plugin, authoring Figma, atau UX-03 yang dimulai.

Review independen delta UX-02.1 PASS. Tidak ada temuan Critical, High, Medium, atau Low yang belum terselesaikan. Lima paket, nilai katalog, 16 keluarga, dependensi alias slice, tujuh path dokumentasi, metadata, wikilink, perlindungan path, Git index kosong dan whitespace diperiksa. Kelima spesifikasi terbit tetap identik dengan commit fitur. Gate UX-02.2 tetap terbuka.

## Penerimaan UX-02.1 dan preflight UX-02.2

Working tree bersih saat mulai. Fetch mengonfirmasi HEAD lokal dan remote `feat/neora-design-system-foundation` pada `ae1595385e6a1fddcb0317f671b4296365366deb`, dua commit di depan dan nol commit di belakang `origin/main` di `c816d3e11607d6ba03d84c75eef1a394db5d9a0a`. Ada 12 path publik pada feature dan tujuh path pada increment review. Reviewer strategis melaporkan belum ada PR atau workflow push/pull_request pada feature SHA. Actions 52955363129 tetap bukti historis main.

Founder menyetujui paket NDS-R-A hingga NDS-R-E dalam [[NEORA-NDS-FOUNDER-REVIEW]]. [[DECISION-REGISTER]] merekam D-065–D-069, dengan nilai spesifikasi NDS V0.1 tetap sesuai baseline publik dan master merek V0.2 tetap utuh. Founder memilih editor Figma manual dan menjadi operator. [[NEORA-NDS-FIGMA-AUTHORING-GUIDE]] menyediakan checklist target, kemampuan editor, bukti, instruksi slice, dan stop conditions. Semua pemeriksaan preflight dan acceptance slice masih NOT VERIFIED. Tidak ada Figma write, pemeriksaan ulang quota MCP, plugin, font bundling, atau pengujian runtime. Otorisasi authoring dan UX-03 tetap terpisah.

Review independen delta penerimaan PASS dengan nol temuan Critical, High, atau Medium yang belum terselesaikan. Pemeriksaan mencakup lima keputusan unik, status dokumen dan milestone, kesamaan nilai token serta baris paritas, 14 path Markdown, 25 tautan baru, 10 aset identik byte, path terlindungi, Git index kosong, dan whitespace. Panduan terverifikasi terhadap tabel 12 primitive dan 17 alias, empat style, kombinasi 8/6/2 dan empat label Dashboard. Temuan ini adalah verifikasi dokumentasi.

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Mendaftarkan spesifikasi UX-02 pada baseline PR #6 dan mencatat blocker Figma. | orchestrator |
| 2026-12-31 | Mencatat publikasi spesifikasi, memisahkan gate milestone, dan menyiapkan lima paket tinjauan founder. | orchestrator |
| 2026-12-31 | Menutup UX-02.1 dengan D-065–D-069 dan mencatat preflight manual UX-02.2. | orchestrator |
| 2026-12-31 | Recorded terminal dispositions and initiated the Web increment under D-070. | orchestrator |
| 2026-12-31 | Mencatat penerimaan visual, regresi kandidat akhir dan gate pembaca layar yang masih terbuka. | orchestrator |
| 2026-12-31 | Closed the MVP foundation under D-071 and carried forward the verified evidence. | orchestrator |
