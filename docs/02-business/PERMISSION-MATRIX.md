---
id: PERMISSION-MATRIX-001
type: permission-matrix
status: proposed
owner: BA
created: 2026-12-17
updated: 2026-12-18
tags: [hris, security, rbac, authorization]
---

# Permission Matrix — MVP HRIS

> Konvensi bahasa (D-013): judul bagian mengikuti template berbahasa Inggris; prosa, tabel, dan istilah bisnis ditulis dalam Bahasa Indonesia.

## 1. Purpose and scope

Matriks ini memetakan peran MVP ke izin tingkat sumber daya dan aturan scoping tingkat objek untuk modul yang masuk MVP (kehadiran, cuti, karyawan/organisasi, dashboard, pengaturan). Arsitektur otorisasi berbasis izin (permission-based) mengikuti D-005 sehingga peran dapat berkembang tanpa mengubah pemeriksaan inti. Keputusan akses: D-005, D-009, D-015; autentikasi dan reset password: D-014, D-017, D-019, D-022 ([[DECISION-REGISTER]]).

Matriks ini adalah kontrak bisnis; penamaan izin dan penegakan teknis dirinci bersama [[API-CONTRACT]] dan [[SECURITY-DESIGN]]. Perilaku fungsional: [[SRS-ATTENDANCE]], [[SRS-LEAVE]], [[SRS-EMPLOYEE]].

## 2. Roles

| Role | Description | MVP? |
|---|---|---|
| Company Admin | Administrasi tingkat perusahaan: user, konfigurasi, pengaturan lokasi/jadwal/jenis cuti. | Ya |
| HR Admin | Operasional HR tenant-wide: melihat kehadiran, mengelola cuti, fallback approver, membatalkan approved. | Ya |
| Manager | Hanya bawahan langsung: memutus pengajuan cuti bawahan. | Ya |
| Employee | Self-service: absensi dan cuti milik sendiri. | Ya |
| Super Admin | Peran platform penyedia. | **Tidak** — ditunda (D-005); jangan menambahkannya ke matriks MVP. |

Peran adalah kumpulan izin. Pemeriksaan inti memakai izin, bukan nama peran (D-005).

## 3. Permission catalog

Konvensi penamaan: `<resource>:<action>[:<scope>]`. Penamaan final milik [[API-CONTRACT]]; katalog ini `proposed`.

| Permission | Resource | Action | Description |
|---|---|---|---|
| `attendance:clock` | attendance_event | create | Clock-in/out untuk diri sendiri |
| `attendance:read:own` | attendance_event | read | Riwayat kehadiran sendiri |
| `attendance:read:tenant` | attendance_event | read | Kehadiran seluruh tenant |
| `work_location:manage` | work_location | create/update | Identitas lokasi kerja: nama, titik koordinat, zona waktu IANA, dan status aktif `is_active` (`POST /work-locations`, `PATCH /work-locations/{id}`) |
| `attendance_config:manage` | attendance_policy | update | Kebijakan kehadiran per lokasi: radius, ambang akurasi, tenggang, jadwal, hari kerja (`PATCH /work-locations/{id}/attendance-policy`) |
| `leave_request:create` | leave_request | create | Mengajukan cuti |
| `leave_request:read:own` | leave_request | read | Pengajuan sendiri |
| `leave_request:read:team` | leave_request | read | Pengajuan bawahan langsung |
| `leave_request:read:tenant` | leave_request | read | Pengajuan seluruh tenant |
| `leave_request:decide` | leave_request | approve/reject | Memutus pengajuan |
| `leave_request:cancel:own` | leave_request | cancel | Membatalkan PENDING sendiri |
| `leave_request:cancel:admin` | leave_request | cancel | Membatalkan APPROVED (audit) |
| `leave_balance:read:own` | leave_balance | read | Saldo sendiri |
| `leave_balance:read:tenant` | leave_balance | read | Saldo seluruh tenant |
| `leave_type:manage` | leave_type | create/update | Jenis cuti |
| `holiday:manage` | holiday | create/update/delete | Kalender hari libur |
| `employee:manage` | employee | create/read/update | Data karyawan tenant-wide (tanpa delete) |
| `employee:read:own` | employee | read | Data karyawan milik sendiri |
| `employee:read:team` | employee | read | Data karyawan bawahan langsung |
| `user:manage` | user | create/update/reset-password | Akun pengguna, peran, penautan akun–karyawan, dan reset password admin-assisted (`POST /users/{userId}/password-reset`) |
| `company_settings:manage` | company | update | Profil tenant dan default kebijakan melalui `/company-settings` |
| `dashboard:read:tenant` | dashboard | read | Ringkasan HR |
| `audit_log:read` | audit_log | read | Melihat audit (tampilan belum ada di MVP) |

## 4. Matrix

Legenda: ✓ = diizinkan; – = tidak diizinkan; Self = hanya objek milik sendiri; Team = hanya bawahan langsung.

| Resource | Action | Company Admin | HR Admin | Manager | Employee |
|---|---|---|---|---|---|
| attendance_event | clock | – | – | Self | Self |
| attendance_event | read | Tenant | Tenant | Self | Self |
| work_location | manage | ✓ | – | – | – |
| attendance_policy | manage | ✓ | – | – | – |
| leave_request | create | – | – | Self | Self |
| leave_request | read | Tenant | Tenant | Team | Self |
| leave_request | decide | – | Fallback | Team | – |
| leave_request | cancel (PENDING) | – | – | Self | Self |
| leave_request | cancel (APPROVED) | ✓ | ✓ | – | – |
| leave_balance | read | Tenant | Tenant | Self | Self |
| leave_type | manage | ✓ | ✓ | – | – |
| holiday | manage | ✓ | ✓ | – | – |
| employee | manage | ✓ | ✓ | – | – |
| employee | read (own) | Self | Self | Self | Self |
| employee | read (direct report) | – | – | Team | – |
| employee | delete | – | – | – | – |
| user | manage | ✓ | – | – | – |
| company_settings | manage | ✓ | – | – | – |
| dashboard | read | Tenant | Tenant | – | – |
| audit_log | read | ✓ | ✓ | – | – |

Catatan:
- HR Admin `decide` hanya sebagai **fallback** ketika karyawan tidak memiliki manager, dan tetap tunduk pada larangan self-approval.
- Manager `read`/`decide` cuti hanya untuk bawahan langsung (D-015); kehadiran tim tidak termasuk MVP.
- Tampilan audit log belum ada di MVP; izin disiapkan untuk masa depan.
- **Reset password** (D-014, D-017) berada di bawah `user:manage`: admin menyuplai password sementara; server memvalidasi kebijakan, menyimpan hash Argon2id, mencabut semua sesi, menetapkan wajib ganti password, mengembalikan HTTP 204, dan tidak pernah mengembalikan atau mencatat plaintext. Pengiriman email ditunda.
- **Kebijakan password** (D-022): minimal 12 karakter, passphrase didukung, tanpa aturan komposisi wajib, rate limiting, dan tanpa kedaluwarsa berkala di MVP.
- **Login** (D-019): email + password + kode perusahaan opsional; kode perusahaan wajib bagi klien hosted bila email cocok ke banyak tenant; pesan error tidak mengungkap keberadaan atau keanggotaan tenant.
- **Jenis cuti dan hari libur** (D-015): HR Admin mengelola secara operasional; Company Admin memiliki override administratif.
- **Kebijakan kehadiran** (`attendance_policy`): radius, ambang akurasi, tenggang, jadwal default/override, dan hari kerja; dikelola melalui `PATCH /work-locations/{id}/attendance-policy` di bawah `attendance_config:manage`. `work_location` menyimpan nama, titik koordinat, dan zona waktu IANA; dikelola melalui `PATCH /work-locations/{id}` di bawah `work_location:manage`.
- **Kepemilikan field (M-07):** setiap field memiliki tepat satu izin pengelola. Identitas lokasi (nama, koordinat, zona IANA, `is_active`) → `work_location:manage`; parameter kebijakan (radius, akurasi, tenggang, jadwal, hari kerja) → `attendance_config:manage`; profil tenant dan default kebijakan → `company_settings:manage`. Tidak ada endpoint yang dijaga dua izin tanpa penegakan field-level.
- **Pembuatan lokasi kerja:** `POST /work-locations` memerlukan `work_location:manage`; field kebijakan diinisialisasi dari default tenant, bukan dari izin kedua.
- **Status aktif lokasi:** `is_active` adalah bagian identitas lokasi dan diperbarui melalui `PATCH /work-locations/{id}` di bawah `work_location:manage`.
- **Aturan baca lokasi kerja (diputuskan):** `GET /work-locations` dan `GET /work-locations/{id}` diizinkan bagi pemegang `work_location:manage` ATAU `attendance_config:manage` ATAU `employee:manage` (hanya baca sebagai data referensi), karena ketiganya membutuhkan data referensi lokasi. Employee hanya dapat membaca lokasi kerja yang ditugaskan kepadanya melalui konteks ESS/clock-in (self), bukan daftar lokasi tenant. Manager tidak memiliki akses daftar lokasi kerja pada MVP. Semua pembacaan dibatasi `tenant_id` principal (D-009).
- **Karyawan (EMP):** `employee:manage` mencakup create/read/update tenant-wide dan **tidak** mencakup delete; tidak ada endpoint `DELETE /employees/{id}` ([[API-CONTRACT]] §3). `employee:read:own` hanya untuk data sendiri dan `employee:read:team` hanya untuk bawahan langsung (read-only). Manager hanya memegang `employee:read:team` dan `employee:read:own`; **tidak** ada baca tenant-wide untuk Manager. Akun pengguna dan penautannya tetap di bawah `user:manage`; `employee:manage` tidak memberi hak atas akun atau peran. Tautan akun–karyawan yang otoritatif adalah `users.employee_id`; `user_id` pada Employee hanya proyeksi baca dan tidak diterima pada create/update. Rincian perilaku: [[SRS-EMPLOYEE]].

## 5. Object-level rules

Aturan tingkat objek tidak dapat ditegakkan oleh guard rute saja; wajib diperiksa di service/domain.

- **Employee:** hanya objek milik principal (`employee_id = principal.employee_id`) untuk kehadiran, pengajuan, dan saldo; untuk lokasi kerja, hanya lokasi yang ditugaskan kepadanya.
- **Employee (data karyawan):** `employee:read:own` hanya untuk `employee.id = principal.employee_id`; `employee:read:team` hanya untuk `target.manager_id = principal.employee_id`; `employee:manage` tenant-wide untuk create/read/update tanpa delete. Tidak ada eskalasi peran/akun melalui endpoint karyawan (D-015).
- **Work location:** pembacaan daftar hanya oleh pemegang izin baca yang sah; penulisan identitas dan kebijakan dipisahkan per field (M-07).
- **Manager:** hanya bawahan langsung (`target.manager_id = principal.employee_id`). Tidak berlaku untuk karyawan lain, peer, atau atasan.
- **HR Admin:** seluruh tenant, tetapi tidak boleh memutus pengajuan miliknya sendiri (separasi tugas).
- **Company Admin:** seluruh tenant untuk administrasi; bukan approver otomatis.
- **Tenant:** selalu dari principal; `tenant_id` dari body/query/header klien tidak dipercaya (D-009).
- **Status objek:** pembatalan APPROVED hanya oleh HR Admin atau Company Admin berwenang (D-024); keputusan hanya pada PENDING.
- **Reset password:** hanya melalui `user:manage`; server tidak pernah mengembalikan plaintext; sesi pengguna target dicabut dan wajib ganti password ditetapkan.

## 6. Tenant and separation-of-duties rules

- **Isolasi tenant (D-009):** semua query data perusahaan dibatasi `tenant_id` dari principal. Relasi lintas tenant ditolak.
- **Tanpa self-approval:** approver ≠ pemohon untuk setiap peran, termasuk HR Admin fallback dan Manager.
- **Satu tingkat (MVP):** approver adalah manager langsung atau HR Admin fallback; tidak ada eskalasi berjenjang.
- **Pemisahan administratif:** hanya Company Admin yang mengelola `user`, `company_settings`, `work_location`, dan `attendance_config`; HR Admin mengelola operasional HR.
- **Pemisahan karyawan–akun:** `employee:manage` (Company Admin, HR Admin) mengelola data karyawan tanpa delete; `user:manage` (Company Admin) mengelola akun, peran, penautan akun–karyawan, dan reset password. Izin tidak digabung. Apakah HR Admin boleh membuat akun saat membuat karyawan (alur demo) masih terbuka ([[SRS-EMPLOYEE]] OQ-EMP-05).
- **Otoritas konfigurasi (D-015):** HR Admin mengelola jenis cuti dan hari libur secara operasional; Company Admin memiliki override administratif. Reset password mengikuti `user:manage` (D-014, D-017).
- **Kepemilikan field lokasi (M-07):** `work_location:manage` hanya untuk identitas lokasi; `attendance_config:manage` hanya untuk parameter kebijakan. Satu endpoint tidak boleh meminta dua izin untuk field yang sama tanpa penegakan field-level.
- **Super Admin** tidak ada di MVP; bila ditambahkan kelak, ia peran platform, bukan anggota tenant biasa.

## 7. Enforcement mapping

| Permission | Guard (rute) | Service-level check | Test |
|---|---|---|---|
| Semua | Autentikasi (JWT) | Principal aktif; tenant dari token | NT-08 |
| `attendance:clock` | Ya | `employee_id = principal`; aktif; radius/akurasi | AC-ATT-001..004, NT-01 |
| `attendance:read:own` | Ya | Filter `employee_id = principal` | AC-ATT-013, NT-01 |
| `attendance:read:tenant` | Ya | Filter tenant | AC-ATT-012, NT-04 |
| `leave_request:create` | Ya | Saldo, tumpang tindih, hari kerja | AC-LEV-001..003 |
| `leave_request:read:team` | Ya | `target.manager_id = principal` | NT-02 |
| `leave_request:decide` | Ya | Bawahan langsung/fallback; bukan self; tenant | AC-LEV-004, 007, 008, 011, NT-02, 03, 10, 12 |
| `leave_request:cancel:own` | Ya | `employee_id = principal`; status PENDING | AC-LEV-010, NT-05 |
| `leave_request:cancel:admin` | Ya | Tenant; status APPROVED; audit | AC-LEV-009 |
| `work_location:manage` | Ya (`POST /work-locations`, `PATCH /work-locations/{id}`) | Tenant; hanya field identitas (nama, koordinat, zona IANA, `is_active`); kebijakan awal dari default tenant | NT-07, NT-15 |
| `work_location:manage` / `attendance_config:manage` / `employee:manage` (baca) | Ya (`GET /work-locations*`, read-only) | Tenant; Employee hanya lokasi yang ditugaskan; Manager tanpa akses daftar | NT-16 |
| `attendance_config:manage` | Ya (`PATCH /work-locations/{id}/attendance-policy`) | Tenant; hanya field kebijakan (radius, akurasi, tenggang, jadwal, hari kerja) | NT-07, NT-15 |
| `company_settings:manage` | Ya (`PATCH /company-settings`) | Tenant; profil dan default kebijakan | NT-14 |
| `user:manage` | Ya (`POST /users/{userId}/password-reset`) | Tenant; peran Company Admin; reset password tanpa plaintext; penautan akun–karyawan | NT-13 |
| `employee:manage` | Ya (`GET/POST /employees`, `GET/PATCH /employees/{id}`) | Tenant; tanpa delete; referensi manager/ORG/akun dalam tenant | AC-EMP-001..008, 014..021; NT-19, NT-20 |
| `employee:read:own` | Ya (`GET /employees/{id}`) | `target.id = principal.employee_id` | AC-EMP-009; NT-17 |
| `employee:read:team` | Ya (`GET /employees/{id}`) | `target.manager_id = principal.employee_id` | AC-EMP-010, 011; NT-18 |

Prinsip: **guard** menegakkan izin kasar (sudah login, punya izin); **service** menegakkan kepemilikan, scoping objek, status, dan tenant.

## 8. Verification

Negative test cases (setiap kasus harus gagal dengan aman):

- **NT-01** Employee membaca kehadiran karyawan lain → ditolak.
- **NT-02** Manager memutus pengajuan di luar bawahan langsung → ditolak.
- **NT-03** Manager memutus pengajuan miliknya sendiri → ditolak.
- **NT-04** HR Admin tenant A mengakses data tenant B → tidak ditemukan.
- **NT-05** Employee membatalkan pengajuan APPROVED → ditolak.
- **NT-06** Pengguna mengubah/menghapus event kehadiran → ditolak (append-only).
- **NT-07** Manager mengubah konfigurasi jadwal/jenis cuti → ditolak.
- **NT-08** Permintaan tanpa autentikasi → ditolak.
- **NT-09** Klien mengirim `tenant_id` di body/header → diabaikan/ditolak; principal tetap acuan.
- **NT-10** Employee memutus pengajuan miliknya sendiri → ditolak.
- **NT-11** Manager mengubah saldo cuti secara langsung → ditolak.
- **NT-12** HR Admin memutus pengajuan miliknya sendiri → ditolak (self-approval).
- **NT-13** Pengguna tanpa `user:manage` (mis. HR Admin atau Manager) mencoba reset password pengguna lain → ditolak; respons reset yang diizinkan tidak memuat plaintext.
- **NT-14** HR Admin atau Manager mencoba mengubah pengaturan perusahaan (`/company-settings`) → ditolak.
- **NT-15** Pemegang `work_location:manage` mencoba mengubah radius/akurasi/tenggang/jadwal melalui endpoint kebijakan → ditolak; pemegang `attendance_config:manage` mencoba mengubah nama/koordinat/zona melalui endpoint identitas → ditolak.
- **NT-16** Employee mencoba membuka daftar lokasi kerja tenant → ditolak; hanya lokasi yang ditugaskan kepadanya yang dapat dibaca.
- **NT-17** Employee mencoba membaca data karyawan lain → ditolak/tidak ditemukan.
- **NT-18** Manager mencoba membaca data karyawan di luar bawahan langsung → ditolak/tidak ditemukan.
- **NT-19** Pengguna mencoba menghapus karyawan (`DELETE /employees/{id}`) → ditolak; endpoint tidak tersedia; data tetap ada.
- **NT-20** HR Admin tenant A mencoba mengakses/mengubah karyawan tenant B → tidak ditemukan; tidak ada perubahan.

Setiap izin positif minimal punya satu uji positif dan satu uji negatif. Bukti eksekusi dilaporkan QA ([[TEST-STRATEGY]]).

## 9. Open questions

- Apakah HR Admin boleh melihat detail alasan cuti medis, atau dibatasi? (Open)
- Apakah Company Admin juga boleh menjadi approver? Matriks saat ini: tidak. (Open)
- Apakah HR Admin juga boleh melakukan reset password operasional, atau tetap hanya Company Admin melalui `user:manage`? (Open)
- Apakah Manager boleh melihat saldo cuti bawahan? Matriks saat ini: tidak (hanya self). (Open)
- Apakah tampilan kehadiran tim untuk Manager masuk MVP berikutnya? (Deferred/Open)
- Kewenangan pembuatan akun karyawan: alur demo menyebut HR Admin membuat karyawan beserta akunnya, sedangkan `user:manage` saat ini hanya Company Admin. (Open)
- Apakah Manager `employee:read:team` mencakup daftar bawahan atau hanya detail per karyawan, dan bagaimana penyelarasannya dengan [[API-CONTRACT]]? (Open)
- Apakah semua pemegang `employee:manage` boleh melihat seluruh data pribadi karyawan (tanggal lahir, alamat, kontak) atau perlu pembatasan field-level? (Open)
- Format kode izin final menunggu [[API-CONTRACT]]. (Open)

## 10. Related documents

- [[DECISION-REGISTER]]
- [[BRD-ATTENDANCE]]
- [[BRD-LEAVE]]
- [[SRS-ATTENDANCE]]
- [[SRS-LEAVE]]
- [[SRS-EMPLOYEE]]
- [[SECURITY-DESIGN]]
- [[API-CONTRACT]]
- [[DATABASE-DESIGN]]
- [[TEST-STRATEGY]]
- [[GLOSSARY]]

## Change history

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-17 | Memisahkan `work_location:manage` dan `attendance_config:manage` (radius, akurasi, tenggang, jadwal, zona waktu) untuk M-07; menambahkan reset password di bawah `user:manage` (D-014/D-017), kebijakan password (D-022), login (D-019); menyelaraskan otoritas jenis cuti/hari libur (D-015); menambah NT-13; mencatat konvensi bahasa D-013. | BA |
| 2026-12-18 | Menyelaraskan M-07 dengan pembagian endpoint final: `work_location:manage` untuk identitas lokasi (nama, koordinat, zona IANA) via `PATCH /work-locations/{id}`; `attendance_config:manage` untuk radius/akurasi/tenggang/jadwal/hari kerja via `PATCH /work-locations/{id}/attendance-policy`; `company_settings:manage` untuk profil/default kebijakan; `user:manage` untuk reset password. Menetapkan aturan baca lokasi kerja; memisahkan baris enforcement; menambah NT-14/NT-15/NT-16; mencatat OQ kepemilikan field `POST /work-locations`. | BA |
| 2026-12-18 | Menutup keputusan lanjutan: `GET /work-locations*` untuk `work_location:manage` ATAU `attendance_config:manage` ATAU `employee:manage` (read-only, tenant-scoped; Employee hanya lokasi yang ditugaskan, Manager tanpa daftar); `POST /work-locations` dan `is_active` di bawah `work_location:manage` dengan field kebijakan diinisialisasi dari default tenant; menghapus OQ terkait. Tidak ada kode error di matriks sehingga L-9 tidak memerlukan perubahan. | BA |
| 2026-12-18 | Finalisasi izin karyawan: `employee:manage` (Company Admin, HR Admin; create/read/update tanpa delete), `employee:read:own` (Employee), `employee:read:team` (Manager, bawahan langsung), baris delete eksplisit `–`; menyelaraskan `user:manage` sebagai pemilik akun/peran/penautan akun; menambah aturan objek, enforcement, NT-17..NT-20, dan OQ akun/manager/field pribadi; menautkan [[SRS-EMPLOYEE]]. | BA |
| 2026-12-18 | Follow-up kontrak EMP: menegaskan Manager hanya `employee:read:team` + `employee:read:own` tanpa baca tenant-wide; menyelaraskan rujukan AC-EMP sampai 021; konflik kewenangan pembuatan akun (HR Admin demo vs `user:manage`) tetap OQ founder. | BA |
| 2026-12-18 | Review final SYS/EMP (L-3): menegaskan `users.employee_id` sebagai tautan otoritatif dan `user_id` pada Employee sebagai proyeksi baca yang tidak diterima create/update. | BA |
