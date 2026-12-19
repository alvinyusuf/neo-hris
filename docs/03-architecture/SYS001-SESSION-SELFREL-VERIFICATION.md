---
id: ARCH-SYS-001-SESSION-SELFREL
type: system-design
status: proposed
owner: orchestrator
created: 2026-12-19
updated: 2026-12-19
tags: [hris, sys, authentication, sessions, prisma, postgresql, verification]
---

# SYS-001 Session Self-Relation Runtime Verification

> Bukti eksekusi pada **disposable PostgreSQL database** yang terisolasi. Tidak ada
> perubahan pada `schema.prisma` aktif, migration proyek, source code, atau database
> pengembangan. TASK-SYS-001 tetap BLOCKED. Implementasi belum diotorisasi.

## Environment
- PostgreSQL 16.16, container lokal `neo-hris-postgres`.
- Database uji: `neo_hris_selfrel_test` (dibuat khusus, lalu dihapus).
- Database `neo_hris`, `neo_hris_shadow`, `neo_hris_test` tidak disentuh.

## DDL yang diuji
- `sessions` dengan composite self-FK:
  `(tenant_id, replaced_by_session_id) → sessions(tenant_id, id)`
  `ON DELETE NO ACTION ON UPDATE CASCADE`.
- Trigger `BEFORE DELETE` yang mengosongkan `replaced_by_session_id` pada predecessor
  dengan predicate `tenant_id = OLD.tenant_id`.
- Varian kedua `sessions_raw` dengan
  `ON DELETE SET NULL (replaced_by_session_id) ON UPDATE CASCADE` (PostgreSQL 16 column-list).

## Hasil aktual
| Test | Hasil |
|---|---|
| Hapus successor (trigger route) | `replaced_by_session_id` menjadi NULL; **`tenant_id` tetap** |
| Cross-tenant replacement | Ditolak: `ERROR 23503 ... violates foreign key constraint "sessions_tenant_id_replaced_by_session_id_fkey"` |
| Rollback | Setelah `ROLLBACK`, `replaced_by_session_id` kembali ke nilai semula |
| Raw column-list `SET NULL` | `replaced_by_session_id` NULL; **`tenant_id` tetap** |

## Kesimpulan
- Trigger route memenuhi SET NULL hanya pada kolom replacement, menjaga tenant isolation
  dan FK integrity, dan rollback berperilaku benar.
- Column-list SET NULL juga valid pada PostgreSQL 16.
- Prisma dapat mengekspresikan composite self-relation (diverifikasi pada salinan schema
  sementara), tetapi `SET NULL (column list)` tidak dapat diekspresikan Prisma; route trigger
  tetap diperlukan.

## Cleanup
`DROP DATABASE neo_hris_selfrel_test` berhasil. Database yang tersisa setelah pengujian:
`neo_hris`, `neo_hris_shadow`, `neo_hris_test`, `postgres`, `template0`, `template1`.

## Batasan
- Bukti ini bersifat runtime pada disposable DB, bukan pengujian aplikasi SYS-001.
- Belum ada test otomatis yang tersimpan di repository untuk perilaku ini.

## Related documents
[[DATABASE-DESIGN]], [[TASK-SYS-001]], [[SYS001-D019-AMENDMENT-PROPOSAL-V4]].
