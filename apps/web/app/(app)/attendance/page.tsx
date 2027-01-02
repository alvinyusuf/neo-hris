"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Clock3 } from "lucide-react";
import { ApiError, apiFetch } from "@/lib/api";
import { usePrincipal } from "@/lib/use-session";

const panelClass = "min-w-0 rounded-2xl border border-border bg-card";
const panelHeadingClass = "flex items-center gap-3 px-5 py-6";
const panelIconClass = "size-5 shrink-0 text-(--ui-link)";
const emptyClass = "m-0 border-t border-border px-5 py-6 text-(--ui-text-secondary)";
const viewportClass = "overflow-x-auto rounded-b-[inherit] border-t border-border focus-visible:-outline-offset-2";
const tableClass =
  "min-w-[36rem] tabular-nums [&_:is(th,td)]:whitespace-nowrap [&_:is(th,td)]:px-5 " +
  "[&_tbody_td]:font-normal [&_tbody_td]:text-sm/5 [&_tbody_td:first-child]:font-semibold " +
  "[&_tbody_tr:last-child_td]:border-b-0";
const eventTypeClass =
  "inline-block rounded-full bg-muted px-2 py-1 text-(--ui-text-secondary) [font:var(--type-label)] " +
  "data-[type=IN]:bg-accent data-[type=IN]:text-(--ui-link) " +
  "data-[type=late]:bg-(--semantic-warning-background) data-[type=late]:text-(--semantic-warning-foreground)";

type EmployeeIdentity = { full_name: string; employee_no: string };

type AttendanceRecord = {
  employee_id: string;
  employee?: EmployeeIdentity | null;
};

type AttendanceEvent = AttendanceRecord & {
  id: string;
  type: "IN" | "OUT";
  occurred_at: string;
  work_location_id: string | null;
};

type AttendanceDay = AttendanceRecord & {
  id: string;
  work_date: string;
  first_clock_in_at: string | null;
  last_clock_out_at: string | null;
  is_late: boolean;
  late_minutes: number;
};

const formatDateTime = (value: string | null) =>
  value ? new Date(value).toLocaleString("id-ID") : "—";

export default function AttendancePage() {
  const principal = usePrincipal();
  const includeEmployee =
    principal?.permissions.includes("attendance_event:read:tenant") === true &&
    principal.permissions.includes("employee:manage");
  const ownEmployee = principal?.employee;
  const [events, setEvents] = useState<AttendanceEvent[]>([]);
  const [days, setDays] = useState<AttendanceDay[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const query = new URLSearchParams({ limit: "50" });
    if (includeEmployee) query.set("include_employee", "true");
    void (async () => {
      try {
        const [eventPage, dayPage] = await Promise.all([
          apiFetch<{ data: AttendanceEvent[] }>(`/attendance/events?${query}`),
          apiFetch<{ data: AttendanceDay[] }>(`/attendance/days?${query}`),
        ]);
        if (!cancelled) {
          setEvents(eventPage.data);
          setDays(dayPage.data);
        }
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof ApiError ? caught.message : "Gagal memuat kehadiran.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [includeEmployee]);

  function employeeLabel(record: AttendanceRecord) {
    const identity =
      (includeEmployee ? record.employee : null) ??
      (ownEmployee?.id === record.employee_id ? ownEmployee : null);
    return identity
      ? `${identity.full_name} (${identity.employee_no})`
      : "Identitas karyawan tidak tersedia";
  }

  return (
    <div className="grid min-w-0 gap-8">
      <header className="border-b border-border pb-4">
        <h1 className="m-0 tracking-[-0.03em] [font:var(--type-display)]">Kehadiran</h1>
        <p className="m-0 mt-2 text-(--ui-text-secondary)">Riwayat event GPS dan ringkasan harian.</p>
      </header>

      {error ? (
        <p className="status-message" role="alert">
          {error}
        </p>
      ) : null}
      {loading ? (
        <p className="status-message" role="status">
          Memuat…
        </p>
      ) : null}

      <section className={panelClass} aria-labelledby="attendance-events-heading">
        <div className={panelHeadingClass}>
          <Clock3 className={panelIconClass} aria-hidden="true" />
          <h2 id="attendance-events-heading" className="m-0 [font:var(--type-component)]">Event kehadiran</h2>
        </div>
        {events.length === 0 && !loading ? (
          <p className={emptyClass} role="status">
            Belum ada event.
          </p>
        ) : (
          <div className={viewportClass} role="region" aria-label="Data waktu dan lokasi" tabIndex={0}>
            <table className={tableClass}>
              <thead>
                <tr>
                  <th scope="col">Karyawan (NIP)</th>
                  <th scope="col">Waktu</th>
                  <th scope="col">Tipe</th>
                  <th scope="col">Lokasi kerja</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id}>
                    <td>{employeeLabel(event)}</td>
                    <td>{formatDateTime(event.occurred_at)}</td>
                    <td><span className={eventTypeClass} data-type={event.type}>{event.type}</span></td>
                    <td className="text-(--ui-text-secondary)">{event.work_location_id ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={panelClass} aria-labelledby="attendance-days-heading">
        <div className={panelHeadingClass}>
          <CalendarDays className={panelIconClass} aria-hidden="true" />
          <h2 id="attendance-days-heading" className="m-0 [font:var(--type-component)]">Ringkasan harian</h2>
        </div>
        {days.length === 0 && !loading ? (
          <p className={emptyClass} role="status">
            Belum ada ringkasan.
          </p>
        ) : (
          <div className={viewportClass} role="region" aria-label="Data masuk dan keluar" tabIndex={0}>
            <table className={tableClass}>
              <thead>
                <tr>
                  <th scope="col">Karyawan (NIP)</th>
                  <th scope="col">Tanggal</th>
                  <th scope="col">Masuk pertama</th>
                  <th scope="col">Keluar terakhir</th>
                  <th scope="col">Terlambat</th>
                </tr>
              </thead>
              <tbody>
                {days.map((day) => (
                  <tr key={day.id}>
                    <td>{employeeLabel(day)}</td>
                    <td>{day.work_date}</td>
                    <td>{formatDateTime(day.first_clock_in_at)}</td>
                    <td>{formatDateTime(day.last_clock_out_at)}</td>
                    <td>
                      <span className={eventTypeClass} data-type={day.is_late ? "late" : undefined}>
                        {day.is_late ? `Ya (${day.late_minutes} menit)` : "Tidak"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
