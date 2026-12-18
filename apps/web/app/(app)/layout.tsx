import Link from "next/link";
import type { ReactNode } from "react";

export default function AppShellLayout({ children }: { children: ReactNode }) {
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
              <li>
                <Link href="/employees">Karyawan</Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      <main id="main-content" className="page">
        {children}
      </main>
    </>
  );
}
