"use client";

export default function EmployeesError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="card stack" role="alert">
      <h1 style={{ marginBlock: 0 }}>Daftar karyawan gagal dimuat</h1>
      <p className="hint" style={{ marginBlock: 0 }}>
        Terjadi kesalahan saat memuat halaman ini. Coba lagi.
      </p>
      <div>
        <button type="button" onClick={reset}>
          Coba lagi
        </button>
      </div>
    </div>
  );
}
