"use client";

import type { ComponentProps } from "react";
import { ChevronDown } from "lucide-react";

function revealOptions(select: HTMLSelectElement) {
  if (!CSS.supports("appearance", "base-select") || select.matches(":open")) return;
  requestAnimationFrame(() => {
    if (select.matches(":open")) {
      select.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    }
  });
}

export function Select(props: Omit<ComponentProps<"select">, "multiple" | "size" | "className">) {
  return (
    <div className="relative min-w-0">
      <select
        {...props}
        data-slot="select"
        className="form-control w-full"
        onPointerDown={event => {
          props.onPointerDown?.(event);
          revealOptions(event.currentTarget);
        }}
        onKeyDown={event => {
          props.onKeyDown?.(event);
          revealOptions(event.currentTarget);
        }}
      />
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute end-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground motion-safe:transition-transform" />
    </div>
  );
}
