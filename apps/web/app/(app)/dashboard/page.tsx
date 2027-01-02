"use client";

import { useEffect, useState } from "react";
import { CalendarDays, CircleAlert, Clock3, Info, UserCheck, UsersRound } from "lucide-react";
import { PageHeader } from "@/components/nds/PageHeader";
import { Card } from "@/components/ui/card";
import { ApiError, apiFetch } from "@/lib/api";
import { usePrincipal } from "@/lib/use-session";

const gridClass = "grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-border bg-border @min-[27rem]/dashboard-summary:grid-cols-2 @min-[55rem]/dashboard-summary:grid-cols-4";
const metricClass = "grid min-w-0 grid-cols-1 grid-rows-[auto_1fr] content-start gap-6 rounded-none border-0 bg-background p-[clamp(1rem,3cqi,2rem)] shadow-none";

type DashboardSummary = {
  employee_count: number;
  present_today: number;
  late_today: number;
  pending_leave_requests: number;
};

const INDICATORS = [
  { key: "employee_count", label: "Jumlah karyawan", icon: UsersRound },
  { key: "present_today", label: "Hadir hari ini", icon: UserCheck },
  { key: "late_today", label: "Terlambat hari ini", icon: Clock3 },
  { key: "pending_leave_requests", label: "Pengajuan cuti menunggu", icon: CalendarDays },
] as const;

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
        <div className={gridClass} aria-hidden="true">
          {INDICATORS.map(({ key }) => (
            <Card className={metricClass} key={key}>
              <span className="size-8 rounded-md bg-accent" />
              <span className="h-4 w-[min(70%,8rem)] rounded-sm bg-accent" />
              <span className="h-10 w-8 rounded-sm bg-accent" />
            </Card>
          ))}
        </div>
      </>
    );
  }
  if (state.status === "error") {
    return <DashboardFeedback message={state.message} error />;
  }

  const { summary } = state;
  return (
    <>
      {INDICATORS.every(({ key }) => summary[key] === 0) ? (
        <DashboardFeedback message="Belum ada data untuk ringkasan dashboard." />
      ) : null}
      <div className={`dashboard-indicators ${gridClass}`}>
        {INDICATORS.map(({ key, label, icon: Icon }) => (
          <Card className={metricClass} key={key}>
            <span className="grid size-10 place-items-center rounded-xl bg-accent text-(--ui-link) [&>svg]:size-(--icon-action) [&>svg]:stroke-[1.75]" aria-hidden="true">
              <Icon />
            </span>
            <dl className="m-0 grid min-w-0 grid-rows-[1fr_auto] gap-3">
              <dt className="text-muted-foreground [font:var(--type-label)] [overflow-wrap:anywhere]">{label}</dt>
              <dd className="m-0 text-[clamp(2rem,5cqi,3.25rem)] leading-[1.1] font-bold tracking-[-.035em] text-foreground tabular-nums">
                <span role="status" aria-atomic="true">{summary[key]}</span>
              </dd>
            </dl>
          </Card>
        ))}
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
          <h2 className="m-0 tracking-[-.015em] [font:var(--type-heading)]" id="dashboard-summary">Ringkasan HR</h2>
          <DashboardIndicators key={`${principal.tenant_id}:${principal.user_id}`} />
        </section>
      ) : (
        <DashboardFeedback message={FORBIDDEN} error />
      )}
    </div>
  );
}
