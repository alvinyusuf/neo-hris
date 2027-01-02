"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/nds/AppShell";
import { bootstrapSession, logout } from "@/lib/api";
import { usePrincipal } from "@/lib/use-session";

const NAV = [
  { href: "/dashboard", label: "Dashboard", permission: "dashboard:read:tenant", icon: "dashboard" },
  { href: "/employees", label: "Karyawan", permission: "employee:read:own", icon: "employees" },
  { href: "/attendance", label: "Kehadiran", permission: "attendance_event:read:self", icon: "attendance" },
  { href: "/leave", label: "Cuti", permission: "leave_request:read:own", icon: "leave" },
  { href: "/settings", label: "Pengaturan", permission: "company_settings:manage", icon: "settings" },
] as const;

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
        <main className="mx-auto w-[min(72rem,100%-2rem)] py-8">
          <p role="alert">Layanan sesi sementara tidak tersedia.</p>
          <Button type="button" onClick={() => {
            setRestoreError(false);
            setRestoreAttempt((attempt) => attempt + 1);
          }}>
            Coba pulihkan sesi
          </Button>
        </main>
      );
    }
    return (
      <main className="mx-auto w-[min(72rem,100%-2rem)] py-8">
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
    <AppShell
      items={items}
      pathname={pathname}
      accountName={principal.employee?.full_name ?? (principal.role || "Akun Neora")}
      loggingOut={loggingOut}
      logoutError={logoutError}
      onLogout={handleLogout}
    >
      {principal.must_change_password && pathname !== "/change-password" ? null : children}
    </AppShell>
  );
}
