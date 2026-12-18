import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Karyawan",
};

export default function EmployeesPage() {
  return (
    <div className="stack">
      <div>
        <h1 style={{ marginBlock: 0 }}>Karyawan</h1>
        <p className="hint" style={{ marginBlockStart: "0.5rem" }}>
          Placeholder daftar karyawan. Data akan dimuat dari API setelah integrasi tersedia.
        </p>
      </div>

      <section className="card" aria-labelledby="employee-list-heading">
        <h2 id="employee-list-heading" style={{ marginBlockStart: 0 }}>
          Daftar karyawan
        </h2>
        <p className="status-message" role="status">
          Belum ada data karyawan untuk ditampilkan.
        </p>
      </section>
    </div>
  );
}
