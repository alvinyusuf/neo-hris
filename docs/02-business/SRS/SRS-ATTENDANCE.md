---
id: SRS-ATT-001
type: srs
status: proposed
owner: BA
created: 2026-12-17
updated: 2026-12-17
tags: [hris, attendance, functional-specification]
---

# SRS — Manajemen Kehadiran (Attendance)

> Konvensi bahasa (D-013): judul bagian mengikuti template berbahasa Inggris; prosa, tabel, dan istilah bisnis ditulis dalam Bahasa Indonesia.

## 1. Purpose and scope

Dokumen ini menjabarkan perilaku fungsional modul kehadiran MVP: clock-in/clock-out GPS, validasi lokasi dan akurasi, idempotensi, penentuan keterlambatan, ringkasan harian, serta tampilan untuk karyawan dan HR Admin. Basis bisnis ada di [[BRD-ATTENDANCE]]; keputusan founder pada D-006 ([[DECISION-REGISTER]]).

Di luar cakupan: koreksi kehadiran, approval kehadiran, integrasi fingerprint/QR, dan laporan lanjutan ([[HRIS-MVP-demo]]).

## 2. References

- [[BRD-ATTENDANCE]] — kebutuhan dan aturan bisnis (BR-ATT-xxx, BRULE-ATT-xxx).
- [[DECISION-REGISTER]] — D-005 (peran), D-006 (kebijakan kehadiran), D-009 (isolasi tenant), D-013 (bahasa), D-015 (akses manager), D-023 (retensi data lokasi).
- [[PERMISSION-MATRIX]] — otorisasi dan scoping.
- [[API-CONTRACT]] — kontrak API dan kode error final.
- [[DATABASE-DESIGN]] — skema `attendance_events`, `attendance_days`.
- [[SECURITY-DESIGN]] — privasi data lokasi.
- [[HRIS-MVP-demo]] — batas MVP.
- [[TEMPLATE-SRS]] — struktur dokumen.

## 3. Actors and permissions

| Aktor | Kemampuan di MVP |
|---|---|
| Employee | Clock-in/clock-out untuk dirinya sendiri; melihat riwayat pribadi. |
| HR Admin | Melihat event kehadiran dan ringkasan seluruh tenant. |
| Company Admin | Mengelola konfigurasi (jadwal, lokasi kerja, nilai radius/akurasi/tenggang) sesuai [[PERMISSION-MATRIX]]. |
| Manager | Pada MVP hanya self-service kehadiran; tampilan kehadiran tim **bukan** bagian MVP (D-015 berlaku untuk approval cuti). |

Semua akses wajib terautentikasi. Tenant hanya diambil dari principal terautentikasi (D-009).

## 4. Preconditions and postconditions

### Preconditions

- Pengguna terautentikasi dan aktif.
- Karyawan aktif dan memiliki lokasi kerja dengan titik koordinat serta radius.
- Konfigurasi jadwal kerja (tenant default atau override lokasi) dan ambang akurasi tersedia.
- Perangkat memberikan izin lokasi dan koneksi online.

### Postconditions

- Event kehadiran tersimpan append-only dengan timestamp UTC, atau penolakan dikembalikan tanpa event baru.
- Ringkasan harian diperbarui dari clock-in pertama dan clock-out terakhir.
- Keterlambatan ditandai bila melewati jam mulai + masa tenggang.

## 5. Functional requirements

| ID | Requirement | Priority | Source BR |
|---|---|---|---|
| FR-ATT-001 | Karyawan dapat mengirim event clock-in GPS untuk dirinya sendiri. | Wajib | BR-ATT-001 |
| FR-ATT-002 | Karyawan dapat mengirim event clock-out GPS untuk dirinya sendiri. | Wajib | BR-ATT-001 |
| FR-ATT-003 | Sistem memvalidasi posisi terhadap radius lokasi kerja. | Wajib | BR-ATT-001 |
| FR-ATT-004 | Sistem menerapkan ambang akurasi GPS sebagai quality gate tanpa memperluas radius. | Wajib | BR-ATT-001 |
| FR-ATT-005 | Sistem menerapkan idempotency key untuk mencegah event ganda. | Wajib | BR-ATT-001 |
| FR-ATT-006 | Sistem menentukan keterlambatan memakai jam mulai jadwal dan masa tenggang. | Wajib | BR-ATT-004 |
| FR-ATT-007 | Sistem membentuk ringkasan harian dari clock-in pertama dan clock-out terakhir. | Wajib | BR-ATT-004 |
| FR-ATT-008 | Karyawan dapat melihat riwayat kehadiran pribadi. | Wajib | BR-ATT-001 |
| FR-ATT-009 | HR Admin dapat melihat event dan ringkasan kehadiran tenant. | Wajib | BR-ATT-003 |
| FR-ATT-010 | Sistem menolak clock-in bila izin lokasi ditolak. | Wajib | BR-ATT-001 |
| FR-ATT-011 | Sistem memakai zona waktu lokasi kerja untuk interpretasi jadwal dan menyimpan UTC. | Wajib | BR-ATT-004 |
| FR-ATT-012 | Sistem memakai jadwal default tenant dengan override per lokasi kerja. | Wajib | BR-ATT-004 |
| FR-ATT-013 | Event kehadiran tidak dapat diubah atau dihapus (append-only). | Wajib | BR-ATT-001 |
| FR-ATT-014 | Sistem menerapkan minimasi dan retensi data lokasi presisi: konfigurasi demo 90 hari dengan purge terjadwal yang terdokumentasi, memisahkan lokasi presisi dari fakta bisnis kehadiran. Nilai 90 hari bukan klaim kepatuhan universal. | Wajib | BR-ATT-005 |

## 6. Main flow

**Clock-in (karyawan, mobile):**

1. Karyawan membuka ESS dan menekan clock-in.
2. Aplikasi meminta lokasi dan menghasilkan idempotency key.
3. Aplikasi mengirim event (tipe IN, koordinat, akurasi, key).
4. Sistem memeriksa autentikasi dan tenant dari principal.
5. Sistem memeriksa karyawan aktif dan konfigurasi jadwal/lokasi.
6. Sistem memvalidasi radius (FR-ATT-003) dan akurasi (FR-ATT-004).
7. Sistem memeriksa idempotency (FR-ATT-005).
8. Sistem menyimpan event dengan timestamp UTC.
9. Sistem memperbarui ringkasan harian dan menandai keterlambatan bila relevan.
10. Sistem mengembalikan konfirmasi ke karyawan; event tampil di HR Admin.

**Clock-out** mengikuti alur yang sama dengan tipe OUT, lalu ringkasan memakai clock-out terakhir.

## 7. Alternate flows

- **A1 — Clock-out tanpa clock-in hari itu:** event OUT tetap dapat dicatat sebagai event append-only; ringkasan harian menampilkan clock-out terakhir. Apakah ini diperbolehkan atau ditolak: lihat OQ-ATT-04 (§15).
- **A2 — Pengiriman ulang dengan idempotency key sama:** sistem mengembalikan hasil pengiriman sebelumnya tanpa membuat event baru.
- **A3 — Override jadwal per lokasi:** bila lokasi memiliki override, jadwal override dipakai menggantikan default tenant.
- **A4 — Karyawan memiliki beberapa event dalam sehari:** semua event append-only disimpan; ringkasan memakai first-in/last-out (penegasan penyimpanan: OQ-ATT-04).

## 8. Exception flows

| Kode kondisi | Kondisi | Perilaku |
|---|---|---|
| EX-ATT-01 | Tidak terautentikasi | Tolak; tidak ada event. |
| EX-ATT-02 | Izin lokasi ditolak | Tolak clock-in; tampilkan pesan izin (BRULE-ATT-008). |
| EX-ATT-03 | Di luar radius | Tolak; tidak ada event; tampilkan lokasi di luar radius. |
| EX-ATT-04 | Akurasi GPS melebihi ambang | Tolak oleh quality gate; radius tidak diperluas; tampilkan pesan akurasi. |
| EX-ATT-05 | Idempotency key duplikat | Kembalikan hasil sebelumnya; tidak ada event baru. |
| EX-ATT-06 | Perangkat offline | Tidak dapat mengirim; tampilkan indikasi online-only; tidak ada antrean offline. |
| EX-ATT-07 | Karyawan tidak aktif / tidak punya lokasi atau jadwal | Tolak; tampilkan kesalahan konfigurasi. |
| EX-ATT-08 | Karyawan mencoba mencatat atas nama karyawan lain | Tolak (scoping self). |

Kode error final milik [[API-CONTRACT]]. Kode pada tabel ini `proposed` sampai kontrak ditetapkan.

## 9. Business rules

Aturan bisnis kanonik ada di [[BRD-ATTENDANCE#9. Business rules]] (BRULE-ATT-001 … BRULE-ATT-012, D-006/D-023). SRS ini tidak mengulang isinya. Ringkasannya: zona waktu per lokasi + penyimpanan UTC, jadwal tenant + override, radius 100 m, quality gate 50 m tanpa memperluas radius, masa tenggang 15 menit, idempotency key, online-only, tolak tanpa izin lokasi, append-only, ringkasan first-in/last-out, semua nilai konfigurabel, serta retensi/minimasi lokasi (default demo 90 hari, konfigurabel, verifikasi legal terbuka).

## 10. Data requirements

Kebutuhan data tingkat bisnis (skema rinci di [[DATABASE-DESIGN]]):

- **Event kehadiran** (`attendance_events`): tenant, karyawan, tipe (IN/OUT), timestamp UTC, sumber (GPS), koordinat dan akurasi (data pribadi), lokasi kerja, idempotency key, waktu dibuat. Append-only.
- **Ringkasan harian** (`attendance_days`): tenant, karyawan, tanggal, clock-in pertama, clock-out terakhir, penanda terlambat, menit terlambat.

Data lokasi presisi diperlakukan sebagai data pribadi: tidak di-log ke log aplikasi, akses dibatasi, dan disimpan dengan retensi konfigurabel (default demo 90 hari) serta purge terjadwal (D-023, [[SECURITY-DESIGN]]). Fakta bisnis kehadiran (mis. penanda terlambat, ringkasan harian) dipisahkan dari koordinat presisi sejauh memungkinkan.

## 11. Validation and error behavior

| ID | Validasi | Hasil gagal | Kode proposal |
|---|---|---|---|
| V-ATT-01 | Pengguna terautentikasi; tenant dari principal | Tolak | `ATT_UNAUTHENTICATED` |
| V-ATT-02 | Karyawan aktif dan sama dengan principal untuk clock | Tolak | `ATT_EMPLOYEE_INVALID` |
| V-ATT-03 | Lokasi kerja, jadwal, radius, ambang tersedia | Tolak | `ATT_CONFIG_MISSING` |
| V-ATT-04 | Izin lokasi diberikan | Tolak | `ATT_PERMISSION_DENIED` |
| V-ATT-05 | Jarak ≤ radius lokasi | Tolak | `ATT_OUT_OF_RADIUS` |
| V-ATT-06 | Akurasi ≤ ambang akurasi | Tolak | `ATT_LOW_ACCURACY` |
| V-ATT-07 | Idempotency key ada dan unik per tenant/karyawan | Kembalikan hasil sebelumnya | `ATT_DUPLICATE` (informasi) |
| V-ATT-08 | Koneksi online | Tolak/indikasi | `ATT_OFFLINE` |
| V-ATT-09 | Event tidak boleh diubah/dihapus | Tolak | `ATT_IMMUTABLE` |

Kode `proposed`; finalisasi di [[API-CONTRACT]]. Penolakan tidak boleh membuat event.

## 12. Non-functional requirements

- **Privasi & keamanan:** autentikasi, otorisasi, isolasi tenant (D-009); data lokasi presisi tidak di-log dan aksesnya terbatas. Retensi lokasi default demo 90 hari, konfigurabel, dengan purge terdokumentasi; nilai ini bukan klaim kepatuhan universal dan memerlukan verifikasi privasi/legal sebelum produksi (D-023).
- **Waktu:** penyimpanan UTC; tampilan memakai zona IANA lokasi kerja.
- **Audit:** event append-only sehingga jejak kehadiran tidak hilang.
- **Konektivitas:** online-only; tidak ada mode offline.
- **Kinerja/availability:** target belum ditetapkan (Open).

## 13. Acceptance criteria

| ID | Given | When | Then |
|---|---|---|---|
| AC-ATT-001 | Karyawan dalam radius dan akurasi memadai | Clock-in | Event tersimpan dengan timestamp UTC dan tampil di HR Admin |
| AC-ATT-002 | Karyawan di luar radius | Clock-in | Ditolak dan tidak ada event |
| AC-ATT-003 | Karyawan dalam radius tetapi akurasi > ambang | Clock-in | Ditolak oleh quality gate; radius tidak diperluas |
| AC-ATT-004 | Izin lokasi perangkat ditolak | Clock-in | Ditolak dengan pesan izin |
| AC-ATT-005 | Idempotency key sama dikirim dua kali | Kirim ulang | Hanya satu event tersimpan |
| AC-ATT-006 | Ada dua clock-in dan dua clock-out | Ringkasan harian dibentuk | Memakai clock-in pertama dan clock-out terakhir |
| AC-ATT-007 | Karyawan clock-in setelah jam mulai + 15 menit | Clock-in | Ditandai terlambat; sebelum/sebatas masa tenggang tidak terlambat |
| AC-ATT-008 | Perangkat offline | Karyawan menekan clock-in | Klien menampilkan indikasi online-only dan tidak mengantrekan/mengirim event; tidak ada event dibuat di server (asersi UX klien mobile) |
| AC-ATT-009 | Event tersimpan | Coba ubah atau hapus | Ditolak (append-only) |
| AC-ATT-010 | Karyawan tenant A | HR tenant B mengakses | Tidak terlihat (isolasi tenant) |
| AC-ATT-011 | Lokasi zona WITA | Event pukul 08:00 waktu setempat | Disimpan UTC ekuivalen dan ditampilkan kembali 08:00 WITA |
| AC-ATT-012 | HR Admin | Membuka kehadiran | Hanya data tenant-nya |
| AC-ATT-013 | Karyawan lain | Melihat riwayat | Hanya riwayat miliknya |
| AC-ATT-014 | Lokasi kerja memiliki override jadwal | Karyawan clock-in | Keterlambatan dihitung memakai jadwal override (bukan default tenant), ditampilkan pada zona IANA lokasi |
| AC-ATT-015 | Konfigurasi retensi lokasi 90 hari dan event melewati masa retensi | Purge terjadwal berjalan | Koordinat/akurasi presisi dihapus; fakta bisnis kehadiran tetap; nilai retensi dapat diubah tanpa kode |

## 14. Traceability

| FR | BR | BRULE | Decision | AC |
|---|---|---|---|---|
| FR-ATT-001/002 | BR-ATT-001 | BRULE-ATT-006, 007 | D-006 | AC-ATT-001, 005, 008 |
| FR-ATT-003 | BR-ATT-001 | BRULE-ATT-003 | D-006 | AC-ATT-002 |
| FR-ATT-004 | BR-ATT-001 | BRULE-ATT-004 | D-006 | AC-ATT-003 |
| FR-ATT-005 | BR-ATT-001 | BRULE-ATT-006 | D-006 | AC-ATT-005 |
| FR-ATT-006 | BR-ATT-004 | BRULE-ATT-005 | D-006 | AC-ATT-007 |
| FR-ATT-007 | BR-ATT-004 | BRULE-ATT-010 | D-006 | AC-ATT-006 |
| FR-ATT-008 | BR-ATT-001 | – | D-006 | AC-ATT-013 |
| FR-ATT-009 | BR-ATT-003 | – | D-006, D-009 | AC-ATT-010, 012 |
| FR-ATT-010 | BR-ATT-001 | BRULE-ATT-008 | D-006 | AC-ATT-004 |
| FR-ATT-011 | BR-ATT-004 | BRULE-ATT-001, 011 | D-006 | AC-ATT-011 |
| FR-ATT-012 | BR-ATT-004 | BRULE-ATT-002, 011 | D-006 | AC-ATT-014 |
| FR-ATT-013 | BR-ATT-002 | BRULE-ATT-009 | D-006 | AC-ATT-009 |
| FR-ATT-014 | BR-ATT-005 | BRULE-ATT-012 | D-023 | AC-ATT-015 |

## 15. Open questions

- OQ-ATT-01 Retensi data lokasi. (Dipersempit D-023: default demo 90 hari, konfigurabel; durasi final dan verifikasi legal terbuka)
- OQ-ATT-02 UX akurasi buruk di luar quality gate. (Open)
- OQ-ATT-03 Semantik batas radius (inklusif/eksklusif). (Open)
- OQ-ATT-04 Apakah semua event berulang disimpan; apakah clock-out tanpa clock-in diterima. (Open)
- OQ-ATT-05 Zona waktu bila lokasi tanpa zona atau karyawan berpindah lokasi. (Open)
- OQ-ATT-06 Deteksi lokasi palsu. (Open)
- OQ-ATT-07 Waktu acuan server vs perangkat. (Open, diusulkan server)

## 16. Related documents

- [[BRD-ATTENDANCE]]
- [[PERMISSION-MATRIX]]
- [[DECISION-REGISTER]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[SECURITY-DESIGN]]
- [[TEST-STRATEGY]]
- [[HRIS-MVP-demo]]
- [[GLOSSARY]]

## Change history

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-17 | Menambahkan FR-ATT-014 dan AC-ATT-015 (retensi/minimasi lokasi, D-023); menambah AC-ATT-014 (override jadwal per lokasi); merapikan traceability M-09; menulis ulang AC-ATT-008 sebagai asersi UX klien (M-14); mencatat konvensi bahasa D-013. | BA |
