---
tags: [hris, product]
id: HRIS-MVP-001
type: mvp-scope
status: approved
owner: PM
version: 1.2
created: 2026-12-17
updated: 2026-12-30
tags:
  - hris
  - mvp
aliases:
  - HRIS MVP Demo
---

# Neora — Scope MVP Demo

> Acuan scope demo Neora, produk HRIS milik NEOPRISM. Lihat [[HRIS-basic-knowledge]] untuk gambaran produk dan [[NEORA-PRODUCT-IDENTITY]] untuk ketentuan nama produk (D-059). Scope ini telah disetujui founder (D-004) dengan lampiran kebijakan untuk rincian yang masih perlu ditentukan; lihat Annex A.

## 1. Tujuan

Calon klien memahami manfaat aplikasi dengan **melihat dan mencobanya**, tanpa perlu mempelajari daftar fitur atau paket. Paket Basic/Pro tidak ditampilkan di aplikasi demo.

## 2. Alur Demo

| Langkah | Peran | Perangkat | Yang ditunjukkan |
|---|---|---|---|
| 1 | HR Admin | Web | Menambah karyawan baru beserta akunnya |
| 2 | Employee | Mobile | Login dan clock in dengan GPS |
| 3 | HR Admin | Web | Kehadiran karyawan tersebut langsung terlihat |
| 4 | Employee | Mobile | Mengajukan cuti |
| 5 | Manager | Web | Menyetujui cuti |
| 6 | Employee | Mobile | Melihat status disetujui dan saldo cuti berkurang |
| 7 | HR Admin | Web | Dashboard merangkum semuanya |

Fitur yang mendukung alur ini didahulukan.

## 3. Scope

| Modul | Masuk MVP | Ditunda |
|---|---|---|
| System | Login, user, 4 peran tetap, reset password oleh admin, pengaturan perusahaan | Permission kustom, tampilan audit log, import/export |
| Organization | Departemen, jabatan, atasan langsung, lokasi kerja | Divisi, job level, org chart |
| Employee | Daftar, profil, data pribadi dan pekerjaan, kontak, kontak darurat, status | Riwayat, upload dokumen |
| Attendance | Clock in/out GPS dengan radius lokasi, riwayat, rekap, tanda terlambat | Koreksi, approval, metode lain |
| Leave | Jenis cuti, saldo, pengajuan, approval satu tingkat, riwayat, hari libur | Approval berjenjang, lampiran |
| ESS (mobile) | Profil, clock in/out, riwayat, cuti, status pengajuan | Push notification, akses dokumen, pengajuan ubah data |
| Dashboard | Jumlah karyawan, hadir hari ini, terlambat, cuti menunggu | Laporan lengkap, ekspor |

HR Administration dan Payroll tidak masuk MVP.

## 4. Yang Tetap Disiapkan Sejak Awal

Agar demo bisa diteruskan menjadi produk:

- `tenant_id` di semua tabel data perusahaan.
- Struktur folder per modul.
- Absensi lewat `AttendanceProvider`, dengan GPS sebagai adapter pertama.
- Cek hak akses di backend.
- Pencatatan audit log di backend, walau belum ada tampilannya.
- Ketergantungan modul dijaga: `ATT` mengambil data lokasi kerja melalui `EMP`, dan `EMP` bergantung pada `ORG` (lihat [[HRIS-basic-knowledge]] §5.1). Modul tidak membaca tabel modul lain secara langsung.

Redis baru diperlukan saat ada notifikasi atau job terjadwal.

## 5. Halaman

**Web:** Login, Dashboard, Karyawan (daftar, detail, form), Organisasi, Kehadiran, Cuti (pengajuan dan approval), Pengaturan.

**Mobile:** Login, Beranda (tombol clock in/out), Riwayat kehadiran, Cuti (saldo, form, status), Profil.

## 6. Tabel Database Awal

| Kelompok | Tabel |
|---|---|
| System | `tenants`, `users`, `audit_logs` |
| Organization | `departments`, `positions`, `work_locations` |
| Employee | `employees`, `emergency_contacts` |
| Attendance | `attendance_events`, `attendance_days` |
| Leave | `leave_types`, `leave_balances`, `leave_requests`, `holidays` |

Atasan langsung disimpan sebagai `manager_id` di `employees`, dan peran disimpan di `users`.

## 7. Urutan Pengerjaan

- [ ] 1. Setup monorepo, database, dan Prisma
- [ ] 2. Login dan peran
- [ ] 3. Organisasi dan karyawan
- [ ] 4. Absensi: API, lalu mobile, lalu web
- [ ] 5. Cuti: API, lalu mobile, lalu approval di web
- [ ] 6. Dashboard
- [ ] 7. Data contoh fiktif dan reset demo
- [ ] 8. Uji alur demo dari awal sampai akhir di HP asli

## 8. Kriteria Siap Demo

- Tujuh langkah di bagian 2 berjalan tanpa error.
- Data contoh terlihat realistis dan tidak memakai data asli.
- Tidak ada menu kosong atau tombol yang belum berfungsi.
- Demo bisa direset ke kondisi awal sebelum bertemu klien berikutnya.

## Annex A — Policy Decisions and Open Details

> Lampiran ini merangkum keputusan founder yang sudah disetujui untuk MVP. Rincian aturan bisnis tetap merujuk ke [[DECISION-REGISTER]] dan BRD/SRS terkait. Nilai numerik di bawah adalah **konfigurasi demo**, bukan aturan hukum universal.

### A.1 Keputusan yang disetujui (D-004 s.d. D-016)

| ID | Topik | Ringkasan |
|---|---|---|
| D-004 | Batas MVP | Batas scope §3 disetujui dengan lampiran kebijakan; tanpa perluasan scope tanpa persetujuan founder. |
| D-005 | Set peran MVP | 4 peran: Company Admin, HR Admin, Manager, Employee. Super Admin ditunda. Otorisasi berbasis permission. |
| D-006 | Kebijakan absensi | Zona waktu IANA per lokasi; waktu disimpan UTC; radius GPS 100 m (demo); ambang akurasi 50 m sebagai quality gate; grace 15 menit; idempotency key; online-only; clock-in ditolak bila izin lokasi ditolak; event absensi append-only; ringkasan harian memakai clock-in pertama dan clock-out terakhir. |
| D-007 | Kebijakan cuti | Hak 12 hari (demo); grant tahunan; tahun kalender; tanpa carry-over; akhir pekan dan hari libur dikecualikan; saldo dipotong saat approval; pengajuan pending dihitung pada validasi saldo; cuti setengah hari ditunda; pembatalan pending diizinkan; fallback manager adalah HR Admin. |
| D-008 | Autentikasi | JWT akses singkat + refresh token berputar (hash, reuse detection); pencabutan sesi; httpOnly cookie untuk web; secure storage untuk Flutter; Argon2id. |
| D-009 | Isolasi tenant | Shared schema dengan `tenant_id` via Prisma extension; tenant hanya dari principal terautentikasi; cross-tenant ditolak; tes integrasi negatif wajib. |
| D-010 | Kepemilikan mobile | Agent `mobile-engineer` (Flutter/Dart); `fe` tetap khusus Next.js web. |
| D-011 | Deployment | Docker Compose + PostgreSQL untuk lokal; demo hosted sebagai target; biaya VPS ditunda; HTTPS wajib untuk uji GPS di perangkat fisik. |
| D-012 | Organisasi demo | Perusahaan fiktif dengan sekitar 50 karyawan. |
| D-013 | Bahasa dokumentasi | Bahasa Indonesia untuk dokumentasi produk/bisnis; Inggris untuk engineering. |
| D-014 | Reset password | Reset oleh admin menerbitkan password sementara dan memaksa ganti password saat login berikutnya. |
| D-015 | Cakupan akses | Manager hanya mengakses direct report; Company Admin memiliki akses administratif tingkat perusahaan. |
| D-016 | Cuti setengah hari | Ditunda dari MVP. |

Untuk layar Karyawan, D-058 mengklarifikasi D-031 dalam [[DECISION-REGISTER]]. Manager dapat melihat data dirinya sendiri pada daftar dan membuka detail bawahan langsung. Daftar bawahan tetap di luar MVP.

### A.2 Konfigurasi numerik demo

| Parameter | Nilai demo | Catatan |
|---|---|---|
| Radius geofence GPS | 100 m | Konfigurasi demo (D-006). |
| Ambang akurasi GPS | 50 m | Quality gate, **tidak memperluas radius geofence**. |
| Grace periode keterlambatan | 15 menit | Konfigurasi demo (D-006). |
| Hak cuti tahunan | 12 hari | Konfigurasi demo (D-007), bukan aturan hukum universal. |

Semua nilai dapat dikonfigurasi dan tidak boleh di-hardcode. Nilai ini bukan kebijakan hukum.

### A.3 Peran MVP

MVP memakai **4 peran tetap**: Company Admin, HR Admin, Manager, dan Employee. Super Admin adalah peran tingkat platform (tim penyedia) dan **ditunda** dari MVP demo (D-005). Dokumen visi [[HRIS-basic-knowledge]] §2 menyebut 5 peran termasuk Super Admin; untuk MVP, daftar itu dipersempit ke 4 peran di atas.

### A.4 Kepemilikan implementasi

- Mobile ESS: agent `mobile-engineer` (Flutter/Dart).
- Web: agent `fe` (Next.js).

Tanggung jawab tidak dicampur (D-010).

### A.5 Rincian kebijakan: yang sudah diputuskan dan yang masih terbuka

Keputusan berikut sudah disetujui founder dan tidak lagi terbuka (lihat [[DECISION-REGISTER]]):

- **Reset password (D-014, D-017):** reset oleh admin memakai password sementara yang diberikan admin. Server memvalidasi kebijakan, menyimpan hanya hash Argon2id, mencabut semua sesi, menetapkan `must_change_password = true`, mengembalikan HTTP 204, dan tidak pernah mengembalikan atau mencatat plaintext password. Pengiriman lewat email ditunda.
- **Kebijakan password (D-022):** minimum 12 karakter, passphrase didukung, tanpa aturan komposisi wajib, hashing Argon2id, rate limiting autentikasi, dan tanpa kedaluwarsa berkala paksa di MVP.
- **Login (D-019):** company code + email + password. Company code opsional bila email unik pada satu tenant, dan wajib untuk klien hosted bila email cocok dengan beberapa tenant. Pesan error tidak mengungkap keberadaan tenant atau keanggotaan pengguna.
- **Retensi data lokasi (D-023):** konfigurasi demo 90 hari, dapat dikonfigurasi, dengan strategi purge terdokumentasi; catatan bisnis absensi dipisahkan dari data lokasi presisi bila memungkinkan. Retensi produksi memerlukan verifikasi legal/regulasi; 90 hari bukan klaim kepatuhan universal.

Item berikut tetap terbuka; jangan dianggap final:

- Rincian profil perusahaan demo selain perkiraan ~50 karyawan (nama fiktif, departemen, struktur organisasi).
- Parameter autentikasi yang belum diputuskan: masa berlaku token dan password sementara, detail cookie/CSRF, serta mekanisme lockout selain rate limiting.
- Angka retensi data lokasi final untuk produksi (menunggu verifikasi legal/regulasi).

### A.6 Kontrak teknis

Kontrak teknis belum final dan belum boleh dianggap sebagai bukti implementasi:

- [[BRD-ATTENDANCE]], [[BRD-LEAVE]] — masih `proposed`.
- [[SRS-ATTENDANCE]], [[SRS-LEAVE]] — tersedia sebagai `proposed`, menunggu review dan approval.
- [[SYSTEM-ARCHITECTURE]], [[DATABASE-DESIGN]], [[API-CONTRACT]], [[SECURITY-DESIGN]] — perlu direkonsiliasi dengan keputusan di atas sebelum dipakai sebagai kontrak implementasi.

## Change history

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-17 | Status MVP disetujui founder (D-004) dan ditambahkan Annex A berisi keputusan D-004 s.d. D-016, konfigurasi numerik demo, set 4 peran, kepemilikan implementasi, dan item terbuka. Scope dan alur demo tidak berubah. | PM |
| 2026-12-17 | Annex A.5 diperbarui untuk keputusan yang sudah disetujui (D-017 reset password, D-019 login company code, D-022 kebijakan password, D-023 retensi lokasi); ketergantungan modul `ATT`→`EMP`→`ORG` dicatat; parameter yang benar-benar terbuka dipertahankan. Alur 7 langkah dan tabel scope tidak berubah. | PM |
| 2026-12-29 | Mencatat klarifikasi D-058 untuk layar Karyawan. | PM |
| 2026-12-30 | Menerapkan nama Neora (D-059) pada judul dan pengantar. Scope, alur demo, dan isi Annex A tetap berlaku. | PM |

---

## Related knowledge

- [[INDEX]]
- [[DECISION-REGISTER]]
- [[HRIS-basic-knowledge]]
- [[BRD-ATTENDANCE]]
- [[BRD-LEAVE]]
- [[SRS-ATTENDANCE]]
- [[SRS-LEAVE]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[TEST-STRATEGY]]
