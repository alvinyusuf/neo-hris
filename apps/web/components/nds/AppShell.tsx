"use client";

import Image from "next/image";
import Link from "next/link";
import { useId, useRef, useState, type ReactNode } from "react";
import logo from "../../../../assets/brand/neora/logo/neora-logo-primary.svg";
import { Button } from "./Button";
import styles from "./app-shell.module.css";

const navigationIcons = {
  dashboard: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  employees: "M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M13.5 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z M17 15a4 4 0 0 1 4 4v2 M17 3a4 4 0 0 1 0 8",
  attendance: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z M12 7v5l3 2",
  leave: "M7 3h7l4 4v14H6V3h1Z M14 3v5h4 M9 12h6 M9 16h6",
  settings: "M4 7h16 M4 12h16 M4 17h16 M8 5v4 M15 10v4 M10 15v4",
};

type NavigationItem = {
  href: string;
  label: string;
  icon: keyof typeof navigationIcons;
};

type AppShellProps = {
  children: ReactNode;
  items: readonly NavigationItem[];
  pathname: string;
  accountName: string;
  loggingOut: boolean;
  logoutError: boolean;
  onLogout: () => void;
};

export function AppShell({
  children, items, pathname, accountName, loggingOut, logoutError, onLogout,
}: AppShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const navId = useId();

  function closeMenu() {
    setMenuOpen(false);
    const trigger = menuTrigger.current;
    if (trigger?.getClientRects().length) trigger.focus();
  }

  return (
    <div className={styles.shell} data-has-nav={items.length > 0}>
      <a className={styles.skipLink} href="#main-content">Lewati ke konten utama</a>
      <header className={styles.header}>
        <div className={styles.brand}>
          <Image className={styles.logo} src={logo} alt="Neora" unoptimized />
        </div>
        <div className={styles.account}>
          <span className={styles.accountName}>{accountName}</span>
          <Button variant="secondary" onClick={onLogout} pending={loggingOut} loadingLabel="Mengakhiri sesi…">
            Keluar
          </Button>
        </div>
      </header>
      {items.length > 0 && (
        <div
          className={styles.sidebar}
          data-open={menuOpen}
          onKeyDown={(event) => {
            if (event.key === "Escape" && menuOpen) {
              event.preventDefault();
              closeMenu();
            }
          }}
        >
          <div className={styles.menuToggle}>
            <Button
              ref={menuTrigger}
              variant="secondary"
              aria-expanded={menuOpen}
              aria-controls={navId}
              onClick={() => setMenuOpen((open) => !open)}
              icon={
                <svg className={styles.menuIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 6h16 M4 12h16 M4 18h16" />
                </svg>
              }
            >
              Menu utama
            </Button>
          </div>
          <nav id={navId} aria-label="Navigasi utama" className={styles.navigation}>
            <ul>
              {items.map((item) => {
                const current = pathname === item.href ? "page" :
                  pathname.startsWith(item.href + "/") ? "location" : undefined;

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={current}
                      onNavigate={menuOpen ? closeMenu : undefined}
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d={navigationIcons[item.icon]} />
                      </svg>
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      )}
      <main id="main-content" tabIndex={-1} className={styles.main}>
        {logoutError && <p className={styles.error} role="alert">Sesi belum berhasil diakhiri. Coba keluar lagi.</p>}
        {children}
      </main>
    </div>
  );
}
