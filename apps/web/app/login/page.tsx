"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import logo from "../../../../assets/brand/neora/logo/neora-logo-inverse.svg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
    <main className="grid min-h-dvh grid-cols-[minmax(0,2fr)_minmax(0,3fr)] bg-background text-foreground [font:var(--type-body)] max-[44rem]:grid-cols-1 max-[44rem]:grid-rows-[auto_1fr]">
      <div className="grid place-items-center bg-(--primitive-brand-inverse-backdrop) bg-[radial-gradient(ellipse_at_15%_90%,var(--primitive-navy-800),transparent_62%)] p-[clamp(1.5rem,6vw,4rem)] max-[44rem]:justify-items-start">
        <Image src={logo} alt="Neora" className="block h-auto w-[min(100%,13rem)] max-[44rem]:w-[min(100%,7rem)]" unoptimized priority />
      </div>

      <section className="grid min-w-0 place-items-center bg-(--ui-background) p-[clamp(1rem,5vw,4rem)] max-[44rem]:items-start max-[44rem]:pt-8" aria-labelledby="login-title">
        <div className="grid w-full max-w-md gap-7 rounded-2xl border border-border bg-card p-[clamp(1rem,4vw,2rem)] shadow-(--elevation-raised)">
          <header className="grid gap-2">
            <h1 className="m-0 tracking-[-.035em] [font:var(--type-display)]" id="login-title">Masuk</h1>
            <p className="m-0 text-muted-foreground">Gunakan akun karyawan Anda untuk masuk ke Neora.</p>
          </header>

          <form className="grid grid-cols-1 gap-4" onSubmit={handleSubmit} aria-busy={pending}>
            <div className="grid min-w-0 gap-2 [&>label]:[font:var(--type-label)]">
              <label htmlFor="company-code">Kode perusahaan</label>
              <Input className="h-auto min-h-[max(3rem,var(--target-web))] [font:var(--type-body)]" id="company-code" name="company_code" type="text" autoComplete="organization" required />
            </div>

            <div className="grid min-w-0 gap-2 [&>label]:[font:var(--type-label)]">
              <label htmlFor="email">Email</label>
              <Input className="h-auto min-h-[max(3rem,var(--target-web))] [font:var(--type-body)]" id="email" name="email" type="email" autoComplete="username" required />
            </div>

            <div className="grid min-w-0 gap-2 [&>label]:[font:var(--type-label)]">
              <label htmlFor="password">Password</label>
              <Input className="h-auto min-h-[max(3rem,var(--target-web))] [font:var(--type-body)]"
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </div>

            <Button className="mt-2 min-h-[max(3rem,var(--target-web))] bg-(--ui-link) px-3 py-2 text-primary-foreground [font:var(--type-label)] hover:bg-(--primitive-brand-royal)" type="submit" disabled={pending}>
              {pending ? "Memproses…" : "Masuk"}
            </Button>
          </form>

          {error ? (
            <p className="m-0 rounded-md border border-destructive bg-(--semantic-danger-background) p-3 text-destructive [font:var(--type-label)] [overflow-wrap:anywhere]" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </section>
    </main>
  );
}
