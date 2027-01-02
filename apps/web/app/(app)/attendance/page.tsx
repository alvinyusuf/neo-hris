"use client";

import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, CalendarDays, Clock3 } from "lucide-react";
import { PageHeader } from "@/components/nds/PageHeader";
import { Button } from "@/components/ui/button";
import { ApiError, apiFetch } from "@/lib/api";
import { usePrincipal } from "@/lib/use-session";

const panelClass = "min-w-0 rounded-xl border border-border bg-card";
const panelHeadingClass = "flex flex-wrap items-center gap-2.5 px-5 py-4 [&>h2]:text-[.95rem] [&>h2]:font-semibold [&>h2]:tracking-tight";
const panelIconClass = "size-4 shrink-0 text-muted-foreground";
const emptyClass = "m-0 border-t border-border px-5 py-12 text-center text-sm text-muted-foreground";
const viewportClass = "overflow-x-auto rounded-b-[inherit] border-t border-border focus-visible:-outline-offset-2";
const tableClass =
  "tabular-nums md:min-w-[36rem] md:[&_:is(th,td)]:whitespace-nowrap md:[&_:is(th,td)]:px-5 " +
  "max-md:stacked-table " +
  "[&_tbody_td]:font-normal [&_tbody_td]:text-sm/5 [&_tbody_td:first-child]:font-semibold " +
  "[&_tbody_tr:last-child_td]:border-b-0";
const eventTypeClass =
  "inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs font-medium text-(--ui-text-secondary) " +
  "data-[type=IN]:bg-(--semantic-information-background) data-[type=IN]:text-(--semantic-information-foreground) " +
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
  value ? new Date(value).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "medium" }) : "—";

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
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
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
  }, [includeEmployee, attempt]);

  function employeeLabel(record: AttendanceRecord) {
    const identity =
      (includeEmployee ? record.employee : null) ??
      (ownEmployee?.id === record.employee_id ? ownEmployee : null);
    return identity
      ? <>{identity.full_name} <span className="text-xs font-normal text-muted-foreground">({identity.employee_no})</span></>
      : "Identitas karyawan tidak tersedia";
  }

  return (
    <div className="grid min-w-0 gap-5">
      <PageHeader title="Kehadiran" />

      {error ? (
        <div className="status-message flex flex-wrap items-center justify-between gap-2" data-tone="error" role="alert">
          {error}
          <Button variant="outline" onClick={() => setAttempt(attempt + 1)}>Coba lagi</Button>
        </div>
      ) : null}
      {loading ? (
        <p className="status-message" role="status">
          Memuat…
        </p>
      ) : null}

      {!loading && !error && <>
        <section className={panelClass} aria-labelledby="attendance-events-heading">
          <div className={panelHeadingClass}>
            <Clock3 className={panelIconClass} aria-hidden="true" />
            <h2 id="attendance-events-heading" className="m-0">Event kehadiran</h2>
            <span className="ms-auto text-xs text-muted-foreground tabular-nums">{events.length} catatan</span>
          </div>
          {events.length === 0 ? (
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
                      <td data-label="Waktu">{formatDateTime(event.occurred_at)}</td>
                      <td data-label="Tipe">
                        <span className={eventTypeClass} data-type={event.type}>
                          {event.type === "IN" ? <ArrowDownLeft size={14} aria-hidden="true" /> : <ArrowUpRight size={14} aria-hidden="true" />}
                          {event.type}
                        </span>
                      </td>
                      <td data-label="Lokasi kerja" className="text-(--ui-text-secondary)">{event.work_location_id ?? "—"}</td>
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
            <h2 id="attendance-days-heading" className="m-0">Ringkasan harian</h2>
            <span className="ms-auto text-xs text-muted-foreground tabular-nums">{days.length} catatan</span>
          </div>
          {days.length === 0 ? (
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
                      <td data-label="Tanggal">{day.work_date}</td>
                      <td data-label="Masuk pertama">{formatDateTime(day.first_clock_in_at)}</td>
                      <td data-label="Keluar terakhir">{formatDateTime(day.last_clock_out_at)}</td>
                      <td data-label="Terlambat">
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
      </>}
    </div>
  );
}
