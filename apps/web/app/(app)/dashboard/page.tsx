"use client";

import { useEffect, useState } from "react";
import { CalendarDays, CircleAlert, Clock3, Info, UsersRound } from "lucide-react";
import { PageHeader } from "@/components/nds/PageHeader";

import { ApiError, apiFetch } from "@/lib/api";
import { usePrincipal } from "@/lib/use-session";

type DashboardSummary = {
  employee_count: number;
  present_today: number;
  late_today: number;
  pending_leave_requests: number;
};

const panel = "min-w-0 rounded-2xl border border-border bg-card p-[clamp(1.25rem,3cqi,2rem)]";
const label = "flex min-w-0 items-center gap-2.5 text-sm [overflow-wrap:anywhere] font-medium text-(--ui-text-secondary)";
const value = "m-0 text-[clamp(2rem,4.4cqi,3.25rem)] font-medium leading-none tracking-[-.04em] tabular-nums [overflow-wrap:anywhere]";

// A continuous line illustration without axes or data points.
function FlowLines() {
  return (
    <svg className="pointer-events-none absolute inset-y-0 right-0 h-full w-[62%] text-(--ui-focus) max-[32rem]:w-[46%] @max-[22rem]/dashboard-summary:hidden" viewBox="0 0 680 200" preserveAspectRatio="none" fill="none" aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) => (
        <path key={i} stroke="currentColor" strokeOpacity={0.24 + i / 100} strokeWidth=".85"
          d={`M0 ${220 + i * 2} C135 ${150 + i * 2} 185 ${10 + i * 5} 330 ${94 + i * 2} S530 ${-100 + i * 8} 710 ${60 + i * 4}`} />
      ))}
    </svg>
  );
}

function AttendanceDial({ present, late }: { present: number; late: number }) {
  // The API counts late check-ins within the total present.
  const fraction = present ? Math.min(late / present, 1) : 0;
  return (
    <svg viewBox="0 0 240 134" aria-hidden="true" className="mx-auto w-full max-w-72">
      {Array.from({ length: 60 }, (_, index) => {
        const tone = !present ? "text-(--ui-border-strong)"
          : index < Math.round(60 * (1 - fraction)) ? "text-(--ui-primary)" : "text-(--semantic-warning-foreground)";
        return <path key={index} className={tone} transform={`rotate(${index * 180 / 59 - 90} 120 120)`}
          d="M120 10v25" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />;
      })}
    </svg>
  );
}

const FORBIDDEN = "Anda tidak memiliki akses ke dashboard.";

type SummaryState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; summary: DashboardSummary };

function DashboardFeedback({ message, error = false }: { message: string; error?: boolean }) {
  const Icon = error ? CircleAlert : Info;
  return (
    <p className="m-0 flex items-start gap-3 rounded-md border border-border bg-background px-4 py-3 text-muted-foreground [font:var(--type-body)] data-[tone=error]:bg-(--semantic-danger-background) data-[tone=error]:text-destructive [&>svg]:mt-1 [&>svg]:size-(--icon-supporting) [&>svg]:shrink-0" data-tone={error ? "error" : undefined} role={error ? "alert" : "status"}>
      <Icon aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}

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
        <DashboardFeedback message="Memuat ringkasan dashboard…" />
        <div className="skeleton h-48 rounded-2xl" aria-hidden="true" />
      </>
    );
  }
  if (state.status === "error") {
    return <DashboardFeedback message={state.message} error />;
  }

  const { summary } = state;
  return (
    <>
      {Object.values(summary).every(count => count === 0) && (
        <DashboardFeedback message="Belum ada data untuk ringkasan dashboard." />
      )}
      <div className="dashboard-indicators grid min-w-0 grid-cols-1 gap-5 @min-[42rem]/dashboard-summary:grid-cols-[1.65fr_1fr]">
        <div className={`${panel} relative col-span-full overflow-hidden`}>
          <FlowLines />
          <dl className="relative m-0 grid grid-cols-1 gap-5">
            <dt className={label}><UsersRound size={18} aria-hidden="true" />Jumlah karyawan</dt>
            <dd className={`${value} text-[clamp(3rem,6cqi,4.5rem)]`}><span role="status">{summary.employee_count}</span></dd>
          </dl>
        </div>
        <section className={`${panel} grid grid-cols-1 content-between gap-8`}>
          <h3 className="m-0 flex items-center gap-2.5 text-base font-semibold tracking-tight"><Clock3 size={18} aria-hidden="true" />Kehadiran</h3>
          <dl className="m-0 grid grid-cols-1 gap-6">
            <div className="relative mx-auto flex w-full max-w-72 flex-col-reverse items-center gap-2">
              <dt className="w-full text-center text-sm text-muted-foreground">
                <AttendanceDial present={summary.present_today} late={summary.late_today} />
                Hadir hari ini
              </dt>
              <dd className={`${value} absolute inset-x-0 bottom-[24%] text-center @max-[20rem]/dashboard-summary:static`}>
                <span role="status">{summary.present_today}</span>
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <dt className={label}><span className="size-2 shrink-0 rounded-full bg-(--semantic-warning-foreground)" />Terlambat hari ini</dt>
              <dd className="m-0 text-lg font-semibold tabular-nums"><span role="status">{summary.late_today}</span></dd>
            </div>
          </dl>
        </section>
        <section className={`${panel} relative flex flex-col justify-between gap-6 overflow-hidden`}>
          <h3 className="relative m-0 flex items-center gap-2.5 text-base font-semibold tracking-tight"><CalendarDays size={18} aria-hidden="true" />Cuti</h3>
          <svg aria-hidden="true" viewBox="0 0 170 120" fill="none" stroke="currentColor" className="absolute @max-[22rem]/dashboard-summary:hidden -right-1 top-4 w-[47%] max-w-48 text-(--ui-border-strong)">
            <path d="M171 82C101 148 59 74 95 74C124 74 70 145 8 62" strokeDasharray="4 4" />
            <path d="M46 42L134 13L105 79L82 55Z" className="fill-(--ui-background)" strokeLinejoin="round" />
            <path d="M82 55L134 13L74 48L69 70L82 55Z" className="fill-muted" strokeLinejoin="round" />
          </svg>
          <dl className="relative m-0 flex flex-col-reverse gap-3">
            <dt className={label}>Pengajuan cuti menunggu</dt>
            <dd className={value}><span role="status">{summary.pending_leave_requests}</span></dd>
          </dl>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-sm text-muted-foreground">
            Status
            <span className={summary.pending_leave_requests
              ? "rounded-md bg-(--semantic-warning-background) px-2 py-1 text-xs font-medium text-(--semantic-warning-foreground)"
              : "text-sm text-muted-foreground"}>
              {summary.pending_leave_requests ? "Menunggu persetujuan" : "Antrean kosong"}
            </span>
          </div>
        </section>
      </div>
    </>
  );
}

export default function DashboardPage() {
  const principal = usePrincipal();

  return (
    <div className="grid min-w-0 gap-8">
      <PageHeader title="Dashboard" />
      {principal?.permissions.includes("dashboard:read:tenant") && !principal.must_change_password ? (
        <section className="@container/dashboard-summary grid min-w-0 gap-5" aria-labelledby="dashboard-summary">
          <h2 className="sr-only" id="dashboard-summary">Ringkasan HR</h2>
          <DashboardIndicators key={`${principal.tenant_id}:${principal.user_id}`} />
        </section>
      ) : (
        <DashboardFeedback message={FORBIDDEN} error />
      )}
    </div>
  );
}
