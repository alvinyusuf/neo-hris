---
id: SRS-LEV-001
type: srs
status: proposed
owner: BA
created: 2026-12-17
updated: 2026-12-17
tags: [hris, leave, functional-specification]
---

# SRS — Manajemen Cuti (Leave)

## 1. Purpose and scope

Dokumen ini menjabarkan perilaku fungsional modul cuti MVP: pengajuan, perhitungan hari kerja, validasi saldo dan tumpang tindih, approval/rejection satu tingkat, pembaruan saldo atomik, pembatalan, dan tampilan status/saldo. Basis bisnis ada di [[BRD-LEAVE]]; keputusan founder pada D-007 dan D-016 ([[DECISION-REGISTER]]).

Di luar cakupan: approval berjenjang, lampiran, dan cuti setengah hari ([[HRIS-MVP-demo]], D-016).

## 2. References

- [[BRD-LEAVE]] — kebutuhan dan aturan bisnis (BR-LEV-xxx, BRULE-LEV-xxx).
- [[DECISION-REGISTER]] — D-005, D-007, D-009, D-015, D-016.
- [[PERMISSION-MATRIX]] — otorisasi, scoping, separation of duties.
- [[API-CONTRACT]] — kontrak API dan kode error final.
- [[DATABASE-DESIGN]] — skema `leave_types`, `leave_balances`, `leave_requests`, `holidays`.
- [[SECURITY-DESIGN]].
- [[HRIS-MVP-demo]].
- [[TEMPLATE-SRS]].

## 3. Actors and permissions

| Aktor | Kemampuan di MVP |
|---|---|
| Employee | Mengajukan cuti, membatalkan pengajuan PENDING, melihat status dan saldo pribadi. |
| Manager | Melihat dan memutus (approve/reject) pengajuan bawahan langsung. |
| HR Admin | Melihat pengajuan/ringkasan tenant, membatalkan pengajuan APPROVED dengan audit, approver fallback. |
| Company Admin | Mengelola jenis cuti, hari libur, dan konfigurasi cuti sesuai [[PERMISSION-MATRIX]]. |

Tenant hanya dari principal (D-009). Manager dibatasi pada bawahan langsung (D-015).

## 4. Preconditions and postconditions

### Preconditions

- Pengguna terautentikasi dan aktif.
- Karyawan memiliki saldo cuti untuk jenis dan tahun yang relevan.
- Kalender hari libur dan konfigurasi jenis cuti tersedia.
- Untuk approval: approver berwenang atas karyawan pengaju.

### Postconditions

- Pengajuan tersimpan dengan status yang valid (PENDING/APPROVED/REJECTED/CANCELLED).
- Bila APPROVED: saldo berkurang tepat sekali dan audit tercatat.
- Bila CANCELLED (approved): audit tercatat; perilaku saldo menunggu OQ-LEV-02.
- Bila REJECTED/CANCELLED (pending): saldo tidak berubah.

## 5. Functional requirements

| ID | Requirement | Priority | Source BR |
|---|---|---|---|
| FR-LEV-001 | Karyawan dapat mengirim pengajuan cuti (jenis, tanggal mulai, tanggal selesai). | Wajib | BR-LEV-001 |
| FR-LEV-002 | Sistem menghitung hari kerja; akhir pekan dan hari libur dikecualikan. | Wajib | BR-LEV-001 |
| FR-LEV-003 | Sistem memvalidasi saldo tersedia (saldo dikurangi pengajuan PENDING). | Wajib | BR-LEV-001 |
| FR-LEV-004 | Sistem menolak pengajuan yang tumpang tindih dengan pengajuan lain. | Wajib | BR-LEV-001 |
| FR-LEV-005 | Manager dapat menyetujui pengajuan bawahan langsung. | Wajib | BR-LEV-002 |
| FR-LEV-006 | Manager dapat menolak pengajuan bawahan langsung. | Wajib | BR-LEV-002 |
| FR-LEV-007 | Sistem mengurangi saldo secara atomik saat approval. | Wajib | BR-LEV-003 |
| FR-LEV-008 | Karyawan dapat melihat status pengajuan dan saldo tersisa. | Wajib | BR-LEV-004 |
| FR-LEV-009 | HR Admin dapat melihat daftar pengajuan dan ringkasan cuti. | Wajib | BR-LEV-005 |
| FR-LEV-010 | Karyawan dapat membatalkan pengajuan PENDING miliknya. | Wajib | BR-LEV-004 |
| FR-LEV-011 | HR/Admin dapat membatalkan pengajuan APPROVED dengan audit. | Wajib | BR-LEV-005 |
| FR-LEV-012 | HR Admin menjadi approver fallback bila tidak ada manager. | Wajib | BR-LEV-002 |
| FR-LEV-013 | Sistem mencegah self-approval. | Wajib | BR-LEV-002 |
| FR-LEV-014 | Sistem menolak pengajuan cuti setengah hari. | Wajib | BR-LEV-001 |

## 6. Main flow

**Pengajuan (karyawan):**

1. Karyawan memilih jenis cuti dan rentang tanggal.
2. Sistem menghitung hari kerja (BRULE-LEV-005).
3. Sistem menghitung saldo tersedia = saldo − total PENDING (BRULE-LEV-007).
4. Sistem memvalidasi saldo cukup (BRULE-LEV-009) dan tidak tumpang tindih (BRULE-LEV-008).
5. Sistem menyimpan pengajuan berstatus PENDING.
6. Approver yang berwenang melihat pengajuan.

**Approval (manager/HR Admin fallback):**

1. Approver membuka pengajuan PENDING.
2. Sistem memeriksa otorisasi (bawahan langsung atau HR Admin fallback), tenant, dan bukan self-approval.
3. Approver menyetujui.
4. Sistem, dalam satu transaksi: memvalidasi ulang saldo, mengurangi saldo, mengubah status ke APPROVED, menulis audit.
5. Karyawan melihat status APPROVED dan saldo terbaru.

## 7. Alternate flows

- **A1 — Rejection:** approver menolak; status REJECTED; saldo tidak berubah.
- **A2 — Pembatalan PENDING oleh karyawan:** status CANCELLED; saldo tersedia kembali (karena PENDING tidak memotong saldo, hanya melepas reservasi validasi).
- **A3 — Pembatalan APPROVED oleh HR/Admin:** status CANCELLED; audit wajib; perilaku saldo menunggu OQ-LEV-02.
- **A4 — Fallback approver:** bila `manager_id` kosong, HR Admin menjadi approver.
- **A5 — Keputusan idempoten:** mengirim keputusan yang sama dua kali tidak menggandakan pemotongan saldo.

## 8. Exception flows

| Kode kondisi | Kondisi | Perilaku |
|---|---|---|
| EX-LEV-01 | Tidak terautentikasi | Tolak. |
| EX-LEV-02 | Saldo tidak cukup | Tolak pengajuan; tidak ada perubahan. |
| EX-LEV-03 | Tanggal tumpang tindih | Tolak pengajuan. |
| EX-LEV-04 | Tidak ada hari kerja pada rentang | Tolak; tampilkan pesan. |
| EX-LEV-05 | Setengah hari | Tolak (D-016). |
| EX-LEV-06 | Approver bukan bawahan langsung / bukan HR fallback | Tolak. |
| EX-LEV-07 | Self-approval | Tolak. |
| EX-LEV-08 | Pengajuan sudah diputus (bukan PENDING) | Tolak keputusan baru. |
| EX-LEV-09 | Saldo berubah sehingga tidak cukup saat approval | Tolak approval secara atomik; status tetap PENDING. |
| EX-LEV-10 | Lintas tenant | Tolak / tidak ditemukan. |

Kode error final milik [[API-CONTRACT]]; kode di atas `proposed`.

## 9. Business rules

Aturan kanonik ada di [[BRD-LEAVE#9. Business rules]] (BRULE-LEV-001 … BRULE-LEV-014, D-007/D-016). SRS ini tidak mengulang isinya.

### 9.1 Siklus status pengajuan

| Status | Deskripsi | Transisi diizinkan |
|---|---|---|
| PENDING | Menunggu keputusan | → APPROVED, REJECTED, CANCELLED |
| APPROVED | Disetujui; saldo dipotong | → CANCELLED (HR/Admin, audit) |
| REJECTED | Ditolak | final |
| CANCELLED | Dibatalkan | final |

Tidak ada transisi lain. Status REJECTED dan CANCELLED bersifat final.

### 9.2 Semantik transaksi approval (sebagai kebutuhan)

- Approval harus atomik: validasi ulang saldo, pengurangan saldo, perubahan status, dan penulisan audit berhasil atau gagal sebagai satu kesatuan.
- Dua approval bersamaan tidak boleh mengurangi saldo dua kali; saldo tidak boleh menjadi negatif tanpa keputusan eksplisit (OQ-LEV-05).
- Keputusan harus idempoten per pengajuan.
- Pembatalan APPROVED wajib menulis audit; perilaku saldo menunggu OQ-LEV-02.

## 10. Data requirements

Tingkat bisnis (skema rinci di [[DATABASE-DESIGN]]):

- **Jenis cuti** (`leave_types`): nama, apakah memotong saldo, status aktif.
- **Saldo cuti** (`leave_balances`): tenant, karyawan, jenis, tahun, jatah, terpakai, tersisa.
- **Pengajuan cuti** (`leave_requests`): tenant, karyawan, jenis, tanggal mulai/selesai, jumlah hari kerja, status, approver, keputusan, alasan, audit waktu.
- **Hari libur** (`holidays`): tenant, tanggal, nama.

## 11. Validation and error behavior

| ID | Validasi | Hasil gagal | Kode proposal |
|---|---|---|---|
| V-LEV-01 | Terautentikasi; tenant dari principal | Tolak | `LEV_UNAUTHENTICATED` |
| V-LEV-02 | Tanggal selesai ≥ tanggal mulai | Tolak | `LEV_INVALID_RANGE` |
| V-LEV-03 | Minimal satu hari kerja | Tolak | `LEV_NO_WORKING_DAY` |
| V-LEV-04 | Bukan setengah hari | Tolak | `LEV_HALF_DAY_UNSUPPORTED` |
| V-LEV-05 | Saldo tersedia cukup | Tolak | `LEV_INSUFFICIENT_BALANCE` |
| V-LEV-06 | Tidak tumpang tindih | Tolak | `LEV_OVERLAP` |
| V-LEV-07 | Approver berwenang (bawahan/fallback) | Tolak | `LEV_NOT_APPROVER` |
| V-LEV-08 | Bukan self-approval | Tolak | `LEV_SELF_APPROVAL` |
| V-LEV-09 | Status PENDING untuk keputusan | Tolak | `LEV_INVALID_STATE` |
| V-LEV-10 | Tenant sama | Tolak/tidak ditemukan | `LEV_NOT_FOUND` |

## 12. Non-functional requirements

- **Keamanan:** autentikasi, otorisasi, isolasi tenant (D-009), pencegahan self-approval.
- **Konsistensi:** approval atomik; tidak ada double deduction.
- **Audit:** keputusan dan pembatalan tercatat.
- **Privasi:** alasan cuti adalah data pribadi; akses terbatas.
- **Kinerja/availability:** target belum ditetapkan (Open).

## 13. Acceptance criteria

| ID | Given | When | Then |
|---|---|---|---|
| AC-LEV-001 | Saldo 12 dan tidak ada PENDING | Mengajukan 3 hari kerja | Pengajuan PENDING dan saldo tersedia = 9 |
| AC-LEV-002 | Saldo tersedia 9 (12 − 3 PENDING) | Mengajukan 10 hari | Ditolak karena saldo tidak cukup |
| AC-LEV-003 | Ada pengajuan pada tanggal yang sama | Mengajukan rentang yang tumpang tindih | Ditolak |
| AC-LEV-004 | Pengajuan PENDING milik bawahan langsung | Manager menyetujui | Status APPROVED dan saldo berkurang sesuai hari kerja |
| AC-LEV-005 | Pengajuan PENDING | Manager menolak | Status REJECTED dan saldo tidak berubah |
| AC-LEV-006 | Rentang mencakup akhir pekan/hari libur | Menghitung hari | Hanya hari kerja yang dihitung |
| AC-LEV-007 | Manager membuka pengajuan miliknya sendiri | Approval | Ditolak (self-approval) |
| AC-LEV-008 | Manager bukan atasan langsung | Approval | Ditolak |
| AC-LEV-009 | Pengajuan APPROVED | HR/Admin membatalkan | Status CANCELLED dan audit tercatat |
| AC-LEV-010 | Pengajuan PENDING milik karyawan | Karyawan membatalkan | Status CANCELLED dan saldo tersedia kembali |
| AC-LEV-011 | Karyawan tanpa manager | Mengajukan | HR Admin menjadi approver fallback |
| AC-LEV-012 | Pengajuan setengah hari | Mengirim | Ditolak (D-016) |
| AC-LEV-013 | Saldo cukup untuk satu approval saja; dua approval bersamaan | Keduanya diproses | Hanya satu berhasil; saldo tidak negatif |
| AC-LEV-014 | Pengajuan tenant A | Pengguna tenant B mengakses | Tidak ditemukan/tidak terlihat |
| AC-LEV-015 | Approval gagal di tengah transaksi | Proses selesai | Status dan saldo tidak berubah sebagian |
| AC-LEV-016 | Pengajuan PENDING | Approver mengirim keputusan sama dua kali | Hanya satu pemotongan saldo |

## 14. Traceability

| FR | BR | BRULE | Decision | AC |
|---|---|---|---|---|
| FR-LEV-001 | BR-LEV-001 | BRULE-LEV-001, 002, 003 | D-007 | AC-LEV-001 |
| FR-LEV-002 | BR-LEV-001 | BRULE-LEV-005 | D-007 | AC-LEV-006 |
| FR-LEV-003 | BR-LEV-001 | BRULE-LEV-007, 009 | D-007 | AC-LEV-001, 002 |
| FR-LEV-004 | BR-LEV-001 | BRULE-LEV-008 | D-007 | AC-LEV-003 |
| FR-LEV-005 | BR-LEV-002 | BRULE-LEV-013 | D-007, D-015 | AC-LEV-004, 008, 011 |
| FR-LEV-006 | BR-LEV-002 | BRULE-LEV-013 | D-007, D-015 | AC-LEV-005 |
| FR-LEV-007 | BR-LEV-003 | BRULE-LEV-006 | D-007 | AC-LEV-004, 013, 015, 016 |
| FR-LEV-008 | BR-LEV-004 | BRULE-LEV-001 | D-007 | AC-LEV-001 |
| FR-LEV-009 | BR-LEV-005 | BRULE-LEV-002 | D-007 | AC-LEV-014 |
| FR-LEV-010 | BR-LEV-004 | BRULE-LEV-011 | D-007 | AC-LEV-010 |
| FR-LEV-011 | BR-LEV-005 | BRULE-LEV-012 | D-007 | AC-LEV-009 |
| FR-LEV-012 | BR-LEV-002 | BRULE-LEV-013 | D-007 | AC-LEV-011 |
| FR-LEV-013 | BR-LEV-002 | BRULE-LEV-013 | D-015 | AC-LEV-007 |
| FR-LEV-014 | BR-LEV-001 | BRULE-LEV-010 | D-016 | AC-LEV-012 |

## 15. Open questions

- OQ-LEV-01 Perlakuan cuti bersama. (Open)
- OQ-LEV-02 Pemulihan saldo saat pembatalan APPROVED dan tanggal efektifnya. (Open)
- OQ-LEV-03 Amendment pengajuan. (Open)
- OQ-LEV-04 Jenis cuti tak berbayar. (Open)
- OQ-LEV-05 Apakah saldo boleh negatif. (Open)
- OQ-LEV-06 Proration jatah tahun pertama. (Open)
- OQ-LEV-07 Validasi ulang saldo antara submit dan approve. (Open; SRS mensyaratkan validasi ulang saat approval)
- OQ-LEV-08 Definisi hari libur (nasional/perusahaan). (Open)

## 16. Related documents

- [[BRD-LEAVE]]
- [[PERMISSION-MATRIX]]
- [[DECISION-REGISTER]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[SECURITY-DESIGN]]
- [[TEST-STRATEGY]]
- [[HRIS-MVP-demo]]
- [[GLOSSARY]]
