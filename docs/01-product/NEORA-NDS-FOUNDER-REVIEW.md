---
id: NDS-FOUNDER-REVIEW-001
type: product-brief
status: deprecated
owner: orchestrator
created: 2026-12-31
updated: 2026-12-31
tags: [neora, nds, ux, founder-review]
---

# Paket Tinjauan Founder Neora Design System

> **Riwayat.** D-070 menggantikan seluruh instruksi, gate, dan pekerjaan Figma di bawah ini. Bagian ini dipertahankan sebagai bukti historis. D-065–D-068 tetap berlaku. Lihat [[DECISION-REGISTER]] dan [[TASK-UX-003]] untuk status aktif.

## Tujuan dan batas penerimaan

**DESIGN FIRST — IMPLEMENTATION LATER. MVP FIRST — REFINEMENT LATER.** Founder menyetujui kelima paket UX-02.1 dari baseline review ae1595385e6a1fddcb0317f671b4296365366deb. D-065–D-069 berlaku untuk NDS V0.1, terpisah dari brand V0.2. Ini adalah ringkasan keputusan dari lima spesifikasi usulan yang sudah terbit pada commit `e1c38db2f959968df951f0ec6588602bafafbe1e`. 27 primitive warna, 38 alias, 16 keluarga komponen, 21 entri Web, 17 entri Mobile, dan sepuluh aset asli tetap menjadi baseline. Dokumen sumber tetap mengendalikan rincian. Tidak ada perubahan nilai atau inventaris yang diusulkan di luar baseline. Slice awal adalah urutan authoring, sehingga komponen di luar slice tetap tercatat.

| Paket | Pokok | Rekomendasi | Bukti | Status founder |
|---|---|---|---|---|
| NDS-R-A | Arsitektur dan warna (P1, P2) | Primitive → semantic Light → alias komponen selektif, dengan batas penggunaan kontras | [[NEORA-DESIGN-TOKENS]] | APPROVED |
| NDS-R-B | Tipografi, jarak, bentuk (P3, P4, P5) | Inter + fallback platform, body 16/24, ritme 4 unit dan dimensi adaptif | [[NEORA-DESIGN-TOKENS]] · [[NEORA-PLATFORM-ADAPTATION]] | APPROVED |
| NDS-R-C | Komponen dan interaksi (P6, P7) | Pertahankan 16 keluarga dan authoring sesuai alur prioritas | [[NEORA-COMPONENT-CATALOG]] · [[NEORA-DESIGN-VALIDATION]] | APPROVED |
| NDS-R-D | Platform dan aksesibilitas (P8, P10) | Web-first, semantik bersama dan adaptasi native, dengan spesifikasi untuk target D-063 | [[NEORA-PLATFORM-ADAPTATION]] · [[NEORA-DESIGN-VALIDATION]] | APPROVED |
| NDS-R-E | Figma dan cara authoring (P9) | Sembilan halaman, reuse dulu, slice manual bila akses editor terverifikasi, kemudian perluas setelah verifikasi | [[NEORA-DESIGN-SYSTEM-FOUNDATION]] · rencana slice di bawah | SUPERSEDED (D-070) |

## NDS-R-A — Arsitektur dan warna

Pertahankan dua koleksi utama `NDS Primitives / Value` dan `NDS Semantics / Light`, dengan alias tingkat komponen hanya untuk override yang berulang. Contoh `component.button.primary.background → ui.primary` dan `component.field.border.invalid → semantic.danger.foreground`. Satu koleksi lebih ringkas untuk setup, tetapi menyulitkan audit pemisahan peran. Alias semantik memberi kontrak bersama untuk CSS dan Material 3 dan menjaga warna bebas dari logika permission dan status domain.

**Merek disetujui D-060/D-061.** Primer `#0832CE`, `#31384B`, `#5672E4` dengan latar `#F9FBFC`. Invers `#4169F5`, `#CBD5E1`, `#8B9FFF`, wordmark `#F8FAFC` dan latar `#111727`. Pertahankan geometri dan fill SVG asli. Invers adalah varian aset.

| Peran UI usulan | Nilai dan pasangan yang dituju |
|---|---|
| Latar dan surface | Ice `#F1F4FF`, White `#FFFFFF`, Cloud `#F9FBFC`, Info `#EDF2FE`. |
| Teks | Utama `#0F1827`, sekunder/muted `#475569` pada empat surface tadi. Inverse `#FFFFFF` pada aksi gelap. |
| Aksi primer | Default `#0F1827`, hover `#253247`, pressed `#080F1C` dengan label `#FFFFFF`. |
| Aksi sekunder | Label `#0F1827`; default `#FFFFFF`, hover `#F9FBFC`, pressed `#EDF2FE`, dengan batas kontrol `#64748B`. |
| Destructive | Label `#FFFFFF` / latar `#B91C1C`. Gunakan penanda interaksi yang terlihat dan pertahankan opacity untuk teks/ikon esensial. |
| Selected | `#0F1827` / `#EDF2FE` dengan penanda `#1D4ED8` serta label atau state programatik. |
| Disabled | `#475569` / `#F1F5F9`, dengan state native. Read-only tetap terbaca dan terpisah dari disabled. |
| Border dan fokus | Divider dekoratif `#E2E8F0`, batas kontrol `#64748B`, fokus/tautan `#1D4ED8` di surface terang, fokus `#FFFFFF` di navy. Usulan ring 2 unit visual dan offset 2 unit dengan warna permukaan. |
| Overlay | Scrim `#0F1827` pada opacity `0.48`; uji komposit aktual jika elemen sekitar masih terlihat. |

| Status usulan | Foreground / background | Rasio normal |
|---|---|---|
| Success | `#15803D` / `#F0FDF4` | 4.79:1 PASS |
| Warning | `#B45309` / `#FFFBEB` | 4.84:1 PASS |
| Danger | `#B91C1C` / `#FEF2F2` | 5.91:1 PASS |
| Information | `#1D4ED8` / `#EFF6FF` | 6.16:1 PASS |
| Neutral | `#475569` / `#F1F5F9` | 6.92:1 PASS |

Bukti sRGB dari katalog yang terbit: Muted Slate `#64748B` gagal sebagai teks sekunder di Ice/Info (4.33/4.25), sedangkan `#475569` lulus (6.90/6.76). `#E2E8F0` pada empat surface berada di 1.10–1.23 sehingga cocok hanya sebagai divider dekoratif apabila garis tidak dibutuhkan untuk mengenali kontrol. `#64748B` sebagai batas kontrol mencapai 4.25–4.76. Fokus biru di surface terang 5.98–6.70. Label aksi primer pada default/hover/pressed mencapai 17.79/12.92/19.17. Success/Warning pada Info generik gagal (4.47/4.48). Pakai pasangan status sendiri dan label teks. Hasil spesifikasi tidak menjamin kombinasi komposit, focus not obscured, atau tampilannya pada implementasi.

**Disetujui — D-065 — Arsitektur dan warna.**

## NDS-R-B — Tipografi, jarak, dan bentuk

Inter diusulkan untuk konsistensi label, angka dan data ID/EN. Fallback Web `system-ui, sans-serif`; Flutter memakai font platform (misalnya Roboto jika tersedia) serta skala teks sistem. Alternatif system-first menekan transfer font dan variasi loading dengan trade-off metrik lintas platform. Sebelum bundling, pilih versi, pertahankan pemberitahuan hak cipta dan OFL 1.1 distribusi terpilih, serta tinjau Reserved Font Name jika memodifikasi. Tidak ada font yang dipasang. [Lisensi Inter](https://github.com/rsms/inter/blob/master/LICENSE.txt)

| Peran | Ukuran / tinggi baris | Bobot |
|---|---|---:|
| Display | 32 / 40 | 700, dengan 600 sebagai pembanding untuk penilaian |
| Page title | 24 / 32 | 600 |
| Section heading | 20 / 28 | 600 |
| Component title | 16 / 24 | 500 |
| Body dan input | **16 / 24** | 400 |
| Label | 14 / 20 | 600 |
| Supporting dan caption | 12 / 16 | 400 |
| Numeric metric | 24 / 32 | 600 |

Gunakan tracking default dan angka tabular jika tersedia. Body 16/24 tetap default. Evaluasi 14/20 untuk metadata tabel Web yang padat, 14/20 untuk label, dan 12/16 hanya untuk teks pendukung yang tetap terbaca pada skala besar. Gunakan rem di Web dan sp yang mengikuti skala pengguna di Android. Uji nama, label, bahasa, digit panjang, dan wrapping sebelum membakukan density.

| Peran | Nilai usulan |
|---|---|
| Spacing 4 unit | 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Inline 4–8, field 12–16, kartu 16–24, section 24–32, container adaptif 16/24/40. |
| Sizing interaksi | Usulan kontrol utama Web ≥44 CSS px dan Android ≥48 dp. Ukuran ikon 16/20/24 terpisah dari hit area. Insets Android diambil dari perangkat dan IME. |
| Radius | 0 edge-to-edge, 4 aksen, 8 kontrol, 12 kartu, 16 panel/dialog, penuh untuk chip (setengah tinggi aktual). |
| Border | 1 default, 2 emphasis, dengan peran esensial versus dekoratif dari paket A. |
| Elevation | Base 0; raised Web offset 0/1 blur 2 navy 10%, Android 1 dp; popover 0/4 blur 16 navy 16%, Android 4 dp; dialog 0/8 blur 24 navy 20%, Android 8 dp; overlay menggunakan scrim. |

Nilai jarak dan bentuk dapat dibawa ke CSS serta ThemeData tanpa menyamakan dimensi desktop dan touch. Utamakan batas surface daripada bayangan berlebih. Ukuran usulan harus tetap memungkinkan text scale dan reflow.

**Disetujui — D-066 — Tipografi, jarak, dan bentuk.**

## NDS-R-C — Komponen dan interaksi

Pertahankan konsolidasi 16 keluarga. Gunakan ikon Material yang ada di Android dan semantik visual yang cocok di Web. Pemilihan keluarga ikon eksternal masih memerlukan audit lisensi dan kecocokan. Ukuran ikon 16 pendukung, 20 aksi padat, 24 navigasi. Motion usulan 120 ms feedback, 200 ms pergantian ringan, 280 ms panel, dan 0 untuk reduced motion. Status tetap tersedia lewat teks dan pengumuman. Kontrak penuh, termasuk properti dan anti-pattern, ada di [[NEORA-COMPONENT-CATALOG]].

| ID / prioritas | Tujuan, varian dan keadaan esensial | Platform dan dependensi | Bukti paritas dan keputusan terbuka |
|---|---|---|---|
| C01 Button / P0 | Primary, secondary, ghost, destructive, icon-only. Default, hover Web, focus, pressed, loading, disabled | Bersama dengan kontrol native. `ui.primary`, `ui.action.*`, focus/disabled | WEB-PAR-012/017, MOB-PAR-009/014. Evaluasi label dan token fokus pada slice. |
| C02 Text field / P0 | Text/email/password/number/search sesuai alur. Empty, filled, focus, error, disabled, read-only | Bersama. Surface, control border, text, danger | WEB-PAR-002/005/012, MOB-PAR-003/005. Uji field panjang dan IME, tanpa toggle password baru. |
| C03 Select/date / P0 | Select/date, open, selected, empty, error, disabled | Kontrol adaptif/native picker. Surface, control border, selected | WEB-PAR-011/016, MOB-PAR-011/012. UI tanggal mengikuti kontrak yang ada. |
| C04 Card / P0 | Metric/content/key-value, data, loading, empty, error | Bersama. Surface, Info, border, numeric | WEB-PAR-007, MOB-PAR-010/011/015. Mobile daily summary tetap di luar scope. |
| C05 Navigation / P1 | Tujuan, selected, focus, pending bila relevan | Web landmark, Android AppBar. Selected/focus | WEB-PAR-003/004, MOB-PAR-007. Posisi menu ke UX-03, bottom nav tetap referensi. |
| C06 Table/List / P1 | Table/list/row, data, loading, empty, error, partial | Web tabel, Android daftar. Surface, border, text | WEB-PAR-008/014/015, MOB-PAR-010/013/016. Density dan overflow perlu inspeksi. |
| C07 Status / P0 | Lima tone dengan label teks | Bersama. `semantic.*` berpasangan | WEB-PAR-015/017/018, MOB-PAR-013/014. Label domain asli tetap berlaku. |
| C08 Feedback / P0 | Inline/field/transient, info/success/warn/error | Bersama. `semantic.*`, teks utama | WEB-PAR-006/012/017, MOB-PAR-003/009/014. Penempatan pengumuman perlu validasi. |
| C09 Loading / P0 | Progress/skeleton/spinner, page/section/action | Bersama. Link, Info | WEB-PAR-003/007/008, MOB-PAR-002/010/011. Bentuk statis disiapkan. |
| C10 Empty / P0 | No data atau filtered; aksi sah bila tersedia | Bersama. Surface dan text | WEB-PAR-007/008, MOB-PAR-010/013. Bedakan angka nol dan akses ditolak. |
| C11 Access/recovery / P0 | Denied/session/temporary/device/error | Bersama dengan adaptasi izin Android. Semantic, surface, action | WEB-PAR-003/007, MOB-PAR-004/008/009. Retry dari kontrak; Web/Mobile gaps tetap terbuka. |
| C12 Dialog / P0 usulan | Information/confirmation, dismiss, kembali fokus | Platform-adapted. Scrim, dialog elevation | WEB-PAR-017/018, MOB-PAR-012/014. Adopsi dialog baru perlu persetujuan tersendiri. |
| C13 Brand / P0 | Logo/wordmark/symbol, primer/invers | Bersama. Master V0.2 dan latar kerja | WEB-PAR-004, MOB-PAR-001. Konteks Welcome tetap referensi. |
| C14 Page header / P1 | Judul, konteks, aksi opsional, reflow | Bersama. Title dan text | WEB-PAR-007/010, MOB-PAR-007/015. Susunan aksi halaman ke fase terpisah. |
| C15 Layout / P1 | Stack/inline/grid, wrap dan breakpoints | Web layout dan Android inset/scroll. Space/background | WEB-PAR-004/007/014, MOB-PAR-003/005/012. Uji pembesaran dan keyboard. |
| C16 Pagination / P1 | Available/pending/error/end | Web saja pada list yang mendukung. Action | WEB-PAR-008. Cursor dan scope API tetap. |

ID Cxx merujuk ke NDS-Cxx. Library minimum setelah slice: author C01–04, C07–11, C13, C05–06, C14–16 sesuai kebutuhan yang tercatat. Dashboard memakai C04/09/10/11/14/15. Karyawan dan provisioning memakai C01/02/03/06/08/16. Approval cuti memakai C01/06/07/08. Login Mobile memakai C01/02/08/11/13/15, presensi C01/04/06/08/09/11, cuti C01/03/04/06/07/08/10, dan profil C01/04/06/08/14. C12 bersyarat dan dapat memakai pola platform. Checkbox, radio, tab dan avatar tetap ditunda sampai ada kebutuhan yang dibuktikan. Keuntungan reuse dibanding pemisahan setiap pattern adalah lebih sedikit kombinasi dan lebih konsisten, dengan trade-off spesifikasi properti dan adapter perlu lengkap.

**Disetujui — D-067 — Komponen dan interaksi.**

## NDS-R-D — Platform dan aksesibilitas

Usulkan label dan state semantik yang sama dengan platform native. Web memakai landmark dan skip link, heading, label input, keyboard, return focus, tabel dengan header, scroll lokal bila tepat, dan reflow. Uji 200% text resize serta reflow 320 CSS px untuk konten yang mengalir. Minimum AA 24 × 24 CSS px tunduk pada pengecualian kriteria 2.5.8. Sasaran ergonomis internal dipisahkan dalam Paket B. Fokus terlihat, urut, dan tidak seluruhnya tertutup oleh konten aplikasi. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

Android mengutamakan CTA terjangkau ibu jari, ruang vertikal terkendali, 48 × 48 dp, scroll dengan IME terbuka, safe area, text scale native, TalkBack, Back dan resume. Picker dan dialog izin tetap native. Pertahankan label persisten, validasi/error, loading dan skeleton terbatas, empty berbeda dari gagal/denied, disabled berbeda dari read-only, dan status tertulis selain warna. Recovery sesi dan izin mengikuti D-057, transport masing-masing, serta hasil backend dan OS. Jangan menjanjikan pemulihan atau retry yang belum terimplementasi. [Android touch target guidance](https://support.google.com/accessibility/android/answer/7101858)

Rekomendasi layout adaptif mempertahankan Admin Web dan self-service Android tanpa memaksa tabel ke Mobile. Trade-off yang diterima adalah verifikasi kedua adapter secara terpisah. Bukti saat ini adalah kontras terhitung dan spesifikasi statis. Inspeksi Figma, browser, Flutter, teknologi bantu, serta perangkat masih terpisah. Tidak ada klaim konformansi. Target D-063 sudah disetujui. Pemetaan 38 entri mengikat state dan scope ke bukti. [[NEORA-DESIGN-VALIDATION]]

**Disetujui — D-068 — Platform dan aksesibilitas.**

## NDS-R-E — Arsitektur dan strategi Figma

Pertahankan struktur sembilan halaman: 00 Cover & Documentation, 01 Brand Assets, 02 Foundations, 03 Shared Components, 04 Web Components, 05 Mobile Components, 06 Patterns & States, 07 Accessibility, 08 Playground. Inventarisasi library dan node dahulu. Gunakan library yang cocok bila terbukti tersedia, atau draf privat yang dapat diedit. Pertahankan Android ESS V3 dan master asli. Gunakan koleksi Value/Light, text dan effect styles, component sets dengan kombinasi minimal, properti text/boolean/instance swap yang relevan, layer bernama, Auto Layout dan instance yang dapat diedit. Tampilan komposisi hanya menguji spesifikasi. Sharing dan publikasi memerlukan izin lain. [[NEORA-DESIGN-SYSTEM-FOUNDATION]]

| Metode | Kemampuan, biaya dan batas | Syarat kelayakan dan verifikasi |
|---|---|---|
| A — MCP | Discovery library/file, read/write variables, styles dan komponen, lalu inspeksi. Jejak ID dapat dicatat otomatis. | Sesi historis berhasil dibuka, tetapi metadata/libraries dan probe Plugin API read-only gagal pada batas Starter `INVALID_ARGUMENT`. Quota saat ini tidak diperiksa ulang. Setelah akses dikonfirmasi, discovery lalu satu write terukur dan read-back pada target yang dapat diedit. |
| B — Manual | Variabel dan alias, styles, Auto Layout, masters/variants dan instance dibuat langsung di editor. Founder atau kolaborator perlu waktu untuk discovery, transkripsi, binding dan peer review. Risiko salah hex/alias dan duplikasi bertambah saat skala membesar. | **Rekomendasi awal untuk slice**, bersyarat pada Figma Design desktop/editor yang benar-benar bisa edit, koleksi/alias tersedia, dan operator ditunjuk. Bandingkan nilai dan binding dua arah. Simpan ID dan revision evidence serta pelihara perubahan sinkron dengan katalog. |
| C — Plugin lokal | Plugin API resmi mendukung pembuatan variabel/alias, text/effect styles, frames/Auto Layout, komponen/sets, binding yang didukung, instance dan inspeksi. Otomasi mengurangi risiko transkripsi dengan biaya pengembangan dan pemeliharaan generator. | Layak secara API, belum teruji pada akun/file ini. Perlu editor Design, izin edit serta hak menjalankan plugin development menurut workspace/seat. Batas plan untuk feature, file, collection, variable/mode, policy plugin dan sharing tetap perlu dibuktikan. |

Fakta yang diketahui tentang akun/file berasal dari sesi historis dan error Starter. Edit rights, policy development plugin, kapasitas collections/modes dan lokasi draft belum terverifikasi; dokumentasi API membuktikan adanya method, sedangkan kelayakan akun memerlukan preflight. Starter memiliki batas file/folder dan fitur team library. Plugin lokal tidak mengubah entitlement plan. [MCP rate limits](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/) · [Starter plan](https://help.figma.com/hc/en-us/articles/13838684089751-Starter-plan-overview) · [Plugin setup](https://developers.figma.com/docs/plugins/plugin-quickstart-guide/) · [Variables](https://developers.figma.com/docs/plugins/working-with-variables/) · [Component properties](https://developers.figma.com/docs/plugins/working-with-component-properties/)

**Disetujui — D-069 — Figma dan authoring manual oleh founder.**

### Rancangan plugin bersyarat

Jika kebutuhan repeatability membenarkan opsi C, ajukan implementasi **generator slice saja** di luar sumber HRIS, setelah otorisasi founder. Cakupan terpisah mencakup schema, dry run, create-only, apply selektif, repeat-run tanpa duplikasi, audit hasil dan recovery. Tanpa publikasi plugin/library, perubahan sharing, dependency pada aplikasi, atau permintaan credential.

1. **Input lokal berversi:** JSON schema dengan ID stabil, tipe/nilai primitive, alias/target, mode, text/effect styles, daftar komponen, slot dan state, ukurannya, properti, struktur Auto Layout, dan komposisi instance. Manifes target memuat fingerprint atau marker target yang ditinjau operator, versi schema dan hash spesifikasi, tanpa credential. Jalankan offline tanpa akses jaringan.
2. **Preflight:** operator memilih file draft/disposable yang dapat diedit dan secara eksplisit memilih target setelah verifikasi file. Reject target referensi/brand dan target yang tak dapat diidentifikasi dengan aman. Inventarisasi page/component/style/collection dan binding, periksa mode, alias hilang/siklus, duplicate IDs, jenis variabel dan bindability, font/fallback dan hak edit. Method metadata seperti file key bisa terbatas; pakai marker dan konfirmasi editor bila file key tidak tersedia di Plugin API. [Plugin API](https://developers.figma.com/docs/plugins/api/figma/)
3. **Dry run deterministik:** urutkan ID dan alias secara topologis. Cetak planned create/reuse/update/skip/conflict dengan fingerprint sebelum perubahan. Cocokkan workspace lokal melalui ID Figma, scope collection/page, marker generator bila didukung, dan ledger yang ditinjau. Nama saja tidak cukup. Skip hash yang cocok; benturan unmanaged atau output yang berubah sejak preview menghentikan apply terkait.
4. **Apply eksplisit:** mode create-only default pada draft. Mode update hanya untuk ID milik generator yang dipilih dan memiliki diff yang ditinjau; tanpa delete otomatis. Resolusi aset memakai anjuran reuse yang terverifikasi tanpa mengganti master. Buat primitives → aliases → styles → Auto Layout masters → sets/properties → instances. Ikat fills/strokes dengan variabel tipe cocok. Gunakan text/effect style bila properti tidak memiliki binding langsung.
5. **Verifikasi dan pemulihan:** read-back nilai, binding, jumlah, ID dan editable instances. Laporan lokal berisi versi, ID dan lokasi, create/update/reuse/skip/conflict dan error. Pada gagal parsial, hentikan dependensi hilir, catat node yang dibuat, gunakan Undo editor yang terverifikasi atau pulihkan dari snapshot. Lakukan retry setelah inventarisasi ulang dan konfirmasi diffs, tanpa menghapus node berdasarkan prefix nama.

### Vertical slice UX-02.2 yang diusulkan

| Artefak | Inventaris persis untuk slice |
|---|---|
| 12 primitive COLOR | `navy.900` `#0F1827`, `navy.800` `#253247`, `navy.950` `#080F1C`, `blue.50` `#F1F4FF`, `blue.100` `#EDF2FE`, `blue.700` `#1D4ED8`, `neutral.0` `#FFFFFF`, `neutral.100` `#F1F5F9`, `neutral.200` `#E2E8F0`, `neutral.500` `#64748B`, `neutral.600` `#475569`, `red.700` `#B91C1C`. Semuanya berawalan `primitive.`. |
| 17 alias COLOR | `ui.background`, `ui.surface`, `ui.surface.info`, `ui.primary`, `ui.action.primary.hover`, `ui.action.primary.pressed`, `ui.text.primary`, `ui.text.secondary`, `ui.text.inverse`, `ui.border`, `ui.border.control`, `ui.focus`, `ui.disabled.foreground`, `ui.disabled.background`, `semantic.danger.foreground`, `ui.action.secondary.foreground`, `ui.action.secondary.background`. Gunakan target persis di katalog. |
| Empat text styles | Inter `type.title` 24/32–600, `type.body` 16/24–400, `type.label` 14/20–600, `type.numeric` 24/32–600. Jika Inter tidak tersedia, hentikan pembuatan style dan catat keputusan fallback yang diperlukan. |
| Tiga master families | C01 Button: Primary Default/Hover/Focus/Pressed/Loading/Disabled, Secondary Default/Focus dengan tekstual label editable. C02 Text field: Empty/Filled/Focus/Error/Disabled/ReadOnly dengan Label, Value, Helper dan Error. C04 Metric Card: Data dan Loading, dengan Label dan Value. |
| Satu composition fixture Web | Grid terbatas empat metric instances dari WEB-PAR-007. Nilai sintetis termasuk nol, alternatif loading dan lebar sempit. Letakkan instance Button/Text field dalam strip validasi terpisah di frame yang sama, berlabel contoh spesifikasi sehingga tidak menyiratkan aksi atau filter Dashboard baru. |

Slice lulus saat dua koleksi dan alias terverifikasi; instance mempertahankan binding, text style, properti dan editability; state variants terorganisasi tanpa duplikasi; Auto Layout menyesuaikan lebar sempit dan label panjang; warna fokus, error dan disabled sesuai spesifikasi; nilai nol dibedakan dari loading; serta scope empat metric tetap WEB-PAR-007. Lampirkan file URL/key, page/node/style/collection/variable IDs, jumlah variant dan bukti inspeksi instance. Inspeksi visual tidak menggantikan uji browser atau teknologi bantu. Efek, tambahan master, dan contoh di halaman lain mengikuti setelah slice disetujui. Tidak ada desain ulang halaman penuh.

## Preservasi dan dependensi

Semua WEB-GAP-01–08 dan MOB-GAP-001–007 tetap OPEN. TC-ATT-018, TC-ATT-013, TC-LEV-033 dan TC-EMP-037 tetap BLOCKED. TC-MOB-003/006/007/008 tetap NOT RUN untuk kriteria penuh. UAT 13/13 dan penerimaan perangkat 7/7 mempertahankan batas historis. Sembilan rute Web, lima rute Flutter, enam surface V3, dan Welcome reference-only tidak berubah. Penerimaan paket tidak mengubah D-058–D-064, kebijakan, atau status tugas sebelumnya.

UX-02.1 DONE setelah penerimaan founder. Founder memilih editor manual dan menjadi operator (D-069). Lihat [[NEORA-NDS-FIGMA-AUTHORING-GUIDE]]. UX-02.2 tetap BLOCKED hingga metode authoring/edit rights/kemampuan verifikasi terbukti dan slice diotorisasi. UX-02 keseluruhan tetap BLOCKED. Tahap berikutnya mengharuskan penyelesaian dan penerimaan UX-02, publikasi dan integrasi terverifikasi, serta otorisasi terpisah.

## Dokumen terkait

[[TASK-UX-003]] · [[NEORA-DESIGN-SYSTEM-FOUNDATION]] · [[NEORA-DESIGN-TOKENS]] · [[NEORA-COMPONENT-CATALOG]] · [[NEORA-PLATFORM-ADAPTATION]] · [[NEORA-DESIGN-VALIDATION]] · [[DECISION-REGISTER]]

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Menggabungkan P1–P10 menjadi lima paket founder, membandingkan metode Figma, dan menetapkan slice verifikasi usulan. | orchestrator |
| 2026-12-31 | Mencatat persetujuan founder atas spesifikasi desain NDS V0.1 dan batas verifikasi. | orchestrator |
| 2026-12-31 | Menyelaraskan ketentuan aktif dengan D-070. | orchestrator |
