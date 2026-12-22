"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import { usePrincipal } from "@/lib/use-session";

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
    <div className="stack">
      <div>
        <h1 style={{ marginBlock: 0 }}>Karyawan</h1>
        <p className="hint" style={{ marginBlockStart: "0.5rem" }}>
          {canManage ? "Kelola data karyawan tenant." : "Data karyawan yang dapat Anda akses."}
        </p>
      </div>

      <form
        className="card stack"
        onSubmit={(event) => {
          event.preventDefault();
          void load();
        }}
      >
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          <div className="form-field" style={{ flex: "1 1 14rem" }}>
            <label htmlFor="search">Cari</label>
            <input
              id="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="NIP atau nama"
            />
          </div>
          <div className="form-field" style={{ flex: "0 1 12rem" }}>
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
          <div style={{ display: "flex", alignItems: "flex-end" }}>
            <button type="submit">Terapkan</button>
          </div>
        </div>
      </form>

      {canManage ? (
        <form className="card stack" onSubmit={handleCreate}>
          <h2 style={{ marginBlockStart: 0 }}>Tambah karyawan</h2>
          <div style={{ display: "grid", gap: "0.75rem", gridTemplateColumns: "repeat(auto-fit, minmax(12rem, 1fr))" }}>
            <div className="form-field">
              <label htmlFor="employee_no">NIP</label>
              <input id="employee_no" name="employee_no" required />
            </div>
            <div className="form-field">
              <label htmlFor="full_name">Nama lengkap</label>
              <input id="full_name" name="full_name" required />
            </div>
            <div className="form-field">
              <label htmlFor="join_date">Tanggal masuk</label>
              <input id="join_date" name="join_date" type="date" required />
            </div>
            <div className="form-field">
              <label htmlFor="email">Email</label>
              <input id="email" name="email" type="email" />
            </div>
            <div className="form-field">
              <label htmlFor="phone">Telepon</label>
              <input id="phone" name="phone" />
            </div>
          </div>
          <div>
            <button type="submit">Simpan karyawan</button>
          </div>
        </form>
      ) : null}

      {error ? (
        <p className="status-message" role="alert">
          {error}
        </p>
      ) : null}

      <section className="card" aria-labelledby="employee-list-heading">
        <h2 id="employee-list-heading" style={{ marginBlockStart: 0 }}>
          Daftar karyawan
        </h2>
        {loading ? <p className="status-message" role="status">Memuat…</p> : null}
        {!loading && rows.length === 0 ? (
          <p className="status-message" role="status">
            Belum ada data karyawan.
          </p>
        ) : null}
        {rows.length > 0 ? (
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th scope="col">NIP</th>
                  <th scope="col">Nama</th>
                  <th scope="col">Email</th>
                  <th scope="col">Status</th>
                  <th scope="col">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.employee_no}</td>
                    <td>{row.full_name}</td>
                    <td>{row.email ?? "—"}</td>
                    <td>{row.status}</td>
                    <td>
                      <Link href={`/employees/${row.id}`}>Detail</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {hasMore ? (
          <div style={{ marginBlockStart: "0.75rem" }}>
            <button type="button" onClick={() => void load({ cursor, append: true })}>
              Muat lebih banyak
            </button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
