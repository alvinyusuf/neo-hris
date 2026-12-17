---
id: HRIS-MVP-001
type: mvp-scope
status: proposed
owner: PM
version: 1.0
tags:
  - hris
  - mvp
aliases:
  - HRIS MVP Demo
---

# HRIS — Scope MVP Demo

> Acuan pembangunan aplikasi demo. Gambaran produk lengkap ada di `HRIS-basic-knowledge.md`. Scope ini masih usulan.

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

---

## Related knowledge

- [[INDEX]]
- [[HRIS-basic-knowledge]]
- [[BRD-ATTENDANCE]]
- [[BRD-LEAVE]]
- [[SRS-ATTENDANCE]]
- [[SRS-LEAVE]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[TEST-STRATEGY]]
