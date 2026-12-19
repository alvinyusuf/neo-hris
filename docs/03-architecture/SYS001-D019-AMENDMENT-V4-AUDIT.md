---
id: ARCH-SYS-001-V4-AUDIT
type: system-design
status: proposed
owner: orchestrator
created: 2026-12-19
updated: 2026-12-19
tags: [hris, sys, authentication, d019, audit, v4]
---

# SYS-001 D-019 Amendment V4 — Independent Consistency Audit

> Catatan audit. V4 adalah CONDITIONAL APPROVAL, bukan amendment resmi. D-019 resmi tidak diubah.
> TASK-SYS-001 tetap BLOCKED. Increment A belum dimulai.
> Sumber: audit independen Reviewer atas [[SYS001-D019-AMENDMENT-PROPOSAL-V4]] terhadap V3,
> [[DECISION-REGISTER]] (D-019 dan D-038–D-048), [[SYS001-FOUNDER-DECISION-RECONCILIATION]],
> [[AUTHENTICATION-ARCHITECTURE]], [[API-CONTRACT]], [[DATABASE-DESIGN]], [[ADR-004-sys-security-parameters]],
> `apps/api/prisma/schema.prisma`, dan [[TASK-SYS-001]].

## Verdict
**PASS WITH FINDINGS** — **0 High**, 5 Medium, 5 Low.

## Founder correction checklist
| # | Koreksi | Hasil |
|---|---|---|
| 1 | Missing `company_code` → 400 `COMPANY_CODE_REQUIRED`; format → 400 `VALIDATION_FAILED`; validasi lain → 422 | Ada di §4.6/§4.11, tetapi lihat M1 |
| 2 | T0/T2 membedakan reservation ownership vs database transaction ownership | Terpenuhi (§4.8) |
| 3 | Password verification di luar database transaction | Terpenuhi (§4.8) |
| 4 | T2 mengunci reservation; final outcome + counter atomic | Terpenuhi (§4.8) |
| 5 | Duplicate T2 tidak menggandakan counter/session | Terpenuhi (§4.8) |
| 6 | Global lock order LEDGER → ACCOUNT → IP → USER → FAMILY → SESSION | Terpenuhi dan konsisten |
| 7 | Auth tables platform-owned dengan `tenant_id` untuk tenant-scoped identity | Terpenuhi di V4, tetapi lihat M2 |
| 8 | Error code, HTTP status, threshold konsisten | **Parsial** (M1) |

## Medium findings (OPEN — belum diselesaikan)
- **M1:** `VALIDATION_FAILED` dipakai pada HTTP 400 dan 422. `API-CONTRACT` §7 mendefinisikannya sebagai 422; `BAD_REQUEST` adalah 400. Keputusan founder diperlukan: pertahankan `400 VALIDATION_FAILED` dan ubah registry, atau gunakan `400 BAD_REQUEST`/kode 400 baru.
- **M2:** `tenant_id` pada `auth_attempts`/`auth_attempt_events` (V4 §4.7/§4.8) bertentangan dengan catatan lama di reconciliation §5.3 yang menyebut "tanpa tenant_id; tenant hanya di HMAC key". V4 mengikuti koreksi founder; catatan lama perlu diperbarui.
- **M3:** `tenant_id` pada kedua tabel auth berada di luar baseline delapan FK D-035; perlu persetujuan terpisah jika diimplementasikan.
- **M4:** Login contract drift: `openapi.yaml` masih `required: [email,password]` dan company_code opsional; `API-CONTRACT` §2/§4, AUTH §2.1/§4.3/§4.6/§7, dan `DATABASE-DESIGN` DB-OQ-02 masih menyebut opsional. Perlu update setelah approval.
- **M5:** Status `AUTH_ATTEMPT_IN_PROGRESS` ambigu: masuk daftar "disetujui" tetapi juga "requires SA approval". Harus dinyatakan "proposed / pending registrasi".

## Low findings (OPEN)
- **L1:** Tidak ada lease/expiry untuk `ADMITTED` yang crash sebelum T2; duplicate `attempt_id` dapat 409 terus.
- **L2:** Read T0 on-conflict tidak memakai `FOR UPDATE`; bisa membaca outcome basi.
- **L3:** `auth_attempt_events` disebut dimiliki SYS-001 di V4, tetapi D-042 hanya mencantumkan `auth_attempts`.
- **L4:** 5-second clock-skew leeway belum tercatat di ADR-004.
- **L5:** Retention sesi masih "open" di AUTH §5 dan DATABASE §4.3 meskipun D-044 menetapkan 30 hari untuk MVP.

## Status
- D-019 resmi: **tidak diubah**.
- V4: **CONDITIONAL APPROVAL; belum resmi**.
- Medium/Low di atas: **terbuka**, tidak boleh dianggap selesai tanpa keputusan founder.
- TASK-SYS-001: **BLOCKED**.

## Related documents
[[SYS001-D019-AMENDMENT-PROPOSAL-V4]], [[SYS001-D019-AMENDMENT-PROPOSAL-V3]],
[[DECISION-REGISTER]], [[TASK-SYS-001]], [[API-CONTRACT]], [[AUTHENTICATION-ARCHITECTURE]].
