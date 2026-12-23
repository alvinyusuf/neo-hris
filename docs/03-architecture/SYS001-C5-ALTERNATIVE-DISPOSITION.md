---
id: ARCH-SYS-001-C5-DISPOSITION
type: system-design
status: superseded
owner: orchestrator
created: 2026-12-19
updated: 2026-12-19
tags: [hris, sys, authentication, lockout, c5, disposition]
---

# SYS-001 C5 Alternative Lockout Analysis & Disposition

> Catatan keputusan historis. C5 **ditolak** founder. Tidak ada residual C5 yang
> diterima. Dokumen ini tidak mengubah keputusan apa pun. TASK-SYS-001 tetap BLOCKED.

## Sumber yang diinspeksi
Material asli dibaca dari temporary workspace sebelum diringkas:
`sys001-phase0-alt-design-v17.md`, `sys001-phase0-alt-design-v18.md`,
`sys001-phase0-final-disposition.md`, dan `sys001-identity-model-compatibility-assessment.md`.
Dokumen ini adalah ringkasan disposisi, bukan salinan verbatim.

## Konteks
Pada identity model lama (satu email dapat dimiliki beberapa tenant; login email + company code opsional), tiga requirement tidak dapat dipenuhi bersamaan:
- R1 strict account-wide lockout,
- R2 no account-enumeration oracle,
- R3 no cross-tenant lockout DoS.

## C5 — origin-scoped credential lockout
Desain: bucket kredensial per `(canonical IP, normalized email)`, seragam untuk seluruh jalur resolusi; IP bucket terpisah; tidak ada tenant di key lockout.

Yang diselesaikan:
- Tidak ada lock-boundary oracle karena semua jalur memakai bucket yang sama.
- Tidak ada cross-tenant lockout untuk IP yang berbeda.

Residual yang ditemukan (tidak diterima):
- **Same-IP cross-tenant reset**: sukses di tenant A membersihkan bucket bersama untuk tenant B jika IP sama. V18 mengusulkan R2 (tidak ada reset sukses), tetapi itu belum disetujui dan menimbulkan biaya UX.
- **Shared NAT collateral**: satu attacker di NAT dapat menghabiskan budget IP untuk semua pengguna di IP tersebut.
- **Distributed brute force**: account-wide cap hilang; dengan K origin, kapasitas menjadi sekitar 5K evaluasi per 15 menit per email (sekitar 480K/hari pada K=1000), dibatasi biaya Argon2 dan limit per IP.
- **IPv6 `/64` rotation**: agregasi `/64` diusulkan, tetapi rotasi `/56`–`/48` tetap mungkin.
- **Timing equivalence**: protokol statistik diusulkan, bukan bukti.
- **Lock order dan probe-row lock selama Argon2**: belum tervalidasi runtime.

## Hasil assessment V18
- SA: PASS WITH FINDINGS, 2 High.
- QA: FAIL, 5 High.
- Reviewer: PASS WITH FINDINGS, 1 High.
Tidak ada assessor yang menyatakan C5 tervalidasi penuh.

## Keputusan founder
- C5 dan SYS1-FD-19/20/21 **ditolak**.
- Strict account-wide lockout **wajib**.
- Distributed brute-force exposure akibat C5 **tidak diterima**.
- Tidak ada residual yang diterima.

## Perkembangan setelahnya
Founder memilih **Option B** (distinct per-tenant credentials). Dengan identitas per tenant, account-wide lockout dapat diterapkan pada satu identitas tenant tanpa cross-tenant lockout DoS, sehingga konflik R1/R2/R3 dapat diselesaikan tanpa C5.

## Disposisi
C5 **REJECTED / SUPERSEDED** oleh arah Option B. Jangan dihidupkan kembali tanpa perubahan requirement founder. Tidak ada residual C5 yang dianggap accepted.

## Related documents
[[DECISION-REGISTER]], [[SYS001-OPTION-B-CONTRACT-CLOSURE]],
[[SYS001-FOUNDER-DECISION-RECONCILIATION]], [[TASK-SYS-001]].
