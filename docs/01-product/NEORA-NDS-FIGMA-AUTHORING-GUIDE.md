---
id: NDS-FIGMA-AUTHORING-001
type: implementation-plan
status: superseded
owner: orchestrator
created: 2026-12-31
updated: 2026-12-31
tags: [neora, nds, figma, ux]
---

# Panduan Founder — Preflight dan Slice Manual Figma

> **Riwayat.** D-070 menggantikan seluruh instruksi, gate, dan pekerjaan Figma di bawah ini. Bagian ini dipertahankan sebagai bukti historis. Penggantinya adalah [[NEORA-DESIGN-SYSTEM-FOUNDATION]] dan [[NEORA-DESIGN-VALIDATION]].

## 1. Scope dan pelaksanaan

Founder adalah operator editor manual sesuai D-069. Panduan ini merekam slice yang disetujui dan menandai detail konstruksi tambahan sebagai **USULAN**. Founder meninjau parameter tambahan, menyerahkan hasil preflight, dan memberi otorisasi authoring terpisah sebelum slice dibuat. Belum ada artefak yang ditulis atau diverifikasi.

## 2. Preflight di editor

Buka Figma Design Desktop atau Web. Cari library NDS yang cocok sebelum mengusulkan draf privat. Pilih target yang dapat diedit, terpisah dari Android ESS V3, file referensi, dan brand master. Catat URL dan key aktual, workspace, peran operator dan izin edit setelah tersedia. Jangan menaikkan sharing, publish atau menimpa node. Bila suatu kemampuan tidak bisa dibuktikan dengan artefak yang ada, catat NOT VERIFIED dan gunakan probe disposable hanya setelah otorisasi.

| ID | Persyaratan | Bukti yang diharapkan | Bukti aktual | Status | Blocking |
|---|---|---|---|---|---|
| PF-01 | Discovery library dan identifikasi target aman | Inventaris page/collection/components dan bukti target terpisah dari V3/master | Belum diserahkan | NOT VERIFIED | Ya |
| PF-02 | File Design editable dan workspace jelas | URL, key jika tersedia, workspace dan akses edit founder | Belum diserahkan | NOT VERIFIED | Ya |
| PF-03 | Sembilan halaman layak pada plan/file | Daftar page, kapasitas dan opsi reuse yang tersedia | Belum diserahkan | NOT VERIFIED | Ya |
| PF-04 | Local COLOR variables serta dua koleksi | Panel variabel, kemampuan edit dan satu mode per koleksi | Belum diserahkan | NOT VERIFIED | Ya |
| PF-05 | Kapasitas slice | Bukti ruang untuk 12 primitive dan 17 alias atau reuse kompatibel | Belum diserahkan | NOT VERIFIED | Ya |
| PF-06 | Alias lintas koleksi dan binding fill/stroke dapat diperiksa | Screenshot alias yang menunjukkan target dan inspector binding | Belum diserahkan | NOT VERIFIED | Ya |
| PF-07 | Inter 400/600 serta text styles | Font picker dan text style panel yang relevan | Belum diserahkan | NOT VERIFIED | Ya |
| PF-08 | Component set, variants dan text properties | Panel set dengan pemilihan variant dan editable text property | Belum diserahkan | NOT VERIFIED | Ya |
| PF-09 | Auto Layout dan instance editable | Inspector layout, hug/fill, dan perubahan override pada instance terhubung | Belum diserahkan | NOT VERIFIED | Ya |
| PF-10 | Verifikasi independen layak | Rencana akses baca yang diotorisasi atau paket bukti lengkap | Belum diserahkan | NOT VERIFIED | Ya |

Catat tanggal dan bukti per ID. Sertakan URL file/key dan link seleksi yang menunjukkan `node-id` bila dapat disalin untuk page, frame, component set, variant, atau instance. Screenshot memperlihatkan nama, nilai, target alias, properti, Auto Layout, perubahan lebar, dan editability. Jika ID internal collection, variable, style, atau node tidak terlihat, catat **NOT AVAILABLE IN EDITOR** dan gunakan nama/koleksi plus screenshot. Lengkapi ID melalui inspeksi MCP atau Plugin API read-only yang diotorisasi jika tersedia. Screenshot tidak mengungkap seluruh ID internal. Outcome MCP terakhir tetap limit Starter dan tidak diuji ulang.

## 3. Urutan authoring setelah gate dibuka

Page yang disetujui: `00 Cover & Documentation`, `01 Brand Assets`, `02 Foundations`, `03 Shared Components`, `04 Web Components`, `05 Mobile Components`, `06 Patterns & States`, `07 Accessibility`, `08 Playground`. Slice memakai 02, 03 dan 08. Reuse elemen yang cocok setelah mengecek nama, tipe, binding dan versi. Berhenti saat benturan unmanaged memerlukan overwrite.

### 3.1. Dua koleksi

Di Local variables buat atau reuse **NDS Primitives / Value**, lalu **NDS Semantics / Light**, masing-masing satu mode. Buat primitive COLOR terlebih dahulu. Nama editor memakai slash dan deskripsi menyimpan ID dot-path.

| ID kanonis | Nama Figma | Value |
|---|---|---|
| `primitive.navy.900` | `primitive/navy/900` | `#0F1827` |
| `primitive.navy.800` | `primitive/navy/800` | `#253247` |
| `primitive.navy.950` | `primitive/navy/950` | `#080F1C` |
| `primitive.blue.50` | `primitive/blue/50` | `#F1F4FF` |
| `primitive.blue.100` | `primitive/blue/100` | `#EDF2FE` |
| `primitive.blue.700` | `primitive/blue/700` | `#1D4ED8` |
| `primitive.neutral.0` | `primitive/neutral/0` | `#FFFFFF` |
| `primitive.neutral.100` | `primitive/neutral/100` | `#F1F5F9` |
| `primitive.neutral.200` | `primitive/neutral/200` | `#E2E8F0` |
| `primitive.neutral.500` | `primitive/neutral/500` | `#64748B` |
| `primitive.neutral.600` | `primitive/neutral/600` | `#475569` |
| `primitive.red.700` | `primitive/red/700` | `#B91C1C` |

Buat 17 alias COLOR di Semantics. Pada field nilai pilih Create alias dan pilih primitive COLOR dari koleksi Primitives. Pertahankan referensi variabel.

| ID kanonis | Nama Figma | Target di Primitives |
|---|---|---|
| `ui.background` | `ui/background` | `primitive/blue/50` |
| `ui.surface` | `ui/surface` | `primitive/neutral/0` |
| `ui.surface.info` | `ui/surface/info` | `primitive/blue/100` |
| `ui.primary` | `ui/primary` | `primitive/navy/900` |
| `ui.action.primary.hover` | `ui/action/primary/hover` | `primitive/navy/800` |
| `ui.action.primary.pressed` | `ui/action/primary/pressed` | `primitive/navy/950` |
| `ui.text.primary` | `ui/text/primary` | `primitive/navy/900` |
| `ui.text.secondary` | `ui/text/secondary` | `primitive/neutral/600` |
| `ui.text.inverse` | `ui/text/inverse` | `primitive/neutral/0` |
| `ui.border` | `ui/border` | `primitive/neutral/200` |
| `ui.border.control` | `ui/border/control` | `primitive/neutral/500` |
| `ui.focus` | `ui/focus` | `primitive/blue/700` |
| `ui.disabled.foreground` | `ui/disabled/foreground` | `primitive/neutral/600` |
| `ui.disabled.background` | `ui/disabled/background` | `primitive/neutral/100` |
| `semantic.danger.foreground` | `semantic/danger/foreground` | `primitive/red/700` |
| `ui.action.secondary.foreground` | `ui/action/secondary/foreground` | `primitive/navy/900` |
| `ui.action.secondary.background` | `ui/action/secondary/background` | `primitive/neutral/0` |

[Figma — Variabel, koleksi, dan alias](https://help.figma.com/hc/en-us/articles/15145852043927-Create-and-manage-variables-and-collections)

### 3.2. Empat Inter text styles

| ID | Figma | Family | Size / line height | Weight |
|---|---|---|---|---:|
| `type.title` | `type/title` | Inter | 24/32 | 600 |
| `type.body` | `type/body` | Inter | 16/24 | 400 |
| `type.label` | `type/label` | Inter | 14/20 | 600 |
| `type.numeric` | `type/numeric` | Inter | 24/32 | 600 |

Pakai tracking default dan angka tabular jika tersedia. Bila Inter atau bobot yang dibutuhkan tidak tersedia, hentikan authoring style dan catat bukti. Rencana fallback aplikasi tidak digunakan sebagai substitusi di slice.

### 3.3. NDS-C01 / Button

Struktur `Button → Control → Label + indikator Loading`, dengan ring luar pada Focus. Control Auto Layout horizontal center, hug ukuran, tinggi minimum 44 untuk Web, radius 8, padding dalam rentang 12–16 dan label `type/label`. Expose text property `Label`. **USULAN:** padding horizontal 16, vertikal 12, gap 8, min width 44, spinner 16, ring dipisahkan dari kontrol dengan gap warna `ui/surface`. Gabungkan delapan kombinasi `Variant` dan `State` berikut.

| Variant | State | Binding fill dan label |
|---|---|---|
| Primary | Default | `ui/primary` dan `ui/text/inverse` |
| Primary | Hover | `ui/action/primary/hover` dan `ui/text/inverse` |
| Primary | Focus | Default dengan ring `ui/focus` 2 dan gap 2 |
| Primary | Pressed | `ui/action/primary/pressed` dan `ui/text/inverse` |
| Primary | Loading | Default dengan label proses dan indikator terang |
| Primary | Disabled | `ui/disabled/background` dan `ui/disabled/foreground` |
| Secondary | Default | `ui/action/secondary/background`, `ui/action/secondary/foreground`, stroke 1 `ui/border/control` |
| Secondary | Focus | Secondary Default dengan ring `ui/focus` 2 dan gap 2 |

### 3.4. NDS-C02 / Text Field

Struktur `Field → Label → Control (Value) → Helper → Error`. Auto Layout vertikal. Tinggi kontrol minimum 44 Web, padding 12, gap 4–8, radius 8. Label persisten dengan `type/label`, Value dengan `type/body`. Expose teks `Label`, `Value`, `Helper`, dan `Error`. Atur fill width dan konten wrap. **USULAN:** gap 4, helper/error memakai `type/body`, uji lebar 280 lalu 200, helper “Hanya baca” untuk contoh ReadOnly. Satu set properti `State`.

| State | Isi dan binding |
|---|---|
| Empty | Label tetap, Value kosong, `ui/surface`, `ui/border/control`, helper `ui/text/secondary`. |
| Filled | Empty dengan Value `ui/text/primary`. |
| Focus | Isi dan border tetap, ring `ui/focus` 2 dan gap 2 dari surface. |
| Error | Stroke dan teks Error `semantic/danger/foreground`. Pesan tertulis mengidentifikasi masalah. |
| Disabled | `ui/disabled/background` dan `ui/disabled/foreground`, fokus tidak ditampilkan. |
| ReadOnly | Value terbaca pada `ui/surface` dan `ui/text/primary` dengan informasi hanya baca. |

Uji label dan helper panjang serta resizing. Jangan menyisipkan field baru, toggle password atau validasi aplikasi. [Figma — Component variants](https://help.figma.com/hc/en-us/articles/360056440594-Create-and-use-variants)

### 3.5. NDS-C04 / Metric Card

Struktur Auto Layout vertikal `Metric Card → Label → Value atau indikator Loading`. Padding 16–24, radius 12, `ui/surface`, stroke dekoratif 1 `ui/border`. Label `type/label` dan `ui/text/secondary`; Value `type/numeric` dan `ui/text/primary`. Expose `Label` dan `Value`. Buat `State=Data|Loading`. Data menampilkan nol sah. Loading menunjukkan data belum tersedia. **USULAN:** padding 16, gap 8, label wrap, hug height, fill width pada instance dan blok Loading `ui/surface/info` dengan teks “Memuat”.

### 3.6. Satu fixture terbatas WEB-PAR-007

Pada Playground buat frame `WEB-PAR-007 / Metric fixture`. Tempatkan empat instance editable: **Jumlah karyawan (12)**, **Hadir hari ini (9)**, **Terlambat hari ini (0)** dan **Pengajuan cuti menunggu (2)**. Semua angka sintetis. Ambil bukti state normal/nol, ubah satu instance ke Loading dan uji lebar sempit pada fixture yang sama. **USULAN:** gap 16 dan lebar 960/320 dengan wrap menjadi satu kolom. Buat strip terpisah berlabel `Validasi komponen — bukan aksi Dashboard` untuk satu instance Button dan satu Text Field, termasuk fokus/error, disabled/read-only dan label panjang. Tidak ada filter, aksi, atau metric baru.

## 4. Checklist penerimaan dan stop conditions

| ID | Bukti yang diperlukan | Aktual | Status |
|---|---|---|---|
| VS-01 | Dua koleksi, 12 COLOR primitives dan 17 alias tepat serta target terbaca | Belum ada artefak | NOT VERIFIED |
| VS-02 | Empat Inter styles dengan nilai dan penerapan pada master | Belum ada artefak | NOT VERIFIED |
| VS-03 | 3 keluarga masters editable, 8 Button variants, 6 Field states, 2 Metric Card states | Belum ada artefak | NOT VERIFIED |
| VS-04 | Variable dan style bindings, text properties serta override instance, focus/error dan disabled/read-only | Belum ada artefak | NOT VERIFIED |
| VS-05 | Auto Layout, wrap label panjang, resizing pada ukuran lebar/sempit | Belum ada artefak | NOT VERIFIED |
| VS-06 | Empat metric sesuai WEB-PAR-007, nilai 0 versus Loading, strip terpisah | Belum ada artefak | NOT VERIFIED |
| VS-07 | Bukti non-destructive dan node unmanaged tidak diduplikasi, master/V3 tidak diubah | Belum ada artefak | NOT VERIFIED |
| VS-08 | URL, node/collection/style IDs jika tersedia, bukti visual dan review independen | Belum ada artefak | NOT VERIFIED |

Berhenti jika target/izin tidak pasti, plan tidak mendukung alias atau kapasitas, Inter tidak tersedia, binding tidak dapat diperiksa, atau konflik node membutuhkan overwrite. Catat FAIL atau NOT VERIFIED dengan bukti. Jangan membuat alias raw atau memperluas slice untuk mengatasi hambatan. Authoring library penuh menunggu review slice dan otorisasi terpisah. Inspeksi Figma belum membuktikan runtime atau konformansi aksesibilitas.

## Dokumen terkait

[[TASK-UX-003]] · [[DECISION-REGISTER]] · [[NEORA-NDS-FOUNDER-REVIEW]] · [[NEORA-DESIGN-TOKENS]] · [[NEORA-COMPONENT-CATALOG]] · [[NEORA-DESIGN-VALIDATION]] · [[NEORA-WEB-FUNCTIONAL-PARITY-MATRIX]]

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Menyiapkan preflight dan panduan manual slice dengan seluruh kriteria belum terverifikasi. | orchestrator |
| 2026-12-31 | Menyelaraskan ketentuan aktif dengan D-070. | orchestrator |
