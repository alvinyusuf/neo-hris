"use client";

import { useEffect, useState } from "react";
import { MetricCard } from "@/components/nds/MetricCard";
import { PageHeader } from "@/components/nds/PageHeader";
import { ApiError, apiFetch } from "@/lib/api";
import { usePrincipal } from "@/lib/use-session";
import styles from "./dashboard.module.css";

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
    return (
      <>
        <p className={styles.feedback} role="status">Memuat ringkasan dashboard…</p>
        <div className={styles.grid} aria-hidden="true">
          {INDICATORS.map(({ key }) => (
            <div className={styles.placeholder} key={key}>
              <span />
              <span />
            </div>
          ))}
        </div>
      </>
    );
  }
  if (state.status === "error") {
    return <p className={styles.feedback} data-tone="error" role="alert">{state.message}</p>;
  }

  const { summary } = state;
  return (
    <>
      {INDICATORS.every(({ key }) => summary[key] === 0) ? (
        <p className={styles.feedback} role="status">Belum ada data untuk ringkasan dashboard.</p>
      ) : null}
      <div className={`dashboard-indicators ${styles.grid}`}>
        {INDICATORS.map(({ key, label }) => (
          <MetricCard key={key} title={label} value={summary[key]} />
        ))}
      </div>
    </>
  );
}

export default function DashboardPage() {
  const principal = usePrincipal();

  return (
    <div className={styles.dashboard}>
      <PageHeader title="Dashboard" />
      {principal?.permissions.includes("dashboard:read:tenant") && !principal.must_change_password ? (
        <section className={styles.summary} aria-labelledby="dashboard-summary">
          <h2 id="dashboard-summary">Ringkasan HR</h2>
          <DashboardIndicators key={`${principal.tenant_id}:${principal.user_id}`} />
        </section>
      ) : (
        <p className={styles.feedback} data-tone="error" role="alert">{FORBIDDEN}</p>
      )}
    </div>
  );
}
