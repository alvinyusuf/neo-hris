---
tags: [hris, product]
id: HRIS-PRODUCT-001
type: product-overview
status: draft
owner: PM
version: 0.5
created: 2026-12-17
updated: 2026-12-30
tags:
  - hris
  - product
aliases:
  - HRIS Basic Knowledge
---

# Neora — Gambaran Produk

> Status: Draf v0.5. Bagian bertanda **(usulan)** belum diputuskan dan perlu dikonfirmasi. Nama produk telah disetujui melalui D-059.

## 1. Ringkasan

Neora adalah Human Resource Information System (HRIS) milik NEOPRISM untuk mengelola data karyawan, organisasi, kehadiran, cuti, dan administrasi HR dalam satu sistem. Ketentuan nama produk tercatat di [[NEORA-PRODUCT-IDENTITY]].

Tujuan produk:

- **Modular**: setiap fitur utama dapat diaktifkan atau dinonaktifkan.
- **Dapat dijual bertingkat**: tersedia paket Basic dan Pro.
- **Dapat dikustomisasi**: mengikuti kebutuhan tiap klien tanpa merusak produk inti.

Fungsi project saat ini:

- **Produk demo** untuk ditunjukkan ke klien dan untuk reach out calon klien.
- **Siap diimplementasikan** jika klien tertarik, sehingga demo dibangun di atas fondasi yang sama dengan produk asli.

## 2. Pengguna dan Peran

Peran MVP bersifat tetap: **empat peran** (D-005, D-025). Otorisasi di backend berbasis permission, sehingga peran dapat berkembang tanpa mengubah kontrak akses.

| Peran MVP | Tanggung jawab utama |
|---|---|
| Company Admin | Mengatur perusahaan, user, peran, dan konfigurasi tingkat perusahaan |
| HR Admin | Mengelola data karyawan, kontrak, cuti, dan kehadiran |
| Manager | Menyetujui pengajuan dan memantau direct report |
| Employee | Clock in/out, mengajukan cuti, melihat data pribadi (ESS) |

### 2.1 Super Admin (ditunda, bukan peran MVP)

Super Admin adalah peran **tingkat platform/penyedia**: mengelola sistem, paket, dan modul aktif lintas tenant (tim penyedia). Peran ini tetap bagian dari **visi produk jangka panjang**, tetapi **ditunda dan tidak termasuk dalam MVP demo** (D-005). MVP hanya memakai empat peran di tabel atas; Super Admin tidak boleh dianggap sebagai peran MVP.

Bila visi produk nanti membutuhkan peran platform kelima (misalnya operator atau dukungan tingkat penyedia), peran itu ditambahkan melalui keputusan produk tersendiri, bukan sebagai perluasan diam-diam dari scope MVP.

## 3. Daftar Modul dan Fitur

### 3.1 Employee Management (`EMP`)

| Fitur | Keterangan |
|---|---|
| Employee database | Data induk seluruh karyawan |
| Employee profile | Tampilan ringkas satu karyawan |
| Personal information | Nama, tanggal lahir, dan data pribadi lain |
| Employment information | Tanggal bergabung, jenis hubungan kerja, posisi |
| Employee ID | Nomor unik karyawan, formatnya dapat diatur |
| Contact information | Telepon, email, alamat |
| Emergency contact | Kontak yang dihubungi saat darurat |
| Document management | Unggah dan simpan dokumen karyawan |
| Employee status | Aktif, probation, kontrak, resign, dan lainnya |
| Employee history | Riwayat posisi, departemen, dan status |
| Employee directory | Daftar dan pencarian karyawan |

### 3.2 Organization Management (`ORG`)

| Fitur | Keterangan |
|---|---|
| Company management | Profil perusahaan |
| Division management | Data divisi |
| Department management | Data departemen |
| Position management | Data jabatan |
| Job level | Tingkatan jabatan |
| Organizational chart | Bagan struktur organisasi |
| Reporting manager | Relasi atasan langsung |
| Work location | Lokasi kerja atau cabang |

### 3.3 Attendance Management (`ATT`)

| Fitur | Keterangan |
|---|---|
| Clock in / clock out | Pencatatan jam masuk dan pulang |
| Attendance records | Riwayat kehadiran |
| Late arrival tracking | Deteksi keterlambatan |
| Early departure tracking | Deteksi pulang lebih awal |
| Attendance correction request | Pengajuan koreksi data |
| Attendance approval | Persetujuan oleh atasan atau HR |
| Attendance summary | Rekap per periode |

### 3.4 Leave Management (`LEV`)

| Fitur | Keterangan |
|---|---|
| Leave types | Jenis cuti yang dapat diatur |
| Leave balance | Sisa jatah cuti |
| Leave request | Pengajuan cuti |
| Leave approval | Persetujuan berjenjang |
| Leave history | Riwayat cuti |
| Public holiday calendar | Kalender hari libur |
| Sick leave | Cuti sakit, dapat disertai lampiran |
| Permission request | Pengajuan izin |

### 3.5 Employee Self Service (`ESS`)

| Fitur | Keterangan |
|---|---|
| Personal profile | Karyawan melihat profilnya |
| Attendance history | Riwayat kehadiran pribadi |
| Leave request | Mengajukan cuti |
| Leave balance | Melihat sisa cuti |
| Document access | Mengakses dokumen pribadi |
| Profile update request | Mengajukan perubahan data |
| Notifications | Pemberitahuan |
| Request status tracking | Memantau status pengajuan |

ESS adalah antarmuka karyawan atas data modul lain. Menu kehadiran dan cuti hanya muncul jika modul `ATT` dan `LEV` aktif.

### 3.6 HR Administration (`HRA`)

| Fitur | Keterangan |
|---|---|
| Employee onboarding | Checklist karyawan baru |
| Employee offboarding | Checklist karyawan keluar |
| Employee status changes | Promosi, mutasi, perubahan status |
| Contract management | Data dan masa berlaku kontrak |
| Contract expiration reminders | Pengingat kontrak akan habis |
| Document expiration reminders | Pengingat dokumen akan kedaluwarsa |
| Internal announcement | Pengumuman internal |
| HR calendar | Agenda HR |

### 3.7 Reporting and Dashboard (`RPT`)

| Fitur | Keterangan |
|---|---|
| Employee headcount | Jumlah karyawan |
| Employee demographic | Komposisi karyawan |
| Employee status summary | Rekap status |
| Attendance summary | Rekap kehadiran |
| Leave summary | Rekap cuti |
| Department summary | Rekap per departemen |
| Employee turnover | Tingkat keluar-masuk karyawan |
| Export reports | Ekspor laporan (format usulan: Excel, CSV, PDF) |

### 3.8 System Administration and Security (`SYS`)

| Fitur | Keterangan |
|---|---|
| User management | Akun pengguna |
| Role based access control (RBAC) | Hak akses berdasarkan peran |
| Permission management | Pengaturan izin per aksi |
| Admin dashboard | Ringkasan untuk admin |
| Audit logs | Jejak perubahan dan aktivitas |
| Login and authentication | Proses masuk |
| Password management | Reset dan kebijakan kata sandi |
| Data import/export | Impor dan ekspor data |
| Company settings | Konfigurasi perusahaan |
| Notification settings | Konfigurasi notifikasi |

### 3.9 Payroll (`PAY`), khusus Pro

Payroll sudah masuk rencana. Rincian fitur berikut masih **(usulan)**:

| Fitur | Keterangan |
|---|---|
| Salary components | Gaji pokok, tunjangan, potongan |
| Payroll run | Proses gaji per periode, dengan persetujuan |
| Attendance and leave integration | Potongan dan lembur dari data kehadiran |
| PPh 21 | Perhitungan pajak penghasilan |
| BPJS | Kesehatan dan Ketenagakerjaan |
| THR | Tunjangan Hari Raya, termasuk prorata |
| Payslip | Slip gaji di web dan mobile |

## 4. Paket Basic dan Pro (usulan)

Pembagian ini **belum final**. Patokannya: Basic berisi kebutuhan harian, Pro berisi otomasi, administrasi lanjutan, dan payroll.

| Modul | Basic | Pro |
|---|---|---|
| `SYS` System & Security | Ya (audit log dan RBAC standar) | Ya (ditambah permission kustom) |
| `EMP` Employee | Ya | Ya |
| `ORG` Organization | Ya (tanpa org chart) | Ya (lengkap) |
| `ATT` Attendance | Clock in/out dengan GPS, riwayat, rekap | Ditambah tracking telat/pulang awal, koreksi, approval, metode lain (mis. fingerprint) |
| `LEV` Leave | Ya (approval satu tingkat) | Ya (approval berjenjang) |
| `ESS` Self Service | Ya | Ya |
| `HRA` HR Administration | Tidak | Ya |
| `PAY` Payroll | Tidak | Ya |
| `RPT` Reporting | Headcount, rekap kehadiran dan cuti | Semua laporan |

Kustomisasi khusus klien ditawarkan terpisah sebagai add-on, untuk paket apa pun.

## 5. Prinsip Modularitas

### 5.1 Ketergantungan antar modul

| Modul | Bergantung pada |
|---|---|
| `SYS` | Tidak ada (core) |
| `ORG` | `SYS` |
| `EMP` | `SYS`, `ORG` |
| `ATT` | `EMP` |
| `LEV` | `EMP` |
| `ESS` | `EMP` (opsional: `ATT`, `LEV`) |
| `HRA` | `EMP`, `ORG` |
| `PAY` | `EMP`, `ATT`, `LEV` |
| `RPT` | `EMP` (opsional: `ATT`, `LEV`) |

`SYS`, `ORG`, dan `EMP` adalah **core** yang selalu aktif.

### 5.2 Aturan pengembangan (usulan)

1. Setiap modul memiliki folder, tabel, API, dan permission sendiri.
2. Modul tidak membaca tabel modul lain secara langsung. Gunakan service atau event.
3. Aktivasi modul dan fitur dikendalikan lewat **feature flag** per perusahaan.
4. Pembatasan paket diperiksa di backend, bukan hanya disembunyikan di tampilan.
5. Menonaktifkan modul tidak menghapus datanya.

## 6. Strategi Kustomisasi (usulan)

Urutan pilihan, dari yang paling disarankan:

1. **Konfigurasi**: jenis cuti, jam kerja, format Employee ID, alur approval.
2. **Custom field**: kolom tambahan pada data karyawan.
3. **Template**: dokumen, notifikasi, dan laporan per klien.
4. **Extension**: modul tambahan khusus klien yang terhubung lewat API atau event.

Hindari menyalin seluruh kode (fork) untuk tiap klien, karena pembaruan dan perbaikan bug menjadi sulit.

## 7. Aturan Bisnis Awal (usulan)

- Setiap karyawan memiliki Employee ID yang unik dalam satu perusahaan.
- Karyawan yang keluar dinonaktifkan, bukan dihapus, agar riwayat tetap ada.
- Perubahan data lewat ESS berlaku setelah disetujui HR.
- Saldo cuti berkurang saat pengajuan disetujui.
- Perubahan data penting dicatat di audit log.
- Data pribadi karyawan hanya dapat diakses oleh peran yang berwenang.

## 8. Istilah

| Istilah | Arti |
|---|---|
| Tenant | Satu perusahaan klien di dalam sistem |
| Module | Kelompok fitur yang dapat diaktifkan atau dinonaktifkan |
| RBAC | Hak akses berdasarkan peran |
| Onboarding / Offboarding | Proses karyawan masuk / keluar |
| Turnover | Tingkat karyawan yang keluar dalam suatu periode |

## 9. Tech Stack

| Bagian | Teknologi |
|---|---|
| Backend | NestJS |
| Frontend web | Next.js |
| Mobile | Flutter |
| Database | PostgreSQL |
| Cache dan antrean job | Redis (dengan BullMQ, usulan) |
| ORM | Prisma |
| Penyimpanan file (usulan) | Object storage kompatibel S3, mis. MinIO |
| Deployment (usulan) | Docker Compose |

**ORM:** Prisma dipilih dari opsi Prisma/Drizzle karena skema terpusat dan alur migrasinya mudah diikuti, cocok untuk instalasi di banyak server.

Struktur repository **(usulan)**:

```
apps/
  api/        # NestJS, satu folder module per modul HRIS
  web/        # Next.js (admin, HR, manager, ESS)
  mobile/     # Flutter, aplikasi ESS
packages/
  shared/     # tipe dan validasi TypeScript untuk api dan web
```

Flutter memakai Dart, sehingga tidak berbagi kode dengan backend. Kontrak API dijaga lewat spesifikasi **OpenAPI**, lalu client Dart dibuat otomatis darinya.

Backend memakai pendekatan **modular monolith**: satu aplikasi, dengan batas antar modul yang tegas.

## 10. Deployment

Satu codebase untuk dua model:

| Model | Lokasi | Pengelola | Catatan |
|---|---|---|---|
| Hosted | Server penyedia | Penyedia | Multi-tenant, data tiap perusahaan dipisahkan dengan `tenant_id` |
| Self-hosted | Server klien | Disepakati per kontrak | Satu tenant, dipasang lewat Docker Compose |

Ketentuan **(usulan)**:

- Semua pengaturan lewat environment variable, tanpa nilai khusus klien di dalam kode.
- Modul aktif ditentukan oleh konfigurasi lisensi (Basic atau Pro).
- Migrasi database berjalan otomatis dan aman saat upgrade.
- Ada prosedur backup dan restore yang terdokumentasi.
- Tidak bergantung pada layanan cloud tertentu.

## 11. Aplikasi Mobile (ESS)

Fokus untuk karyawan:

- Login
- Clock in / clock out
- Riwayat kehadiran
- Pengajuan dan saldo cuti
- Status pengajuan dan notifikasi
- Profil, dokumen, dan pengajuan perubahan data

Clock in memakai GPS. Usulan tambahan: geofence per lokasi kerja dan foto. Persetujuan oleh manager dari mobile bisa masuk tahap berikutnya. Untuk self-hosted, aplikasi perlu bisa diarahkan ke alamat server klien (misalnya lewat kode perusahaan).

## 12. Kebutuhan Demo (usulan)

- Data contoh fiktif yang lengkap: perusahaan, struktur organisasi, karyawan, kehadiran, dan cuti.
- Akun demo per peran: Company Admin, HR Admin, Manager, Employee.
- Tombol atau jadwal untuk mereset data demo.
- Toggle Basic/Pro agar perbedaan paket bisa diperlihatkan langsung.
- Jangan memakai data karyawan asli.

Urutan pengerjaan:

1. `SYS`, `ORG`, `EMP`
2. `ATT`, `LEV`, dan ESS mobile (alur paling menarik untuk demo: karyawan mengajukan dari HP, atasan menyetujui di web)
3. `RPT` dashboard
4. `HRA`
5. `PAY` (paling rumit dan terikat regulasi, dikerjakan setelah data kehadiran dan cuti stabil)

## 13. Metode Absensi

GPS adalah metode bawaan paket Basic. Metode lain dipasang sebagai **adapter** tanpa mengubah logika kehadiran.

```
GPS / Fingerprint / QR  ->  AttendanceProvider  ->  Attendance event  ->  modul ATT
```

- Setiap adapter menghasilkan data seragam: karyawan, waktu, jenis (masuk/pulang), sumber, dan bukti.
- Metode aktif diatur per perusahaan atau per lokasi kerja.
- GPS: koordinat, akurasi, radius lokasi kerja, dan deteksi lokasi palsu **(usulan)**.
- Fingerprint: integrasi bergantung pada merek dan tipe mesin. Untuk server hosted, mesin di kantor klien perlu cara mengirim data ke server.

## 14. Konteks Indonesia

Angka dan aturan disimpan sebagai **konfigurasi** dengan tanggal berlaku, bukan ditulis mati di kode. Verifikasi ulang dengan konsultan HR, pajak, atau hukum sebelum dipakai di klien.

| Area | Dampak ke sistem |
|---|---|
| Cuti tahunan | Minimal 12 hari kerja setelah 12 bulan bekerja terus-menerus |
| Cuti melahirkan (UU 4/2024) | 3 bulan pertama, dapat diperpanjang hingga 3 bulan berikutnya pada kondisi khusus |
| Pajak | PPh 21 dengan skema TER, dihitung ulang di masa pajak terakhir |
| Jaminan sosial | Iuran BPJS Kesehatan dan Ketenagakerjaan |
| THR | Dibayar paling lambat 7 hari sebelum hari raya |
| Data pribadi (UU 27/2022 dan PP 33/2026) | Kontrol akses, audit log, dasar pemrosesan, dan penanganan kebocoran |
| Biometrik | Sidik jari termasuk data pribadi spesifik, perlu pengamanan lebih ketat |
| Lokalisasi | Bahasa Indonesia, Rupiah, zona waktu WIB/WITA/WIT, hari libur dan cuti bersama |

## 15. Lisensi dan Dukungan Self-Hosted (usulan)

Bagian ini mengatur dua hal saat sistem dipasang di server klien: **hak pakai** (lisensi) dan **siapa mengurus apa** setelah terpasang (dukungan).

| Lisensi | Cara bayar | Catatan |
|---|---|---|
| Langganan tahunan | Per tahun, termasuk update dan dukungan | Pendapatan berulang |
| Beli putus + maintenance | Sekali bayar, maintenance tahunan opsional | Sering diminta klien yang ingin server sendiri |

**Usulan awal:** langganan tahunan ditambah biaya pemasangan.

Hal yang perlu ditulis dalam kontrak:

- Siapa yang mengurus server, backup, dan keamanan.
- Apakah update dan perbaikan bug termasuk.
- Jam layanan dan batas waktu respons.
- Biaya kustomisasi di luar paket.
- Akses penyedia ke server klien.
- Kepemilikan source code (umumnya tetap milik penyedia) dan data (milik klien).
- Yang terjadi jika langganan berakhir, termasuk ekspor data.

Teknisnya, modul aktif dan masa berlaku dibaca dari **license key** yang ditandatangani digital.

## 16. Belum Diputuskan

- [ ] Pembagian final paket Basic dan Pro serta harga
- [ ] Model lisensi self-hosted dan cakupan dukungan
- [ ] Rincian fitur payroll
- [ ] Merek mesin fingerprint yang akan didukung pertama

---

## Change history

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-18 | Revisi v0.4 menyelaraskan §2 dengan set peran MVP yang disetujui (D-005, D-025). | PM |
| 2026-12-30 | Revisi v0.5 menerapkan nama Neora (D-059). Visi, urutan pengerjaan, dan status usulan tetap berlaku. | PM |

## Related knowledge

- [[INDEX]]
- [[NEORA-PRODUCT-IDENTITY]]
- [[HRIS-MVP-demo]]
- [[GLOSSARY]]
- [[DECISION-REGISTER]]
- [[SYSTEM-ARCHITECTURE]]
- [[BRD-ATTENDANCE]]
- [[BRD-LEAVE]]
