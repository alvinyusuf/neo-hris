---
id: BRD-ATT-001
type: brd
status: proposed
owner: BA
created: 2026-12-15
updated: 2026-12-17
tags: [hris, attendance, business-requirement]
---

# BRD — Manajemen Kehadiran (Attendance)

> Draf awal diturunkan dari dokumen produk/MVP saat ini. Aturan yang bersumber dari keputusan founder ditandai dengan referensi keputusan (D-006, D-023); item lain tetap terbuka sampai diputuskan.
>
> Konvensi bahasa (D-013): judul bagian mengikuti template berbahasa Inggris; prosa, tabel, dan istilah bisnis ditulis dalam Bahasa Indonesia.

## 1. Purpose

Memungkinkan karyawan mencatat kehadiran melalui clock-in/clock-out berbasis GPS, dan memungkinkan HR Admin memantau kehadiran. Dokumen ini mendefinisikan kebutuhan bisnis dan aturan bisnis; rincian fungsional ada di [[SRS-ATTENDANCE]].

## 2. Business context and problem

Kehadiran adalah salah satu modul inti MVP demo. Tanpa aturan yang jelas tentang zona waktu, jadwal kerja, radius lokasi, akurasi GPS, masa tenggang, dan duplikasi, tim implementasi harus menebak perilaku sehingga hasil demo tidak dapat diverifikasi. Founder telah menetapkan kebijakan kehadiran pada D-006 (lihat [[DECISION-REGISTER]]), sehingga sebagian besar item yang sebelumnya terbuka kini dapat dijadikan aturan bisnis.

## 3. Desired business outcomes

- Karyawan dapat melakukan clock-in/clock-out GPS dari mobile dan event-nya langsung terlihat oleh HR Admin.
- Kehadiran tercatat pada karyawan dan tenant yang benar.
- Keterlambatan dapat ditandai berdasarkan jadwal kerja yang dikonfigurasi.
- Pengiriman ulang (retry) tidak menggandakan event.
- Data lokasi tidak terekspos kepada pengguna yang tidak berwenang.

### Ringkasan acceptance (tingkat BRD)

- Karyawan dapat mengirim event kehadiran GPS yang valid.
- Server memvalidasi pengguna, tenant, dan kebijakan lokasi.
- HR Admin dapat melihat event untuk karyawan yang benar.
- Pengiriman di luar radius atau tidak valid menghasilkan penolakan yang jelas.
- Data lokasi sensitif tidak diekspos ke pengguna tidak berwenang.

Kriteria penerimaan terperinci dan dapat diuji ada di [[SRS-ATTENDANCE]].

## 4. Stakeholders and actors

- **Employee** — melakukan clock-in/clock-out dan melihat riwayat pribadi.
- **HR Admin** — memantau kehadiran tenant.
- **Company Admin** — konfigurasi perusahaan/lokasi kerja (tunduk pada desain otorisasi rinci di [[PERMISSION-MATRIX]]).
- **Manager** — pada MVP hanya relevan untuk approval cuti; tampilan kehadiran tim bukan bagian MVP (lihat §5).

## 5. Scope

### In scope (MVP)

- Clock-in/clock-out GPS dengan radius lokasi kerja.
- Riwayat dan ringkasan kehadiran.
- Indikasi keterlambatan.
- HR Admin dapat melihat kehadiran yang tercatat.

### Out of scope (MVP)

- Alur koreksi kehadiran.
- Alur approval kehadiran.
- Integrasi fingerprint/QR.
- Laporan/ekspor lanjutan.

Lihat [[HRIS-MVP-demo]].

## 6. Current process (as-is)

Belum ada implementasi aplikasi kehadiran di repository ini. Proses bisnis saat ini tidak terdokumentasi sebagai sistem; absensi manual atau alat eksternal (mis. fingerprint) berada di luar cakupan MVP. Jangan menganggap proses lama sebagai acuan perilaku.

## 7. Target process (to-be)

1. Karyawan membuka aplikasi mobile ESS dan menekan clock-in/clock-out.
2. Aplikasi meminta lokasi GPS dan mengirim event beserta idempotency key.
3. Server memvalidasi autentikasi, tenant dari principal, karyawan aktif, radius lokasi kerja, dan ambang akurasi GPS.
4. Event disimpan append-only dengan timestamp UTC.
5. Ringkasan harian dibentuk dari clock-in pertama dan clock-out terakhir.
6. HR Admin melihat event dan ringkasan pada tampilan web.

## 8. Business requirements

| ID | Requirement | Priority | Status |
|---|---|---|---|
| BR-ATT-001 | Karyawan dapat mencatat clock-in/clock-out dari mobile menggunakan GPS | Wajib | Diusulkan |
| BR-ATT-002 | Kehadiran dikaitkan dengan karyawan dan tenant yang benar | Wajib | Diusulkan |
| BR-ATT-003 | HR Admin dapat melihat catatan kehadiran | Wajib | Diusulkan |
| BR-ATT-004 | Sistem dapat menandai keterlambatan berdasarkan jadwal kerja yang dikonfigurasi | Wajib | Diusulkan; kebijakan jadwal kini ditetapkan D-006, detail di [[SRS-ATTENDANCE]] |
| BR-ATT-005 | Data lokasi presisi dikelola dengan minimasi dan retensi yang dapat dikonfigurasi | Wajib | Diusulkan; arah retensi ditetapkan D-023 |

## 9. Business rules

Aturan di bawah diturunkan dari **D-006** dan **D-023** (founder, 2026-12-17) dan berstatus disetujui. Nilai angka adalah konfigurasi demo, bukan kebijakan universal.

| ID | Rule | Source | Status |
|---|---|---|---|
| BRULE-ATT-001 | Zona waktu ditentukan per lokasi kerja memakai nama zona IANA; seluruh timestamp disimpan dalam UTC dan ditampilkan sesuai zona lokasi. | D-006 | Disetujui |
| BRULE-ATT-002 | Jadwal kerja default berlaku untuk tenant, dengan override per lokasi kerja. | D-006 | Disetujui |
| BRULE-ATT-003 | Radius geofence demo adalah 100 m dari titik lokasi kerja dan bersifat konfigurasi. | D-006 | Disetujui |
| BRULE-ATT-004 | Akurasi GPS memiliki ambang kualitas 50 m (konfigurasi). Ambang ini adalah *quality gate* dan **tidak** boleh memperluas radius geofence. | D-006 | Disetujui |
| BRULE-ATT-005 | Masa tenggang keterlambatan adalah 15 menit (konfigurasi) terhadap jam mulai jadwal. | D-006 | Disetujui |
| BRULE-ATT-006 | Setiap pengiriman event menyertakan idempotency key; pengiriman ulang dengan key yang sama tidak membuat event baru. | D-006 | Disetujui |
| BRULE-ATT-007 | Absensi hanya berjalan online; tidak ada antrean offline di MVP. | D-006 | Disetujui |
| BRULE-ATT-008 | Clock-in ditolak bila izin lokasi perangkat ditolak. | D-006 | Disetujui |
| BRULE-ATT-009 | Event kehadiran bersifat append-only: tidak ada pembaruan atau penghapusan event. Koreksi berada di luar MVP. | D-006; [[HRIS-MVP-demo]] | Disetujui |
| BRULE-ATT-010 | Ringkasan harian memakai clock-in pertama dan clock-out terakhir pada hari tersebut. | D-006 | Disetujui |
| BRULE-ATT-011 | Semua nilai (radius, ambang akurasi, masa tenggang, jadwal, zona waktu) dapat dikonfigurasi dan tidak ditulis mati di kode. | D-006 | Disetujui |
| BRULE-ATT-012 | Data lokasi presisi (koordinat/akurasi) dipisahkan dari fakta bisnis kehadiran sejauh memungkinkan dan disimpan dengan retensi yang dapat dikonfigurasi (default demo 90 hari) serta purge terjadwal yang terdokumentasi. Nilai 90 hari bukan klaim kepatuhan universal; verifikasi privasi/legal diperlukan sebelum produksi. | D-023 | Disetujui (konfigurasi; verifikasi legal terbuka) |

## 10. Constraints and dependencies

- Data karyawan dan organisasi: [[HRIS-MVP-demo]].
- Lokasi kerja serta peran manager/HR: [[HRIS-basic-knowledge]].
- Model data: [[DATABASE-DESIGN]].
- Kontrak API: [[API-CONTRACT]].
- Otorisasi dan matriks izin: [[PERMISSION-MATRIX]].
- Kebutuhan fungsional: [[SRS-ATTENDANCE]].
- Data lokasi presisi adalah data pribadi; lihat [[SECURITY-DESIGN]].
- Nilai konfigurasi demo harus dapat diubah tanpa mengubah kode (BRULE-ATT-011).

## 11. Risks

- GPS tidak akurat di dalam gedung dapat memblokir clock-in yang sah melalui quality gate.
- Pemalsuan lokasi (mock location) belum ditangani; deteksi masih usulan.
- Data lokasi adalah data pribadi; retensi dan akses harus dibatasi. Default demo 90 hari (konfigurabel, D-023), namun durasi final dan kepatuhan legal masih memerlukan verifikasi.
- Kesalahan zona waktu dapat menghasilkan keterlambatan yang salah.
- Ketergantungan koneksi online dapat menghambat absensi saat jaringan buruk.
- Pengiriman ganda tanpa idempotency key yang benar dapat menggandakan event.

## 12. Open questions and assumptions

### Open questions

| ID | Pertanyaan | Status |
|---|---|---|
| OQ-ATT-01 | Berapa durasi retensi data lokasi (koordinat/akurasi) dan kapan dihapus? | Dipersempit (D-023): default demo 90 hari, konfigurabel, purge terdokumentasi; durasi final dan verifikasi legal masih terbuka |
| OQ-ATT-02 | Bagaimana UX persis saat akurasi buruk di luar quality gate (pesan, saran mencoba ulang, apakah tombol dinonaktifkan)? | Open |
| OQ-ATT-03 | Apakah batas radius inklusif (≤ 100 m) atau eksklusif (< 100 m)? | Open |
| OQ-ATT-04 | Bila ada beberapa clock-in dalam satu hari, apakah semua event disimpan dan hanya ringkasan yang memakai first-in/last-out? (Event append-only menyiratkan semua disimpan; perlu penegasan.) | Open |
| OQ-ATT-05 | Zona waktu apa yang dipakai bila lokasi kerja tidak memiliki zona, atau karyawan berpindah lokasi di tengah hari? | Open |
| OQ-ATT-06 | Apakah deteksi lokasi palsu (mock GPS) masuk MVP atau ditunda? | Open |
| OQ-ATT-07 | Apakah waktu acuan adalah jam server (bukan jam perangkat)? | Open (diusulkan: jam server) |

### Assumptions

- Setiap karyawan memiliki satu lokasi kerja default dengan satu titik koordinat dan radius.
- Perangkat karyawan mendukung GPS dan dapat memberikan izin lokasi.
- Nilai demo (100 m, 50 m, 15 menit) adalah konfigurasi, bukan aturan hukum universal.

## 13. Related documents

- [[HRIS-MVP-demo]]
- [[HRIS-basic-knowledge]]
- [[DECISION-REGISTER]]
- [[SRS-ATTENDANCE]]
- [[PERMISSION-MATRIX]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[SECURITY-DESIGN]]
- [[TEST-STRATEGY]]
- [[GLOSSARY]]

## Change history

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-17 | Menambahkan BR-ATT-005 dan BRULE-ATT-012 (retensi/minimasi lokasi, D-023); memperbarui risiko dan OQ-ATT-01; mencatat konvensi bahasa D-013. | BA |
