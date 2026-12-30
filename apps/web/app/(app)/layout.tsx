"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { bootstrapSession, logout } from "@/lib/api";
import { usePrincipal } from "@/lib/use-session";

const NAV = [
  { href: "/dashboard", label: "Dashboard", permission: "dashboard:read:tenant" },
  { href: "/employees", label: "Karyawan", permission: "employee:read:own" },
  { href: "/attendance", label: "Kehadiran", permission: "attendance_event:read:self" },
  { href: "/leave", label: "Cuti", permission: "leave_request:read:own" },
  { href: "/settings", label: "Pengaturan", permission: "company_settings:manage" },
];

export default function AppShellLayout({ children }: { children: ReactNode }) {
  const principal = usePrincipal();
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [restoreError, setRestoreError] = useState(false);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void bootstrapSession().then((session) => {
      if (cancelled) {
        return;
      }
      if (!session) {
        router.replace("/login");
        return;
      }
      setReady(true);
    }).catch(() => {
      if (!cancelled) {
        setRestoreError(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [router, restoreAttempt]);

  useEffect(() => {
    if (ready && principal?.must_change_password && pathname !== "/change-password") {
      router.replace("/change-password");
    }
  }, [ready, principal, pathname, router]);

  if (!ready || !principal) {
    if (restoreError) {
      return (
        <main className="page">
          <p role="alert">Layanan sesi sementara tidak tersedia.</p>
          <button type="button" onClick={() => {
            setRestoreError(false);
            setRestoreAttempt((attempt) => attempt + 1);
          }}>
            Coba pulihkan sesi
          </button>
        </main>
      );
    }
    return (
      <main className="page">
        <p className="status-message" role="status">
          Memuat sesi…
        </p>
      </main>
    );
  }

  const can = (permission: string) => principal.permissions.includes(permission);
  const items = principal.must_change_password
    ? []
    : NAV.filter((item) => can(item.permission));

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError(false);
    try {
      await logout();
      router.replace("/login");
    } catch {
      setLogoutError(true);
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <>
      <a className="skip-link" href="#main-content">
        Lewati ke konten utama
      </a>
      <header className="site-header">
        <div className="site-header__inner">
          <p className="site-title">Neoprism HRIS</p>
          <nav aria-label="Navigasi utama" className="site-nav">
            <ul>
              {items.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} aria-current={pathname === item.href ? "page" : undefined}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="site-nav" style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
            <span className="hint">{principal.employee?.full_name ?? principal.role}</span>
            <button type="button" onClick={handleLogout} disabled={loggingOut}>
              Keluar
            </button>
          </div>
        </div>
      </header>
      <main id="main-content" className="page">
        {logoutError && <p role="alert">Sesi belum berhasil diakhiri. Coba keluar lagi.</p>}
        {children}
      </main>
    </>
  );
}
