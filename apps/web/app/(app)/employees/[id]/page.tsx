import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Detail karyawan",
};

export default async function EmployeeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div className="stack">
      <div>
        <p className="hint" style={{ marginBlock: 0 }}>
          <Link href="/employees">Kembali ke daftar karyawan</Link>
        </p>
        <h1 style={{ marginBlock: "0.25rem 0" }}>Detail karyawan</h1>
      </div>

      <section className="card stack" aria-labelledby="employee-detail-heading">
        <h2 id="employee-detail-heading" style={{ marginBlock: 0 }}>
          Ringkasan
        </h2>
        <dl style={{ margin: 0 }}>
          <dt className="hint">ID karyawan</dt>
          <dd style={{ marginInlineStart: 0, overflowWrap: "anywhere" }}>{id}</dd>
        </dl>
        <p className="status-message" role="status">
          Detail karyawan belum terhubung ke API.
        </p>
      </section>
    </div>
  );
}
