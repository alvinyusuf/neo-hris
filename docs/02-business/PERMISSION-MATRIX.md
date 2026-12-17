---
id: PERMISSION-MATRIX-001
type: permission-matrix
status: proposed
owner: BA
created: 2026-12-17
updated: 2026-12-17
tags: [hris, security, rbac, authorization]
---

# Permission Matrix — MVP HRIS

## 1. Purpose and scope

Matriks ini memetakan peran MVP ke izin tingkat sumber daya dan aturan scoping tingkat objek untuk modul yang masuk MVP (kehadiran, cuti, karyawan/organisasi, dashboard, pengaturan). Arsitektur otorisasi berbasis izin (permission-based) mengikuti D-005 sehingga peran dapat berkembang tanpa mengubah pemeriksaan inti. Keputusan akses: D-005, D-009, D-015 ([[DECISION-REGISTER]]).

Matriks ini adalah kontrak bisnis; penamaan izin dan penegakan teknis dirinci bersama [[API-CONTRACT]] dan [[SECURITY-DESIGN]]. Perilaku fungsional: [[SRS-ATTENDANCE]], [[SRS-LEAVE]].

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
| `attendance_config:manage` | work_location/schedule | update | Radius, akurasi, tenggang, jadwal, zona waktu |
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
| `employee:manage` | employee | create/update | Data karyawan |
| `user:manage` | user | create/update | Akun dan peran |
| `company_settings:manage` | company | update | Pengaturan perusahaan |
| `dashboard:read:tenant` | dashboard | read | Ringkasan HR |
| `audit_log:read` | audit_log | read | Melihat audit (tampilan belum ada di MVP) |

## 4. Matrix

Legenda: ✓ = diizinkan; – = tidak diizinkan; Self = hanya objek milik sendiri; Team = hanya bawahan langsung.

| Resource | Action | Company Admin | HR Admin | Manager | Employee |
|---|---|---|---|---|---|
| attendance_event | clock | – | – | Self | Self |
| attendance_event | read | Tenant | Tenant | Self | Self |
| work_location/schedule | manage | ✓ | – | – | – |
| leave_request | create | – | – | Self | Self |
| leave_request | read | Tenant | Tenant | Team | Self |
| leave_request | decide | – | Fallback | Team | – |
| leave_request | cancel (PENDING) | – | – | Self | Self |
| leave_request | cancel (APPROVED) | – | ✓ | – | – |
| leave_balance | read | Tenant | Tenant | Self | Self |
| leave_type | manage | ✓ | ✓ | – | – |
| holiday | manage | ✓ | ✓ | – | – |
| employee | manage | ✓ | ✓ | – | – |
| user | manage | ✓ | – | – | – |
| company_settings | manage | ✓ | – | – | – |
| dashboard | read | Tenant | Tenant | – | – |
| audit_log | read | ✓ | ✓ | – | – |

Catatan:
- HR Admin `decide` hanya sebagai **fallback** ketika karyawan tidak memiliki manager, dan tetap tunduk pada larangan self-approval.
- Manager `read`/`decide` cuti hanya untuk bawahan langsung (D-015); kehadiran tim tidak termasuk MVP.
- Tampilan audit log belum ada di MVP; izin disiapkan untuk masa depan.

## 5. Object-level rules

Aturan tingkat objek tidak dapat ditegakkan oleh guard rute saja; wajib diperiksa di service/domain.

- **Employee:** hanya objek milik principal (`employee_id = principal.employee_id`) untuk kehadiran, pengajuan, dan saldo.
- **Manager:** hanya bawahan langsung (`target.manager_id = principal.employee_id`). Tidak berlaku untuk karyawan lain, peer, atau atasan.
- **HR Admin:** seluruh tenant, tetapi tidak boleh memutus pengajuan miliknya sendiri (separasi tugas).
- **Company Admin:** seluruh tenant untuk administrasi; bukan approver otomatis.
- **Tenant:** selalu dari principal; `tenant_id` dari body/query/header klien tidak dipercaya (D-009).
- **Status objek:** pembatalan APPROVED hanya oleh HR/Admin; keputusan hanya pada PENDING.

## 6. Tenant and separation-of-duties rules

- **Isolasi tenant (D-009):** semua query data perusahaan dibatasi `tenant_id` dari principal. Relasi lintas tenant ditolak.
- **Tanpa self-approval:** approver ≠ pemohon untuk setiap peran, termasuk HR Admin fallback dan Manager.
- **Satu tingkat (MVP):** approver adalah manager langsung atau HR Admin fallback; tidak ada eskalasi berjenjang.
- **Pemisahan administratif:** hanya Company Admin yang mengelola `user` dan `company_settings`; HR Admin mengelola operasional HR.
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
| `attendance_config:manage` | Ya | Tenant | NT-07 |
| `user:manage` / `company_settings:manage` | Ya | Tenant; peran Company Admin | NT-07 |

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

Setiap izin positif minimal punya satu uji positif dan satu uji negatif. Bukti eksekusi dilaporkan QA ([[TEST-STRATEGY]]).

## 9. Open questions

- Apakah HR Admin boleh melihat detail alasan cuti medis, atau dibatasi? (Open)
- Apakah Manager boleh melihat saldo cuti bawahan? Matriks saat ini: tidak (hanya self). (Open)
- Apakah Company Admin juga boleh menjadi approver? Matriks saat ini: tidak. (Open)
- Apakah tampilan kehadiran tim untuk Manager masuk MVP berikutnya? (Deferred/Open)
- Format kode izin final menunggu [[API-CONTRACT]]. (Open)

## 10. Related documents

- [[DECISION-REGISTER]]
- [[BRD-ATTENDANCE]]
- [[BRD-LEAVE]]
- [[SRS-ATTENDANCE]]
- [[SRS-LEAVE]]
- [[SECURITY-DESIGN]]
- [[API-CONTRACT]]
- [[DATABASE-DESIGN]]
- [[TEST-STRATEGY]]
- [[GLOSSARY]]
