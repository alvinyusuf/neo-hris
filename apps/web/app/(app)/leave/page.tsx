"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CalendarDays, History, Send } from "lucide-react";
import { PageHeader } from "@/components/nds/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError, apiFetch } from "@/lib/api";
import { usePrincipal } from "@/lib/use-session";

const panelClass = "min-w-0 rounded-xl border border-border bg-card";
const panelHeadingClass = "m-0 flex items-center gap-2.5 px-5 py-4 text-[.95rem] font-semibold tracking-tight [&>svg]:size-4 [&>svg]:text-muted-foreground";
const emptyClass = "m-0 border-t border-border px-5 py-12 text-center text-sm text-muted-foreground";
const viewportClass = "overflow-x-auto rounded-b-[inherit] border-t border-border focus-visible:-outline-offset-2";
const tableClass =
  "tabular-nums sm:min-w-[31rem] sm:[&_:is(th,td)]:whitespace-nowrap sm:[&_:is(th,td)]:px-3 " +
  "max-sm:stacked-table " +
  "[&_tbody_td]:font-normal [&_tbody_td]:text-sm/5 [&_tbody_tr:last-child_td]:border-b-0";
const fieldClass = "grid min-w-0 gap-1.5 text-sm font-medium";
const statusClass =
  "inline-block rounded-md bg-muted px-2 py-1 text-xs font-semibold text-(--ui-text-secondary) " +
  "data-[status=PENDING]:bg-(--semantic-warning-background) data-[status=PENDING]:text-(--semantic-warning-foreground) " +
  "data-[status=APPROVED]:bg-(--semantic-success-background) data-[status=APPROVED]:text-(--semantic-success-foreground) " +
  "data-[status=REJECTED]:bg-(--semantic-danger-background) data-[status=REJECTED]:text-(--semantic-danger-foreground)";

type LeaveType = { id: string; name: string; code: string; is_active: boolean };
type LeaveBalance = {
  id: string;
  leave_type_id: string;
  leave_year: number;
  entitlement_days: number;
  used_days: number;
  pending_days: number;
  available_days: number;
  leave_type?: LeaveType;
};
type LeaveRequest = {
  id: string;
  employee_id: string;
  leave_type_id: string;
  start_date: string;
  end_date: string;
  working_days: number;
  status: string;
  reason: string | null;
};

export default function LeavePage() {
  const principal = usePrincipal();
  const canDecide =
    principal?.permissions.some((permission) => permission.startsWith("leave_request:decide")) ??
    false;
  const canCancelApproved =
    principal?.permissions.includes("leave_request:cancel_approved") ?? false;

  const [types, setTypes] = useState<LeaveType[]>([]);
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load() {
    setError(null);
    try {
      const [typePage, balancePage, requestPage] = await Promise.all([
        apiFetch<{ data: LeaveType[] }>("/leave/types"),
        apiFetch<{ data: LeaveBalance[] }>("/leave/balances"),
        apiFetch<{ data: LeaveRequest[] }>("/leave/requests?limit=50"),
      ]);
      setTypes(typePage.data);
      setBalances(balancePage.data);
      setRequests(requestPage.data);
      setLoaded(true);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal memuat data cuti.");
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/leave/requests", {
        method: "POST",
        body: JSON.stringify({
          leave_type_id: String(form.get("leave_type_id") ?? ""),
          start_date: String(form.get("start_date") ?? ""),
          end_date: String(form.get("end_date") ?? ""),
          reason: String(form.get("reason") ?? "").trim() || undefined,
        }),
      });
      formElement.reset();
      setNotice("Pengajuan cuti dikirim.");
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal mengajukan cuti.");
    } finally {
      setBusy(false);
    }
  }

  async function act(id: string, action: "approve" | "reject" | "cancel") {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/leave/requests/${id}/${action}`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setNotice(`Aksi ${action} berhasil.`);
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Aksi gagal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="@container grid min-w-0 gap-5">
      <PageHeader title="Cuti" />

      {error ? (
        <div className="status-message flex flex-wrap items-center justify-between gap-2" data-tone="error" role="alert">
          {error}
          {!loaded && <Button variant="outline" onClick={() => void load()}>Coba lagi</Button>}
        </div>
      ) : null}
      {notice ? (
        <p className="m-0 rounded-md bg-(--semantic-success-background) px-4 py-3 text-sm text-(--semantic-success-foreground)" role="status">
          {notice}
        </p>
      ) : null}

      {!loaded && !error && <p className="status-message" role="status">Memuat data cuti…</p>}
      {loaded && <div className="grid grid-cols-1 content-start items-start gap-5 @[58rem]:grid-cols-[minmax(0,1fr)_22rem] @[58rem]:grid-rows-[auto_1fr]">
        <section className={panelClass} aria-labelledby="leave-balance-heading">
          <h2 id="leave-balance-heading" className={panelHeadingClass}><CalendarDays aria-hidden="true" /> Saldo cuti</h2>
          {balances.length === 0 ? (
            <p className={emptyClass} role="status">
              Belum ada saldo cuti.
            </p>
          ) : (
            <div className={viewportClass} role="region" aria-label="Data jatah dan penggunaan cuti" tabIndex={0}>
              <table className={`${tableClass} [&_:is(th,td):not(:first-child)]:text-end`}>
                <thead>
                  <tr>
                    <th scope="col">Jenis</th>
                    <th scope="col">Tahun</th>
                    <th scope="col">Jatah</th>
                    <th scope="col">Terpakai</th>
                    <th scope="col">Tertahan</th>
                    <th scope="col">Tersedia</th>
                  </tr>
                </thead>
                <tbody>
                  {balances.map((balance) => (
                    <tr key={balance.id}>
                      <td><strong className="font-semibold">{balance.leave_type?.name ?? balance.leave_type_id}</strong></td>
                      <td data-label="Tahun">{balance.leave_year}</td>
                      <td data-label="Jatah">{balance.entitlement_days}</td>
                      <td data-label="Terpakai">{balance.used_days}</td>
                      <td data-label="Tertahan">{balance.pending_days}</td>
                      <td data-label="Tersedia"><strong className="text-lg font-semibold tracking-tight">{balance.available_days}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <form className={`${panelClass} @[58rem]:col-start-2 @[58rem]:row-span-2 @[58rem]:row-start-1`} onSubmit={handleSubmit} aria-labelledby="leave-submit-heading">
          <h2 id="leave-submit-heading" className={panelHeadingClass}>Ajukan cuti</h2>
          <div className="grid gap-5 border-t border-border p-5">
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-3">
              <div className={`${fieldClass} col-span-full`}>
                <label htmlFor="leave_type_id">Jenis cuti</label>
                <select
                  className="form-control w-full"
                  id="leave_type_id"
                  name="leave_type_id"
                  required
                >
                  <option value="">Pilih jenis cuti</option>
                  {types
                    .filter((type) => type.is_active)
                    .map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.name}
                      </option>
                    ))}
                </select>
              </div>
              <div className={fieldClass}>
                <label htmlFor="start_date">Mulai</label>
                <Input id="start_date" name="start_date" type="date" required />
              </div>
              <div className={fieldClass}>
                <label htmlFor="end_date">Selesai</label>
                <Input id="end_date" name="end_date" type="date" required />
              </div>
              <div className={`${fieldClass} col-span-full`}>
                <label htmlFor="reason">Alasan <span className="font-normal text-muted-foreground">(opsional)</span></label>
                <textarea className="form-control w-full resize-y" id="reason" name="reason" maxLength={1000} rows={3} />
              </div>
            </div>
            <Button type="submit" disabled={busy}><Send aria-hidden="true" /> Kirim pengajuan</Button>
          </div>
        </form>

        <section className={panelClass} aria-labelledby="leave-list-heading">
          <h2 id="leave-list-heading" className={panelHeadingClass}><History aria-hidden="true" /> Riwayat pengajuan</h2>
          {requests.length === 0 ? (
            <p className={emptyClass} role="status">
              Belum ada pengajuan.
            </p>
          ) : (
            <div className={viewportClass} role="region" aria-label="Data dan tindakan pengajuan cuti" tabIndex={0}>
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th scope="col">Tanggal</th>
                    <th scope="col">Hari kerja</th>
                    <th scope="col">Status</th>
                    <th scope="col">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((request) => (
                    <tr key={request.id}>
                      <td>
                        <span className="block font-medium">{request.start_date}</span>
                        <span className="text-xs text-muted-foreground">s.d. {request.end_date}</span>
                      </td>
                      <td data-label="Hari kerja">{request.working_days}</td>
                      <td data-label="Status"><span className={statusClass} data-status={request.status}>{request.status}</span></td>
                      <td>
                        <fieldset className="m-0 flex min-w-24 flex-wrap gap-1 border-0 p-0" disabled={busy} aria-label="Aksi pengajuan">
                          {canDecide && request.status === "PENDING" ? (
                            <>
                              <Button size="sm" type="button" variant="secondary" onClick={() => void act(request.id, "approve")}>
                                Setujui
                              </Button>
                              <Button size="sm" type="button" variant="ghost" className="text-destructive" onClick={() => void act(request.id, "reject")}>
                                Tolak
                              </Button>
                            </>
                          ) : null}
                          {request.status === "PENDING" ? (
                            <Button size="sm" type="button" variant="ghost" onClick={() => void act(request.id, "cancel")}>
                              Batalkan
                            </Button>
                          ) : null}
                          {canCancelApproved && request.status === "APPROVED" ? (
                            <Button size="sm" type="button" variant="ghost" onClick={() => void act(request.id, "cancel")}>
                              Batalkan (admin)
                            </Button>
                          ) : null}
                        </fieldset>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>}
    </div>
  );
}
