"use client";

import { useEffect, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import { usePrincipal } from "@/lib/use-session";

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
    <div className="stack">
      <div>
        <h1 style={{ marginBlock: 0 }}>Kehadiran</h1>
        <p className="hint" style={{ marginBlockStart: "0.5rem" }}>
          Riwayat event GPS dan ringkasan harian.
        </p>
      </div>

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

      <section className="card" aria-labelledby="attendance-events-heading">
        <h2 id="attendance-events-heading" style={{ marginBlockStart: 0 }}>
          Event kehadiran
        </h2>
        {events.length === 0 && !loading ? (
          <p className="status-message" role="status">
            Belum ada event.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table>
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
                    <td>{event.type}</td>
                    <td>{event.work_location_id ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="attendance-days-heading">
        <h2 id="attendance-days-heading" style={{ marginBlockStart: 0 }}>
          Ringkasan harian
        </h2>
        {days.length === 0 && !loading ? (
          <p className="status-message" role="status">
            Belum ada ringkasan.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table>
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
                    <td>{day.is_late ? `Ya (${day.late_minutes} menit)` : "Tidak"}</td>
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
