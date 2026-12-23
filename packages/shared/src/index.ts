/**
 * Shared Zod schemas and inferred TypeScript types.
 *
 * These mirror the data/API contracts in `docs/03-architecture/API-CONTRACT.md`
 * and `docs/03-architecture/openapi.yaml`. They are client/server validation
 * building blocks, not the source of truth: when the contract changes, update
 * this package in the same change.
 */
import { z } from 'zod';

/** ISO-8601 calendar date (`YYYY-MM-DD`). */
export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected an ISO 8601 date (YYYY-MM-DD)');

/** Full employee lifecycle used by responses and updates. */
export const employeeStatusSchema = z.enum([
  'ACTIVE',
  'PROBATION',
  'CONTRACT',
  'RESIGNED',
  'INACTIVE',
]);

/** Status accepted when creating an employee. */
export const employeeCreateStatusSchema = z.enum([
  'ACTIVE',
  'PROBATION',
  'CONTRACT',
]);

/** `POST /auth/login`. The password policy applies when setting, not logging in. */
export const loginSchema = z
  .object({
    email: z.string().email(),
    password: z.string().min(1),
    company_code: z.string().min(1).optional(),
  })
  .strict();

/** `POST /employees`. `status` defaults to ACTIVE on the server. */
export const employeeCreateSchema = z
  .object({
    employee_no: z.string().min(1),
    full_name: z.string().min(1),
    join_date: isoDateSchema,
    status: employeeCreateStatusSchema.optional(),
    email: z.string().email().optional(),
    phone: z.string().min(1).optional(),
    birth_date: isoDateSchema.optional(),
    address: z.string().min(1).optional(),
    department_id: z.string().uuid().optional(),
    position_id: z.string().uuid().optional(),
    work_location_id: z.string().uuid().optional(),
    manager_id: z.string().uuid().optional(),
  })
  .strict();

/**
 * `PATCH /employees/{id}`. `employee_no` and `user_id` are immutable/derived and
 * are intentionally not accepted.
 */
export const employeeUpdateSchema = z
  .object({
    full_name: z.string().min(1).optional(),
    status: employeeStatusSchema.optional(),
    email: z.string().email().nullable().optional(),
    phone: z.string().min(1).nullable().optional(),
    birth_date: isoDateSchema.nullable().optional(),
    address: z.string().min(1).nullable().optional(),
    department_id: z.string().uuid().nullable().optional(),
    position_id: z.string().uuid().nullable().optional(),
    work_location_id: z.string().uuid().nullable().optional(),
    manager_id: z.string().uuid().nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field is required.',
  });

/** Cursor pagination query: `limit` 1-100, default 20. */
export const paginationQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

/** Field-level validation detail carried by Problem Details `errors[]`. */
export const fieldErrorSchema = z.object({
  field: z.string(),
  code: z.string(),
  message: z.string(),
});

/** RFC 9457 Problem Details with the HRIS `code`/`trace_id` extensions. */
export const problemDetailsSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  code: z.string(),
  detail: z.string().optional(),
  trace_id: z.string().optional(),
  errors: z.array(fieldErrorSchema).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type EmployeeStatus = z.infer<typeof employeeStatusSchema>;
export type EmployeeCreateStatus = z.infer<typeof employeeCreateStatusSchema>;
export type EmployeeCreateInput = z.infer<typeof employeeCreateSchema>;
export type EmployeeUpdateInput = z.infer<typeof employeeUpdateSchema>;
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
export type FieldError = z.infer<typeof fieldErrorSchema>;
export type ProblemDetails = z.infer<typeof problemDetailsSchema>;
