"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import { usePrincipal } from "@/lib/use-session";

type CompanySettings = {
  id: string;
  name: string;
  company_code: string;
  default_timezone: string;
  default_work_start_time: string;
  default_work_end_time: string;
  default_late_grace_minutes: number;
  default_gps_accuracy_threshold_m: number;
  default_gps_radius_m: number;
  annual_leave_entitlement_days: number;
};

type Holiday = { id: string; holiday_date: string; name: string };
type WorkLocation = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  timezone: string;
  is_active: boolean;
  gps_radius_m: number;
  gps_accuracy_threshold_m: number | null;
};

export default function SettingsPage() {
  const principal = usePrincipal();
  const canManageSettings =
    principal?.permissions.includes("company_settings:manage") ?? false;
  const canManageHolidays = principal?.permissions.includes("holiday:manage") ?? false;
  const canEditLocation = principal?.permissions.includes("work_location:manage") ?? false;
  const canEditPolicy = principal?.permissions.includes("attendance_config:manage") ?? false;
  const canReadLocations =
    principal?.permissions.some((permission) =>
      ["work_location:manage", "attendance_config:manage", "employee:manage"].includes(permission),
    ) ?? false;

  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [locations, setLocations] = useState<WorkLocation[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [savingLocation, setSavingLocation] = useState(false);
  const editing = locations.find((location) => location.id === editingId);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const [holidayPage, locationPage] = await Promise.all([
        apiFetch<{ data: Holiday[] }>("/holidays"),
        canReadLocations
          ? apiFetch<{ data: WorkLocation[] }>("/work-locations")
          : Promise.resolve({ data: [] }),
      ]);
      setHolidays(holidayPage.data);
      setLocations(locationPage.data);
      if (canManageSettings) {
        setSettings(await apiFetch<CompanySettings>("/company-settings"));
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal memuat pengaturan.");
    }
  }

  async function saveLocation(event: FormEvent<HTMLFormElement>, policy: boolean) {
    event.preventDefault();
    if (!editing || savingLocation) return;
    const form = new FormData(event.currentTarget);
    const id = editing.id;
    const accuracy = form.get("gps_accuracy_threshold_m");
    const body = policy
      ? {
          gps_radius_m: Number(form.get("gps_radius_m")),
          gps_accuracy_threshold_m: accuracy === "" ? null : Number(accuracy),
        }
      : { latitude: Number(form.get("latitude")), longitude: Number(form.get("longitude")) };
    setSavingLocation(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await apiFetch<WorkLocation>(
        `/work-locations/${id}${policy ? "/attendance-policy" : ""}`,
        { method: "PATCH", body: JSON.stringify(body) },
      );
      setLocations((rows) => rows.map((row) => row.id === id ? updated : row));
      setNotice(policy ? "Kebijakan GPS disimpan." : "Titik lokasi disimpan.");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal menyimpan lokasi kerja.");
    } finally {
      setSavingLocation(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    setNotice(null);
    try {
      const updated = await apiFetch<CompanySettings>("/company-settings", {
        method: "PATCH",
        body: JSON.stringify({
          name: String(form.get("name") ?? "").trim(),
          default_timezone: String(form.get("default_timezone") ?? ""),
          default_work_start_time: String(form.get("default_work_start_time") ?? ""),
          default_work_end_time: String(form.get("default_work_end_time") ?? ""),
          default_late_grace_minutes: Number(form.get("default_late_grace_minutes") ?? 0),
          default_gps_radius_m: Number(form.get("default_gps_radius_m") ?? 0),
          default_gps_accuracy_threshold_m: Number(
            form.get("default_gps_accuracy_threshold_m") ?? 0,
          ),
          annual_leave_entitlement_days: Number(form.get("annual_leave_entitlement_days") ?? 0),
        }),
      });
      setSettings(updated);
      setNotice("Pengaturan perusahaan disimpan.");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal menyimpan pengaturan.");
    }
  }

  async function handleHoliday(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/holidays", {
        method: "POST",
        body: JSON.stringify({
          holiday_date: String(form.get("holiday_date") ?? ""),
          name: String(form.get("holiday_name") ?? "").trim(),
        }),
      });
      formElement.reset();
      setHolidays((await apiFetch<{ data: Holiday[] }>("/holidays")).data);
      setNotice("Hari libur ditambahkan.");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal menambah hari libur.");
    }
  }

  async function deleteHoliday(id: string) {
    try {
      await apiFetch<void>(`/holidays/${id}`, { method: "DELETE" });
      setHolidays((await apiFetch<{ data: Holiday[] }>("/holidays")).data);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal menghapus hari libur.");
    }
  }

  return (
    <div className="stack">
      <div>
        <h1 style={{ marginBlock: 0 }}>Pengaturan</h1>
        <p className="hint" style={{ marginBlockStart: "0.5rem" }}>
          Profil perusahaan, kebijakan kehadiran, hari libur, dan lokasi kerja.
        </p>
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

      {canManageSettings && settings ? (
        <form className="card stack" onSubmit={handleSettings}>
          <h2 style={{ marginBlockStart: 0 }}>Profil dan kebijakan default</h2>
          <div style={{ display: "grid", gap: "0.75rem", gridTemplateColumns: "repeat(auto-fit, minmax(12rem, 1fr))" }}>
            <div className="form-field">
              <label htmlFor="name">Nama perusahaan</label>
              <input id="name" name="name" defaultValue={settings.name} required />
            </div>
            <div className="form-field">
              <label htmlFor="default_timezone">Zona waktu</label>
              <input id="default_timezone" name="default_timezone" defaultValue={settings.default_timezone} required />
            </div>
            <div className="form-field">
              <label htmlFor="default_work_start_time">Jam mulai</label>
              <input id="default_work_start_time" name="default_work_start_time" type="time" defaultValue={settings.default_work_start_time} required />
            </div>
            <div className="form-field">
              <label htmlFor="default_work_end_time">Jam selesai</label>
              <input id="default_work_end_time" name="default_work_end_time" type="time" defaultValue={settings.default_work_end_time} required />
            </div>
            <div className="form-field">
              <label htmlFor="default_late_grace_minutes">Tenggang terlambat (menit)</label>
              <input id="default_late_grace_minutes" name="default_late_grace_minutes" type="number" min={0} defaultValue={settings.default_late_grace_minutes} />
            </div>
            <div className="form-field">
              <label htmlFor="default_gps_radius_m">Radius GPS (m)</label>
              <input id="default_gps_radius_m" name="default_gps_radius_m" type="number" min={1} defaultValue={settings.default_gps_radius_m} />
            </div>
            <div className="form-field">
              <label htmlFor="default_gps_accuracy_threshold_m">Ambang akurasi GPS (m)</label>
              <input id="default_gps_accuracy_threshold_m" name="default_gps_accuracy_threshold_m" type="number" min={0} step="0.01" defaultValue={settings.default_gps_accuracy_threshold_m} />
            </div>
            <div className="form-field">
              <label htmlFor="annual_leave_entitlement_days">Jatah cuti tahunan (hari)</label>
              <input id="annual_leave_entitlement_days" name="annual_leave_entitlement_days" type="number" min={0} step="0.5" defaultValue={settings.annual_leave_entitlement_days} />
            </div>
          </div>
          <div>
            <button type="submit">Simpan pengaturan</button>
          </div>
        </form>
      ) : null}

      <section className="card stack">
        <h2 style={{ marginBlockStart: 0 }}>Hari libur</h2>
        {holidays.length === 0 ? (
          <p className="status-message" role="status">
            Belum ada hari libur.
          </p>
        ) : (
          <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {holidays.map((holiday) => (
              <li key={holiday.id} style={{ display: "flex", justifyContent: "space-between", gap: "0.75rem", alignItems: "center" }}>
                <span>
                  {holiday.holiday_date} · {holiday.name}
                </span>
                {canManageHolidays ? (
                  <button type="button" onClick={() => void deleteHoliday(holiday.id)}>
                    Hapus
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        {canManageHolidays ? (
          <form className="stack" onSubmit={handleHoliday}>
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "flex-end" }}>
              <div className="form-field">
                <label htmlFor="holiday_date">Tanggal</label>
                <input id="holiday_date" name="holiday_date" type="date" required />
              </div>
              <div className="form-field">
                <label htmlFor="holiday_name">Nama</label>
                <input id="holiday_name" name="holiday_name" required />
              </div>
              <div>
                <button type="submit">Tambah</button>
              </div>
            </div>
          </form>
        ) : null}
      </section>

      {canReadLocations ? (
        <section className="card">
          <h2 style={{ marginBlockStart: 0 }}>Lokasi kerja</h2>
          {locations.length === 0 ? (
            <p className="status-message" role="status">
              Belum ada lokasi kerja.
            </p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Nama</th>
                    <th scope="col">Zona waktu</th>
                    <th scope="col">Radius (m)</th>
                    <th scope="col">Aktif</th>
                    {canEditLocation || canEditPolicy ? <th scope="col">Tindakan</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {locations.map((location) => (
                    <tr key={location.id}>
                      <td>{location.name}</td>
                      <td>{location.timezone}</td>
                      <td>{location.gps_radius_m}</td>
                      <td>{location.is_active ? "Ya" : "Tidak"}</td>
                      {canEditLocation || canEditPolicy ? (
                        <td>
                          <button type="button" disabled={savingLocation} onClick={() => {
                            setEditingId(location.id);
                            setError(null);
                            setNotice(null);
                          }}>Edit lokasi</button>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {editing ? (
            <div className="stack" key={editing.id}>
              <h3>{editing.name}</h3>
              {canEditLocation ? (
                <form className="stack" onSubmit={(event) => void saveLocation(event, false)}>
                  <div className="form-field">
                    <label htmlFor="latitude">Lintang</label>
                    <input id="latitude" name="latitude" type="number" step="any" min={-90} max={90} defaultValue={editing.latitude} required />
                  </div>
                  <div className="form-field">
                    <label htmlFor="longitude">Bujur</label>
                    <input id="longitude" name="longitude" type="number" step="any" min={-180} max={180} defaultValue={editing.longitude} required />
                  </div>
                  <button disabled={savingLocation} type="submit">Simpan titik lokasi</button>
                </form>
              ) : null}
              {canEditPolicy ? (
                <form className="stack" onSubmit={(event) => void saveLocation(event, true)}>
                  <div className="form-field">
                    <label htmlFor="gps_radius_m">Radius GPS lokasi (m)</label>
                    <input id="gps_radius_m" name="gps_radius_m" type="number" min={1} defaultValue={editing.gps_radius_m} required />
                  </div>
                  <div className="form-field">
                    <label htmlFor="gps_accuracy_threshold_m">Ambang akurasi lokasi (m)</label>
                    <input id="gps_accuracy_threshold_m" name="gps_accuracy_threshold_m" type="number" min={0.01} step="0.01" defaultValue={editing.gps_accuracy_threshold_m ?? ""} aria-describedby="accuracy-help" />
                    <span className="hint" id="accuracy-help">Kosongkan untuk memakai ambang akurasi perusahaan.</span>
                  </div>
                  <button disabled={savingLocation} type="submit">Simpan kebijakan GPS</button>
                </form>
              ) : null}
              <button type="button" disabled={savingLocation} onClick={() => setEditingId(null)}>Tutup</button>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
