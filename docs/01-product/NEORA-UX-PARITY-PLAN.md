---
id: PLAN-UX-001
type: implementation-plan
status: proposed
owner: BA
created: 2026-12-31
updated: 2027-01-02
tags: [hris, ux, parity]
---

# Rencana Audit Paritas UX-01 dan Fondasi UX-02

## 1. Tujuan

Siapkan audit paritas fungsional terhadap MVP demo yang telah diterima. Urutan Web sebelum Mobile ESS dan arah Neora Design System (NDS) disetujui dalam D-062. UX-02 menggunakan hasil UX-01 yang ditinjau founder sebagai dasar pemilihan pola desain. UX-01A dan UX-01B telah diterima. D-070 mengotorisasi increment implementasi Web pertama dalam UX-02.

## 2. Sumber kebutuhan dan desain

Gunakan [[HRIS-MVP-demo]] dan keputusan founder pada [[DECISION-REGISTER]] sebagai pengendali ruang lingkup. Gunakan [[PERMISSION-MATRIX]], [[API-CONTRACT]] dan OpenAPI untuk menelusuri akses dan kontrak. Gunakan [[NEORA-DESIGN-REFERENCE]] untuk inventaris referensi desain dan status buktinya, serta [[QA-SCENARIO-TRACEABILITY]] untuk disposisi skenario.

## 3. Cakupan dan pengecualian

Web memprioritaskan Dashboard, Karyawan dan provisioning akun, persetujuan cuti, navigasi empat peran MVP (Company Admin, HR Admin, Manager, Employee), serta umpan balik dan pemulihan. Kehadiran Web menjadi titik verifikasi alur demo terpadu. Mobile ESS memprioritaskan Welcome, Login, penggantian password wajib, presensi dan riwayat, pengajuan dan riwayat cuti serta pembatalan, lalu profil dan logout.

Usulan desain mobile mengikuti preferensi founder: ikon merek yang sudah ada untuk Welcome, formulir Login dan ganti password dalam jangkauan ibu jari, jarak vertikal yang lebih rapat, serta kompatibilitas papan ketik dan safe area. Semua alur mempertahankan paritas fungsional.

Di luar lingkup: implementasi aplikasi, dark mode, Payroll, HR Administration, integrasi aset platform, perluasan hak akses, dan perubahan aturan bisnis.

## 4. Dependensi

- Bukti kode menggunakan baseline `0acb38e8627b2d75a4e292a967d03c31ff457207`.
- UX-01 membutuhkan otorisasi founder dan bukti referensi yang memadai untuk membandingkan layar. Ekspor kerja telah diterima. Gunakan ekspor kanonis sebagai bukti visual statis dan uji keadaan aktual dalam aplikasi.
- UX-02 menggunakan hasil UX-01 yang diterima, master kerja dan [[NEORA-COLOR-PALETTE|palet kerja V0.2]], dan token serta tipografi yang disetujui melalui D-065–D-067. Uji penerapan aktual dengan target WCAG 2.2 AA (D-063).

## 5. Berkas atau modul yang diperkirakan berubah

Matriks audit UX-01 telah diterima. Fondasi UX-02 menggunakan spesifikasi yang disetujui dan implementasi Web-first. Rute, widget, controller, provider, dan endpoint pada peta di bawah adalah lokasi inspeksi baca-saja.

## 6. Rincian pekerjaan

| Langkah | Penanggung jawab | Keluaran | Dependensi |
|---|---|---|---|
| UX-01A – Web | UI/UX Designer dan BA | Audit per layar dan per peran terhadap kontrak, desain, serta bukti QA. Catat selisih nyata dan risiko perubahan perilaku. | Baseline dan otorisasi UX-01 |
| UX-01B – Mobile ESS | UI/UX Designer dan BA | Audit referensi Android ESS V3, alur dan pemulihan, papan ketik, safe area, serta keterjangkauan kontrol. | Audit Web ditinjau dan akses referensi |
| Gate UX-01 | Founder dan reviewer | Tinjau temuan, terima daftar cakupan, dan putuskan atau tangguhkan pertanyaan lintas kontrak. | UX-01A dan UX-01B |
| UX-02 — fondasi | FE, QA dan reviewer | Token, Inter, Button, Text Field, Metric Card dan playground Web. Adaptasi ESS mengikuti urutan Web-first. | D-070: verifikasi UI yang berjalan, regresi paritas, review independen dan penerimaan founder. |

Status UX-02 **DONE** berdasarkan D-071 dan terintegrasi melalui PR #7. [[TASK-UX-004|Full Web Experience Redesign]] **DONE** setelah verifikasi akhir dan persetujuan baseline visual melalui D-072. Redesign Android ESS menunggu integrasi Web dan otorisasi founder tersendiri.

Final QA & Accessibility Acceptance mengikuti implementasi halaman aplikasi yang didesain ulang. QA memiliki verifikasi manual NDS-V03 (**NOT RUN**) dan bukti terhadap [[NEORA-DESIGN-VALIDATION#Final QA & Accessibility Acceptance]]. Target WCAG 2.2 AA tetap berlaku.

### Peta awal UX-01

**Teramati** berarti jalur atau penanganan keadaan ditemukan dalam kode atau bukti yang dirujuk. **Usulan** berarti perubahan desain untuk ditinjau. **Belum terverifikasi** berarti ketercocokan desain, perilaku, atau kontrak masih perlu dipastikan. **Di luar lingkup** berarti pekerjaan mengikuti persetujuan terpisah. Referensi QA di tabel mewarisi status sumbernya.

| Layar | Rute atau widget | Controller atau provider | API | Izin atau cakupan | Keadaan interaksi | Bukti QA yang ada |
|---|---|---|---|---|---|---|
| Web Dashboard | `/dashboard`, `DashboardIndicators` | State halaman, `usePrincipal`, `apiFetch` | GET `/dashboard/summary` | `dashboard:read:tenant` | Teramati: memuat, ringkasan, kesalahan. Audit hanya menilai paritas visual dan pemulihan untuk keadaan nol data dan akses terlarang. | TC-WEB-005 PASS, termasuk bukti Chromium untuk empat indikator, nilai nol, dan regresi otorisasi. |
| Web Karyawan dan provisioning | `/employees`, `/employees/[id]` | `EmployeesPage`, `EmployeeDetailPage`, `usePrincipal` | GET/POST `/employees`, GET/PATCH `/employees/{id}`, POST `/employees/{id}/account` | Kelola dalam tenant via `employee:manage`. D-058: daftar Manager hanya data sendiri, detail bawahan langsung via `employee:read:team`. `user:provision` untuk akun Employee saja. | Teramati: pencarian, filter, pagination, form, memuat dan kesalahan. Audit umpan balik provisioning, validasi, konflik dan izin. | TC-WEB-001 dan TC-SYS-042 PASS. TC-WEB-EMP-018/019 NOT RUN. |
| Web persetujuan cuti | `/leave` | `LeavePage`, `usePrincipal`, `apiFetch` | GET `/leave/types`, `/leave/balances`, `/leave/requests`; POST `/leave/requests/{id}/approve` atau `reject` | Baca berdasarkan own/team/tenant, putuskan menurut scope Manager atau HR fallback. Pemetaan literal izin belum terverifikasi. | Teramati: daftar dan tindakan keputusan. Audit daftar kosong, aksi tertunda, umpan balik, keputusan basi dan penolakan akses. | TC-WEB-004 dan TC-LEV-007/011/015 PASS |
| Web navigasi dan pemulihan | `AppShellLayout`, `/login`, `/change-password` | `usePrincipal`, `bootstrapSession`, `logout` | POST `/auth/login`, `/auth/refresh`, `/auth/change-password`, `/auth/logout`, GET `/auth/me` | Menu dari permission principal untuk empat peran. Otorisasi dan isolasi tenant tetap ditegakkan backend. | Teramati: memuat, redirect login, ganti password wajib, gagal pemulihan dan percobaan ulang, keluaran logout. Audit navigasi aktif dan akses URL langsung per peran. | TC-WEB-006 dan TC-WEB-EMP-001 PASS. TC-WEB-002 NOT RUN. |
| Web kehadiran | `/attendance` | `AttendancePage`, `usePrincipal`, `apiFetch` | GET `/attendance/events`, `/attendance/days` | Cakupan self/tenant. Proyeksi identitas memerlukan baca tenant dan `employee:manage`. Pemetaan literal izin belum terverifikasi. | Teramati: tabel event dan harian. Audit data kosong, pemuatan dan pemulihan. | TC-WEB-003 dan TC-ATT-021 PASS |
| Mobile Welcome | Tidak ada rute atau widget Welcome pada router baseline | Titik integrasi usulan: `appRouterProvider` | Tidak ada API khusus untuk layar usulan | Usulan layar sambutan untuk pengguna tanpa sesi, bergantung pada audit alur redirect dan persetujuan | Usulan: ikon asli founder dan aksi menuju Login. Master ikon telah diterima. Posisi, transisi, dan penerapan pada layar belum terverifikasi. | Belum ada bukti QA khusus Welcome |
| Mobile Login | `/login`, `LoginPage` | `authControllerProvider`, `AuthApi`, `appRouterProvider` | POST `/auth/login`, `/auth/refresh`, GET `/auth/me` | Perusahaan, email dan password. Pemulihan mensyaratkan sesi yang memenuhi kontrak. | Teramati: validasi, login, kegagalan dan pemulihan sesi. Usulan: posisi nyaman untuk ibu jari dan perilaku papan ketik. | TC-MOB-001 mencakup login fisik. TC-AUTH-002/003 PASS. |
| Mobile ganti password wajib | `/change-password`, `ChangePasswordPage` | `authControllerProvider`, `AuthApi`, `appRouterProvider` | POST `/auth/change-password`, GET `/auth/me` untuk principal setelah perubahan | Sesi terautentikasi dengan password wajib tetap dibatasi oleh guard. | Teramati: validasi, kirim, kesalahan, dan redirect setelah berhasil. Usulan: jangkauan ibu jari dan safe area. | TC-MOB-001 mencakup perubahan wajib. TC-AUTH-019 PASS. |
| Mobile presensi dan riwayat | `/home`, `HomePage` | State widget, geolokasi, `apiClientProvider`, `authControllerProvider` | POST `/attendance/clock-in`, `/attendance/clock-out`; GET `/attendance/events` | Clock serta riwayat sendiri. Pemetaan literal izin belum terverifikasi. | Teramati: GPS, tunggu, hasil kirim dan riwayat. Audit izin lokasi, layanan lokasi, akurasi, geofence, retry, zona waktu dan idempotensi. Kasus radius persis dan urutan clock-out tetap mengikuti disposisi QA. | TC-MOB-001/002 dan TC-ATT-002/003/005/020 PASS. TC-MOB-003/006/008 NOT RUN. |
| Mobile cuti dan pembatalan | `/leave`, `LeavePage` | State widget, `apiClientProvider` | GET `/leave/types`, `/leave/balances`, `/leave/requests`; POST `/leave/requests`, `/leave/requests/{id}/cancel` | Izin Employee untuk mengajukan, membaca milik sendiri dan membatalkan PENDING miliknya. | Teramati: input tanggal, pengiriman, saldo, riwayat, aksi pembatalan dan pesan. Audit kegagalan, keadaan kosong, refresh status/saldo dan umpan balik pembatalan. | TC-MOB-004/005 PASS. TC-LEV-005/010 NOT RUN untuk kriteria lengkap. |
| Mobile profil dan logout | `/profile`, `ProfilePage` | State widget, `authControllerProvider`, `apiClientProvider`, `AuthApi` | GET `/employees/{id}`, `/employees/{id}/emergency-contacts`, `/work-locations/{id}`; POST `/auth/logout` | Detail diri dan kontak sendiri. Akses detail lokasi yang ditugaskan belum terverifikasi lintas kontrak. Logout terautentikasi. | Teramati: detail, pesan kesalahan, logout dan redirect. Audit data profil parsial, kegagalan jaringan dan pemulihan autentikasi. | [[TASK-QA-001#Final physical Android acceptance]] mencatat logout. TC-AUTH-017 PASS. TC-MOB-007 tetap NOT RUN. |

## 7. Kriteria penerimaan

- UX-01 melengkapi hubungan layar hingga bukti QA bagi setiap alur prioritas, menetapkan sumber bagi tiap temuan, dan merekam keadaan yang belum terverifikasi serta batas audit.
- UX-01 mencatat dampak tiap selisih terhadap kontrak, hak akses, dan alur demo. Tahan keputusan desain untuk alur yang bergantung pada konflik kebijakan.
- UX-02 menerapkan pola yang disetujui secara bertahap sesuai [[TASK-UX-003]] dan [[NEORA-DESIGN-VALIDATION]].
- Tinjauan founder memakai UI yang dirender. Hubungkan penerapan dengan baris UX-01 dan bukti yang relevan.

## 8. Rencana verifikasi

Gunakan kembali [[QA-SCENARIO-TRACEABILITY]], [[TASK-QA-001]], dan [[TASK-UAT-001]]. Bandingkan rancangan dengan hasil QA yang sudah ada dan dokumentasikan bagian yang belum memiliki bukti. Jangan jalankan ulang QA yang selesai dalam pekerjaan persiapan ini. Saat audit diotorisasi, catat bukti layar atau interaksi memakai data sintetis dan identitas build yang jelas. Pertahankan status QA, penerimaan Controlled Demo RC dan prasyarat produksi.

## 9. Risiko dan pengembalian

Jika desain menyiratkan perubahan perilaku, hentikan pemetaan usulan yang terdampak dan ajukan selisih ke founder melalui BA/SA. Batas yang perlu dipertahankan meliputi default-deny, isolasi tenant, sesi dan CSRF Web, secure storage Mobile, D-057, D-058, GPS/akurasi/geofence/zona waktu/idempotensi, aturan saldo dan persetujuan cuti, serta audit dan rate limit. Selisih desain dicatat dalam dokumen audit. Kegiatan ini tidak memerlukan perubahan runtime atau data.

## 10. Keputusan terbuka dan selisih sumber

- [[API-CONTRACT#3. Endpoints]] menuliskan label izin kehadiran dan keputusan/pembatalan cuti secara generik. [[PERMISSION-MATRIX]] membedakan scope, dan controller menggunakan konstanta izin yang lebih spesifik. UX-01 menunda klaim paritas detail izin pada baris terkait. BA/SA perlu menentukan apakah ringkasan cukup diberi penjelasan atau kontrak perlu diselaraskan dengan keputusan yang berlaku.
- Baris GET `/work-locations/{id}` di indeks API menghilangkan akses ESS yang dijelaskan pada aturan baca lokasi kerja di [[PERMISSION-MATRIX]]. Controller menerima `employee:read:own` dengan pemeriksaan lokasi yang ditugaskan di service. Audit profil dapat melanjutkan evaluasi bagian lain. BA/SA perlu menelusuri kontrak dan bukti sebelum mengonfirmasi paritas bagian lokasi.
- Pertahankan OQ-ATT-03 dan OQ-ATT-04. TC-ATT-018 dan TC-ATT-013 tetap BLOCKED sesuai [[QA-SCENARIO-TRACEABILITY]]. [[SRS-ATTENDANCE]] §11 V-ATT-05 memuat batas inklusif sementara §15 masih membuka keputusan radius. [[BRD-ATTENDANCE]] §12 OQ-ATT-04 membahas penyimpanan event berulang, dan [[SRS-ATTENDANCE]] §15 juga mencakup clock-out tanpa clock-in. Dampaknya terbatas pada keadaan interaksi terkait. Gunakan keputusan founder tentang batas radius dan perilaku event sebelum mengusulkan perubahan untuk kasus tersebut.
- Keputusan merek, aset dan aksesibilitas mengikuti [[NEORA-PRODUCT-IDENTITY]]. Perlakukan Welcome, posisi formulir, dan pola keadaan baru sebagai usulan visual yang memerlukan review paritas.

## 11. Dokumen terkait

[[TASK-PRODUCT-002]] · [[NEORA-PRODUCT-IDENTITY]] · [[NEORA-DESIGN-REFERENCE]] · [[NEORA-COLOR-PALETTE]] · [[BRD-ATTENDANCE]] · [[BRD-LEAVE]] · [[SRS-ATTENDANCE]] · [[SRS-LEAVE]] · [[SRS-EMPLOYEE]] · [[AUTHENTICATION-ARCHITECTURE]] · [[MOBILE-ARCHITECTURE]] · [[FRONTEND-ARCHITECTURE]]

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Menyiapkan rencana Web-first, peta awal audit dan gate fondasi sistem desain. | BA |
| 2026-12-31 | Menyelaraskan dependensi audit dengan NDS, V0.2, dan target aksesibilitas yang disetujui. | orchestrator |
| 2026-12-31 | Menyelaraskan ketentuan aktif dengan D-070. | orchestrator |
| 2026-12-31 | Mencatat status gate fondasi dan kandidat Web Dashboard Redesign. | orchestrator |
| 2026-12-31 | Closed UX-02, identified Web Dashboard Redesign, and carried NDS-V03 into final QA. | orchestrator |
| 2027-01-01 | Mencatat integrasi fondasi dan pelaksanaan Web Dashboard Redesign. | orchestrator |
| 2027-01-02 | Mencatat cakupan Full Web Experience Redesign, D-072, dan syarat sebelum redesign Android. | orchestrator |
