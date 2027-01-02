"use client";

import Image from "next/image";
import Link from "next/link";
import { CalendarDays, Clock3, LayoutGrid, LogOut, Menu, Settings2, UsersRound, X } from "lucide-react";
import { useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import symbol from "../../../../assets/brand/neora/icon/neora-app-icon-light.png";
import logo from "../../../../assets/brand/neora/logo/neora-logo-primary.svg";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-(--focus-offset) focus-visible:outline-ring";
const logoClass = "block h-auto w-[min(6.5rem,70%)]";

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
  const MobileMenuIcon = expanded ? X : Menu;

  function closeNavigation() {
    setExpanded(false);
    menuTrigger.current?.focus();
  }

  return (
    <div className={cn(
      "grid min-h-dvh grid-cols-1 grid-rows-[auto_1fr] bg-(--ui-background) text-foreground [font:var(--type-body)] min-[55.001rem]:grid-rows-1",
      expanded ? "min-[55.001rem]:grid-cols-[15rem_minmax(0,1fr)]" : "min-[55.001rem]:grid-cols-[calc(var(--target-web)+1.5rem+1px)_minmax(0,1fr)]",
    )} data-expanded={expanded}>
      <a className={cn("sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-10 focus:rounded-md focus:bg-background focus:px-4 focus:py-3 focus:text-(--ui-link) focus:[font:var(--type-label)]", focusRing)} href="#main-content">Lewati ke konten utama</a>
      <aside
        className={cn(
          "sticky top-0 z-1 flex max-h-dvh min-w-0 flex-col gap-7 self-start bg-(--ui-background) py-3 min-[55.001rem]:h-dvh min-[55.001rem]:py-6",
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
            className={cn("min-w-(--target-web) max-w-full self-start bg-transparent hover:bg-transparent", expanded ? "w-full justify-between px-3" : "w-full justify-between p-0 min-[55.001rem]:justify-center")}
            aria-label="Menu utama Neora"
            title={expanded ? "Tutup menu" : "Buka menu"}
            aria-controls={navId}
            aria-expanded={expanded}
            onClick={() => setExpanded((open) => !open)}
          >
            <Image
              className={expanded ? logoClass : "block size-9"}
              src={expanded ? logo : symbol}
              alt=""
              unoptimized
            />
            <MobileMenuIcon className="min-[55.001rem]:hidden" aria-hidden="true" />
          </Button>
        ) : (
          <Image className={logoClass} src={logo} alt="Neora" unoptimized />
        )}
        <div className={cn("flex min-h-0 min-w-0 flex-auto flex-col gap-6 overflow-y-auto -m-1 p-1", !expanded && "max-[55rem]:hidden")} id={navId}>
          {hasNavigation && (
            <nav aria-label="Navigasi utama">
              <ul className="m-0 grid list-none gap-1 p-0">
                {items.map((item) => {
                  const Icon = navigationIcons[item.icon];
                  return (
                    <li key={item.href} className={item.icon === "settings" ? "mt-4 border-t border-border pt-4" : undefined}>
                      <Link
                        href={item.href}
                        className={cn(
                          "flex min-h-(--target-web) min-w-0 items-center gap-3 rounded-lg border border-transparent py-2 text-(--ui-text-secondary) [&:not([aria-current])>svg]:text-muted-foreground no-underline text-sm font-medium transition-colors [overflow-wrap:anywhere]",
                          "hover:bg-(--ui-action-secondary-hover) hover:text-foreground [&[aria-current]]:bg-accent [&[aria-current]]:text-accent-foreground [&[aria-current]]:border-s-(--ui-action-selected-indicator) min-[55.001rem]:[&[aria-current]]:font-[650]",
                          expanded ? "px-3" : "min-w-(--target-web) justify-center px-2",
                          focusRing,
                        )}
                        aria-current={currentLocation(pathname, item.href)}
                        aria-label={!expanded ? item.label : undefined}
                        title={!expanded ? item.label : undefined}
                        onNavigate={!desktop && expanded ? closeNavigation : undefined}
                      >
                        <Icon className="size-[1.125rem] shrink-0" aria-hidden="true" strokeWidth={1.8} />
                        <span className={expanded ? undefined : "hidden"}>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}
          <div className={cn(
            "mt-auto flex gap-1 border-t border-border pt-4",
            expanded ? "items-center justify-between" : "flex-col items-center",
          )}>
            <div className="flex min-w-0 items-center gap-2" title={!expanded ? accountName : undefined}>
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"><span aria-hidden="true" className="text-xs font-semibold">{accountName.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase()}</span></span>
              <span className={expanded ? "min-w-0 [font:var(--type-label)] [overflow-wrap:anywhere]" : "sr-only"}>{accountName}</span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className={cn(
                "gap-3 text-muted-foreground [font:var(--type-label)] hover:bg-(--ui-action-secondary-hover) hover:text-foreground",
                "size-(--target-web)",
              )}
              onClick={onLogout}
              disabled={loggingOut}
              aria-busy={loggingOut}
              aria-label="Keluar"
              title="Keluar"
            >
              <LogOut className="size-[var(--icon-action)]" aria-hidden="true" strokeWidth={1.8} />
            </Button>
            <span role="status" className="sr-only">{loggingOut && "Mengakhiri sesi…"}</span>
          </div>
        </div>
      </aside>
      <main id="main-content" tabIndex={-1} className={cn("grid min-w-0 grid-cols-[minmax(0,72rem)] content-start justify-center gap-6 border-border bg-background px-4 py-6 [&>*]:min-w-0 min-[55.001rem]:my-2 min-[55.001rem]:mr-2 min-[55.001rem]:rounded-3xl min-[55.001rem]:border min-[55.001rem]:px-[clamp(2rem,5vw,6rem)] min-[55.001rem]:py-[clamp(2rem,5vw,5rem)]", focusRing, "focus-visible:outline-offset-[-2px]")}>
        {logoutError && <p className="m-0 rounded-md bg-(--semantic-danger-background) px-4 py-3 text-destructive [font:var(--type-body)]" role="alert">Sesi belum berhasil diakhiri. Coba keluar lagi.</p>}
        {children}
      </main>
    </div>
  );
}
