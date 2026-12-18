"use client";

import { useState, type FormEvent } from "react";

export default function LoginPage() {
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
  }

  return (
    <main className="page">
      <div className="card stack" style={{ maxWidth: "26rem", marginInline: "auto" }}>
        <div>
          <h1 style={{ marginBlock: 0 }}>Masuk</h1>
          <p className="hint" style={{ marginBlockStart: "0.5rem" }}>
            Kerangka form login. Autentikasi belum terhubung ke API.
          </p>
        </div>

        <form className="stack" onSubmit={handleSubmit} noValidate={false}>
          <div className="form-field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              required
              aria-describedby="email-hint"
            />
            <span id="email-hint" className="hint">
              Gunakan email akun yang terdaftar.
            </span>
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

          <div className="form-field">
            <label htmlFor="company-code">Kode perusahaan (opsional)</label>
            <input
              id="company-code"
              name="company_code"
              type="text"
              autoComplete="organization"
              aria-describedby="company-code-hint"
            />
            <span id="company-code-hint" className="hint">
              Diperlukan hanya bila email Anda terdaftar pada lebih dari satu perusahaan.
            </span>
          </div>

          <button type="submit">Masuk</button>
        </form>

        {submitted ? (
          <p className="status-message" role="status">
            Form belum terhubung ke API. Tidak ada permintaan yang dikirim.
          </p>
        ) : null}
      </div>
    </main>
  );
}
