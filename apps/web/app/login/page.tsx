"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import logo from "../../../../assets/brand/neora/logo/neora-logo-primary.svg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError, fetchMe, login } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [visible, setVisible] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setVisible(false);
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
    <main className="relative isolate grid min-h-dvh grid-cols-1 place-items-center overflow-clip bg-(--ui-background) px-4 py-10 text-foreground [font:var(--type-body)]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 grid place-items-center overflow-hidden">
        {Array.from({ length: 12 }, (_, index) => (
          <span
            key={index}
            className="absolute aspect-[2/1] w-[max(68rem,112vw)] rounded-[50%] border border-border"
            style={{ transform: `rotate(${index * 3 - 27}deg) scale(${1 - index * 0.036})` }}
          />
        ))}
      </div>

      <section className="grid w-full min-w-0 max-w-[27rem] gap-7 rounded-2xl border border-border bg-card p-[clamp(1.25rem,5vw,2.5rem)] shadow-(--elevation-raised)" aria-labelledby="login-title">
        <Image src={logo} alt="Neora" className="block h-auto w-28" unoptimized priority />
        <header className="grid gap-2">
          <h1 className="m-0 text-[1.75rem]/tight font-semibold tracking-[-.04em]" id="login-title">Masuk</h1>
          <p className="m-0 text-sm text-muted-foreground">Gunakan akun karyawan Anda.</p>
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
            <div className="relative">
              <Input className="min-h-12 pe-12"
                id="password"
                name="password"
                type={visible ? "text" : "password"}
                autoComplete="current-password"
                required
              />
              <Button type="button" size="icon" variant="ghost"
                className="absolute end-0.5 top-1/2 size-11 -translate-y-1/2 text-muted-foreground"
                aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </Button>
            </div>
          </div>

          <Button className="mt-2 min-h-[max(3rem,var(--target-web))] px-3 py-2 [font:var(--type-label)]" type="submit" disabled={pending}>
            {pending ? "Memproses…" : "Masuk"}
            {!pending && <ArrowRight aria-hidden="true" />}
          </Button>
        </form>

        {error ? (
          <p className="m-0 rounded-md border border-destructive bg-(--semantic-danger-background) p-3 text-destructive [font:var(--type-label)] [overflow-wrap:anywhere]" role="alert">
            {error}
          </p>
        ) : null}
      </section>
    </main>
  );
}
