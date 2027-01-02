"use client";

import { useState } from "react";
import { Button } from "@/components/nds/Button";
import { TextField } from "@/components/nds/TextField";
import { MetricCard } from "@/components/nds/MetricCard";

const panel = "grid min-w-0 gap-3 rounded-(--radius-16) border border-border bg-card p-6";
const actions = "flex flex-wrap gap-2";

export function Showcase() {
  const [saves, setSaves] = useState(0);
  const [pending, setPending] = useState(true);
  const [metricRecovered, setMetricRecovered] = useState(false);
  const recoveryAction = (
    <Button variant="text" onClick={() => setMetricRecovered(!metricRecovered)}>
      {metricRecovered ? "Ulangi simulasi" : "Coba lagi"}
    </Button>
  );

  return (
    <main className="min-h-screen bg-(--ui-background) p-[clamp(1rem,4vw,2.5rem)] text-foreground [font:var(--type-body)]">
      <div className="mx-auto grid max-w-6xl gap-6 [&_h2]:[font:var(--type-heading)]">
        <header>
          <h1 className="m-0 [font:var(--type-display)]">Sistem Desain Neora</h1>
          <p className="m-0 mt-1 text-muted-foreground">Pratinjau komponen Web dengan data sintetis.</p>
        </header>

        <section aria-labelledby="metrics">
          <h2 id="metrics" className="m-0 mb-3">Ringkasan HR</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-3">
            <MetricCard title="Jumlah karyawan" value={128} />
            <MetricCard title="Hadir hari ini" value={116} />
            <MetricCard title="Terlambat hari ini" value={4} />
            <MetricCard title="Cuti menunggu" value={8} />
          </div>
          <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-3">
            <MetricCard title="Pemuatan" state="loading" message="Memuat ringkasan…" />
            <MetricCard title="Data kosong" state="empty" message="Belum ada data." />
            <MetricCard title="Pemulihan ringkasan" action={recoveryAction} {...(
              metricRecovered ? { value: 0 } : { state: "error", message: "Ringkasan gagal dimuat." }
            )} />
          </div>
        </section>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,24rem),1fr))] items-start gap-3">
          <section aria-labelledby="fields" className={panel}>
            <h2 id="fields" className="m-0">Kolom isian</h2>
            <TextField label="Nama lengkap" helper="Gunakan nama sesuai dokumen." />
            <TextField label="Email kerja" type="email" defaultValue="contoh@" error="Masukkan alamat email yang lengkap." />
            <TextField label="Nomor karyawan" value="DEMO-001" readOnly />
            <TextField label="Departemen" value="Operasional" disabled />
          </section>
          <section aria-labelledby="actions" className={panel}>
            <h2 id="actions" className="m-0">Tombol</h2>
            <div className={actions}>
              <Button onClick={() => setSaves(saves + 1)}>Simpan</Button>
              <Button variant="secondary">Pratinjau</Button>
              <Button variant="text">Rincian</Button>
              <Button variant="destructive">Hapus draf</Button>
              <Button variant="icon" aria-label="Tambah draf" icon="+" />
              <Button disabled>Nonaktif</Button>
            </div>
            <div className={actions}>
              <Button pending={pending} loadingLabel="Sedang mengirim draf">Kirim draf</Button>
              <Button variant="secondary" aria-pressed={pending} onClick={() => setPending(!pending)}>Simulasikan proses</Button>
            </div>
            <p className="m-0 mt-1 text-muted-foreground" role="status">Simpan ditekan {saves} kali.</p>
          </section>
        </div>
      </div>
    </main>
  );
}
