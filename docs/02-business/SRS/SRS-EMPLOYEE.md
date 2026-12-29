---
id: SRS-EMP-001
type: srs
status: proposed
owner: BA
created: 2026-12-18
updated: 2026-12-29
tags: [hris, employee, functional-specification]
---

# SRS — Manajemen Karyawan (Employee)

> Konvensi bahasa (D-013): judul bagian mengikuti template berbahasa Inggris; prosa, tabel, dan istilah bisnis ditulis dalam Bahasa Indonesia.

## 1. Purpose and scope

Dokumen ini menjabarkan perilaku fungsional modul identitas karyawan (`EMP`) pada MVP: pembuatan, pembacaan, pembaruan, dan lifecycle status karyawan, termasuk pembacaan self-service dan bawahan langsung. Kontrak entitas kanonik adalah `employees` milik tenant; tidak ada hard delete dan riwayat tetap dipelihara.

**Termasuk cakupan:**

- Operasi identitas karyawan tanpa delete: list, create, detail, dan update (termasuk status).
- Penautan opsional akun pengguna dengan batas satu akun per karyawan.
- Relasi manager (`manager_id`, self-FK) dan scoping bawahan langsung (D-015).
- Pembacaan oleh administrator tenant, karyawan sendiri, dan manager atas bawahan langsung.

**Di luar cakupan:**

- Payroll, gaji, slip gaji, dokumen karyawan, dan modul riwayat karyawan (ditunda; [[HRIS-MVP-demo]] §3).
- Master data organisasi (departemen, jabatan, lokasi kerja) yang dikelola pada modulnya sendiri.
- Kontak darurat: disebut pada [[HRIS-MVP-demo]] §3 dan [[API-CONTRACT]] §3, tetapi rincian perilakunya belum dispesifikasikan dan tidak termasuk SRS identitas ini (OQ-EMP-06).
- Tampilan web dan mobile: perilaku UI mengikuti [[FRONTEND-ARCHITECTURE]] dan [[MOBILE-ARCHITECTURE]]; dokumen ini menetapkan perilaku bisnis, bukan desain layar.

## 2. References

- [[HRIS-MVP-demo]] — batas MVP, alur demo, tabel awal.
- [[DECISION-REGISTER]] — D-005 (empat peran), D-009 (isolasi tenant), D-012 (organisasi demo ~50 karyawan), D-013 (bahasa), D-015 (akses manager), D-025 (rekonfirmasi peran), D-027 (vertical slice pertama mencakup employee identity CRUD), D-028 (arsitektur), D-029 (`user:provision`), D-030 (Slice 1: basic employee), D-031/D-058 (daftar data sendiri dan detail bawahan langsung), D-032 (baseline ADR-004), D-033 (hash IP).
- [[PERMISSION-MATRIX]] — izin dan aturan tingkat objek.
- [[API-CONTRACT]] — endpoint `/employees`, konvensi paginasi, dan error envelope.
- [[DATABASE-DESIGN]] §4.8 dan §6–§7 — skema `employees`, constraint, FK, dan soft state.
- [[GLOSSARY]] — istilah.
- [[TEMPLATE-SRS]] — struktur dokumen.

Tidak ada `BRD-EMPLOYEE` pada saat dokumen ini dibuat. Karena itu setiap FR ditautkan ke sumber MVP/keputusan yang tersedia dan ditandai sebagai turunan scope, bukan turunan BRD.

## 3. Actors and permissions

| Aktor | Izin relevan | Kemampuan di MVP |
|---|---|---|
| Company Admin | `employee:manage`; `user:manage` | Mengelola data karyawan tenant-wide dan mengelola akun/peran pengguna melalui `user:manage` pada permukaan administrasi pengguna terpisah; **tidak** memakai `POST /employees/{id}/account`. |
| HR Admin | `employee:manage`; `user:provision` | Mengelola data karyawan tenant-wide (create/read/update, tanpa delete) dan menyediakan akun login **Employee** untuk karyawan yang sudah ada. Tidak memiliki `user:manage` dan tidak dapat menetapkan peran Company Admin, HR Admin, atau Manager (D-029). |
| Manager | `employee:read:team`; `employee:read:own` | Membaca detail bawahan langsung dan data sendiri. Daftar untuk Manager hanya berisi data dirinya sendiri (D-058). |
| Employee | `employee:read:own` | Membaca data karyawannya sendiri. |

Catatan:

- Setiap pengguna terautentikasi dapat membaca data karyawannya sendiri bila memiliki relasi karyawan; izin `employee:read:own` tidak memberi akses ke karyawan lain.
- Manager memiliki `employee:read:team` untuk bawahan langsung dan `employee:read:own` untuk dirinya sendiri; Manager **tidak** memiliki akses baca tenant-wide atau `employee:manage` (D-015). D-058 mengizinkan Manager membuka daftar dengan cakupan data sendiri melalui `employee:read:own`.
- Empat peran tetap: Company Admin, HR Admin, Manager, Employee (D-005, D-025). Tidak ada Super Admin di MVP.
- Tenant selalu berasal dari principal terautentikasi; `tenant_id` dari body, query, atau header klien tidak dipercaya (D-009).
- `employee:manage` tidak mencakup hak atas akun atau peran pengguna. `user:manage` (Company Admin) mencakup akun, peran apa pun, penautan akun–karyawan, dan reset password pada **permukaan administrasi pengguna terpisah**; Company Admin tidak memakai `POST /employees/{id}/account`. `user:provision` (HR Admin) adalah satu-satunya guard untuk `POST /employees/{id}/account`, yang selalu membuat akun Employee untuk karyawan yang sudah ada; bukan `user:manage` tak terbatas (D-029).

## 4. Preconditions and postconditions

### Preconditions

- **Create/update/read administratif:** pengguna terautentikasi dan aktif; memegang `employee:manage`; tenant tersedia dari principal.
- **Create:** field wajib terisi; `status` boleh dihilangkan (default `ACTIVE`) dan bila diisi hanya `ACTIVE`, `PROBATION`, atau `CONTRACT`; referensi opsional (departemen, jabatan, lokasi kerja, manager) bila dikirim harus berada pada tenant yang sama. `user_id` tidak dikirim pada create/update.
- **Read self:** pengguna terautentikasi dan terhubung ke satu karyawan (`principal.employee_id`).
- **Read team:** pengguna terautentikasi sebagai manager dan target adalah bawahan langsung (`target.manager_id = principal.employee_id`); akses detail-only pada Slice 1 (D-031).
- **Update:** karyawan target berada pada tenant principal.
- **Provision account (`POST /employees/{id}/account`):** pengguna terautentikasi memegang `user:provision` (HR Admin) — endpoint ini **hanya** dijaga izin tersebut; karyawan target ada pada tenant principal dan belum memiliki akun; akun yang dibuat selalu berperan Employee. Company Admin mengelola akun/peran melalui `user:manage` pada permukaan terpisah, bukan endpoint ini.

### Postconditions

- **Create:** satu baris `employees` tersimpan dengan `tenant_id` principal; `employee_no` unik per tenant; perubahan tercatat di audit log.
- **Read:** data yang dikembalikan hanya milik tenant dan scope principal; tidak ada kebocoran lintas tenant.
- **Update:** field yang diizinkan berubah; `updated_at` diperbarui; perubahan tercatat di audit log.
- **Deactivate/resign:** status berubah menjadi `RESIGNED` atau `INACTIVE`; baris dan riwayat tetap ada; tidak ada hard delete.
- **Provision account:** akun login tersimpan di `users` dengan `employee_id` menunjuk karyawan target (tautan otoritatif), peran **Employee**, dan audit tercatat; `user_id` pada Employee tetap proyeksi baca.
- **Gagal:** tidak ada perubahan data yang tersimpan sebagian (operasi tulis atomik).

## 5. Functional requirements

| ID | Requirement | Priority | Source BR |
|---|---|---|---|
| FR-EMP-001 | Pemegang `employee:manage` dapat membuat karyawan baru dengan field wajib `employee_no`, `full_name`, dan `join_date`; `status` opsional dengan default `ACTIVE`, dan bila diisi saat create hanya `ACTIVE`, `PROBATION`, atau `CONTRACT`. | Wajib | [[HRIS-MVP-demo]] §3; D-027; [[API-CONTRACT]] §7 |
| FR-EMP-002 | Sistem menolak pembuatan atau pembaruan yang menghasilkan `employee_no` duplikat dalam satu tenant. | Wajib | [[DATABASE-DESIGN]] §6; D-009 |
| FR-EMP-003 | Pemegang `employee:manage` dapat menampilkan daftar karyawan dengan paginasi cursor, pencarian, dan filter (minimal `status`; filter lain mengikuti OQ-EMP-10). | Wajib | [[API-CONTRACT]] §3; [[HRIS-MVP-demo]] §3 |
| FR-EMP-004 | Pemegang `employee:manage`, karyawan sendiri, atau manager bawahan langsung dapat membuka detail karyawan sesuai scope. | Wajib | D-015; [[PERMISSION-MATRIX]] |
| FR-EMP-005 | Pemegang `employee:manage` dapat memperbarui field identitas karyawan yang diizinkan. | Wajib | [[HRIS-MVP-demo]] §3; D-027 |
| FR-EMP-006 | Pemegang `employee:manage` dapat mengubah status karyawan pada lifecycle dasar; transisi status kompleks dan rehire ditunda untuk Slice 1 dan belum diputuskan (D-030, OQ-EMP-04). Tidak ada operasi hard delete. | Wajib | [[HRIS-MVP-demo]] §3; [[DATABASE-DESIGN]] §7; D-030 |
| FR-EMP-007 | Karyawan dapat membaca data karyawannya sendiri. | Wajib | [[PERMISSION-MATRIX]]; D-015 |
| FR-EMP-008 | Manager dapat membaca detail bawahan langsung dan membuka daftar yang hanya mencakup data dirinya sendiri (D-031/D-058). | Wajib | D-015; D-031/D-058; [[PERMISSION-MATRIX]] |
| FR-EMP-009 | Sistem menampilkan proyeksi baca akun pengguna per karyawan; penautan akun karyawan melalui `POST /employees/{id}/account` dikelola oleh `user:provision`, sedangkan `user:manage` mengelola akun pada permukaan administrasi pengguna terpisah. Akun tidak wajib dimiliki karyawan; `user_id` tidak diterima pada create/update karyawan. | Wajib | [[DATABASE-DESIGN]] §4.2, §6.1; D-008; D-029 |
| FR-EMP-010 | Sistem memvalidasi `manager_id`: harus karyawan pada tenant yang sama, tidak boleh menunjuk dirinya sendiri, dan tidak boleh membentuk siklus pelaporan. | Wajib | [[DATABASE-DESIGN]] §4.8; [[API-CONTRACT]] §7 |
| FR-EMP-011 | Sistem memvalidasi referensi `department_id`, `position_id`, dan `work_location_id` berada pada tenant yang sama. | Wajib | D-009; [[DATABASE-DESIGN]] §5 |
| FR-EMP-012 | Sistem menolak create/update dengan field wajib kosong, format tidak valid, atau nilai status di luar enum yang disetujui. | Wajib | [[DATABASE-DESIGN]] §4.8 |
| FR-EMP-013 | Semua pembacaan dan penulisan data karyawan dibatasi `tenant_id` principal; resource lintas tenant diperlakukan tidak ditemukan. | Wajib | D-009 |
| FR-EMP-014 | Setiap create, update, dan perubahan status karyawan dicatat pada audit log dengan payload yang diredaksi. | Wajib | [[DATABASE-DESIGN]] §9; D-026 |
| FR-EMP-015 | Sistem tidak menyediakan endpoint penghapusan karyawan (`DELETE /employees/{id}`). | Wajib | [[API-CONTRACT]] §3; [[DATABASE-DESIGN]] §7 |
| FR-EMP-016 | Data pribadi karyawan (mis. tanggal lahir, alamat, kontak) tidak dicatat ke log aplikasi dan hanya dikembalikan kepada pihak yang berhak. | Wajib | [[SECURITY-DESIGN]]; OQ-EMP-11 |
| FR-EMP-017 | `POST /employees/{id}/account` dijaga **hanya** oleh `user:provision` (HR Admin) dan menyediakan akun login **Employee** untuk karyawan yang sudah ada pada tenant yang sama; akun ditautkan melalui `users.employee_id`. Company Admin tidak memakai endpoint ini. | Wajib | D-029 |
| FR-EMP-018 | Endpoint provisioning selalu membuat akun berperan Employee; `user:provision` tidak dapat membuat atau menetapkan Company Admin, HR Admin, atau Manager. Company Admin mengelola peran melalui `user:manage` pada permukaan terpisah. | Wajib | D-029 |
| FR-EMP-019 | Setiap provisioning akun melalui `user:provision` dibatasi tenant principal dan dicatat pada audit log; HR Admin tidak pernah memperoleh `user:manage`. | Wajib | D-029; D-009 |

## 6. Main flow

### 6.1 Create employee

1. HR Admin atau Company Admin membuka form karyawan baru di web.
2. Pengguna mengisi field wajib dan field opsional yang relevan.
3. Klien mengirim permintaan create; server mengambil tenant dan identitas aktor dari principal.
4. Server memeriksa autentikasi dan `employee:manage`.
5. Server memvalidasi field wajib, format, enum status, keunikan `employee_no`, dan referensi tenant (manager, organisasi).
6. Server menyimpan karyawan secara atomik dengan `tenant_id` principal.
7. Server mencatat audit log dan mengembalikan data karyawan yang dibuat.
8. Karyawan muncul pada daftar karyawan tenant; akun login dapat disediakan kemudian melalui `POST /employees/{id}/account` (`user:provision`, HR Admin, selalu Employee). Company Admin mengelola akun pada permukaan terpisah.

### 6.2 List and detail

1. Pengguna dengan `employee:manage` membuka daftar karyawan. Manager dengan `employee:read:own` dapat membuka daftar data sendiri. Pencarian, filter, dan cursor diterapkan dalam cakupan tenant dan relasi akun–karyawan miliknya (D-058).
2. Server memfilter `tenant_id` principal, menerapkan pencarian/filter, dan mengembalikan halaman cursor.
3. Pengguna membuka detail; server memeriksa `employee:manage`, atau scope self/team (team hanya untuk detail bawahan langsung).
4. Server mengembalikan detail bila target berada dalam scope; jika tidak, menolak atau mengembalikan tidak ditemukan sesuai kontrak API.

### 6.3 Update employee

1. Pengguna dengan `employee:manage` membuka detail dan mengubah field.
2. Server memvalidasi izin, tenant target, field, dan referensi.
3. Server menyimpan perubahan secara atomik, memperbarui `updated_at`, dan mencatat audit log.
4. Server mengembalikan detail terbaru.

### 6.4 Deactivate / resign

1. Pengguna dengan `employee:manage` memilih status `RESIGNED` atau `INACTIVE`.
2. Server memvalidasi izin, tenant, dan nilai status.
3. Server mengubah `status`; baris tidak dihapus.
4. Server mencatat audit log dan mengembalikan detail.
5. Karyawan tidak lagi dianggap aktif pada operasi ESS yang bergantung pada status aktif (rincian dampak lintas modul: OQ-EMP-04).

Transisi status kompleks dan rehire **ditunda** untuk Slice 1 (D-030); perilakunya belum diputuskan.

### 6.5 Provision Employee login account

1. HR Admin membuka detail karyawan yang sudah ada.
2. HR Admin memilih tindakan menyediakan akun login dan mengisi data akun yang diwajibkan kontrak API.
3. Server mengambil tenant dan identitas aktor dari principal, lalu memeriksa `user:provision` sebagai satu-satunya guard endpoint ini.
4. Server memvalidasi karyawan target berada pada tenant yang sama dan belum memiliki akun; akun yang dibuat selalu berperan Employee.
5. Server membuat akun pada `users` dengan `employee_id` karyawan target dan peran Employee.
6. Server mencatat audit log dan mengembalikan konfirmasi tanpa mengembalikan atau mencatat plaintext password.
7. Akun tampil sebagai proyeksi baca pada data karyawan; karyawan dapat login sesuai kebijakan autentikasi.

## 7. Alternate flows

- **A1 — Penautan akun:** penautan akun–karyawan melalui endpoint karyawan dilakukan oleh `user:provision` (HR Admin, selalu Employee); Company Admin memakai `user:manage` pada permukaan administrasi pengguna terpisah. Bukan body create/update karyawan; server memvalidasi karyawan dan akun berada pada tenant yang sama serta belum tertaut. `user_id` pada Employee hanya proyeksi baca.
- **A2 — Create tanpa akun:** karyawan tetap valid; akun dapat ditautkan kemudian.
- **A3 — Pencarian/filter:** daftar dapat difilter berdasarkan status dan kata kunci; hasil tetap dibatasi tenant.
- **A4 — Baca self:** karyawan membuka profilnya; server mengembalikan hanya data miliknya.
- **A5 — Baca bawahan langsung:** manager membuka detail bawahan; server memeriksa `target.manager_id = principal.employee_id`. Daftar bawahan tidak tersedia pada Slice 1 (D-031).
- **A6 — Perubahan status antar-status aktif:** ditunda untuk Slice 1 (D-030); aturan transisi dan rehire tetap terbuka (OQ-EMP-04).
- **A7 — Reassign manager:** manager karyawan diganti sebelum deaktivasi agar FK `RESTRICT` tidak menghalangi ([[DATABASE-DESIGN]] §7).

## 8. Exception flows

| Kode kondisi | Kondisi | Perilaku |
|---|---|---|
| EX-EMP-01 | Tidak terautentikasi | Tolak; tidak ada data dikembalikan. |
| EX-EMP-02 | Tidak memiliki izin atau di luar scope | Tolak; jangan mengungkap keberadaan data. |
| EX-EMP-03 | Field wajib kosong / format tidak valid | Tolak; tidak ada data tersimpan. |
| EX-EMP-04 | `employee_no` duplikat dalam tenant | Tolak; tidak ada data tersimpan. |
| EX-EMP-05 | `manager_id` menunjuk diri sendiri | Tolak. |
| EX-EMP-06 | `manager_id` atau referensi organisasi/akun lintas tenant atau tidak ada | Tolak; tidak ada data tersimpan. |
| EX-EMP-07 | Target karyawan tidak ada atau milik tenant lain | Kembalikan tidak ditemukan. |
| EX-EMP-08 | Status di luar enum | Tolak. |
| EX-EMP-09 | Upaya menghapus karyawan | Tolak; endpoint tidak tersedia. |
| EX-EMP-10 | Akun sudah tertaut ke karyawan lain | Tolak; tidak ada penautan ganda. |
| EX-EMP-11 | Konflik konkurensi saat update | Perilaku belum ditetapkan (OQ-EMP-07). |
| EX-EMP-12 | HR Admin meminta peran selain Employee saat provisioning | Tolak; tidak ada akun dibuat. |
| EX-EMP-13 | Karyawan target sudah memiliki akun | Tolak; tidak ada penautan ganda. |
| EX-EMP-14 | Karyawan target tidak ada atau milik tenant lain | Kembalikan tidak ditemukan. |
| EX-EMP-15 | HR Admin mencoba tindakan `user:manage` di luar provisioning Employee | Tolak. |

Kode error final milik [[API-CONTRACT]]; kode pada §11 bersifat `proposed`.

## 9. Business rules

- **BRULE-EMP-001 Kepemilikan tenant:** setiap karyawan milik tepat satu tenant; tenant hanya dari principal (D-009).
- **BRULE-EMP-002 Tanpa hard delete:** karyawan tidak pernah dihapus fisik; deaktivasi melalui `status`; riwayat dan referensi dipertahankan ([[DATABASE-DESIGN]] §7).
- **BRULE-EMP-003 Identitas unik:** `employee_no` unik per tenant.
- **BRULE-EMP-004 Enum status:** `ACTIVE`, `PROBATION`, `CONTRACT`, `RESIGNED`, `INACTIVE`. Saat create, `status` opsional dengan default `ACTIVE`; bila diisi hanya `ACTIVE`, `PROBATION`, atau `CONTRACT`. `RESIGNED` dan `INACTIVE` adalah status non-aktif. Transisi status kompleks dan rehire **ditunda** untuk Slice 1 dan belum diputuskan (D-030, OQ-EMP-04).
- **BRULE-EMP-005 Akun opsional dan tunggal:** satu karyawan memiliki paling banyak satu akun pengguna; satu akun paling banyak tertaut ke satu karyawan; akun tidak wajib (partial unique `(tenant_id, employee_id)`).
- **BRULE-EMP-006 Manager:** `manager_id` adalah self-FK; tidak boleh sama dengan `id` dan tidak boleh membentuk siklus pelaporan; manager dapat melihat detail bawahan langsung dan membuka daftar yang hanya mencakup data dirinya sendiri (D-015, D-031/D-058).
- **BRULE-EMP-007 Referensi yang dipakai:** departemen, jabatan, lokasi kerja, manager, dan akun tidak boleh dihapus bila masih direferensikan; gunakan deaktivasi/reassign ([[DATABASE-DESIGN]] §7).
- **BRULE-EMP-008 Minimasi data pribadi:** hanya kumpulkan field yang tercantum pada §10; audit log menyimpan snapshot yang diredaksi tanpa data pribadi berlebih.
- **BRULE-EMP-009 Otorisasi berlapis:** guard menegakkan izin; service menegakkan scope objek (self/team/tenant) dan tenant.
- **BRULE-EMP-010 Tanpa eskalasi peran:** `employee:manage` tidak memberi hak membuat atau mengubah akun, peran, atau password. Akun karyawan melalui endpoint provisioning dikelola `user:provision` (HR Admin, Employee only); `user:manage` (Company Admin) mengelola akun pada permukaan terpisah.
- **BRULE-EMP-011 Data induk, bukan kebijakan modul lain:** SRS ini tidak menetapkan aturan kehadiran, cuti, atau saldo; modul terkait membaca data karyawan melalui kontraknya.
- **BRULE-EMP-012 Provisioning terbatas (D-029):** `user:provision` hanya untuk akun login Employee milik karyawan yang sudah ada pada tenant yang sama. HR Admin tidak dapat membuat/menetapkan Company Admin, HR Admin, atau Manager, dan tidak memperoleh `user:manage`.
- **BRULE-EMP-013 Audit provisioning:** pembuatan akun, penautan `users.employee_id`, dan penetapan peran dicatat pada audit log dengan aktor dan target; password tidak pernah dicatat.

## 10. Data requirements

Skema rinci dan constraint ada di [[DATABASE-DESIGN]] §4.8. Kebutuhan data tingkat bisnis:

| Field | Wajib? | Keterangan |
|---|---|---|
| `tenant_id` | Wajib (sistem) | Dari principal; tidak boleh dikirim klien. |
| `id` | Wajib (sistem) | Identifier karyawan (UUID). |
| `employee_no` | Wajib | Nomor karyawan; unik per tenant; format configurable (OQ-EMP-01). |
| `full_name` | Wajib | Nama lengkap. |
| `join_date` | Wajib | Tanggal bergabung. |
| `status` | Wajib secara efektif | Opsional saat create → default `ACTIVE`; saat create hanya `ACTIVE`/`PROBATION`/`CONTRACT`; update mengikuti matriks transisi (OQ-EMP-04). |
| `email` | Opsional | Email kontak; dapat berbeda dari email login. |
| `phone` | Opsional | Nomor telepon. |
| `birth_date` | Opsional | Data pribadi; akses terbatas. |
| `address` | Opsional | Data pribadi; akses terbatas. |
| `department_id` | Opsional | Referensi departemen pada tenant yang sama. |
| `position_id` | Opsional | Referensi jabatan pada tenant yang sama. |
| `work_location_id` | Opsional | Referensi lokasi kerja; diperlukan saat runtime kehadiran ([[SRS-ATTENDANCE]] §4). |
| `manager_id` | Opsional | Self-FK; tidak boleh sama dengan `id`. |
| `user_id` | Turunan (read-only) | Tidak diterima pada create/update. Tautan otoritatif disimpan di `users.employee_id` (partial unique); nilai ini hanya proyeksi baca. |
| `created_at` / `updated_at` | Wajib (sistem) | Dikelola server. |

## 11. Validation and error behavior

| ID | Validasi | Hasil gagal | Kode | HTTP |
|---|---|---|---|---|
| V-EMP-01 | Pengguna terautentikasi | Tolak | `AUTH_UNAUTHENTICATED` | 401 |
| V-EMP-02 | Izin dan scope objek sesuai | Tolak | `AUTH_FORBIDDEN` | 403 |
| V-EMP-03a | Input malformed: tipe salah, field tidak dikenal, JSON tidak valid | Tolak | `BAD_REQUEST` | 400 |
| V-EMP-03b | Field wajib kosong atau nilai tidak valid secara semantik | Tolak | `VALIDATION_FAILED` (detail field di `errors[]`) | 422 |
| V-EMP-04 | `employee_no` unik per tenant | Tolak | `EMP_DUPLICATE_EMPLOYEE_NO` | 409 |
| V-EMP-05a | Email (bila ada) berformat valid | Tolak | `VALIDATION_FAILED` | 422 |
| V-EMP-05b | Email non-null belum dipakai karyawan lain di tenant | Tolak | `EMP_DUPLICATE_EMAIL` | 409 |
| V-EMP-06 | `join_date` adalah tanggal valid | Tolak | `VALIDATION_FAILED` | 422 |
| V-EMP-07a | `status` termasuk enum | Tolak | `VALIDATION_FAILED` | 422 |
| V-EMP-07b | Status saat create hanya `ACTIVE`/`PROBATION`/`CONTRACT` | Tolak | `VALIDATION_FAILED` | 422 |
| V-EMP-07c | Transisi status pada update diizinkan | Tolak | `EMP_INVALID_STATUS_TRANSITION` | 409 |
| V-EMP-08a | `manager_id` bukan diri sendiri | Tolak | `EMP_MANAGER_SELF` | 422 |
| V-EMP-08b | `manager_id` tidak membentuk siklus | Tolak | `EMP_MANAGER_CYCLE` | 422 |
| V-EMP-09 | Referensi departemen/jabatan/lokasi kerja/manager ada, aktif, dan satu tenant | Tolak | `EMP_INVALID_REFERENCE` | 422 |
| V-EMP-10 | Akun belum tertaut ke karyawan lain (ditegakkan saat penautan melalui endpoint provisioning `user:provision` atau permukaan `user:manage`; `user_id` tidak dikirim klien) | Tolak | `EMP_USER_ALREADY_LINKED` | 409 |
| V-EMP-11 | Target id berada di tenant principal dan dalam scope | Tolak sebagai tidak ditemukan | `NOT_FOUND` | 404 |
| V-EMP-12 | Tidak ada operasi delete | Tolak | `NOT_FOUND` (endpoint tidak tersedia) | 404 |
| V-EMP-13a | Cursor paginasi terbentuk dengan benar | Tolak | `BAD_REQUEST` | 400 |
| V-EMP-13b | `limit` berada pada rentang yang diizinkan | Tolak | `VALIDATION_FAILED` | 422 |
| V-EMP-14 | Konkurensi update | Belum ditetapkan | OQ-EMP-07 | – |
| V-EMP-15 | Klien tidak mengirim `tenant_id` | Tolak | `TENANT_CONTEXT_FORBIDDEN` | 400 |
| V-EMP-16 | Karyawan target provisioning ada pada tenant principal | Tolak sebagai tidak ditemukan | `NOT_FOUND` | 404 |
| V-EMP-17 | Karyawan target belum memiliki akun | Tolak | `EMP_USER_ALREADY_LINKED` | 409 |
| V-EMP-18 | `user:provision` hanya menetapkan peran Employee | Tolak | `AUTH_FORBIDDEN` | 403 |
| V-EMP-19 | HR Admin tidak memakai tindakan `user:manage` di luar provisioning | Tolak | `AUTH_FORBIDDEN` | 403 |

Pemetaan HTTP mengikuti registry [[API-CONTRACT]] §7: `422` untuk validasi field semantik (termasuk `EMP_MANAGER_SELF`, `EMP_MANAGER_CYCLE`, dan `EMP_INVALID_REFERENCE`), `400` hanya untuk input malformed (`BAD_REQUEST`) atau `TENANT_CONTEXT_FORBIDDEN`, `409` untuk duplikat/konflik status, dan `404` untuk path resource yang tidak ada atau lintas tenant. Detail field ada di `errors[]`.

**Referensi lintas tenant:** field referensi lintas tenant pada body create/update (mis. `department_id`, `position_id`, `manager_id`, `work_location_id`) ditolak sebagai `422 EMP_INVALID_REFERENCE` tanpa mengungkap keberadaan data tenant lain. Berbeda dengan itu, `id` resource pada path (`/employees/{id}`) yang tidak ada atau milik tenant lain dikembalikan sebagai `404 NOT_FOUND`.

Prinsip: penolakan tidak boleh menyimpan sebagian data. Pesan error tidak mengungkap keberadaan data tenant lain.

## 12. Non-functional requirements

- **Keamanan:** autentikasi, otorisasi, dan isolasi tenant (D-009); pemeriksaan scope objek di service, bukan hanya guard.
- **Privasi:** minimasi data pribadi, redaksi audit log, tanpa plaintext password/token, dan tanpa data pribadi berlebih pada log ([[SECURITY-DESIGN]]).
- **Audit:** create, update, dan perubahan status tercatat append-only.
- **Konsistensi:** penautan akun melalui endpoint karyawan dikelola `user:provision`; `user:manage` berada pada permukaan terpisah. Multi-write dalam modul karyawan memakai transaksi.
- **Kinerja/availability:** target belum ditetapkan (Open).
- **Aksesibilitas/UX:** mengikuti arsitektur frontend/mobile; bukan lingkup dokumen ini.

## 13. Acceptance criteria

| ID | Given | When | Then |
|---|---|---|---|
| AC-EMP-001 | HR Admin dengan field wajib valid | Membuat karyawan | Karyawan tersimpan pada tenant principal, muncul di daftar, dan audit tercatat. |
| AC-EMP-002 | Field wajib kosong/tidak valid | Membuat karyawan | Ditolak; tidak ada data tersimpan. |
| AC-EMP-003 | `employee_no` sudah dipakai di tenant | Membuat karyawan dengan nomor sama | Ditolak; tidak ada duplikat. |
| AC-EMP-004 | Karyawan milik tenant B | HR Admin tenant A membuka detail/daftar | Tidak ditemukan/tidak terlihat; tidak ada data tenant B. |
| AC-EMP-005 | Referensi manager/departemen/lokasi kerja milik tenant lain | Membuat atau memperbarui karyawan | Ditolak (`EMP_INVALID_REFERENCE`); tidak ada data tersimpan dan tidak ada pengungkapan keberadaan. |
| AC-EMP-006 | Karyawan ada | HR Admin memperbarui `full_name`/kontak | Perubahan tersimpan, `updated_at` berubah, audit tercatat. |
| AC-EMP-007 | Karyawan aktif | HR Admin menetapkan `RESIGNED`/`INACTIVE` | Status berubah; baris dan riwayat tetap ada. |
| AC-EMP-008 | Karyawan ada | Memanggil `DELETE /employees/{id}` | Ditolak/tidak tersedia; karyawan tidak terhapus. |
| AC-EMP-009 | Karyawan A | Karyawan A membuka profilnya | Hanya data A yang dikembalikan. |
| AC-EMP-010 | Manager M memiliki bawahan B | M membuka data B | Diizinkan (read-only). |
| AC-EMP-011 | Karyawan X bukan bawahan M | M membuka data X | Ditolak/tidak ditemukan. |
| AC-EMP-012 | Akun sudah tertaut ke karyawan lain | Menautkan akun yang sama melalui `POST /employees/{id}/account` (`user:provision`) atau permukaan `user:manage` | Ditolak; tidak ada penautan ganda; `user_id` karyawan tetap proyeksi baca. |
| AC-EMP-013 | Karyawan A | Menetapkan `manager_id = A`, atau assignment yang membentuk siklus (A→B→A) | Ditolak (`EMP_MANAGER_SELF` / `EMP_MANAGER_CYCLE`); tidak ada perubahan. |
| AC-EMP-014 | Status di luar enum atau transisi tidak diizinkan | Memperbarui status | Ditolak; status lama tetap. |
| AC-EMP-015 | Banyak karyawan dalam tenant | Membuka daftar dengan cursor/pencarian/filter | Hanya halaman dan hasil yang sesuai; tetap tenant-scoped. |
| AC-EMP-016 | HR Admin mengubah data karyawan | Operasi selesai | Audit log berisi aktor, aksi, entitas, dan snapshot teredaksi. |
| AC-EMP-017 | HR Admin tenant A | Melihat daftar karyawan | Hanya karyawan tenant A (tenant-wide). |
| AC-EMP-018 | Pengguna dengan `employee:manage` tetapi tanpa `user:manage` | Mencoba mengubah peran/akun | Ditolak. |
| AC-EMP-019 | Create dengan `status` `RESIGNED` atau `INACTIVE` | Mengirim permintaan | Ditolak; tidak ada data tersimpan. |
| AC-EMP-020 | Create tanpa `status` | Mengirim permintaan | Karyawan tersimpan dengan status `ACTIVE`. |
| AC-EMP-021 | Email non-null sudah dipakai karyawan lain di tenant | Membuat/memperbarui karyawan | Ditolak (`EMP_DUPLICATE_EMAIL`); email `NULL` berulang tetap diizinkan. |
| AC-EMP-022 | HR Admin dengan `user:provision`; karyawan tenant yang sama belum punya akun | Menyediakan akun login | Akun `users` dibuat dengan `employee_id` target dan peran Employee; audit tercatat; password tidak dikembalikan/dicatat. |
| AC-EMP-023 | HR Admin dengan `user:provision` | Meminta peran Company Admin, HR Admin, atau Manager | Ditolak (`AUTH_FORBIDDEN`); tidak ada akun atau perubahan peran. |
| AC-EMP-024 | Karyawan milik tenant B | HR Admin tenant A menyediakan akun | Tidak ditemukan (`NOT_FOUND`); tidak ada akun dibuat. |
| AC-EMP-025 | HR Admin tanpa `user:manage` | Mencoba reset password/ubah peran pengguna lain di luar provisioning Employee | Ditolak (`AUTH_FORBIDDEN`). |
| AC-EMP-026 | Manager M dan karyawan lain dalam tenant yang sama dan berbeda | Membuka daftar karyawan dengan dan tanpa filter serta cursor | `200` dengan data M saja bila cocok. Filter dan cursor tidak mengembalikan karyawan lain. Manager tanpa tautan karyawan menerima halaman kosong (D-058). |
| AC-EMP-027 | Company Admin dengan `user:manage` tetapi tanpa `user:provision` | Memanggil `POST /employees/{id}/account` | Ditolak (`AUTH_FORBIDDEN`); Company Admin memakai permukaan administrasi pengguna terpisah. |

## 14. Traceability

Tidak ada `BRD-EMPLOYEE`; kolom sumber memakai scope MVP dan keputusan yang tersedia. Bila BRD dibuat kemudian, ID `BR-EMP-xxx` harus ditambahkan di sini.

| FR | Sumber | AC |
|---|---|---|
| FR-EMP-001 | [[HRIS-MVP-demo]] §3; D-027; [[API-CONTRACT]] §7 | AC-EMP-001, 002, 019, 020 |
| FR-EMP-002 | [[DATABASE-DESIGN]] §6; D-009 | AC-EMP-003 |
| FR-EMP-003 | [[API-CONTRACT]] §3; [[HRIS-MVP-demo]] §3 | AC-EMP-015 |
| FR-EMP-004 | D-015; [[PERMISSION-MATRIX]] | AC-EMP-004, 009, 010, 011 |
| FR-EMP-005 | [[HRIS-MVP-demo]] §3; D-027 | AC-EMP-006 |
| FR-EMP-006 | [[HRIS-MVP-demo]] §3; [[DATABASE-DESIGN]] §7; D-030 | AC-EMP-007, 008, 014 |
| FR-EMP-007 | [[PERMISSION-MATRIX]]; D-015 | AC-EMP-009 |
| FR-EMP-008 | D-015; D-031/D-058; [[PERMISSION-MATRIX]] | AC-EMP-010, 011, 026 |
| FR-EMP-009 | [[DATABASE-DESIGN]] §4.2, §6.1 | AC-EMP-012 |
| FR-EMP-010 | [[DATABASE-DESIGN]] §4.8; [[API-CONTRACT]] §7 | AC-EMP-013 |
| FR-EMP-011 | D-009; [[DATABASE-DESIGN]] §5 | AC-EMP-005 |
| FR-EMP-012 | [[DATABASE-DESIGN]] §4.8 | AC-EMP-002, 014, 019, 021 |
| FR-EMP-013 | D-009 | AC-EMP-004, 017 |
| FR-EMP-014 | [[DATABASE-DESIGN]] §9; D-026 | AC-EMP-016 |
| FR-EMP-015 | [[API-CONTRACT]] §3; [[DATABASE-DESIGN]] §7 | AC-EMP-008 |
| FR-EMP-016 | [[SECURITY-DESIGN]]; OQ-EMP-11 | AC-EMP-009, 010, 011 (akses terbatas); NFR |
| FR-EMP-017 | D-029 | AC-EMP-022, 024, 027 |
| FR-EMP-018 | D-029 | AC-EMP-023, 025, 027 |
| FR-EMP-019 | D-029; D-009 | AC-EMP-022, 024 |

## 15. Open questions

- **OQ-EMP-01** Format `employee_no` ([[DATABASE-DESIGN]] Open).
- **OQ-EMP-02** (ditutup) `employee_no` adalah istilah kanonik.
- **OQ-EMP-03** (ditutup) `join_date` adalah NOT NULL di [[DATABASE-DESIGN]]; tidak ada aksi.
- **OQ-EMP-04** Ditunda untuk Slice 1 (D-030): aturan transisi status kompleks, rehire, dan dampak status non-aktif pada akses ESS/kehadiran/cuti belum diputuskan. (Default create `ACTIVE` dan batas status create sudah ditetapkan.)
- **OQ-EMP-05** Kewenangan akun diputuskan D-029: `POST /employees/{id}/account` hanya dijaga `user:provision` (HR Admin, selalu Employee); Company Admin tetap `user:manage` pada permukaan terpisah dan tidak memakai endpoint ini. Sisa terbuka: apakah create karyawan dan provisioning akun dapat dilakukan dalam satu panggilan ([[API-CONTRACT]] §13 TODO).
- **OQ-EMP-06** Rincian perilaku kontak darurat (endpoint sudah ada di [[API-CONTRACT]] §3, belum ada spesifikasi bisnis).
- **OQ-EMP-07** Konkurensi optimistik untuk update karyawan (ETag/`updated_at`) ([[API-CONTRACT]] TODO).
- **OQ-EMP-08** (ditutup) Pencegahan siklus manager ditetapkan oleh kontrak EMP (`EMP_MANAGER_CYCLE`); detail algoritma implementasi milik SA.
- **OQ-EMP-09** Apakah karyawan dapat mengubah data profilnya sendiri dari ESS, atau hanya membaca (API saat ini: `PATCH` memerlukan `employee:manage`).
- **OQ-EMP-10** Daftar field pencarian/filter final dan ukuran halaman untuk list karyawan.
- **OQ-EMP-11** Retensi data pribadi karyawan setelah resign (riwayat bisnis dipertahankan, tetapi masa simpan data pribadi belum ditetapkan).
- **OQ-EMP-12** D-058 mengizinkan daftar data sendiri dan mempertahankan detail bawahan langsung sesuai D-031. Daftar bawahan ditunda.

## 16. Related documents

- [[HRIS-MVP-demo]]
- [[PERMISSION-MATRIX]]
- [[DECISION-REGISTER]]
- [[API-CONTRACT]]
- [[DATABASE-DESIGN]]
- [[SECURITY-DESIGN]]
- [[SRS-ATTENDANCE]]
- [[SRS-LEAVE]]
- [[TEST-STRATEGY]]
- [[GLOSSARY]]

## Change history

| Tanggal | Perubahan | Penulis |
|---|---|---|
| 2026-12-18 | Dokumen awal: SRS identitas karyawan (create/list/detail/update/status, self/team read), FR-EMP-001..016, AC-EMP-001..018, aturan bisnis, data field, validasi, dan OQ. | BA |
| 2026-12-18 | Penyelarasan kontrak EMP final: kode error registry (`EMP_VALIDATION_FAILED`, `EMP_DUPLICATE_EMPLOYEE_NO`, `EMP_DUPLICATE_EMAIL`, `EMP_INVALID_STATUS_TRANSITION`, `EMP_MANAGER_SELF`, `EMP_MANAGER_CYCLE`, `EMP_USER_ALREADY_LINKED`, `EMP_INVALID_REFERENCE`); pemetaan HTTP 422/400/409/404; status create default `ACTIVE` dan hanya ACTIVE/PROBATION/CONTRACT; siklus manager ditetapkan; AC-EMP-019..021; OQ-EMP-04/08/12 disesuaikan. | BA |
| 2026-12-18 | Review final SYS/EMP: H-1 `EMP_MANAGER_SELF`/`EMP_MANAGER_CYCLE`/`EMP_INVALID_REFERENCE` → `422`; referensi lintas tenant di body `422` vs path id `404`; M-4 cursor malformed `400 BAD_REQUEST`, limit di luar rentang `422 VALIDATION_FAILED`; L-2 OQ-EMP-02 ditutup dan `end_date` dibersihkan; L-3 `users.employee_id` otoritatif, `user_id` proyeksi baca dan tidak diterima create/update. | BA |
| 2026-12-18 | Keputusan founder D-029..D-033: menambahkan `user:provision` (HR Admin, akun login Employee untuk karyawan existing, hanya peran Employee, tenant-scoped, audited; bukan `user:manage`), FR-EMP-017..019, AC-EMP-022..026, alur 6.5, aturan BRULE-EMP-012/013, validasi V-EMP-16..19; D-030 menunda transisi status kompleks/rehire (OQ-EMP-04); D-031 menetapkan Manager detail-only (OQ-EMP-12 tetap terbuka untuk daftar); D-032/D-033 dicatat sebagai baseline parameter dan hash IP. | BA |
| 2026-12-18 | Review H-1: `POST /employees/{id}/account` dijaga **hanya** `user:provision` dan selalu membuat akun EMPLOYEE; Company Admin tidak memakai endpoint ini dan tetap `user:manage` pada permukaan administrasi pengguna terpisah; HR Admin tidak pernah memperoleh `user:manage`. Menyesuaikan §3, §4, FR-EMP-009/017/018/019, alur 6.1/6.5, A1, BRULE-EMP-010, V-EMP-10, §12, AC-EMP-012/027, dan OQ-EMP-05. | BA |
| 2026-12-29 | Mencatat D-058 pada cakupan daftar Manager, FR-EMP-008, BRULE-EMP-006 dan AC-EMP-026. | BA |
