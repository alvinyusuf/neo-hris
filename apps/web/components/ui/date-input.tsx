"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { Input } from "./input";

const weekdays = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const monthTitle = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" });
const fullDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "full" });
const shortDate = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });

// Date inputs represent local calendar days, independent of the UTC offset.
function iso(date: Date) {
  return [String(date.getFullYear()).padStart(4, "0"), String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")].join("-");
}

function parseDay(value: string) {
  if (!value) return null;
  const [year, month, day] = value.split("-");
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setFullYear(Number(year), Number(month) - 1, Number(day));
  return Number.isFinite(date.getTime()) ? date : null;
}

function shift(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function changeMonth(date: Date, months: number) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months + 1, 0);
  next.setDate(Math.min(date.getDate(), next.getDate()));
  return next;
}

const action = "grid size-10 place-items-center rounded-md border-0 bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground";

export function DateInput({ id, label }: { id: string; label: string }) {
  const popupId = useId();
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const activeDay = useRef<HTMLButtonElement>(null);
  const [selected, setSelected] = useState("");
  const [enhanced, setEnhanced] = useState(false);
  const [cursor, setCursor] = useState<Date | null>(null);
  const open = cursor !== null;
  const today = new Date();
  const chosen = parseDay(selected);

  useEffect(() => {
    setEnhanced("showPopover" in HTMLElement.prototype);
    const form = input.current?.form;
    function reset() {
      setSelected("");
      popup.current?.hidePopover();
    }
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, []);

  useLayoutEffect(() => {
    const field = input.current;
    if (!open || !field || !popup.current) return;
    field.style.scrollMarginBottom = popup.current.offsetHeight + 14 + "px";
    field.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    field.style.removeProperty("scroll-margin-bottom");
  }, [open]);

  useLayoutEffect(() => {
    const panel = popup.current;
    const field = input.current;
    if (!cursor || !panel || !field) return;
    const position = () => {
      const rect = field.getBoundingClientRect();
      const { offsetWidth, offsetHeight } = panel;
      const left = Math.max(8, Math.min(rect.left, document.documentElement.clientWidth - offsetWidth - 8));
      const below = rect.bottom + 6;
      const above = rect.top - offsetHeight - 6;
      const limit = window.innerHeight - offsetHeight - 8;
      const top = below <= limit ? below : above >= 8 ? above : Math.max(8, limit);
      Object.assign(panel.style, { left: left + "px", top: top + "px" });
    };
    position();
    activeDay.current?.focus({ preventScroll: true });
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [cursor]);

  function choose(value: string) {
    if (!input.current) return;
    input.current.value = value;
    setSelected(value);
    popup.current?.hidePopover();
    trigger.current?.focus();
  }

  function moveTo(day: Date) {
    if (day.getFullYear() >= 1 && day.getFullYear() <= 9999) setCursor(day);
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    if (!cursor) return;
    const column = (cursor.getDay() + 6) % 7;
    const offsets: Record<string, number> = {
      ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -column, End: 6 - column,
    };
    const step = event.shiftKey ? 12 : 1;
    const offset = offsets[event.key];
    if (event.key === "PageUp" || event.key === "PageDown") {
      moveTo(changeMonth(cursor, event.key === "PageUp" ? -step : step));
    } else if (offset !== undefined) {
      moveTo(shift(cursor, offset));
    } else return;
    event.preventDefault();
  }

  const first = cursor && shift(cursor, 1 - cursor.getDate());
  const start = first && shift(first, -((first.getDay() + 6) % 7));
  return (
    <div className="relative min-w-0">
      <Input ref={input} id={id} name={id} type="date" required
        className={enhanced ? "peer min-w-0 pe-10 text-sm [&::-webkit-calendar-picker-indicator]:hidden" : undefined}
        onChange={event => setSelected(event.target.value)}
        onKeyDown={event => {
          if (enhanced && event.key === "ArrowDown" && event.altKey) {
            event.preventDefault();
            trigger.current?.click();
          }
        }}
      />
      {enhanced && <>
      <button type="button" ref={trigger} popoverTarget={popupId} aria-haspopup="dialog"
        aria-label={`Buka kalender ${label}`}
        className="absolute inset-px flex items-center justify-between gap-1 rounded-md border-0 bg-background px-3 text-sm text-foreground [font-family:var(--nds-font)] peer-focus:start-auto peer-focus:[&>span]:hidden disabled:cursor-not-allowed">
        <span className={chosen ? "truncate" : "truncate text-muted-foreground"}>{chosen ? shortDate.format(chosen) : "Pilih tanggal"}</span>
        <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </button>
      <div ref={popup} id={popupId} popover="auto" role="dialog" aria-label={`Kalender ${label}`}
        onToggle={event => setCursor(event.newState === "open" ? (chosen && chosen.getFullYear() <= 9999 ? chosen : new Date()) : null)}
        className="fixed inset-auto m-0 max-h-[calc(100dvh-1rem)] w-[min(21.25rem,100vw-1rem)] overflow-y-auto overscroll-contain rounded-xl border border-border bg-card p-3 text-sm text-foreground shadow-(--elevation-popover) [font-family:var(--nds-font)] [&_button]:font-[inherit]">
        {cursor && start && (
          <>
            <div className="mb-2 flex items-center justify-between gap-1">
              <button type="button" className={action} aria-label="Bulan sebelumnya" onClick={() => moveTo(changeMonth(cursor, -1))}><ChevronLeft size={18} /></button>
              <strong aria-live="polite" className="font-semibold">{monthTitle.format(cursor)}</strong>
              <button type="button" className={action} aria-label="Bulan berikutnya" onClick={() => moveTo(changeMonth(cursor, 1))}><ChevronRight size={18} /></button>
            </div>
            <div className="grid grid-cols-7 gap-y-0.5 text-center">
              {weekdays.map(day => <span key={day} aria-hidden="true" className="py-2 text-xs font-medium text-muted-foreground">{day}</span>)}
              {Array.from({ length: 42 }, (_, index) => {
                const day = shift(start, index);
                const value = iso(day);
                const active = value === iso(cursor);
                return (
                  <button type="button" key={value} ref={active ? activeDay : undefined}
                    disabled={day.getFullYear() < 1 || day.getFullYear() > 9999}
                    tabIndex={active ? 0 : -1} aria-label={fullDate.format(day)}
                    aria-current={value === iso(today) ? "date" : undefined} aria-pressed={value === selected}
                    data-outside={day.getMonth() !== cursor.getMonth()}
                    onClick={() => choose(value)} onKeyDown={navigate}
                    className="mx-auto h-10 w-full max-w-10 rounded-md border border-transparent bg-transparent p-0 text-foreground tabular-nums hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-0 data-[outside=true]:text-muted-foreground aria-[current=date]:border-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-(--ui-action-primary-hover)">
                    {day.getDate()}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex justify-between border-t border-border pt-2">
              <button type="button" className="h-10 rounded-md border-0 bg-transparent px-3 text-muted-foreground hover:bg-muted" onClick={() => choose("")}>Kosongkan</button>
              <button type="button" className="h-10 rounded-md border-0 bg-transparent px-3 text-primary hover:bg-accent" onClick={() => choose(iso(new Date()))}>Hari ini</button>
            </div>
          </>
        )}
      </div>
      </>}
    </div>
  );
}
