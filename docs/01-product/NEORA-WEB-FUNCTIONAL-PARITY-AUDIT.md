---
id: AUDIT-NEORA-WEB-001
type: product-brief
status: approved
owner: orchestrator
created: 2026-12-31
updated: 2026-12-31
tags: [neora, web, ux, parity]
---

# Audit Paritas Fungsional Web Neora

Founder menerima audit ini sebagai acuan kerja paritas fungsional untuk desain Web berikutnya. Penerimaan mencakup inventaris, pemetaan, klasifikasi bukti, dan keterbatasan yang tercatat pada [[TASK-UX-001#Penutupan founder]]. Cakupannya terbatas pada bukti audit dan persiapan desain. Verifikasi runtime menyeluruh, sertifikasi aksesibilitas, dan kesiapan produksi berada di luar penerimaan ini.

## Masalah, bukti, dan hasil yang diharapkan

**MVP FIRST — REFINEMENT LATER.** UX-01A membekukan pemahaman tentang perilaku Web sebelum desain ulang. Acuan inspeksi adalah main `6fc6eb7aa443244319430856bf68827cb7c80773`, merge PR #4. Lookup CI berdasarkan SHA dan event push mengembalikan [Actions 52904697973](https://github.com/alvinyusuf/neo-hris/actions/runs/52904697973) dengan empat job sukses. Bukti eksekusi historis tetap pada [[QA-SCENARIO-TRACEABILITY]], [[TASK-QA-001]], dan [[TASK-UAT-001]]. Audit ini menggunakan inspeksi statis dan bukti tersebut tanpa eksekusi runtime baru.

[[NEORA-WEB-FUNCTIONAL-PARITY-MATRIX]] adalah inventaris tindakan, izin dan scope, state, kontrak, serta bukti per ID. [[NEORA-WEB-REDESIGN-CONSTRAINTS]] mencatat batas desain dan area yang perlu diverifikasi pada tahap berikutnya.

## Pengguna dan alur prioritas

| Prioritas | Pengguna | Alur yang dipertahankan |
|---|---|---|
| 1 | HR Admin | Buka Dashboard dan baca empat indikator tenant yang menggambarkan hasil alur demo. Periksa kondisi tanpa data dan akses yang ditolak. |
| 2 | HR Admin | Cari atau buat karyawan, buka detail, lengkapi data yang diperlukan dan buat akun Employee. Pisahkan data karyawan, status pekerjaan, dan status akun. |
| 3 | Manager dan HR Admin pada fallback yang sah | Temukan pengajuan yang bisa diputuskan, kirim keputusan yang diotorisasi, dan pertahankan konsekuensi saldo. Employee memeriksa riwayat dan saldo sendiri. |
| 4 | Empat peran MVP | Login, ganti kata sandi saat diwajibkan, pulihkan sesi, ikuti menu sesuai izin, dan logout. Kehadiran dan Pengaturan turut diaudit sebagai dependensi MVP yang sudah ada. |

## Inventaris rute dan modul

Verifikasi pohon `apps/web/app` pada SHA audit menemukan sembilan `page.tsx`. Direktori route group `(app)` menerapkan shell tanpa segmen URL, dan layout, loading serta error bukan halaman mandiri.

| URL | File di `apps/web/app/` | Peran dalam alur |
|---|---|---|
| `/` | `page.tsx` | Redirect ke login |
| `/login` | `login/page.tsx` | Masuk dengan kode perusahaan, email, dan password |
| `/change-password` | `(app)/change-password/page.tsx` | Ganti password dan lanjut ke daftar karyawan |
| `/dashboard` | `(app)/dashboard/page.tsx` | Empat ringkasan untuk pemegang izin dashboard tenant |
| `/employees` | `(app)/employees/page.tsx` | Daftar, filter, cursor, dan form buat karyawan |
| `/employees/[id]` | `(app)/employees/[id]/page.tsx` | Detail, edit, kontak darurat, dan provisioning sesuai izin |
| `/attendance` | `(app)/attendance/page.tsx` | Event dan ringkasan harian dengan permintaan terpisah |
| `/leave` | `(app)/leave/page.tsx` | Jenis cuti, saldo, pengajuan, daftar, dan tindakan |
| `/settings` | `(app)/settings/page.tsx` | Pengaturan perusahaan, lokasi kerja dan kebijakan, serta hari libur sesuai izin |

[[HRIS-MVP-demo#5. Halaman]] mencantumkan Organisasi. Web menyediakan pilihan atasan dan lokasi kerja pada edit Karyawan serta pengelolaan lokasi di Pengaturan. Halaman Organisasi dan pengelolaan/reset akun admin tersendiri belum diimplementasikan. Rincian pengajuan cuti tampil di daftar. Pengambilan GPS berlangsung pada alur Mobile. Pengajuan cuti Web adalah bagian dari baseline yang diaudit, sementara alur demo menentukan pengajuan serta pemeriksaan status dan saldo melalui Mobile dan persetujuan Manager melalui Web.

## Batas MVP dan otoritas

[[HRIS-MVP-demo]], [[HRIS-basic-knowledge]], [[DECISION-REGISTER]], BRD/SRS, [[PERMISSION-MATRIX]], [[API-CONTRACT]] dan OpenAPI mengatur kebutuhan dan kontrak. App Router, shell, klien `apps/web/lib/api.ts`, controller/guard dan service membuktikan implementasi statis. Izin menu dan tombol merupakan affordance. Cakupan tenant dan objek ditentukan backend. D-059 sampai D-064, Controlled Demo RC, persyaratan produksi, dan disposisi QA tetap berlaku.

## Ukuran keberhasilan dan dependensi

Setiap rute dan tindakan material dapat ditelusuri ke source, API, rule, dan bukti dengan ID stabil. Referensi `PASS` mewarisi batas skenario. Source saja tidak membuktikan variasi browser, semua peran, interaksi keyboard, atau kepatuhan WCAG 2.2 AA. Verifikasi runtime berikutnya membutuhkan cakupan dan otorisasi tersendiri.

## Daftar selisih dan keputusan terbuka

WEB-GAP-01 sampai WEB-GAP-08 seluruhnya berstatus **OPEN**. Uraian bukti dan klasifikasi berikut tetap berlaku. D-058 tetap menjadi acuan scope daftar dan detail Manager. Perubahan kebijakan atau remediasi memerlukan otorisasi terpisah.

| ID | Sumber dan klasifikasi | Dampak dan tindak lanjut |
|---|---|---|
| WEB-GAP-01 | `API-CONTRACT.md:64–66` dan `openapi.yaml:807–821` meringkas izin referensi lokasi. `API-CONTRACT.md:101` dan `PERMISSION-MATRIX.md:105,152` mencakup akses ESS untuk lokasi yang ditetapkan. `work-location.controller.ts` dan service menegakkan scope tersebut. Kekurangan metadata endpoint. | Jangan gunakan ringkasan sebagai satu-satunya sumber permission. Penyelarasan dokumentasi dapat diusulkan terpisah, tanpa memperluas akses daftar atau detail. |
| WEB-GAP-02 | `API-CONTRACT.md:71–74` dan `PERMISSION-MATRIX.md:39–41` memakai label kehadiran generik. Shell dan kode otorisasi menggunakan `attendance_event:read:self` / `attendance_event:read:tenant`. Daftar tenant dengan proyeksi identitas memerlukan izin tambahan `employee:manage`. TC-ATT-021 hanya mencakup proyeksi yang diotorisasi. | Pertahankan scope self/tenant dan gating proyeksi. BA/SA dapat mengusulkan penyelarasan nama di dokumentasi setelah audit. |
| WEB-GAP-03 | `API-CONTRACT.md:82–84` mencantumkan label keputusan/pembatalan umum. `PERMISSION-MATRIX.md:74–78,148–150` dan `lev.controller.ts` membedakan team, fallback, pemilik, dan pembatalan APPROVED. Kondisi tombol PENDING di `leave/page.tsx` lebih umum dari otorisasi target di backend. | Pisahkan kelemahan affordance dan otoritas API. Redesign dapat mengevaluasi pesan atau affordance dari fakta izin yang tersedia. Perubahan aktor, scope, alasan, dan transisi membutuhkan keputusan terpisah. |
| WEB-GAP-04 | D-031 dibaca dengan amendemen D-058. `PERMISSION-MATRIX.md:106,118,135` dan `emp.service.ts` menjaga daftar Manager hanya untuk diri sendiri dan detail read-only untuk bawahan langsung. Ini perbedaan scope per tindakan, bukan hak daftar bawahan. | Pertahankan batas ini saat menyusun ulang navigasi. Kehadiran sebuah ID pada tautan atau filter tidak mengubah scope. Tinjauan kebutuhan terpisah diperlukan untuk daftar bawahan. |
| WEB-GAP-05 | `SRS-ATTENDANCE.md:137,195–196` dan `BRD-ATTENDANCE.md:138–139` menyisakan OQ-ATT-03/04. TC-ATT-018 dan TC-ATT-013 tetap BLOCKED. | Founder dapat memilih batas inklusif atau eksklusif, kebijakan simpan event berulang, dan penerimaan OUT tanpa IN. Pilihan memengaruhi validasi, rekap dan pesan, di luar audit ini. Pertahankan perilaku baseline dan jangan membakukan edge case dalam desain. |
| WEB-GAP-06 | `HRIS-MVP-demo.md` §3 dan §5 memuat cakupan yang lebih luas dari halaman Web yang ditemukan, termasuk permukaan Organisasi dan reset akun admin. | Tandai permukaan yang belum tersedia. Jika diminta pada fase berikutnya, founder menentukan apakah perlu increment fungsional terpisah sebelum desain atau implementasi. |
| WEB-GAP-07 | `(app)/layout.tsx:10–14` menyaring Cuti melalui izin baca own dan Pengaturan melalui izin kelola perusahaan. Grant backend CA/HR mencakup kewenangan terkait tenant/fallback/pembatalan dan libur yang lebih luas daripada gate menu. Ini selisih keterjangkauan yang teramati di kode. | Verifikasi akses langsung dan alur tiap peran saat diotorisasi. Jika navigasi perlu diperluas, founder meninjau perubahan affordance yang mempertahankan izin backend. |
| WEB-GAP-08 | TC-LEV-033 tetap BLOCKED pada tanggal efektif pembatalan APPROVED (OQ-LEV-02), dan TC-EMP-037 pada kebijakan konflik edit (OQ-EMP-07). D-024 sudah menetapkan jumlah, exactly-once, dan audit pembatalan. | Founder menilai aturan tanggal yang diusulkan dan memilih detect-and-reject atau last-write-wins untuk edit. Hindari waktu efektif atau jaminan concurrency baru di desain tanpa keputusan. |

## Rekomendasi untuk tahap terpisah

Pada UX-02, turunkan pola status, validasi, fokus, tabel, dan formulir dari ID matriks dan arah NDS yang disetujui. Ukur kontras pada penggunaan aktual. Pada UX-03, gunakan alur prioritas untuk rancangan navigasi Web dan prototipe state tanpa mengubah otorisasi atau menutup gap kebijakan secara implisit. UX-01B, UX-02, UX-03, dan implementasi memerlukan otorisasi tersendiri.

## Dokumen terkait

[[TASK-UX-001]] · [[NEORA-UX-PARITY-PLAN]] · [[NEORA-PRODUCT-IDENTITY]] · [[NEORA-COLOR-PALETTE]] · [[NEORA-DESIGN-REFERENCE]] · [[FRONTEND-ARCHITECTURE]] · [[AUTHENTICATION-ARCHITECTURE]] · [[SRS-EMPLOYEE]] · [[SRS-LEAVE]] · [[SRS-ATTENDANCE]]

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Mendokumentasikan inventaris rute, prioritas, selisih, dan batas bukti UX-01A. | orchestrator |
| 2026-12-31 | Mencatat penerimaan founder atas baseline audit dengan seluruh delapan selisih tetap OPEN. | orchestrator |
