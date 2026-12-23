"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import { usePrincipal } from "@/lib/use-session";

type Employee = {
  id: string;
  employee_no: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  birth_date: string | null;
  address: string | null;
  department_id: string | null;
  position_id: string | null;
  work_location_id: string | null;
  manager_id: string | null;
  user_id: string | null;
  join_date: string;
  status: string;
  deactivated_at: string | null;
};

type Contact = {
  id: string;
  name: string;
  relationship: string | null;
  phone: string;
  is_primary: boolean;
};

type ManagerOption = Pick<Employee, "id" | "full_name" | "employee_no">;
type LocationOption = { id: string; name: string };

async function readOptions<T>(path: string) {
  const options: T[] = [];
  let cursor: string | null = null;
  do {
    const query = new URLSearchParams({ limit: "100" });
    if (cursor) query.set("cursor", cursor);
    const page: { data: T[]; pagination: { next_cursor: string | null } } =
      await apiFetch(`${path}?${query}`);
    options.push(...page.data);
    cursor = page.pagination.next_cursor;
  } while (cursor);
  return options;
}

export default function EmployeeDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const principal = usePrincipal();
  const canManage = principal?.permissions.includes("employee:manage") ?? false;
  const canProvision = principal?.permissions.includes("user:provision") ?? false;
  const isSelf = principal?.employee?.id === id;
  const canSeeContacts = canManage || isSelf;

  const [employee, setEmployee] = useState<Employee | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [references, setReferences] = useState<{
    managers: ManagerOption[];
    locations: LocationOption[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const detail = await apiFetch<Employee>(`/employees/${id}`);
      setEmployee(detail);
      if (canSeeContacts) {
        setContacts(await apiFetch<Contact[]>(`/employees/${id}/emergency-contacts`));
      }
      if (canManage) {
        const [managers, locations] = await Promise.all([
          readOptions<ManagerOption>("/employees"),
          readOptions<LocationOption>("/work-locations"),
        ]);
        setReferences({ managers, locations });
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal memuat karyawan.");
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {
      full_name: String(form.get("full_name") ?? "").trim(),
      status: String(form.get("status") ?? ""),
    };
    const email = String(form.get("email") ?? "").trim();
    payload.email = email || null;
    const phone = String(form.get("phone") ?? "").trim();
    payload.phone = phone || null;
    const address = String(form.get("address") ?? "").trim();
    payload.address = address || null;
    for (const field of ["manager_id", "work_location_id"] as const) {
      const selected = form.get(field);
      if (typeof selected === "string" && (selected || null) !== employee?.[field]) {
        payload[field] = selected || null;
      }
    }

    setError(null);
    setNotice(null);
    try {
      const updated = await apiFetch<Employee>(`/employees/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setEmployee(updated);
      setNotice("Data karyawan diperbarui.");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal memperbarui karyawan.");
    }
  }

  async function handleProvision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/employees/${id}/account`, {
        method: "POST",
        body: JSON.stringify({
          email: String(form.get("account_email") ?? "").trim(),
          temporary_password: String(form.get("temporary_password") ?? ""),
        }),
      });
      formElement.reset();
      setNotice("Akun login dibuat. Karyawan wajib mengganti password saat pertama masuk.");
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal membuat akun.");
    }
  }

  async function handleAddContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      await apiFetch(`/employees/${id}/emergency-contacts`, {
        method: "POST",
        body: JSON.stringify({
          name: String(form.get("name") ?? "").trim(),
          phone: String(form.get("phone") ?? "").trim(),
          relationship: String(form.get("relationship") ?? "").trim() || undefined,
          is_primary: form.get("is_primary") === "on",
        }),
      });
      formElement.reset();
      setContacts(await apiFetch<Contact[]>(`/employees/${id}/emergency-contacts`));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal menambah kontak.");
    }
  }

  async function handleDeleteContact(contactId: string) {
    try {
      await apiFetch<void>(`/employees/${id}/emergency-contacts/${contactId}`, { method: "DELETE" });
      setContacts(await apiFetch<Contact[]>(`/employees/${id}/emergency-contacts`));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal menghapus kontak.");
    }
  }

  if (!employee) {
    return (
      <div className="stack">
        <button type="button" onClick={() => router.back()}>
          Kembali
        </button>
        {error ? (
          <p className="status-message" role="alert">
            {error}
          </p>
        ) : (
          <p className="status-message" role="status">
            Memuat…
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="stack">
      <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap" }}>
        <div>
          <h1 style={{ marginBlock: 0 }}>{employee.full_name}</h1>
          <p className="hint" style={{ marginBlockStart: "0.5rem" }}>
            {employee.employee_no} · {employee.status} · masuk {employee.join_date}
          </p>
        </div>
        <button type="button" onClick={() => router.back()}>
          Kembali
        </button>
      </div>

      {error ? (
        <p className="status-message" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="status-message" role="status">
          {notice}
        </p>
      ) : null}

      <section className="card stack">
        <h2 style={{ marginBlockStart: 0 }}>Ringkasan</h2>
        <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(12rem, 1fr))", gap: "0.75rem", margin: 0 }}>
          <div>
            <dt className="hint">Email</dt>
            <dd style={{ margin: 0 }}>{employee.email ?? "—"}</dd>
          </div>
          <div>
            <dt className="hint">Telepon</dt>
            <dd style={{ margin: 0 }}>{employee.phone ?? "—"}</dd>
          </div>
          <div>
            <dt className="hint">Akun login</dt>
            <dd style={{ margin: 0 }}>{employee.user_id ? "Tertaut" : "Belum ada"}</dd>
          </div>
          <div>
            <dt className="hint">Lokasi kerja</dt>
            <dd style={{ margin: 0 }}>{employee.work_location_id ?? "—"}</dd>
          </div>
        </dl>
      </section>

      {canManage ? (
        <form className="card stack" key={employee.id} onSubmit={handleUpdate}>
          <h2 style={{ marginBlockStart: 0 }}>Ubah data</h2>
          <div style={{ display: "grid", gap: "0.75rem", gridTemplateColumns: "repeat(auto-fit, minmax(12rem, 1fr))" }}>
            <div className="form-field">
              <label htmlFor="full_name">Nama lengkap</label>
              <input id="full_name" name="full_name" defaultValue={employee.full_name} required />
            </div>
            <div className="form-field">
              <label htmlFor="edit_email">Email</label>
              <input id="edit_email" name="email" type="email" defaultValue={employee.email ?? ""} />
            </div>
            <div className="form-field">
              <label htmlFor="edit_phone">Telepon</label>
              <input id="edit_phone" name="phone" defaultValue={employee.phone ?? ""} />
            </div>
            <div className="form-field">
              <label htmlFor="edit_address">Alamat</label>
              <input id="edit_address" name="address" defaultValue={employee.address ?? ""} />
            </div>
            {references ? (
              <>
                <div className="form-field">
                  <label htmlFor="manager_id">Manajer</label>
                  <select id="manager_id" name="manager_id" defaultValue={employee.manager_id ?? ""}>
                    <option value="">Tanpa manajer</option>
                    {employee.manager_id && !references.managers.some((item) => item.id === employee.manager_id) ? (
                      <option value={employee.manager_id}>Manajer saat ini ({employee.manager_id})</option>
                    ) : null}
                    {references.managers.filter((item) => item.id !== employee.id).map((item) => (
                      <option key={item.id} value={item.id}>{item.full_name} ({item.employee_no})</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="work_location_id">Lokasi kerja</label>
                  <select id="work_location_id" name="work_location_id" defaultValue={employee.work_location_id ?? ""}>
                    <option value="">Tanpa lokasi kerja</option>
                    {employee.work_location_id && !references.locations.some((item) => item.id === employee.work_location_id) ? (
                      <option value={employee.work_location_id}>Lokasi saat ini ({employee.work_location_id})</option>
                    ) : null}
                    {references.locations.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                </div>
              </>
            ) : null}
            <div className="form-field">
              <label htmlFor="edit_status">Status</label>
              <select id="edit_status" name="status" defaultValue={employee.status}>
                <option value="ACTIVE">ACTIVE</option>
                <option value="PROBATION">PROBATION</option>
                <option value="CONTRACT">CONTRACT</option>
                <option value="RESIGNED">RESIGNED</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
          </div>
          <div>
            <button type="submit">Simpan perubahan</button>
          </div>
        </form>
      ) : null}

      {canProvision && !employee.user_id ? (
        <form className="card stack" onSubmit={handleProvision}>
          <h2 style={{ marginBlockStart: 0 }}>Buat akun login</h2>
          <p className="hint" style={{ margin: 0 }}>
            Akun selalu berperan EMPLOYEE dan wajib mengganti password saat pertama masuk.
          </p>
          <div style={{ display: "grid", gap: "0.75rem", gridTemplateColumns: "repeat(auto-fit, minmax(12rem, 1fr))" }}>
            <div className="form-field">
              <label htmlFor="account_email">Email login</label>
              <input id="account_email" name="account_email" type="email" required />
            </div>
            <div className="form-field">
              <label htmlFor="temporary_password">Password sementara</label>
              <input
                id="temporary_password"
                name="temporary_password"
                type="password"
                minLength={12}
                required
              />
            </div>
          </div>
          <div>
            <button type="submit">Buat akun</button>
          </div>
        </form>
      ) : null}

      {canSeeContacts ? (
        <section className="card stack">
          <h2 style={{ marginBlockStart: 0 }}>Kontak darurat</h2>
          {contacts.length === 0 ? (
            <p className="status-message" role="status">
              Belum ada kontak darurat.
            </p>
          ) : (
            <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {contacts.map((contact) => (
                <li key={contact.id} style={{ display: "flex", justifyContent: "space-between", gap: "0.75rem", alignItems: "center" }}>
                  <span>
                    {contact.name} · {contact.phone}
                    {contact.relationship ? ` · ${contact.relationship}` : ""}
                    {contact.is_primary ? " · utama" : ""}
                  </span>
                  <button type="button" onClick={() => void handleDeleteContact(contact.id)}>
                    Hapus
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form className="stack" onSubmit={handleAddContact}>
            <div style={{ display: "grid", gap: "0.75rem", gridTemplateColumns: "repeat(auto-fit, minmax(10rem, 1fr))" }}>
              <div className="form-field">
                <label htmlFor="contact_name">Nama kontak</label>
                <input id="contact_name" name="name" required />
              </div>
              <div className="form-field">
                <label htmlFor="contact_phone">Telepon</label>
                <input id="contact_phone" name="phone" required />
              </div>
              <div className="form-field">
                <label htmlFor="contact_relationship">Hubungan</label>
                <input id="contact_relationship" name="relationship" />
              </div>
            </div>
            <label style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
              <input type="checkbox" name="is_primary" /> Jadikan kontak utama
            </label>
            <div>
              <button type="submit">Tambah kontak</button>
            </div>
          </form>
        </section>
      ) : null}
    </div>
  );
}
