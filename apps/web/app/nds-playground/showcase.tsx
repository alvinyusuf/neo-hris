"use client";

import { useState } from "react";
import { Button } from "../../components/nds/Button";
import { TextField } from "../../components/nds/TextField";
import { MetricCard } from "../../components/nds/MetricCard";
import styles from "./showcase.module.css";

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
    <main className={styles.playground}>
      <div className={styles.container}>
        <header>
          <h1>Sistem Desain Neora</h1>
          <p>Pratinjau komponen Web dengan data sintetis.</p>
        </header>

        <section aria-labelledby="metrics">
          <h2 id="metrics">Ringkasan HR</h2>
          <div className={styles.metrics}>
            <MetricCard title="Jumlah karyawan" value={128} />
            <MetricCard title="Hadir hari ini" value={116} />
            <MetricCard title="Terlambat hari ini" value={4} />
            <MetricCard title="Cuti menunggu" value={8} />
          </div>
          <div className={styles.states}>
            <MetricCard title="Pemuatan" state="loading" message="Memuat ringkasan…" />
            <MetricCard title="Data kosong" state="empty" message="Belum ada data." />
            <MetricCard title="Pemulihan ringkasan" action={recoveryAction} {...(
              metricRecovered ? { value: 0 } : { state: "error", message: "Ringkasan gagal dimuat." }
            )} />
          </div>
        </section>

        <div className={styles.controls}>
          <section aria-labelledby="fields" className={styles.panel}>
            <h2 id="fields">Kolom isian</h2>
            <TextField label="Nama lengkap" helper="Gunakan nama sesuai dokumen." />
            <TextField label="Email kerja" type="email" defaultValue="contoh@" error="Masukkan alamat email yang lengkap." />
            <TextField label="Nomor karyawan" value="DEMO-001" readOnly />
            <TextField label="Departemen" value="Operasional" disabled />
          </section>
          <section aria-labelledby="actions" className={styles.panel}>
            <h2 id="actions">Tombol</h2>
            <div className={styles.buttons}>
              <Button onClick={() => setSaves(saves + 1)}>Simpan</Button>
              <Button variant="secondary">Pratinjau</Button>
              <Button variant="text">Rincian</Button>
              <Button variant="destructive">Hapus draf</Button>
              <Button variant="icon" aria-label="Tambah draf" icon="+" />
              <Button disabled>Nonaktif</Button>
            </div>
            <div className={styles.buttons}>
              <Button pending={pending} loadingLabel="Sedang mengirim draf">Kirim draf</Button>
              <Button variant="secondary" aria-pressed={pending} onClick={() => setPending(!pending)}>Simulasikan proses</Button>
            </div>
            <p role="status">Simpan ditekan {saves} kali.</p>
          </section>
        </div>
      </div>
    </main>
  );
}
