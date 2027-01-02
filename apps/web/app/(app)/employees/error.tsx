"use client";

import { Button } from "@/components/ui/button";

export default function EmployeesError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="grid min-w-0 gap-4 rounded-[var(--radius-16)] border border-border bg-card p-[clamp(1rem,3cqi,1.5rem)]" role="alert">
      <h1 className="m-0 wrap-anywhere tracking-[-0.035em] [font:var(--type-display)]">Daftar karyawan gagal dimuat</h1>
      <p className="hint my-0">
        Terjadi kesalahan saat memuat halaman ini. Coba lagi.
      </p>
      <div>
        <Button type="button" onClick={reset}>
          Coba lagi
        </Button>
      </div>
    </div>
  );
}
