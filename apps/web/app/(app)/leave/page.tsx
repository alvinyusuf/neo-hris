"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import { usePrincipal } from "@/lib/use-session";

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
    <div className="stack">
      <div>
        <h1 style={{ marginBlock: 0 }}>Cuti</h1>
        <p className="hint" style={{ marginBlockStart: "0.5rem" }}>
          Ajukan, setujui, dan batalkan cuti sesuai peran Anda.
        </p>
      </div>

      {error ? (
        <p className="status-message" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="status-message" role="status">
          {notice}
        </p>
      ) : null}

      <section className="card stack">
        <h2 style={{ marginBlockStart: 0 }}>Saldo</h2>
        {balances.length === 0 ? (
          <p className="status-message" role="status">
            Belum ada saldo cuti.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table>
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
                    <td>{balance.available_days}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <form className="card stack" onSubmit={handleSubmit}>
        <h2 style={{ marginBlockStart: 0 }}>Ajukan cuti</h2>
        <div style={{ display: "grid", gap: "0.75rem", gridTemplateColumns: "repeat(auto-fit, minmax(11rem, 1fr))" }}>
          <div className="form-field">
            <label htmlFor="leave_type_id">Jenis cuti</label>
            <select id="leave_type_id" name="leave_type_id" required>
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
          <div className="form-field">
            <label htmlFor="start_date">Mulai</label>
            <input id="start_date" name="start_date" type="date" required />
          </div>
          <div className="form-field">
            <label htmlFor="end_date">Selesai</label>
            <input id="end_date" name="end_date" type="date" required />
          </div>
          <div className="form-field">
            <label htmlFor="reason">Alasan</label>
            <input id="reason" name="reason" maxLength={1000} />
          </div>
        </div>
        <div>
          <button type="submit">Kirim pengajuan</button>
        </div>
      </form>

      <section className="card" aria-labelledby="leave-list-heading">
        <h2 id="leave-list-heading" style={{ marginBlockStart: 0 }}>
          Riwayat pengajuan
        </h2>
        {requests.length === 0 ? (
          <p className="status-message" role="status">
            Belum ada pengajuan.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table>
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
                    <td>{request.status}</td>
                    <td>
                      <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                        {canDecide && request.status === "PENDING" ? (
                          <>
                            <button type="button" onClick={() => void act(request.id, "approve")}>
                              Setujui
                            </button>
                            <button type="button" onClick={() => void act(request.id, "reject")}>
                              Tolak
                            </button>
                          </>
                        ) : null}
                        {request.status === "PENDING" ? (
                          <button type="button" onClick={() => void act(request.id, "cancel")}>
                            Batalkan
                          </button>
                        ) : null}
                        {canCancelApproved && request.status === "APPROVED" ? (
                          <button type="button" onClick={() => void act(request.id, "cancel")}>
                            Batalkan (admin)
                          </button>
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
  );
}
