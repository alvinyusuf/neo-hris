"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Building2, CalendarDays, MapPin } from "lucide-react";
import { PageHeader } from "@/components/nds/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { ApiError, apiFetch } from "@/lib/api";
import { usePrincipal } from "@/lib/use-session";

const panelClass = "min-w-0 rounded-xl border border-border bg-card text-sm";
const panelHeadingClass = "flex items-center gap-3 border-b border-border px-5 py-4 [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:text-muted-foreground";
const panelTitleClass = "m-0 wrap-anywhere text-base font-semibold";
const fieldGroupClass = "m-0 min-w-0 border-0 p-0 [&:not(:last-child)]:border-b [&:not(:last-child)]:border-border [&:not(:last-child)]:pb-6";
const fieldsClass = "grid grid-cols-1 items-start gap-4 @min-[36rem]:grid-cols-2";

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
  const [category, setCategory] = useState(canManageSettings ? "company" : "holidays");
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
    <div className="@container grid min-w-0 grid-cols-1 gap-5">
      <PageHeader title="Pengaturan" />
      <div role="group" aria-label="Kategori pengaturan" className="flex flex-wrap gap-x-5 border-b border-border">
        {[
          { id: "company", label: "Perusahaan", visible: canManageSettings },
          { id: "holidays", label: "Hari libur", visible: true },
          { id: "locations", label: "Lokasi kerja", visible: canReadLocations },
        ].filter(item => item.visible).map(item => (
          <button
            key={item.id}
            type="button"
            className="min-h-(--target-web) cursor-pointer border-0 border-b-2 border-transparent bg-transparent px-1 font-(family-name:--nds-font) text-sm font-medium text-muted-foreground hover:text-foreground aria-pressed:border-primary aria-pressed:text-primary aria-pressed:font-semibold"
            aria-pressed={category === item.id}
            onClick={() => setCategory(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error ? (
        <p className="m-0 rounded-md px-5 py-3 text-muted-foreground data-[tone=error]:bg-[var(--semantic-danger-background)] data-[tone=error]:text-destructive data-[tone=success]:bg-[var(--semantic-success-background)] data-[tone=success]:text-[var(--semantic-success-foreground)]" data-tone="error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="m-0 rounded-md px-5 py-3 text-muted-foreground data-[tone=error]:bg-[var(--semantic-danger-background)] data-[tone=error]:text-destructive data-[tone=success]:bg-[var(--semantic-success-background)] data-[tone=success]:text-[var(--semantic-success-foreground)]" data-tone="success" role="status">
          {notice}
        </p>
      ) : null}

      {category === "company" && !settings && !error && <p role="status" className="status-message">Memuat pengaturan…</p>}
      {canManageSettings && settings ? (
        <form hidden={category !== "company"} className={panelClass} aria-labelledby="company-settings-heading" onSubmit={handleSettings}>
          <header className={panelHeadingClass}>
            <Building2 aria-hidden="true" />
            <h2 className={panelTitleClass} id="company-settings-heading">{settings.name}</h2>
          </header>
          <div className="grid grid-cols-1 gap-6 p-5">
            <fieldset className={fieldGroupClass}>
              <legend className="mb-2 p-0 text-muted-foreground [font:var(--type-label)]">Profil perusahaan</legend>
              <div className={fieldsClass}>
                <div className="form-field">
                  <label htmlFor="name">Nama perusahaan</label>
                  <Input id="name" name="name" defaultValue={settings.name} required />
                </div>
                <div className="form-field">
                  <label htmlFor="default_timezone">Zona waktu</label>
                  <Input id="default_timezone" name="default_timezone" defaultValue={settings.default_timezone} required />
                </div>
              </div>
            </fieldset>
            <fieldset className={fieldGroupClass}>
              <legend className="mb-2 p-0 text-muted-foreground [font:var(--type-label)]">Kehadiran dan cuti</legend>
              <div className={fieldsClass}>
                <div className="form-field">
                  <label htmlFor="default_work_start_time">Jam mulai</label>
                  <Input id="default_work_start_time" name="default_work_start_time" type="time" defaultValue={settings.default_work_start_time} required />
                </div>
                <div className="form-field">
                  <label htmlFor="default_work_end_time">Jam selesai</label>
                  <Input id="default_work_end_time" name="default_work_end_time" type="time" defaultValue={settings.default_work_end_time} required />
                </div>
                <div className="form-field">
                  <label htmlFor="default_late_grace_minutes">Tenggang terlambat (menit)</label>
                  <Input id="default_late_grace_minutes" name="default_late_grace_minutes" type="number" min={0} defaultValue={settings.default_late_grace_minutes} />
                </div>
                <div className="form-field">
                  <label htmlFor="annual_leave_entitlement_days">Jatah cuti tahunan (hari)</label>
                  <Input id="annual_leave_entitlement_days" name="annual_leave_entitlement_days" type="number" min={0} step="0.5" defaultValue={settings.annual_leave_entitlement_days} />
                </div>
              </div>
            </fieldset>
            <fieldset className={fieldGroupClass}>
              <legend className="mb-2 p-0 text-muted-foreground [font:var(--type-label)]">GPS</legend>
              <div className={fieldsClass}>
                <div className="form-field">
                  <label htmlFor="default_gps_radius_m">Radius GPS (m)</label>
                  <Input id="default_gps_radius_m" name="default_gps_radius_m" type="number" min={1} defaultValue={settings.default_gps_radius_m} />
                </div>
                <div className="form-field">
                  <label htmlFor="default_gps_accuracy_threshold_m">Ambang akurasi GPS (m)</label>
                  <Input id="default_gps_accuracy_threshold_m" name="default_gps_accuracy_threshold_m" type="number" min={0} step="0.01" defaultValue={settings.default_gps_accuracy_threshold_m} />
                </div>
              </div>
            </fieldset>
          </div>
          <div className="flex justify-end border-t border-border px-5 py-4">
            <Button type="submit">Simpan pengaturan</Button>
          </div>
        </form>
      ) : null}

      <section hidden={category !== "holidays"} className={panelClass} aria-labelledby="holidays-heading">
        <header className={panelHeadingClass}>
          <CalendarDays aria-hidden="true" />
          <h2 className={panelTitleClass} id="holidays-heading">Hari libur</h2>
        </header>
        <div className="grid gap-4 p-5">
          {holidays.length === 0 ? (
            <p className="m-0 text-muted-foreground" role="status">
              Belum ada hari libur.
            </p>
          ) : (
            <ul className="m-0 list-none p-0">
              {holidays.map((holiday) => (
                <li key={holiday.id} className="flex items-center justify-between gap-2 border-b border-border py-2">
                  <span className="grid min-w-0 wrap-anywhere">
                    <strong>{holiday.name}</strong>
                    <time className="text-xs text-muted-foreground tabular-nums" dateTime={holiday.holiday_date}>{holiday.holiday_date}</time>
                  </span>
                  {canManageHolidays ? (
                    <Button variant="destructive" type="button" onClick={() => void deleteHoliday(holiday.id)}>
                      Hapus
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}

          {canManageHolidays ? (
            <form className="grid grid-cols-1 items-end gap-4 @min-[40rem]:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]" onSubmit={handleHoliday}>
                <div className="form-field">
                  <label htmlFor="holiday_date">Tanggal</label>
                  <DateInput id="holiday_date" label="hari libur" />
                </div>
                <div className="form-field">
                  <label htmlFor="holiday_name">Nama</label>
                  <Input id="holiday_name" name="holiday_name" required />
                </div>
                <div>
                  <Button type="submit">Tambah</Button>
                </div>
            </form>
          ) : null}
        </div>
      </section>

      {canReadLocations ? (
        <section hidden={category !== "locations"} className={panelClass} aria-labelledby="locations-heading">
          <header className={panelHeadingClass}>
            <MapPin aria-hidden="true" />
            <h2 className={panelTitleClass} id="locations-heading">Lokasi kerja</h2>
          </header>
          {locations.length === 0 ? (
            <p className="m-0 px-5 py-3 text-muted-foreground" role="status">
              Belum ada lokasi kerja.
            </p>
          ) : (
            <div className="overflow-x-auto [&_:is(td,th)]:px-5 [&_tr:last-child_td]:border-b-0" role="region" aria-labelledby="locations-heading" tabIndex={0}>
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
                          <Button variant="outline" type="button" disabled={savingLocation} onClick={() => {
                            setEditingId(location.id);
                            setError(null);
                            setNotice(null);
                          }}>Edit lokasi</Button>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {editing ? (
            <div className="grid gap-4 rounded-b-[inherit] border-t border-border bg-[var(--ui-surface-subtle)] p-5 [&_button]:max-w-full [&_button]:justify-self-start" key={editing.id}>
              <h3 className={panelTitleClass}>{editing.name}</h3>
              {canEditLocation ? (
                <form className={fieldsClass} onSubmit={(event) => void saveLocation(event, false)}>
                  <div className="form-field">
                    <label htmlFor="latitude">Lintang</label>
                    <Input id="latitude" name="latitude" type="number" step="any" min={-90} max={90} defaultValue={editing.latitude} required />
                  </div>
                  <div className="form-field">
                    <label htmlFor="longitude">Bujur</label>
                    <Input id="longitude" name="longitude" type="number" step="any" min={-180} max={180} defaultValue={editing.longitude} required />
                  </div>
                  <Button disabled={savingLocation} type="submit">Simpan titik lokasi</Button>
                </form>
              ) : null}
              {canEditPolicy ? (
                <form className={fieldsClass} onSubmit={(event) => void saveLocation(event, true)}>
                  <div className="form-field">
                    <label htmlFor="gps_radius_m">Radius GPS lokasi (m)</label>
                    <Input id="gps_radius_m" name="gps_radius_m" type="number" min={1} defaultValue={editing.gps_radius_m} required />
                  </div>
                  <div className="form-field">
                    <label htmlFor="gps_accuracy_threshold_m">Ambang akurasi lokasi (m)</label>
                    <Input id="gps_accuracy_threshold_m" name="gps_accuracy_threshold_m" type="number" min={0.01} step="0.01" defaultValue={editing.gps_accuracy_threshold_m ?? ""} aria-describedby="accuracy-help" />
                    <span className="hint" id="accuracy-help">Kosongkan untuk memakai ambang akurasi perusahaan.</span>
                  </div>
                  <Button disabled={savingLocation} type="submit">Simpan kebijakan GPS</Button>
                </form>
              ) : null}
              <Button variant="outline" type="button" disabled={savingLocation} onClick={() => setEditingId(null)}>Tutup</Button>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
