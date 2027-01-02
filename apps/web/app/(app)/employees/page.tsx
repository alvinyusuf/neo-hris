"use client";

import Link from "next/link";
import { ArrowUpRight, Search, Plus } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { PageHeader } from "@/components/nds/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Select } from "@/components/ui/select";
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
  const createDialog = useRef<HTMLDialogElement>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [created, setCreated] = useState(false);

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
    if (creating) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setCreating(true);
    setCreateError(null);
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
      createDialog.current?.close();
      setCreated(true);
      void load();
    } catch (caught) {
      const message = caught instanceof ApiError ? caught.message : "Gagal membuat karyawan.";
      if (createDialog.current?.open) setCreateError(message);
      else setError(message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className={employeeLayout.page}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader title="Karyawan" />
        {canManage && (
          <Button type="button" className="h-auto min-h-9 max-w-full whitespace-normal" disabled={creating} aria-haspopup="dialog" onClick={() => {
            setCreated(false);
            setCreateError(null);
            createDialog.current?.showModal();
          }}>
            <Plus aria-hidden="true" /> {creating ? "Menyimpan…" : "Tambah karyawan"}
          </Button>
        )}
      </div>

      {created && <p className="status-message" role="status">Karyawan berhasil ditambahkan.</p>}
      {error && <p className="status-message" data-tone="error" role="alert">{error}</p>}

      <div className="min-w-0">
        <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-card" aria-label="Daftar karyawan">
          <form className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 border-b border-border p-4 @min-[38rem]:grid-cols-[minmax(0,1fr)_11rem_auto]" onSubmit={(event) => {
            event.preventDefault();
            setCreated(false);
            void load();
          }}>
            <div className="relative col-span-full min-w-0 @min-[38rem]:col-span-1 @min-[38rem]:max-w-md">
              <label htmlFor="search" className="sr-only">Cari</label>
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input className="ps-10" type="search" id="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama atau NIP" />
            </div>
            <div className="form-field">
              <label className="sr-only" htmlFor="status">Status</label>
              <Select id="status" value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="">Semua status</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="PROBATION">PROBATION</option>
                <option value="CONTRACT">CONTRACT</option>
                <option value="RESIGNED">RESIGNED</option>
                <option value="INACTIVE">INACTIVE</option>
              </Select>
            </div>
            <Button type="submit" variant="outline" disabled={loading}>Terapkan</Button>
          </form>

          {loading && <p className="m-0 border-t border-border p-5 text-muted-foreground" role="status">Memuat…</p>}
          {!loading && !error && rows.length === 0 && (
            <p className="m-0 border-t border-border p-5 text-muted-foreground" role="status">Belum ada data karyawan.</p>
          )}
          {rows.length > 0 && (
            <div className="max-w-full overflow-auto focus-visible:outline-offset-[-2px]" tabIndex={0} role="region" aria-label="Tabel karyawan">
              <table className="min-w-[36rem] text-sm [&_:is(th,td)]:px-4 [&_:is(th,td)]:py-2 [&_:is(th,td):last-child]:text-end [&_tbody_tr:last-child_td]:border-b-0">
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
                      <td>
                        <div className="flex items-center gap-3 font-medium">
                          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-muted text-xs font-semibold uppercase text-muted-foreground">
                            {row.full_name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("")}
                          </span>
                          <Link className="wrap-anywhere text-foreground no-underline hover:underline" href={`/employees/${row.id}`}>{row.full_name}</Link>
                        </div>
                      </td>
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
              <Button variant="outline" type="button" disabled={loading} onClick={() => void load({ cursor, append: true })}>
                Muat lebih banyak
              </Button>
            </div>
          )}
        </section>
        {canManage && (
          <dialog ref={createDialog} aria-labelledby="create-title" className="m-auto w-[min(32rem,92vw)] max-h-[90dvh] rounded-xl border border-border bg-card p-0 text-foreground shadow-(--elevation-dialog) backdrop:bg-(--elevation-overlay)" onClose={event => {
            event.currentTarget.querySelector("form")?.reset();
          }}>
            <form onSubmit={handleCreate}>
              <div className="border-b border-border px-5 py-4">
                <h2 className={employeeLayout.sectionTitle} id="create-title">Tambah karyawan</h2>
              </div>
              <fieldset disabled={creating} className="m-0 grid min-w-0 gap-3 border-0 px-5 py-4">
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
                  <DateInput id="join_date" label="tanggal masuk" />
                </div>
                <div className="form-field">
                  <label htmlFor="email">Email</label>
                  <Input className="[font:var(--type-body)]" id="email" name="email" type="email" />
                </div>
                <div className="form-field">
                  <label htmlFor="phone">Telepon</label>
                  <Input className="[font:var(--type-body)]" id="phone" name="phone" />
                </div>
              </fieldset>
              {createError && <p className="status-message mx-5 mb-4" data-tone="error" role="alert">{createError}</p>}
              <div className="flex flex-wrap justify-end gap-2 border-t border-border px-5 py-4">
                <Button type="button" variant="ghost" onClick={() => createDialog.current?.close()}>{creating ? "Tutup" : "Batal"}</Button>
                <Button type="submit" disabled={creating}>{creating ? "Menyimpan…" : "Simpan karyawan"}</Button>
              </div>
            </form>
          </dialog>
        )}
      </div>
    </div>
  );
}
