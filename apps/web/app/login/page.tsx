"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ApiError, fetchMe, login } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      const result = await login({
        company_code: String(form.get("company_code") ?? "").trim(),
        email: String(form.get("email") ?? "").trim(),
        password: String(form.get("password") ?? ""),
      });
      await fetchMe();
      router.replace(result.must_change_password ? "/change-password" : "/employees");
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Tidak dapat menghubungi server. Coba lagi.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="page">
      <div className="card stack" style={{ maxWidth: "26rem", marginInline: "auto" }}>
        <div>
          <h1 style={{ marginBlock: 0 }}>Masuk</h1>
          <p className="hint" style={{ marginBlockStart: "0.5rem" }}>
            Gunakan akun karyawan Neoprism HRIS Anda.
          </p>
        </div>

        <form className="stack" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="company-code">Kode perusahaan</label>
            <input id="company-code" name="company_code" type="text" autoComplete="organization" required />
          </div>

          <div className="form-field">
            <label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" autoComplete="username" required />
          </div>

          <div className="form-field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </div>

          <button type="submit" disabled={pending}>
            {pending ? "Memproses…" : "Masuk"}
          </button>
        </form>

        {error ? (
          <p className="status-message" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </main>
  );
}
