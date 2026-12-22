---
id: KNOW-SYS-001-DECISION-RECONCILIATION
type: decision-matrix
status: proposed
owner: orchestrator
created: 2026-12-19
updated: 2026-12-19
tags: [hris, sys, authentication, founder-decisions, reconciliation]
---

# SYS-001 Founder Decision Reconciliation

> Penomoran FF di dokumen ini adalah **kanonik**. [[SYS001-FOUNDER-DECISION-MATRIX-V2]] memakai penomoran lama; gunakan dokumen ini untuk status terkini. Crosswalk many-to-one (mis. D-038 ← FF-01/FF-02) memang disengaja.

> Dokumen rekonsiliasi. Hanya keputusan yang eksplisit dalam direktif founder
> 2026-12-19 yang dicatat sebagai DISETUJUI. Sisanya PENDING dan opsinya
> ditampilkan di sini. D-019 belum diamandemen. D-038–D-048 telah didaftarkan (2026-12-19).
> SYS1-FD-11 belum disetujui secara formal. TASK-SYS-001 tetap BLOCKED.
> Tidak ada implementasi yang dimulai.

## 1. Kutipan otoritatif (direktif founder)
- "FF-01 sampai FF-08: Saya menyetujui rekonsiliasi keputusan tersebut, tetapi persetujuan resmi hanya berlaku untuk opsi yang dapat ditampilkan secara eksplisit beserta rekomendasi dan konsekuensinya."
- "FF-05 ... Saya menyetujui Opsi A."
- "Identitas login: Saya menyetujui `company_code` sebagai identitas kanonik, bukan slug."
- "Email: Saya menyetujui normalisasi aplikasi ... Saya memilih functional unique index `(tenant_id, lower(email))` daripada `citext`."
- "Kepemilikan schema: Saya menyetujui `tenants.status` dan `auth_attempts` berada dalam scope TASK-SYS-001."
- "Dependencies: Saya menyetujui ... `@node-rs/argon2`, `@nestjs/jwt`, `supertest`, `@nestjs/testing`."
- "D-019 dan Decision Register: ... Orchestrator harus menyusun amendment D-019 dan pencatatan keputusan register untuk ditinjau dan diverifikasi sebelum menganggapnya resmi."
- "Implementasi: Setelah seluruh konflik keputusan selesai dan kontrak teknis konsisten, implementasi MVP dapat dimulai."

## 2. Status setiap FF (hanya yang eksplisit DISETUJUI)
| FF | Keputusan | Opsi yang ditampilkan | Rekomendasi | Konsekuensi | Status | Bukti |
|---|---|---|---|---|---|---|
| FF-01 | Amendment D-019 | (a) amandemen sekarang; (b) tunda | (a) setelah teks diverifikasi | Mengubah kontrak login | **DRAFTED, PENDING VERIFICATION** | "harus menyusun amendment ... untuk ditinjau"; teks ada di [[SYS001-D019-AMENDMENT-PROPOSAL-V2]] |
| FF-02 | Wajib company code untuk semua client | (a) wajib; (b) opsional bila email unik; (c) transisi | (a) dengan transisi | Breaking change | **DISETUJUI** (2026-12-19) | Direktif founder eksplisit |
| FF-03 | Immutability/alias company code | (a) immutable tanpa alias; (b) immutable + alias dipetakan; (c) mutable | Stored immutable; alias hanya input yang dipetakan | Budget lockout bisa terpecah bila alias tidak dipetakan | **DISETUJUI** (2026-12-19) | Direktif founder eksplisit |
| FF-04 | Normalisasi email + index | (a) `citext`; (b) `text` + index fungsional | Founder memilih (b) | Perlu index dan data scan | **DISETUJUI** | Kutipan direktif |
| FF-05 | Arsitektur lockout | A/B/C/D | Founder memilih **A** | 5 evaluasi; 6–10 tercatat 429; lock ke-10 | **DISETUJUI** | Kutipan direktif |
| FF-06 | Retensi sesi | (a) 30 hari pasca-absolute; (b) lain; (c) tunda | (a) demo, CLI + scheduler | Cleanup dan storage | **DISETUJUI** (2026-12-19) | Direktif founder eksplisit |
| FF-07 | DoS lockout dalam tenant | (a) terima; (b) admin unlock; (c) CAPTCHA | (b) admin unlock + audit + monitoring | Risiko availability | **DISETUJUI** (2026-12-19) | Direktif founder eksplisit |
| FF-08 | Kepemilikan `tenants.status` | SYS-001 / SYS-002 / task lain | SYS-001 | Scope migration B | **DISETUJUI** | Kutipan direktif |
| FF-09 | Kepemilikan `auth_attempts` | SYS-001 / task lain | SYS-001 | Migration C + registry exemption | **DISETUJUI** | Kutipan direktif |
| FF-10 | Coarse IP cap | (a) 100/15m; (b) 20/15m; (c) tunda angka | (a) default configurable, review after load test | NAT collateral | **DISETUJUI** (2026-12-19) | Direktif founder eksplisit |
| FF-11 | IPv6 `/64` | (a) exact; (b) `/64`; (c) `/56` | (b) `/64` | Shared-prefix collateral | **DISETUJUI** (2026-12-19) | Direktif founder eksplisit |
| FF-12 | Timing margin | (a) ±3 ms; (b) ±5 ms; (c) tunda sampai pilot | Protokol TOST; margin ±5 ms provisional setelah pilot | Evidence R2 | **DISETUJUI** (2026-12-19) | Direktif founder eksplisit |
| FF-13 | Dependencies | Setujui yang diperlukan MVP | Disetujui | package.json | **DISETUJUI** | Kutipan direktif |
| FF-14 | Otorisasi implementasi | (a) sekarang; (b) setelah konflik selesai | (b) | Gate implementasi | **BERSYARAT** | "Setelah seluruh konflik keputusan selesai" |

## 3. Opsi yang disetujui founder (2026-12-19)
- **FF-02:** `company_code` wajib untuk web, mobile, dan API, dengan periode transisi dan error tanpa membocorkan keberadaan tenant.
- **FF-03:** nilai `company_code` tersimpan immutable; alias hanya input yang dipetakan ke satu bentuk kanonik sebelum key lockout.
- **FF-06:** retensi 30 hari setelah `absolute_expires_at`; CLI cleanup + scheduler eksternal; audit purge terpisah.
- **FF-07:** lock 15 menit; endpoint admin unlock ber-`user:manage` dengan audit; monitoring.
- **FF-10:** coarse cap default 100 request/15 menit (configurable), ditinjau setelah load test.
- **FF-11:** bucket IPv6 `/64`; residual rotasi `/56`–`/48` didokumentasikan.
- **FF-12:** protokol TOST disetujui; margin `±5 ms` provisional setelah pilot, bukan validasi sekarang.
- **FF-01:** amendment D-019 masih PENDING sampai teks final diverifikasi dan dicatat.

## 4. Status amendment D-019
- Opsi yang sudah disetujui founder (2026-12-19): `company_code` kanonik dan wajib; stored code immutable dengan alias input-only; normalisasi email + index fungsional `(tenant_id, lower(email))`; lockout Opsi A; retensi 30 hari + CLI/scheduler; admin unlock untuk lockout DoS; coarse IP cap 100/15 menit; IPv6 `/64`; protokol TOST dengan margin `±5 ms` provisional; cakupan schema SYS-001; dependencies.
- Yang masih pending: verifikasi teks final amendment D-019 dan pencatatan entri register. Tidak ada opsi keputusan yang masih menunggu konfirmasi.
- D-019 **belum diubah**. Draft amendment ada di [[SYS001-D019-AMENDMENT-PROPOSAL-V2]]; register belum diubah.

## 5. Entri decision register (DIMASUKKAN 2026-12-19 setelah verifikasi founder)
D-038 sampai D-048 kini tercatat di [[DECISION-REGISTER]]. D-019 tetap belum diubah.
| Usulan ID | Topik | Isi ringkas |
|---|---|---|
| D-038 | SYS-001 identity baseline | Option B; `company_code` kanonik dan wajib; identitas `(tenant_id, normalized_email)` |
| D-039 | Lockout architecture | Opsi A: 5 evaluasi, 10 attempt tercatat, lock 15 menit pada attempt ke-10 |
| D-040 | Company-code lifecycle | Nilai tersimpan immutable; alias hanya input yang dipetakan ke bentuk kanonik |
| D-041 | Email normalization/enforcement | Normalisasi aplikasi + functional unique index `(tenant_id, lower(email))` |
| D-042 | SYS-001 schema scope | `tenants.status`, `auth_attempts`; Migrasi B/C terpisah dari KI-013 |
| D-043 | Auth dependencies | `@node-rs/argon2`, `@nestjs/jwt`, dev `supertest`, `@nestjs/testing` |
| D-044 | Session retention/cleanup | 30 hari pasca-absolute; CLI + scheduler eksternal; audit purge terpisah |
| D-045 | Within-tenant lockout DoS handling | Admin unlock ber-`user:manage` + audit + monitoring |
| D-046 | IP throttling policy | Coarse cap 100/15 menit (configurable); bucket IPv6 `/64` |
| D-047 | Timing-equivalence protocol | TOST; margin `±5 ms` provisional setelah pilot |
| D-048 | MVP implementation authorization | Implementasi bertahap setelah rekonsiliasi final diverifikasi |

Entri ini telah ditulis ke [[DECISION-REGISTER]] pada 2026-12-19 setelah verifikasi founder ("ya setuju"). Tidak ada entri yang diubah tanpa persetujuan.

### 5.1 Teks lengkap entri register (telah dimasukkan 2026-12-19)
Format mengikuti tabel register: `| ID | Ref | Topik | Keputusan | Tipe |`.

| ID | Ref | Topik | Keputusan | Tipe |
|---|---|---|---|---|
| D-038 | Founder 2026-12-19 | SYS-001 identity baseline | SYS-001 memakai Option B: identitas autentikasi adalah `(tenant_id, normalized_email)`; `company_code` adalah identifier login kanonik dan wajib untuk web, mobile, dan API; email yang sama dapat ada di beberapa tenant sebagai akun independen; keunikan email per tenant dipertahankan. Multi-tenant employment didukung melalui akun terpisah per tenant. Ini tidak dengan sendirinya mengamandemen D-019; amandemen D-019 terpisah diperlukan. | Security/Architecture |
| D-039 | Founder 2026-12-19 | Lockout architecture | Account-wide lockout memakai FF-05 Opsi A: percobaan 1–5 dievaluasi password; percobaan 6–10 dihitung dan ditolak `429 AUTH_RATE_LIMITED`; percobaan ke-10 menetapkan lockout 15 menit. Angka AUTH-P-11 tidak berubah; "10 failures" dibaca sebagai attempt ke-10 yang dihitung. | Security |
| D-040 | Founder 2026-12-19 | Company-code lifecycle | `company_code` adalah identifier autentikasi kanonik dan immutable. Display name dan URL slug terpisah dan boleh berubah. Alias, bila ada, hanya input yang dipetakan ke nilai kanonik sebelum lookup atau key lockout. Rename tanpa pemetaan adalah identitas baru. | Security/Data |
| D-041 | Founder 2026-12-19 | Email normalization/enforcement | `users.email` bertipe `text`; semua penulisan dan lookup memakai satu normalisasi (trim, NFC, domain IDNA, perbandingan local-part lowercase); keunikan tenant-scoped ditegakkan oleh functional unique index `(tenant_id, lower(email))`, bukan `citext`. | Security/Data |
| D-042 | Founder 2026-12-19 | SYS-001 schema scope | TASK-SYS-001 memiliki `tenants.status`, `auth_attempts` (tabel keamanan platform dengan exemption registry TEN-P-02), dan field sesi KI-013. Migrasi A (session integrity), B (tenant status), dan C (auth attempts) terpisah dan dapat direview sendiri-sendiri. | Architecture/Data |
| D-043 | Founder 2026-12-19 | Authentication dependencies | Disetujui untuk implementasi: `@node-rs/argon2`, `@nestjs/jwt`; dev-only `supertest`, `@nestjs/testing`. `@nestjs/throttler` tidak digunakan. | Technical |
| D-044 | Founder 2026-12-19 | Session retention/cleanup | Baris sesi dipertahankan sampai `absolute_expires_at + 30 hari`; SYS-001 memiliki logika CLI cleanup, scheduler eksternal memanggilnya, dan SYS-004 memiliki retensi audit. | Security/Operations |
| D-045 | Founder 2026-12-19 | Within-tenant lockout DoS handling | DoS lockout dalam tenant ditangani dengan endpoint admin unlock ber-`user:manage` disertai audit dan monitoring; lock 15 menit tetap. Ini tidak melemahkan account-wide lockout. | Security |
| D-046 | Founder 2026-12-19 | IP throttling policy | IP failed-attempt cap tetap AUTH-P-11 (20/15 menit); coarse pre-verification request cap default 100/15 menit (configurable, ditinjau setelah load test); bucket IPv6 diagregasi per `/64`; kontrol IP tidak pernah membuat, mereset, atau memecah account lockout. | Security |
| D-047 | Founder 2026-12-19 | Timing-equivalence protocol | R2 diuji dengan TOST pada paired log-latency dengan margin rasio yang ditetapkan lebih dulu; margin `±5 ms` beda median bersifat provisional sampai bukti pilot dan konfirmasi founder. Tidak ada margin yang divalidasi. | Security/Quality |
| D-048 | Founder 2026-12-19 | MVP implementation authorization | Mengotorisasi implementasi MVP bertahap setelah rekonsiliasi final diverifikasi, dalam scope MVP dan security gate yang disepakati. Tidak menyetujui deployment produksi. | Delivery |

### 5.2 Crosswalk FF-01…FF-14 → D-019 dan D-038…D-048
| FF | Topik | Relasi ke D-019 | D-ID terkait | Status |
|---|---|---|---|---|
| FF-01 | Amendment D-019 | Amandemen langsung | Lihat [[SYS001-D019-AMENDMENT-PROPOSAL-V2]] (D-038 bukan amendment) | DRAFTED, PENDING |
| FF-02 | Company code wajib | Mengubah kontrak login D-019 | D-038 | APPROVED |
| FF-03 | Immutability/alias | Identitas login D-019 | D-040 | APPROVED |
| FF-04 | Email normalization/index | Identitas email D-019 | D-041 | APPROVED |
| FF-05 | Lockout architecture | Di luar D-019 (ADR-004 AUTH-P-11) | D-039 | APPROVED |
| FF-06 | Session retention | Di luar D-019 | D-044 | APPROVED |
| FF-07 | Lockout DoS | Di luar D-019 | D-045 | APPROVED |
| FF-08 | `tenants.status` ownership | Di luar D-019 | D-042 | APPROVED |
| FF-09 | `auth_attempts` ownership | Di luar D-019 | D-042 | APPROVED |
| FF-10 | Coarse IP cap | Di luar D-019 | D-046 | APPROVED |
| FF-11 | IPv6 `/64` | Di luar D-019 | D-046 | APPROVED |
| FF-12 | Timing margin | Di luar D-019 | D-047 | APPROVED (provisional) |
| FF-13 | Dependencies | Di luar D-019 | D-043 | APPROVED |
| FF-14 | Implementation authorization | Di luar D-019 | D-048 | APPROVED IN PRINCIPLE; Increment A belum dimulai |

### 5.3 FF-09 record (ownership, ledger, reservation, exemption)
- **Owner:** SYS-001.
- **Limiter state:** `auth_attempts`/`auth_attempt_events` — tabel keamanan platform; baris tenant-scoped membawa `tenant_id` nullable (`NULL` sebelum resolusi tenant berhasil), dan HMAC identity key tetap terpisah tanpa mengekspos identitas mentah. Diperbarui 2026-12-21: D-051 menyetujui FK `tenant_id` untuk kedua tabel ini sebagai perluasan khusus baseline D-035, dengan exception TEN-P-02 tetap terdokumentasi (menutup catatan lama yang menyatakan "tanpa tenant_id").
- **Ledger:** `auth_attempt_events` (`attempt_id` PK, outcome final immutable).
- **Reservation:** INSERT-first pada `attempt_id`; counter hanya dimutasi oleh pemilik reservation.
- **Exemption:** entri registry TEN-P-02 eksplisit, diuji oleh TC-TEN-014/030.
- **DATABASE-DESIGN entry:** wajib sebelum implementasi; belum ditambahkan.
- **Cleanup:** kredensial sistem/CLI terpisah; retensi didokumentasikan.
- **Status:** kepemilikan disetujui founder (FF-09); detail teknis masih proposal.

### 5.4 Crosswalk lengkap FF ↔ SYS1-FD ↔ D-019/D-038–D-048
| FF | Topik | SYS1-FD terkait | Relasi D-019 | D-ID |
|---|---|---|---|---|
| FF-01 | Amendment D-019 | SYS1-FD-02/03 | Mengamandemen D-019 | D-038 (baseline; amendment di proposal terpisah) |
| FF-02 | Company code wajib | SYS1-FD-02 | D-019 | D-038 |
| FF-03 | Company-code lifecycle | SYS1-FD-02 | D-019 | D-040 |
| FF-04 | Email normalization/index | SYS1-FD-03 | D-019 | D-041 |
| FF-05 | Lockout architecture | SYS1-FD-06 | Tidak terkait | D-039 |
| FF-06 | Session retention | SYS1-FD-04/05 | Tidak terkait | D-044 |
| FF-07 | Lockout DoS | SYS1-FD-06 | Tidak terkait | D-045 |
| FF-08 | `tenants.status` ownership | SYS1-FD-14 | Tidak terkait | D-042 |
| FF-09 | `auth_attempts` ownership | SYS1-FD-18 | Tidak terkait | D-042 |
| FF-10 | Coarse IP cap | SYS1-FD-06 | Tidak terkait | D-046 |
| FF-11 | IPv6 `/64` | SYS1-FD-17 | Tidak terkait | D-046 |
| FF-12 | Timing margin | Belum ada SYS1-FD | Tidak terkait | D-047 |
| FF-13 | Dependencies | SYS1-FD-10 | Tidak terkait | D-043 |
| FF-14 | Implementation authorization | SYS1-FD-11 | Tidak terkait | D-048 |
Catatan: pemetaan bersifat many-to-one dan disengaja. `SYS1-FD-*` adalah skema lama yang belum terdaftar di register; penomoran FF dan D adalah rujukan terkini.

## 6. Prasyarat sebelum TASK-SYS-001 dianggap UNBLOCKED
1. ~~Konfirmasi eksplisit FF-02, FF-03, FF-06, FF-07, FF-10, FF-11, FF-12.~~ **SELESAI 2026-12-19.**
2. Amendment D-019 disusun, ditinjau, dan diverifikasi.
3. ~~Entri decision register disetujui dan dicatat.~~ **SELESAI 2026-12-19 (D-038–D-048).**
4. Kontrak teknis konsisten (tidak ada High terbuka).
5. Migration A/B/C dapat diverifikasi pada disposable database.
6. Prisma composite self-relation divalidasi atau route alternatif dipilih.

## 7. Tindakan berikutnya
Founder meninjau ringkasan, diff, dependency, dan hasil validasi. Setelah founder memverifikasi, entri register dimasukkan ke [[DECISION-REGISTER]], amendment D-019 dicatat, dan Increment A baru dapat dimulai. Increment A belum dimulai.

## Related documents
[[SYS001-FOUNDER-REVIEW-PACKAGE]], [[SYS001-FOUNDER-DECISION-MATRIX-V2]],
[[SYS001-D019-AMENDMENT-PROPOSAL-V2]], [[DECISION-REGISTER]], [[TASK-SYS-001]].
