"use client";

import Link from "next/link";
import { ArrowUpRight, Search, UserRoundPlus, UsersRound } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError, apiFetch } from "@/lib/api";
import { usePrincipal } from "@/lib/use-session";
import { employeeLayout } from "./layout-classes";

type EmployeeRow = {
  id: string;
  employee_no: string;
  full_name: string;
  email: string | null;
  status: string;
};

type EmployeePage = {
  data: EmployeeRow[];
  pagination: { next_cursor: string | null; has_more: boolean };
};

export default function EmployeesPage() {
  const principal = usePrincipal();
  const canManage = principal?.permissions.includes("employee:manage") ?? false;

  const [rows, setRows] = useState<EmployeeRow[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load(options: { cursor?: string | null; append?: boolean } = {}) {
    setLoading(true);
    setError(null);
    try {
      const query = new URLSearchParams({ limit: "20" });
      if (search.trim()) query.set("search", search.trim());
      if (status) query.set("status", status);
      if (options.cursor) query.set("cursor", options.cursor);
      const page = await apiFetch<EmployeePage>(`/employees?${query.toString()}`);
      setRows((previous) => (options.append ? [...previous, ...page.data] : page.data));
      setCursor(page.pagination.next_cursor);
      setHasMore(page.pagination.has_more);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal memuat karyawan.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setError(null);
    try {
      await apiFetch("/employees", {
        method: "POST",
        body: JSON.stringify({
          employee_no: String(form.get("employee_no") ?? "").trim(),
          full_name: String(form.get("full_name") ?? "").trim(),
          join_date: String(form.get("join_date") ?? ""),
          email: String(form.get("email") ?? "").trim() || undefined,
          phone: String(form.get("phone") ?? "").trim() || undefined,
        }),
      });
      formElement.reset();
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal membuat karyawan.");
    }
  }

  return (
    <div className={employeeLayout.page}>
      <header className={employeeLayout.heading}>
        <h1 className={employeeLayout.title}>Karyawan</h1>
        <p className="m-0 text-muted-foreground">
          {canManage ? "Kelola data karyawan tenant." : "Data karyawan yang dapat Anda akses."}
        </p>
      </header>

      {error && <p className="status-message" data-tone="error" role="alert">{error}</p>}

      <div className={canManage ? "grid grid-cols-1 items-start gap-6 @min-[62rem]:grid-cols-[minmax(0,2.6fr)_minmax(17rem,1fr)]" : undefined}>
        <section className="min-w-0 rounded-[var(--radius-16)] border border-border bg-card" aria-labelledby="employee-list-heading">
          <div className="flex items-center gap-3 border-b border-border px-5 py-4 [&>svg]:size-5 [&>svg]:text-[var(--ui-link)]">
            <UsersRound aria-hidden="true" />
            <h2 className={employeeLayout.sectionTitle} id="employee-list-heading">Daftar karyawan</h2>
          </div>
          <form className="grid grid-cols-1 items-end gap-3 bg-[var(--ui-surface-subtle)] p-5 @min-[38rem]:grid-cols-[minmax(0,1fr)_minmax(0,8rem)_auto]" onSubmit={(event) => {
            event.preventDefault();
            void load();
          }}>
            <div className="form-field">
              <label htmlFor="search">Cari</label>
              <Input className="[font:var(--type-body)]" id="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="NIP atau nama" />
            </div>
            <div className="form-field">
              <label htmlFor="status">Status</label>
              <select id="status" value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="">Semua</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="PROBATION">PROBATION</option>
                <option value="CONTRACT">CONTRACT</option>
                <option value="RESIGNED">RESIGNED</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
            <Button type="submit" variant="outline"><Search aria-hidden="true" /> Terapkan</Button>
          </form>

          {loading && <p className="m-0 border-t border-border p-5 text-muted-foreground" role="status">Memuat…</p>}
          {!loading && rows.length === 0 && (
            <p className="m-0 border-t border-border p-5 text-muted-foreground" role="status">Belum ada data karyawan.</p>
          )}
          {rows.length > 0 && (
            <div className="max-w-full overflow-auto focus-visible:outline-offset-[-2px]" tabIndex={0} role="region" aria-label="Tabel karyawan">
              <table className="min-w-[34rem] [&_:is(th,td)]:p-3 [&_:is(th,td):first-child]:ps-5 [&_tbody_tr:last-child_td]:border-b-0">
                <thead>
                  <tr>
                    <th scope="col">Nama</th>
                    <th scope="col">NIP</th>
                    <th scope="col">Email</th>
                    <th scope="col">Status</th>
                    <th scope="col">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td className="[font:var(--type-label)]">{row.full_name}</td>
                      <td className="tabular-nums text-muted-foreground">{row.employee_no}</td>
                      <td>{row.email ?? "—"}</td>
                      <td><span className="inline-flex rounded-full bg-[var(--semantic-neutral-background)] px-2 py-1 text-[var(--semantic-neutral-foreground)] [font:var(--type-supporting)] data-[current=true]:bg-[var(--semantic-success-background)] data-[current=true]:text-[var(--semantic-success-foreground)]" data-current={row.status === "ACTIVE"}>{row.status}</span></td>
                      <td><Button asChild variant="ghost"><Link href={`/employees/${row.id}`}>Detail <ArrowUpRight aria-hidden="true" /></Link></Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {hasMore && (
            <div className="border-t border-border px-5 py-4 [&_button]:max-w-full">
              <Button variant="outline" type="button" onClick={() => void load({ cursor, append: true })}>
                Muat lebih banyak
              </Button>
            </div>
          )}
        </section>
        {canManage && (
          <form className="min-w-0 rounded-[var(--radius-16)] border border-border bg-card" onSubmit={handleCreate}>
            <div className="flex items-center gap-3 border-b border-border px-5 py-4 [&>svg]:size-5 [&>svg]:text-[var(--ui-link)]">
              <UserRoundPlus aria-hidden="true" />
              <h2 className={employeeLayout.sectionTitle}>Tambah karyawan</h2>
            </div>
            <div className="grid gap-3 px-5 py-4">
              <div className="form-field">
                <label htmlFor="employee_no">NIP</label>
                <Input className="[font:var(--type-body)]" id="employee_no" name="employee_no" required />
              </div>
              <div className="form-field">
                <label htmlFor="full_name">Nama lengkap</label>
                <Input className="[font:var(--type-body)]" id="full_name" name="full_name" required />
              </div>
              <div className="form-field">
                <label htmlFor="join_date">Tanggal masuk</label>
                <Input className="[font:var(--type-body)]" id="join_date" name="join_date" type="date" required />
              </div>
              <div className="form-field">
                <label htmlFor="email">Email</label>
                <Input className="[font:var(--type-body)]" id="email" name="email" type="email" />
              </div>
              <div className="form-field">
                <label htmlFor="phone">Telepon</label>
                <Input className="[font:var(--type-body)]" id="phone" name="phone" />
              </div>
            </div>
            <div className="border-t border-border px-5 py-4 [&_button]:max-w-full">
              <Button type="submit">Simpan karyawan</Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
