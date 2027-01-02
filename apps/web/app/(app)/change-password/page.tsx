"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PageHeader } from "@/components/nds/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
    <div className="mx-auto grid w-full max-w-[30rem] gap-6 text-foreground sm:pt-[6vh]">
      <div className="grid gap-2">
        <PageHeader title="Ubah password" />
        <p className="m-0 text-sm text-muted-foreground">
          {principal?.must_change_password
            ? "Password wajib diganti sebelum melanjutkan."
            : "Ganti password akun Anda."}
        </p>
      </div>

      <form className="grid min-w-0 gap-6 rounded-xl border border-border bg-card p-5 text-sm sm:p-7" onSubmit={handleSubmit} aria-busy={pending}>
        <div className="grid gap-5">
          <div className="form-field">
            <label htmlFor="current_password">Password saat ini</label>
            <Input
              id="current_password"
              name="current_password"
              type="password"
              autoComplete="current-password"
              required
            />
          </div>
          <div className="form-field border-t border-border pt-5">
            <label htmlFor="new_password">Password baru</label>
            <Input
              id="new_password"
              name="new_password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              aria-describedby="new-password-help"
              required
            />
            <span className="hint" id="new-password-help">Minimal 12 karakter.</span>
          </div>
          <div className="form-field">
            <label htmlFor="confirm_password">Konfirmasi password baru</label>
            <Input
              id="confirm_password"
              name="confirm_password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              required
            />
          </div>

          {error ? (
            <p
              className="m-0 rounded-md bg-(--semantic-danger-background) p-3 text-destructive wrap-anywhere"
              role="alert"
            >
              {error}
            </p>
          ) : null}
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? "Menyimpan…" : "Simpan password"}
        </Button>
      </form>
    </div>
  );
}
