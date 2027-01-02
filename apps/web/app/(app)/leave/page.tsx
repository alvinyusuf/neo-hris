"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError, apiFetch } from "@/lib/api";
import { usePrincipal } from "@/lib/use-session";

const panelClass = "min-w-0 rounded-2xl border border-border bg-card";
const panelHeadingClass = "m-0 px-5 py-6 [font:var(--type-component)]";
const emptyClass = "m-0 border-t border-border px-5 py-6 text-(--ui-text-secondary)";
const viewportClass = "overflow-x-auto rounded-b-[inherit] border-t border-border focus-visible:-outline-offset-2";
const tableClass =
  "min-w-[31rem] tabular-nums [&_:is(th,td)]:whitespace-nowrap [&_:is(th,td)]:px-4 " +
  "[&_tbody_td]:font-normal [&_tbody_td]:text-sm/5 [&_tbody_tr:last-child_td]:border-b-0";
const fieldClass = "grid min-w-0 gap-1 [font:var(--type-label)]";
const statusClass =
  "inline-block rounded-full bg-muted px-2 py-1 text-(--ui-text-secondary) [font:var(--type-label)] " +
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
    }
  }

  async function act(id: string, action: "approve" | "reject" | "cancel") {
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
    }
  }

  return (
    <div className="grid min-w-0 gap-6">
      <header className="border-b border-border pb-4">
        <h1 className="m-0 tracking-[-0.03em] [font:var(--type-display)]">Cuti</h1>
        <p className="m-0 mt-2 text-(--ui-text-secondary)">Ajukan, setujui, dan batalkan cuti sesuai peran Anda.</p>
      </header>

      {error ? (
        <p className="status-message" data-tone="error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="status-message" role="status">
          {notice}
        </p>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-6 min-[76rem]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className={panelClass} aria-labelledby="leave-balance-heading">
          <h2 id="leave-balance-heading" className={panelHeadingClass}>Saldo</h2>
          {balances.length === 0 ? (
            <p className={emptyClass} role="status">
              Belum ada saldo cuti.
            </p>
          ) : (
            <div className={viewportClass} role="region" aria-label="Data jatah dan penggunaan cuti" tabIndex={0}>
              <table className={tableClass}>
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
                      <td>{balance.leave_type?.name ?? balance.leave_type_id}</td>
                      <td>{balance.leave_year}</td>
                      <td>{balance.entitlement_days}</td>
                      <td>{balance.used_days}</td>
                      <td>{balance.pending_days}</td>
                      <td><strong className="text-(--ui-link)">{balance.available_days}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <form className={panelClass} onSubmit={handleSubmit} aria-labelledby="leave-submit-heading">
          <h2 id="leave-submit-heading" className={panelHeadingClass}>Ajukan cuti</h2>
          <div className="grid gap-4 rounded-b-[inherit] border-t border-border bg-(--ui-surface-subtle) px-5 pt-4 pb-5">
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-3">
              <div className={`${fieldClass} col-span-full`}>
                <label htmlFor="leave_type_id">Jenis cuti</label>
                <select
                  className="form-control w-full"
                  id="leave_type_id"
                  name="leave_type_id"
                  required
                >
                  <option value="">Pilih</option>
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
                <label htmlFor="reason">Alasan</label>
                <Input id="reason" name="reason" maxLength={1000} />
              </div>
            </div>
            <Button type="submit" className="justify-self-start">Kirim pengajuan</Button>
          </div>
        </form>

        <section className={`${panelClass} col-span-full`} aria-labelledby="leave-list-heading">
          <h2 id="leave-list-heading" className={panelHeadingClass}>Riwayat pengajuan</h2>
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
                        {request.start_date} → {request.end_date}
                      </td>
                      <td>{request.working_days}</td>
                      <td><span className={statusClass} data-status={request.status}>{request.status}</span></td>
                      <td>
                        <div className="flex min-w-24 flex-wrap gap-2">
                          {canDecide && request.status === "PENDING" ? (
                            <>
                              <Button type="button" variant="secondary" onClick={() => void act(request.id, "approve")}>
                                Setujui
                              </Button>
                              <Button type="button" variant="outline" onClick={() => void act(request.id, "reject")}>
                                Tolak
                              </Button>
                            </>
                          ) : null}
                          {request.status === "PENDING" ? (
                            <Button type="button" variant="outline" onClick={() => void act(request.id, "cancel")}>
                              Batalkan
                            </Button>
                          ) : null}
                          {canCancelApproved && request.status === "APPROVED" ? (
                            <Button type="button" variant="outline" onClick={() => void act(request.id, "cancel")}>
                              Batalkan (admin)
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
