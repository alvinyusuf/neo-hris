---
id: MATRIX-NEORA-WEB-001
type: test-report
status: approved
owner: BA
created: 2026-12-31
updated: 2026-12-31
tags: [hris, ux, web, parity]
---

# Matriks Paritas Fungsional Web Neora

Founder menerima WEB-PAR-001 sampai WEB-PAR-021 sebagai baseline kerja, termasuk pemetaan peran, izin, scope, dependensi API, keadaan interaksi, dan klasifikasi bukti. Batas penerimaan dan status bukti mengikuti [[TASK-UX-001#Penutupan founder]].

## 1. Tujuan dan lingkungan

Audit baca-saja pada commit `6fc6eb7` terhadap Web MVP untuk [[TASK-UX-001]]. Matriks membedakan pengamatan kode, bukti historis dan implikasi desain yang diusulkan. Tidak ada eksekusi aplikasi atau pengujian baru. Rute pada tabel mencakup seluruh entry point di `apps/web/app`; layout dan fallback dicatat bersama rute terkait.

## 2. Acuan dan cara membaca

[[HRIS-MVP-demo]] dan [[DECISION-REGISTER]] mengendalikan perilaku. Periksa rincian di [[PERMISSION-MATRIX]], [[API-CONTRACT]], `docs/03-architecture/openapi.yaml`, dan BRD/SRS terkait. Semua peran yang disebut tetap di bawah isolasi tenant dan default-deny. CA = Company Admin, HR = HR Admin, M = Manager, E = Employee. API ditulis relatif ke base URL.

Kode Web pada kolom sumber relatif ke `apps/web/app`: `(app)` adalah route group. State dan handler adalah milik komponen yang disebut, dengan `usePrincipal` dari `apps/web/lib/use-session.ts` dan `apiFetch` atau helper sesi dari `apps/web/lib/api.ts`. API memakai controller pada `apps/api/src/modules`, dengan izin literal di `sys/auth/permissions.ts`. Bukti TC merujuk [[QA-SCENARIO-TRACEABILITY]] dan mempertahankan disposisi aslinya. Nama spesifikasi browser merujuk `apps/web/e2e`; keberadaan test merupakan bukti cakupan, dan hasil eksekusi historis mengikuti [[TASK-QA-001]]. “Belum terverifikasi” berlaku pada bukti atau konflik yang disebut, sementara setiap sel kode mencatat jalur yang teramati. “Pertahankan” adalah rekomendasi paritas; hasil audit tidak memberi otorisasi implementasi.

## 3. Hasil Web

### Entry, autentikasi dan shell

| ID dan perilaku | Rute, komponen dan pengendali | API dan izin | Keadaan interaksi | Bukti QA | Implikasi desain dan keputusan |
|---|---|---|---|---|---|
| WEB-PAR-001 Entry | `/`, `page.tsx`, `HomePage` | Redirect ke `/login`; publik | Redirect segera | Bukti browser khusus untuk redirect akar belum dipetakan | Pertahankan entry; tiada keputusan bisnis |
| WEB-PAR-002 Login | `/login`, `login/page.tsx`, `LoginPage.handleSubmit`, helper `login`/`fetchMe` | POST `/auth/login`; GET `/auth/me` untuk sesi yang memenuhi syarat. Semua peran via company code, email, password | Field wajib, proses kirim, kesalahan kredensial, masuk normal atau ganti password wajib | TC-WEB-EMP-001 PASS; `mvp.spec.ts` login dan kredensial keliru | Pertahankan field, pesan generik dan tujuan redirect |
| WEB-PAR-003 Bootstrap dan redirect | Seluruh `(app)`, `layout.tsx`, `AppShellLayout`, `bootstrapSession` | POST `/auth/refresh`, GET `/auth/me`; refresh cookie + kontrol CSRF pada Web; principal aktif untuk konten terlindung | Memuat, redirect Login tanpa sesi, pemulihan gagal dengan aksi coba ulang; redirect wajib ke ganti password | TC-WEB-006, TC-AUTH-024 dan TC-SYS-007 PASS; `mvp.spec.ts`, `refresh.spec.ts` | Pertahankan akses URL langsung, D-057, pemulihan sementara, dan pencegahan akses saat password wajib |
| WEB-PAR-004 Menu, navigasi aktif dan identitas | Seluruh `(app)`, `layout.tsx`, `AppShellLayout`, `usePathname`/`usePrincipal` | Permission principal dari GET `/auth/me`. Dashboard CA/HR; Karyawan dan Kehadiran keempat peran; Cuti E/M menurut gate literal UI; Pengaturan CA | Menu disaring, link aktif, identitas nama karyawan atau peran, menu kosong saat password wajib | TC-WEB-EMP-013/014 NOT RUN; uji Dashboard menurut peran pada `dashboard.spec.ts` | Pertahankan visibilitas menu menurut izin. Tahan perubahan Cuti HR/CA hingga konflik G-01 ditinjau |
| WEB-PAR-005 Ganti password | `/change-password`, `(app)/change-password/page.tsx`, `ChangePasswordPage.handleSubmit` | POST `/auth/change-password`, principal sendiri termasuk sesi terbatas; refresh principal setelah sukses | Form password lama, baru dan konfirmasi; validasi, proses, pesan gagal, redirect Karyawan setelah berhasil | TC-AUTH-019/050 PASS; TC-WEB-EMP-005 NOT RUN untuk kriteria katalog lengkap | Pertahankan pembatasan sesi, D-034 dan aksesibilitas form |
| WEB-PAR-006 Logout | Seluruh `(app)`, `AppShellLayout.handleLogout` | POST `/auth/logout`, sesi terautentikasi; CSRF Web dan pencabutan family | Sedang logout, kesalahan, redirect Login saat sukses | TC-WEB-006 dan TC-AUTH-017 PASS; `mvp.spec.ts` | Pertahankan aksi yang terlihat dan informasi pemulihan |

### Dashboard, Karyawan dan Kehadiran

| ID dan perilaku | Rute, komponen dan pengendali | API dan izin | Keadaan interaksi | Bukti QA | Implikasi desain dan keputusan |
|---|---|---|---|---|---|
| WEB-PAR-007 Dashboard | `/dashboard`, `(app)/dashboard/page.tsx`, `DashboardPage`/`DashboardIndicators` | GET `/dashboard/summary`, `dashboard:read:tenant` CA/HR | Ringkasan jumlah karyawan, hadir hari ini, terlambat hari ini dan pengajuan cuti menunggu; nilai nol, muat, gagal, indikator tidak dirender tanpa izin | TC-WEB-005 PASS; `dashboard.spec.ts` | Pertahankan makna dan periode semua hitungan; jangan infer izin dari kartu |
| WEB-PAR-008 Daftar, cari, filter, pagination | `/employees`, `(app)/employees/page.tsx`, `EmployeesPage.load`; `loading.tsx`, `error.tsx` | GET `/employees`; CA/HR tenant, E/M sendiri via `employee:read:own`; D-058 membatasi daftar M bahkan dengan filter atau cursor | Pencarian, status, muat lanjutan, kosong, memuat, gagal; route fallback menyediakan reset | TC-SYS-042 PASS untuk daftar Manager; TC-WEB-EMP-010/018 NOT RUN | Pertahankan scope daftar, tautan detail, dan pemulihan; daftar bawahan di luar MVP |
| WEB-PAR-009 Buat karyawan | `/employees`, `EmployeesPage.handleCreate` | POST `/employees`, `employee:manage` CA/HR | Form, validasi, konflik atau gagal, reset dan muat ulang setelah sukses | TC-WEB-001 PASS untuk alur gabungan; TC-WEB-EMP-007/008 NOT RUN untuk kriteria katalog lengkap | Pertahankan pemisahan pembuatan identitas dan provisioning akun |
| WEB-PAR-010 Detail | `/employees/[id]`, `(app)/employees/[id]/page.tsx`, `EmployeeDetailPage.load` | GET `/employees/{id}`; CA/HR tenant, E/M sendiri, M detail bawahan langsung via `employee:read:team` | Muat, data detail, kesalahan; kontrol tindakan mengikuti data dan izin | TC-EMP-022/023 dan TC-SYS-042 PASS | Pertahankan perbedaan cakupan daftar dan detail serta perlindungan URL langsung |
| WEB-PAR-011 Edit dan referensi | `/employees/[id]`, `EmployeeDetailPage.handleUpdate`/`readOptions` | PATCH `/employees/{id}`, `employee:manage` CA/HR; GET `/employees` dan `/work-locations` untuk pilihan | Edit field, pilihan lokasi/atasan, sukses/gagal; kontrol status teramati | TC-EMP-026/027/028 NOT RUN untuk kriteria lengkap, dengan bukti API edit parsial; TC-EMP-038 NOT APPLICABLE untuk perluasan lifecycle | Pertahankan validasi dan scope opsi. Tahan perluasan status sesuai D-030 dan G-03 |
| WEB-PAR-012 Provisioning akun | `/employees/[id]`, `EmployeeDetailPage.handleProvision` | POST `/employees/{id}/account`, `user:provision` HR, target Employee | Form email dan password sementara, sukses dengan informasi password wajib, reset, gagal/konflik; status akun ditampilkan | TC-WEB-001 PASS; TC-WEB-EMP-019 NOT RUN untuk kriteria katalog lengkap | Pertahankan D-029, akun Employee saja, dan larangan menampilkan kembali rahasia |
| WEB-PAR-013 Kontak darurat | `/employees/[id]`, `EmployeeDetailPage.load`/`handleAddContact`/`handleDeleteContact` | GET/POST `/employees/{id}/emergency-contacts`, DELETE anak `/{contactId}`; CA/HR atau employee sendiri; M bawahan tanpa akses kontak | Daftar, input nama/nomor/relasi/utama, kosong, hapus, refresh, gagal | `emp.e2e-spec.ts:478,532` menguji API kontak, scope dan aturan kontak utama; cakupan UI masih perlu verifikasi | Pertahankan data dan tindakan Web yang ada. Edit kontak via PATCH bukan kontrol Web teramati |
| WEB-PAR-014 Event dan ringkasan kehadiran | `/attendance`, `(app)/attendance/page.tsx`, `AttendancePage`/`employeeLabel` | GET `/attendance/events` dan `/attendance/days`; guard `attendance_event:read:self`, cakupan tenant lewat `attendance_event:read:tenant`; nama/NIP juga memerlukan `employee:manage` | Muat, dua tabel, keadaan kosong/gagal, identitas sesuai izin | TC-WEB-003 dan TC-ATT-020/021 PASS; `mvp.spec.ts` | Pertahankan kedua proyeksi, privasi, timezone dan scope. Label izin kontrak belum terverifikasi di G-02 |

### Cuti

| ID dan perilaku | Rute, komponen dan pengendali | API dan izin | Keadaan interaksi | Bukti QA | Implikasi desain dan keputusan |
|---|---|---|---|---|---|
| WEB-PAR-015 Baca jenis, saldo dan riwayat | `/leave`, `(app)/leave/page.tsx`, `LeavePage.load` | GET `/leave/types`, `/leave/balances`, `/leave/requests?limit=50`; tipe own atau manage, saldo own/tenant, riwayat own/team/tenant | Daftar, status, saldo, keadaan kosong dan gagal | TC-WEB-004 PASS; `mvp.spec.ts` memeriksa status/saldo setelah keputusan | Pertahankan sumber status dan saldo dari API; G-01 untuk akses menu dan arah role |
| WEB-PAR-016 Pengajuan | `/leave`, `LeavePage.handleSubmit` | POST `/leave/requests`, `leave_request:create` untuk diri sendiri E/M | Pilih jenis aktif dan tanggal, alasan opsional, kirim lalu refresh status/saldo. Form terlihat tanpa gate izin create tersendiri; backend memutuskan akses. | TC-LEV-001/003 PASS; `mvp.spec.ts` | Pertahankan saldo ditahan dan aturan tanggal, overlap dan hari kerja |
| WEB-PAR-017 Persetujuan atau penolakan | `/leave`, `LeavePage.act` | POST `/leave/requests/{id}/approve` atau `reject`; M `leave_request:decide:team`, HR `leave_request:decide:fallback`, PENDING dan guard objek termasuk larangan memutuskan sendiri | Tindakan di baris langsung mengirim body kosong, kemudian reload dengan notice/error level halaman. Backend menentukan scope dan menerima catatan opsional melalui DTO. | TC-WEB-004 dan TC-LEV-007/011/015 PASS; `mvp.spec.ts` | Pertahankan cakupan dan saldo, tampilkan status dalam teks. G-01 dan G-02 memerlukan peninjauan |
| WEB-PAR-018 Pembatalan | `/leave`, `LeavePage.act` | POST `/leave/requests/{id}/cancel`; PENDING own E/M via `leave_request:cancel:own`, APPROVED CA/HR via `leave_request:cancel_approved` sesuai syarat bisnis | Tombol PENDING mengikuti status di Web, sedangkan APPROVED juga memeriksa izin. Handler mengirim body kosong lalu refresh atau menampilkan gagal/konflik. | TC-LEV-005/009/010 NOT RUN untuk kriteria lengkap; sumber mencatat cakupan backend sebagian | Pertahankan dua kebijakan dan pelepasan saldo; konfirmasi mismatch izin dan tampilan melalui G-01/G-02 |

### Pengaturan

| ID dan perilaku | Rute, komponen dan pengendali | API dan izin | Keadaan interaksi | Bukti QA | Implikasi desain dan keputusan |
|---|---|---|---|---|---|
| WEB-PAR-019 Profil tenant dan default | `/settings`, `(app)/settings/page.tsx`, `SettingsPage.load`/`handleSettings` | GET/PATCH `/company-settings`; CA `company_settings:manage` | Data awal, edit kebijakan/profile, sukses, validasi atau gagal | TC-SET-001 PASS; TC-SET-004/005 NOT RUN | Pertahankan scope tenant dan pemisahan field |
| WEB-PAR-020 Lokasi dan kebijakan kehadiran | `/settings`, `SettingsPage.load`/`saveLocation` | GET `/work-locations`; PATCH `/work-locations/{id}` dengan `work_location:manage`; PATCH `/work-locations/{id}/attendance-policy` dengan `attendance_config:manage`; tindakan CA | Referensi, form terpisah identitas dan kebijakan, sukses/gagal; tombol edit mengikuti izin terkait | TC-WL-001/008 NOT RUN untuk kriteria lengkap; suite backend memuat bukti parsial | Pertahankan split M-07; provisioning lokasi baru di API bukan kontrol Web yang tercatat |
| WEB-PAR-021 Hari libur | `/settings`, `SettingsPage.load`/`handleHoliday`/`deleteHoliday` | GET `/holidays` terautentikasi; POST `/holidays` dan DELETE `/holidays/{id}` via `holiday:manage` CA/HR; menu Pengaturan memakai gate CA | Daftar, input tambah, hapus, refresh, gagal | Cakupan UI khusus belum terverifikasi; TC-LEV-006 NOT RUN untuk kriteria penuh perhitungan gabungan | Pertahankan hak API dan hari kerja. Tahan keputusan akses navigasi melalui G-01 |

## 4. Ketidaksesuaian dan keputusan terbuka

### Prasyarat, aturan, dan klasifikasi per ID

Semua perilaku pada tabel sebelumnya **terverifikasi dari sumber** kecuali bagian yang ditandai belum terverifikasi. Tabel ini memisahkan bukti eksekusi historis dari pemeriksaan yang masih diperlukan. `UAT` di bawah merujuk langkah di [[TASK-UAT-001]], bukan uji baru.

| ID | Prasyarat, validasi atau aturan, dan dependensi backend | Klasifikasi tambahan |
|---|---|---|
| WEB-PAR-001 | Kunjungan ke URL publik. Tidak ada panggilan API pada komponen root. | Sumber saja untuk redirect root. |
| WEB-PAR-002 | Kredensial perusahaan valid atau kasus gagal. Controller auth dan DTO menerapkan field, transport dan aturan login; password wajib memengaruhi tujuan setelah login. | Browser historis dan UAT #1. |
| WEB-PAR-003 | Bootstrap dari penyimpanan sesi dalam memori atau cookie refresh; AuthGuard dan service sesi memberlakukan expiry, rotasi dan revokasi. Gangguan refresh sementara tidak menghapus sesi; retry dibatasi pada alur expiry yang didukung. | Browser historis untuk reload, recovery, grace dan 503. Verifikasi penuh browser Back/storage/expiry tetap diperlukan. |
| WEB-PAR-004 | Principal telah dimuat. Selama ganti password wajib menu disembunyikan. Filter navigasi tidak menggantikan guard objek. | Uji browser pada Dashboard membuktikan sebagian role; seluruh kombinasi masing-masing menu dan URL perlu verifikasi runtime. |
| WEB-PAR-005 | Sesi aktif atau dibatasi karena password wajib. Form memeriksa konfirmasi; DTO/service memeriksa password dan menangani pencabutan sesi sesuai D-034. | Otomatis API historis. UAT #6–7 adalah Android. UI Web penuh tetap NOT RUN. |
| WEB-PAR-006 | Sesi Web aktif. Transport auth menegakkan CSRF; sukses mencabut family dan baru kemudian membersihkan cookie. | Browser historis dan bukti HTTPS loopback terpisah. |
| WEB-PAR-007 | Principal dengan izin tenant; controller/service Dashboard menentukan periode, scope, dan empat hitungan dari data tenant. | Chromium: hitungan HR, sebagian indikator bernilai nol, dan denial Manager/Employee. Respons semua nol teruji di API; pesan semua nol teramati dari sumber. |
| WEB-PAR-008 | Principal berizin baca. Controller dan service EMP menerapkan scope sebelum filter dan paginasi; Manager tanpa tautan mendapat daftar kosong. | API historis dan UAT #3–5 untuk alur positif. Keseluruhan kombinasi filter/cursor dan role di browser perlu verifikasi. |
| WEB-PAR-009 | Izin kelola karyawan; DTO/service EMP mengatur kelengkapan, nomor, data yang boleh ditulis, dan duplikasi. | Browser historis TC-WEB-001 dan UAT #3. Konfirmasi berbagai konflik form masih diperlukan. |
| WEB-PAR-010 | ID target tersedia dalam scope; controller/service memisahkan self, direct report, dan tenant. | API historis (termasuk TC-EMP-021) dan UAT #4. Matriks role UI penuh belum diverifikasi runtime. |
| WEB-PAR-011 | Target dapat dikelola. Opsi atasan/lokasi berasal dari EMP/ORG; validasi scope referensi dan status pada service EMP. D-030 membatasi lifecycle lanjutan. | UAT #4 dan API historis. Optimistic concurrency BLOCKED. |
| WEB-PAR-012 | Target yang dapat diprovisi dan belum memiliki akun; endpoint EMP/SYS menerapkan Employee-only, aturan email dan temporary password serta password-change wajib. | Browser historis TC-WEB-001 dan UAT #5. Coverage browser lengkap TC-WEB-EMP-019 tetap NOT RUN. |
| WEB-PAR-013 | Self atau kelola target; controller EMP dan service menjaga scope kontak dan validasi field. | Sumber dan bukti API terbatas; edit kontak dalam UI tidak diimplementasikan. |
| WEB-PAR-014 | Principal dengan baca event. ATT menegakkan scope daftar, tanggal/waktu server, dan proyeksi identitas bersyarat. | Chromium untuk nama/NIP dan kedua tabel; UAT #9 untuk event/ringkasan historis. Kebijakan radius tepat dan OUT tanpa IN BLOCKED. |
| WEB-PAR-015 | Principal sah; read untuk jenis, saldo, dan permintaan dinilai terpisah oleh LEV. Daftar Web terbatas pada request awal limit 50. | Browser historis alur Employee/Manager. Cakupan UI CA/HR melalui URL langsung perlu verifikasi. |
| WEB-PAR-016 | Jenis cuti dan rentang valid, saldo tersedia, request tidak tumpang tindih. LEV menghitung hari kerja dan menahan saldo untuk PENDING. | Browser historis dan bukti API. UAT #10 terjadi di Android. |
| WEB-PAR-017 | Request masih PENDING dan aktor sah terhadap target, termasuk kondisi fallback bagi HR. LEV mengubah status dan saldo secara atomik. | Browser dan UAT #11 membuktikan approval Manager; bukti reject/fallback dari API. |
| WEB-PAR-018 | PENDING milik sendiri atau APPROVED dengan izin terpisah; service LEV menolak transisi invalid dan menerapkan pengembalian saldo sesuai D-024. | Browser `dashboard.spec.ts:54–63` membuktikan PENDING own cancel dan perubahan indikator. Tanggal efektif pembatalan APPROVED BLOCKED. |
| WEB-PAR-019 | Principal CA dengan izin pengaturan; service tenant memvalidasi pengaturan. | API TC-SET-001. Skenario browser lengkap masih perlu verifikasi. |
| WEB-PAR-020 | Lokasi berada dalam tenant dan aktor memiliki izin sesuai jenis edit; controller ORG memisahkan policy ATT dari identitas lokasi. | UAT #2 untuk koordinat/radius dan pemulihan serta bukti API parsial. Buat lokasi di UI tidak diimplementasikan. |
| WEB-PAR-021 | Principal sah untuk daftar dan izin holiday untuk mutasi; controller/service LEV memvalidasi tanggal dan tenant. | Sumber dan bukti API parsial; tambah/hapus dari UI untuk seluruh peran belum diverifikasi runtime. |

### Selisih terkait

| ID | Bukti dan dampak | Penanganan dalam audit |
|---|---|---|
| G-01 | `(app)/layout.tsx` memakai `leave_request:read:own` dan `company_settings:manage` untuk menu Cuti/Pengaturan. `sys/auth/permissions.ts` memberi akses baca tenant/cancel approved ke CA/HR, tindakan fallback ke HR, serta `holiday:manage` ke CA/HR. Kontrol pada halaman dan akses URL langsung memiliki gate yang berbeda. | Rekam keterjangkauan sebagai belum terverifikasi lintas peran; BA/SA memetakan ekspektasi setiap aksi dan founder memutuskan perubahan menu bila diperlukan. Permission backend tetap berlaku. |
| G-02 | [[API-CONTRACT#3. Endpoints]] memakai label izin ringkas attendance dan leave. `att/att.controller.ts`, `lev/lev.controller.ts`, dan `sys/auth/permissions.ts` menetapkan literal dan scope. | Tahan klaim persamaan literal; SA menentukan kebutuhan penjelasan ringkasan atau rekonsiliasi kontrak. |
| G-04 | OQ-EMP-07 tentang konflik edit bersamaan dan OQ-LEV-02 tentang tanggal efektif pembatalan cuti masih terbuka. | TC-EMP-037 dan TC-LEV-033 tetap BLOCKED. UX tidak memperkenalkan aturan atau jaminan baru. |
| G-03 | `EmployeeDetailPage.handleUpdate` mengirim status, sementara D-030 menunda siklus hidup lanjutan. | Pertahankan perbedaan update field yang diamati dan perluasan lifecycle yang belum disetujui. |

## 5. Batas audit dan dokumen terkait

Rute Web tidak mengubah pelaksanaan presensi GPS Mobile, desain ESS, atau aset merek. Katalog QA dan penerimaan Controlled Demo RC tetap mengikuti [[TASK-QA-001]] dan [[TASK-UAT-001]]. Prioritas tahap berikutnya mengikuti [[NEORA-UX-PARITY-PLAN]]. Acuan domain: [[SRS-EMPLOYEE]] · [[SRS-ATTENDANCE]] · [[SRS-LEAVE]] · [[BRD-ATTENDANCE]] · [[BRD-LEAVE]] · [[FRONTEND-ARCHITECTURE]] · [[AUTHENTICATION-ARCHITECTURE]].

## Riwayat perubahan

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-31 | Mendokumentasikan jalur Web dan bukti paritas yang tersedia pada UX-01A. | BA |
| 2026-12-31 | Mencatat penerimaan founder atas 21 entri dan klasifikasi bukti yang ada. | orchestrator |
