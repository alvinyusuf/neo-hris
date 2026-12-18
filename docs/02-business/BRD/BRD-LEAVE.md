---
id: BRD-LEV-001
type: brd
status: proposed
owner: BA
created: 2026-12-15
updated: 2026-12-17
tags: [hris, leave, business-requirement]
---

# BRD — Manajemen Cuti (Leave)

> Draf awal diturunkan dari dokumen produk/MVP. Kebijakan jatah dan kalender yang telah diputuskan ditandai dengan referensi keputusan (D-007, D-016, D-018, D-024); item lain tetap terbuka.
>
> Konvensi bahasa (D-013): judul bagian mengikuti template berbahasa Inggris; prosa, tabel, dan istilah bisnis ditulis dalam Bahasa Indonesia.

## 1. Purpose

Memungkinkan karyawan mengajukan cuti, manager menyetujuinya, dan karyawan melihat status pengajuan serta saldo cuti yang diperbarui. Rincian fungsional ada di [[SRS-LEAVE]].

## 2. Business context and problem

Cuti adalah bagian inti MVP demo. Tanpa aturan jatah, tahun cuti, hari kerja, validasi saldo, dan pembatalan yang jelas, perilaku approval tidak dapat diverifikasi. Founder telah menetapkan kebijakan cuti pada D-007 dan menunda cuti setengah hari pada D-016 (lihat [[DECISION-REGISTER]]).

## 3. Desired business outcomes

- Alur pengajuan dan approval cuti satu tingkat dapat didemonstrasikan lengkap.
- Karyawan melihat keputusan dan saldo terbaru.
- Saldo tidak pernah tidak konsisten karena approval bersamaan.
- Pengajuan yang tidak valid (tumpang tindih/saldo kurang) ditolak dengan jelas.
- Pembatalan dan perubahan status tercatat untuk audit.

### Ringkasan acceptance (tingkat BRD)

- Karyawan dapat mengirim pengajuan yang valid.
- Hanya manager yang berwenang yang dapat memutus pengajuan.
- Pengajuan yang disetujui memperbarui saldo sesuai aturan yang disetujui.
- Karyawan dapat melihat status dan saldo terkini.
- Pengguna tidak berwenang tidak dapat melihat atau memproses pengajuan tenant lain.

Kriteria penerimaan terperinci ada di [[SRS-LEAVE]].

## 4. Stakeholders and actors

- **Employee** — mengajukan, membatalkan pengajuan pending, melihat status dan saldo.
- **Manager** — menyetujui/menolak pengajuan bawahan langsung.
- **HR Admin** — melihat pengajuan/ringkasan, membatalkan pengajuan yang sudah disetujui dengan audit, mengelola jenis cuti dan hari libur secara operasional, dan menjadi approver fallback.
- **Company Admin** — override administratif atas konfigurasi jenis cuti/hari libur (D-015), tunduk pada [[PERMISSION-MATRIX]].

## 5. Scope

### In scope (MVP)

- Jenis cuti yang dapat dikonfigurasi.
- Saldo cuti.
- Pengajuan cuti dan approval satu tingkat.
- Riwayat pengajuan dan hari libur.
- Karyawan dapat melihat status pengajuan dan saldo.

### Out of scope (MVP)

- Approval berjenjang.
- Lampiran.
- Cuti setengah hari (D-016).

Lihat [[HRIS-MVP-demo]].

## 6. Current process (as-is)

Belum ada implementasi cuti di repository ini. Pengajuan cuti saat ini diasumsikan dilakukan manual/di luar sistem; jangan memakai proses manual sebagai acuan perilaku.

## 7. Target process (to-be)

1. Karyawan memilih jenis cuti dan rentang tanggal, lalu mengirim pengajuan.
2. Sistem menghitung hari kerja, memvalidasi saldo tersedia dan tumpang tindih.
3. Pengajuan berstatus PENDING dan muncul ke approver (manager bawahan langsung; HR Admin bila tidak ada manager).
4. Approver menyetujui atau menolak.
5. Bila disetujui, saldo dikurangi secara atomik; karyawan melihat status dan saldo.
6. Karyawan dapat membatalkan pengajuan PENDING; HR/Admin dapat membatalkan yang sudah APPROVED dengan audit.

## 8. Business requirements

| ID | Requirement | Priority | Status |
|---|---|---|---|
| BR-LEV-001 | Karyawan dapat mengirim pengajuan cuti | Wajib | Diusulkan |
| BR-LEV-002 | Manager dapat menyetujui atau menolak pengajuan | Wajib | Diusulkan |
| BR-LEV-003 | Pengajuan yang disetujui memperbarui saldo cuti karyawan | Wajib | Diusulkan; aturan pemotongan dikonfirmasi D-007 |
| BR-LEV-004 | Karyawan dapat melihat status pengajuan dan saldo tersisa | Wajib | Diusulkan |
| BR-LEV-005 | HR Admin dapat melihat pengajuan dan ringkasan cuti | Wajib | Diusulkan |

## 9. Business rules

Aturan di bawah diturunkan dari **D-007**, **D-016**, **D-018**, dan **D-024** (founder, 2026-12-17). Angka adalah konfigurasi demo, bukan aturan hukum universal, dan kebijakan harus tetap dapat dikonfigurasi per perusahaan.

| ID | Rule | Source | Status |
|---|---|---|---|
| BRULE-LEV-001 | Jatah cuti tahunan demo adalah 12 hari sebagai konfigurasi. | D-007 | Disetujui |
| BRULE-LEV-002 | Jatah diberikan secara tahunan (*annual grant*). | D-007 | Disetujui |
| BRULE-LEV-003 | Tahun cuti mengikuti tahun kalender. | D-007 | Disetujui |
| BRULE-LEV-004 | Tidak ada carry-over pada MVP demo. | D-007 | Disetujui |
| BRULE-LEV-005 | Hanya hari kerja yang dihitung; akhir pekan dan hari libur dikecualikan. | D-007 | Disetujui |
| BRULE-LEV-006 | Saldo terpakai bertambah (perpindahan pending → used) pada saat approval, bukan saat pengajuan. | D-007, D-018 | Disetujui |
| BRULE-LEV-007 | Pengajuan PENDING dihitung terhadap validasi saldo tersedia. | D-007, D-018 | Disetujui |
| BRULE-LEV-008 | Pengajuan yang tumpang tindih ditolak. | D-007 | Disetujui |
| BRULE-LEV-009 | Pengajuan dengan saldo tidak cukup ditolak. | D-007 | Disetujui |
| BRULE-LEV-010 | Cuti setengah hari ditunda dari MVP. | D-016 | Disetujui |
| BRULE-LEV-011 | Pembatalan pengajuan PENDING diizinkan. | D-007, D-018 | Disetujui |
| BRULE-LEV-012 | Pembatalan pengajuan yang sudah APPROVED dilakukan melalui HR Admin atau Company Admin berwenang dengan audit. | D-007, D-024 | Disetujui |
| BRULE-LEV-013 | Bila karyawan tidak memiliki manager, HR Admin menjadi approver fallback. | D-007 | Disetujui |
| BRULE-LEV-014 | Nilai demo bukan aturan legal universal; kebijakan cuti harus dapat dikonfigurasi per perusahaan. | D-007 | Disetujui |
| BRULE-LEV-015 | Penolakan (REJECTED) dan pembatalan PENDING melepas reservasi saldo pending tepat sekali tanpa mengubah saldo terpakai, memakai ledger transaksional yang idempoten. | D-018 | Disetujui |
| BRULE-LEV-016 | Pembatalan APPROVED mengembalikan hanya hari yang belum terpakai tepat sekali; hari yang sudah terpakai tidak otomatis dikembalikan; ledger dan audit mencatat aktor, waktu, alasan, dan rincian penyesuaian. | D-024 | Disetujui |

## 10. Constraints and dependencies

- Relasi karyawan/manager: [[HRIS-MVP-demo]] (manager disimpan sebagai `manager_id`).
- Otorisasi dan scoping: [[PERMISSION-MATRIX]].
- Detail fungsional: [[SRS-LEAVE]].
- Model data: [[DATABASE-DESIGN]].
- Kontrak API: [[API-CONTRACT]].
- Rencana uji: [[TEST-STRATEGY]].
- Kalender hari libur: tabel `holidays` (lihat [[HRIS-MVP-demo]]).
- Keputusan akses: manager hanya bawahan langsung (D-015).

## 11. Risks

- Saldo tidak konsisten bila approval bersamaan tidak atomik.
- Perbedaan definisi hari kerja/hari libur antara HR dan sistem.
- Karyawan tanpa manager dapat terblokir bila fallback tidak diterapkan.
- Pembatalan yang sudah approved dapat mengubah saldo secara retroaktif; D-024 membatasi pengembalian pada porsi belum terpakai dengan audit (lihat pertanyaan terbuka).
- Kesalahan konfigurasi jatah demo disalahartikan sebagai aturan hukum.

## 12. Open questions and assumptions

### Open questions

| ID | Pertanyaan | Status |
|---|---|---|
| OQ-LEV-01 | Bagaimana perlakuan cuti bersama (collective leave) di luar akhir pekan/hari libur? | Open |
| OQ-LEV-02 | Apakah pembatalan pengajuan APPROVED memulihkan saldo, dan pada tanggal efektif apa? | Dipersempit (D-024): hanya porsi belum terpakai, tepat sekali, dengan ledger/audit. Tanggal efektif (diusulkan tanggal pembatalan) masih terbuka |
| OQ-LEV-03 | Apakah pengajuan dapat diubah (amendment) sebelum diputus, atau hanya dibatalkan lalu diajukan ulang? | Open |
| OQ-LEV-04 | Apakah ada jenis cuti tak berbayar yang tidak memotong saldo? | Open |
| OQ-LEV-05 | Apakah saldo boleh negatif (mis. setelah pembatalan approved)? | Open |
| OQ-LEV-06 | Bagaimana jatah untuk karyawan yang bergabung di tengah tahun (proration)? D-007 menetapkan annual grant tetapi belum menyebut proration. | Open |
| OQ-LEV-07 | Bila saldo berubah antara pengajuan dan approval, validasi ulang apa yang dilakukan? | Open |
| OQ-LEV-08 | Apakah hari libur yang dikecualikan mencakup libur nasional, libur perusahaan, atau keduanya? | Open |

### Assumptions

- Setiap karyawan memiliki satu saldo per jenis cuti per tahun cuti.
- Ada minimal satu jenis cuti default (mis. cuti tahunan) untuk demo.
- Manager dari karyawan diketahui melalui `manager_id`.

## 13. Related documents

- [[HRIS-MVP-demo]]
- [[HRIS-basic-knowledge]]
- [[DECISION-REGISTER]]
- [[SRS-LEAVE]]
- [[PERMISSION-MATRIX]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[TEST-STRATEGY]]
- [[GLOSSARY]]

## Change history

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-17 | Menambahkan BRULE-LEV-015/016 (D-018, D-024); memperbarui BRULE-LEV-007/011/012; menyelaraskan otoritas jenis cuti/hari libur (D-015); mempersempit OQ-LEV-02; mencatat konvensi bahasa D-013. | BA |
