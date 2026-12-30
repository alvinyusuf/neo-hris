"use client";

import { useEffect, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import { usePrincipal } from "@/lib/use-session";

type DashboardSummary = {
  employee_count: number;
  present_today: number;
  late_today: number;
  pending_leave_requests: number;
};

const INDICATORS = [
  { key: "employee_count", label: "Jumlah karyawan" },
  { key: "present_today", label: "Hadir hari ini" },
  { key: "late_today", label: "Terlambat hari ini" },
  { key: "pending_leave_requests", label: "Pengajuan cuti menunggu" },
] as const;

const FORBIDDEN = "Anda tidak memiliki akses ke dashboard.";

type SummaryState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; summary: DashboardSummary };

function DashboardIndicators() {
  const [state, setState] = useState<SummaryState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    void apiFetch<DashboardSummary>("/dashboard/summary", { signal: controller.signal })
      .then((summary) => {
        if (!controller.signal.aborted) setState({ status: "success", summary });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({
            status: "error",
            message: error instanceof ApiError && error.status === 403
              ? FORBIDDEN
              : "Gagal memuat ringkasan dashboard.",
          });
        }
      });
    return () => controller.abort();
  }, []);

  if (state.status === "loading") {
    return <p className="status-message" role="status">Memuat ringkasan dashboard…</p>;
  }
  if (state.status === "error") {
    return <p className="status-message" data-tone="error" role="alert">{state.message}</p>;
  }

  const { summary } = state;
  return (
    <>
      {INDICATORS.every(({ key }) => summary[key] === 0) ? (
        <p className="status-message">Belum ada data untuk ringkasan dashboard.</p>
      ) : null}
      <dl className="dashboard-indicators">
        {INDICATORS.map(({ key, label }) => (
          <div className="card" key={key}>
            <dt>{label}</dt>
            <dd>{summary[key]}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

export default function DashboardPage() {
  const principal = usePrincipal();

  return (
    <div className="stack">
      <h1 style={{ marginBlock: 0 }}>Dashboard</h1>
      {principal?.permissions.includes("dashboard:read:tenant") && !principal.must_change_password ? (
        <DashboardIndicators key={`${principal.tenant_id}:${principal.user_id}`} />
      ) : (
        <p className="status-message" data-tone="error" role="alert">{FORBIDDEN}</p>
      )}
    </div>
  );
}
