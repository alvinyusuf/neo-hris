---
id: ARCH-DATA-001
type: database-design
status: proposed
owner: SA
created: 2026-12-15
updated: 2026-12-15
tags: [hris, database, prisma]
---

# Database Design

## 1. Purpose
Starting point for the MVP data model. This is not a finalized ERD or Prisma schema.

## 2. Initial entities from MVP brief
| Domain | Tables |
|---|---|
| System | `tenants`, `users`, `audit_logs` |
| Organization | `departments`, `positions`, `work_locations` |
| Employee | `employees`, `emergency_contacts` |
| Attendance | `attendance_events`, `attendance_days` |
| Leave | `leave_types`, `leave_balances`, `leave_requests`, `holidays` |

The manager relationship is initially represented by `manager_id` in `employees`; roles are stored in `users`. Source: [[HRIS-MVP-demo]].

## 3. Data design guardrails
- Every company-owned record must be tenant-scoped.
- Define tenant-aware unique constraints (e.g. employee ID unique within tenant, not globally unless explicitly decided).
- Index common tenant + query predicates.
- Define referential actions intentionally; preserve employee history.
- Use transactions for approval and balance updates.
- Avoid hard deletes for employee records; product brief proposes deactivation to preserve history.

## 4. Required design detail before implementation
- ERD with cardinality and optionality.
- Column definitions, types, nullability, defaults.
- Unique constraints and indexes.
- Foreign keys and deletion behavior.
- Tenant ownership for every table.
- Audit strategy.
- Migration and seed strategy.
- Leave balance consistency strategy.
- Attendance event idempotency/duplicate strategy.

## 5. Proposed relationships to validate
- Tenant has many users, departments, positions, work locations, and employees.
- Employee belongs to tenant and may reference a manager employee.
- Attendance event belongs to employee and tenant.
- Leave request belongs to employee and tenant; decision actor is a user/employee relationship to define.
- Leave balance belongs to employee, leave type, and leave period.

These are design proposals, not approved schema decisions.

## 6. Related documents
- [[HRIS-MVP-demo]]
- [[HRIS-basic-knowledge]]
- [[SYSTEM-ARCHITECTURE]]
- [[API-CONTRACT]]
- [[SECURITY-DESIGN]]
- [[BRD-ATTENDANCE]]
- [[BRD-LEAVE]]
