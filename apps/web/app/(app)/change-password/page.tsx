"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ShieldCheck } from "lucide-react";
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
    <div className="mx-auto grid w-full max-w-lg gap-6 text-foreground">
      <header>
        <h1 className="m-0 tracking-[-0.03em] [font:var(--type-display)]">Ubah password</h1>
      </header>

      <div className="grid grid-cols-1 items-start gap-4">
        <aside className="flex flex-wrap items-start gap-3 rounded-2xl bg-accent p-5">
          <ShieldCheck className="size-5 shrink-0 text-(--ui-link)" aria-hidden="true" />
          <p className="m-0 flex-[1_1_8rem]">
            {principal?.must_change_password
              ? "Password wajib diganti sebelum melanjutkan."
              : "Ganti password akun Anda."}
          </p>
        </aside>

        <form className="min-w-0 rounded-2xl border border-border bg-card" onSubmit={handleSubmit} aria-busy={pending}>
          <div className="grid gap-4 p-6">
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
            <div className="form-field">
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
          <div className="flex justify-end border-t border-border px-6 py-4">
            <Button type="submit" disabled={pending}>
              {pending ? "Menyimpan…" : "Simpan password"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
