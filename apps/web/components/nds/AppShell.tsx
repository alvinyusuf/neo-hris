"use client";

import Image from "next/image";
import Link from "next/link";
import { CalendarDays, Clock3, LayoutGrid, LogOut, Settings2, UserRound, UsersRound } from "lucide-react";
import { useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import symbol from "../../../../assets/brand/neora/icon/neora-symbol-primary.svg";
import logo from "../../../../assets/brand/neora/logo/neora-logo-primary.svg";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-(--focus-offset) focus-visible:outline-ring";
const logoClass = "block h-auto w-[min(7rem,100%)]";

const desktopQuery = "(width > 55rem)";

function subscribeToViewport(onChange: () => void) {
  const query = window.matchMedia(desktopQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function isDesktopViewport() {
  return window.matchMedia(desktopQuery).matches;
}

const navigationIcons = {
  dashboard: LayoutGrid,
  employees: UsersRound,
  attendance: Clock3,
  leave: CalendarDays,
  settings: Settings2,
};

function currentLocation(pathname: string, href: string) {
  if (pathname === href) return "page";
  if (pathname.startsWith(href + "/")) return "location";
}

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
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const navId = useId();
  const desktop = useSyncExternalStore(subscribeToViewport, isDesktopViewport, () => false);
  const hasNavigation = items.length > 0;
  const expanded = !hasNavigation || (desktop ? sidebarExpanded : menuOpen);
  const setExpanded = desktop ? setSidebarExpanded : setMenuOpen;

  function closeNavigation() {
    setExpanded(false);
    menuTrigger.current?.focus();
  }

  return (
    <div className={cn(
      "grid min-h-dvh grid-cols-1 grid-rows-[auto_1fr] bg-(--ui-background) text-foreground [font:var(--type-body)] min-[55.001rem]:grid-rows-1",
      expanded ? "min-[55.001rem]:grid-cols-[13rem_minmax(0,1fr)]" : "min-[55.001rem]:grid-cols-[calc(var(--target-web)+1.5rem+1px)_minmax(0,1fr)]",
    )} data-expanded={expanded}>
      <a className={cn("sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-10 focus:rounded-md focus:bg-background focus:px-4 focus:py-3 focus:text-(--ui-link) focus:[font:var(--type-label)]", focusRing)} href="#main-content">Lewati ke konten utama</a>
      <aside
        className={cn(
          "flex min-w-0 flex-col gap-4 border-b border-border bg-background py-3 min-[55.001rem]:border-e min-[55.001rem]:border-b-0 min-[55.001rem]:py-5",
          expanded ? "px-4" : "px-4 min-[55.001rem]:px-3",
        )}
        aria-label="Panel Neora"
        onKeyDown={(event) => {
          if (event.key === "Escape" && hasNavigation && expanded) {
            event.preventDefault();
            closeNavigation();
          }
        }}
      >
        {hasNavigation ? (
          <Button
            variant="ghost"
            type="button"
            ref={menuTrigger}
            className={cn("min-w-(--target-web) max-w-full self-start bg-transparent hover:bg-transparent dark:hover:bg-transparent", expanded ? "p-2" : "grid size-(--target-web) place-items-center p-0")}
            aria-label="Menu utama Neora"
            aria-controls={navId}
            aria-expanded={expanded}
            onClick={() => setExpanded((open) => !open)}
          >
            <Image
              className={expanded ? logoClass : "block size-8"}
              src={expanded ? logo : symbol}
              alt=""
              unoptimized
            />
          </Button>
        ) : (
          <Image className={logoClass} src={logo} alt="Neora" unoptimized />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-6" id={navId}>
          {hasNavigation && (
            <nav aria-label="Navigasi utama">
              <ul className={cn("m-0 grid list-none gap-1 p-0", !expanded && "max-[55rem]:flex max-[55rem]:flex-wrap")}>
                {items.map((item) => {
                  const Icon = navigationIcons[item.icon];
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={cn(
                          "flex min-h-(--target-web) min-w-0 items-center gap-3 rounded-md border border-transparent py-2 text-muted-foreground no-underline [font:var(--type-label)] [overflow-wrap:anywhere]",
                          "hover:bg-(--ui-action-secondary-hover) hover:text-foreground [&[aria-current]]:bg-accent [&[aria-current]]:text-(--ui-link) min-[55.001rem]:[&[aria-current]]:font-[650]",
                          expanded ? "px-3" : "min-w-(--target-web) justify-center px-2",
                          focusRing,
                        )}
                        aria-current={currentLocation(pathname, item.href)}
                        aria-label={!expanded ? item.label : undefined}
                        title={!expanded ? item.label : undefined}
                        onNavigate={!desktop && expanded ? closeNavigation : undefined}
                      >
                        <Icon className="size-(--icon-action) shrink-0" aria-hidden="true" strokeWidth={1.8} />
                        <span className={expanded ? undefined : "hidden"}>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}
          <div className={cn(
            "mt-auto grid gap-2 border-t border-border pt-4",
            expanded ? "justify-items-start" : "items-center justify-items-center max-[55rem]:flex",
          )}>
            <div className="flex min-w-0 items-center gap-2" title={!expanded ? accountName : undefined}>
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-(--ui-link)"><UserRound className="size-(--icon-supporting)" aria-hidden="true" /></span>
              <span className={expanded ? "min-w-0 [font:var(--type-label)] [overflow-wrap:anywhere]" : "sr-only"}>{accountName}</span>
            </div>
            <Button
              variant="ghost"
              size={expanded ? "default" : "icon"}
              className={cn(
                "gap-3 text-muted-foreground [font:var(--type-label)] hover:bg-(--ui-action-secondary-hover) hover:text-foreground",
                expanded ? "w-full justify-start" : "size-(--target-web)",
              )}
              onClick={onLogout}
              disabled={loggingOut}
              aria-busy={loggingOut}
              aria-label={!expanded ? "Keluar" : undefined}
              title={!expanded ? "Keluar" : undefined}
            >
              <LogOut className="size-[var(--icon-action)]" aria-hidden="true" strokeWidth={1.8} />
              {expanded && "Keluar"}
            </Button>
            <span role="status" className="sr-only">{loggingOut && "Mengakhiri sesi…"}</span>
          </div>
        </div>
      </aside>
      <main id="main-content" tabIndex={-1} className={cn("mx-auto grid w-full max-w-[86rem] min-w-0 grid-cols-1 content-start gap-4 px-4 py-6 [&>*]:min-w-0 min-[55.001rem]:px-[clamp(1.5rem,3vw,3rem)] min-[55.001rem]:py-10", focusRing, "focus-visible:outline-offset-[-2px]")}>
        {logoutError && <p className="m-0 rounded-md bg-(--semantic-danger-background) px-4 py-3 text-destructive [font:var(--type-body)]" role="alert">Sesi belum berhasil diakhiri. Coba keluar lagi.</p>}
        {children}
      </main>
    </div>
  );
}
