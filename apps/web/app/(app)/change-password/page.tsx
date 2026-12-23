"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ApiError, changePassword, fetchMe } from "@/lib/api";
import { usePrincipal } from "@/lib/use-session";

export default function ChangePasswordPage() {
  const router = useRouter();
  const principal = usePrincipal();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const newPassword = String(form.get("new_password") ?? "");
    if (newPassword !== String(form.get("confirm_password") ?? "")) {
      setError("Konfirmasi password tidak cocok.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await changePassword({
        current_password: String(form.get("current_password") ?? ""),
        new_password: newPassword,
      });
      await fetchMe();
      router.replace("/employees");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal mengubah password.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="stack" style={{ maxWidth: "28rem" }}>
      <div>
        <h1 style={{ marginBlock: 0 }}>Ubah password</h1>
        <p className="hint" style={{ marginBlockStart: "0.5rem" }}>
          {principal?.must_change_password
            ? "Password wajib diganti sebelum melanjutkan."
            : "Ganti password akun Anda."}
        </p>
      </div>

      <form className="card stack" onSubmit={handleSubmit}>
        <div className="form-field">
          <label htmlFor="current_password">Password saat ini</label>
          <input
            id="current_password"
            name="current_password"
            type="password"
            autoComplete="current-password"
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="new_password">Password baru</label>
          <input
            id="new_password"
            name="new_password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
          />
          <span className="hint">Minimal 12 karakter.</span>
        </div>
        <div className="form-field">
          <label htmlFor="confirm_password">Konfirmasi password baru</label>
          <input
            id="confirm_password"
            name="confirm_password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
          />
        </div>
        <button type="submit" disabled={pending}>
          {pending ? "Menyimpan…" : "Simpan password"}
        </button>
      </form>

      {error ? (
        <p className="status-message" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
