import type { ComponentPropsWithRef, ReactNode } from "react";
import { Button as ShadcnButton } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ButtonProps = Omit<ComponentPropsWithRef<"button">, "children" | "aria-label" | "aria-busy"> & {
  loadingLabel?: string;
  pending?: boolean;
} & (
  | { variant?: "primary" | "secondary" | "text" | "destructive"; children: ReactNode; icon?: ReactNode }
  | { variant: "icon"; "aria-label": string; icon: ReactNode; children?: never }
);

const appearance = {
  primary: "bg-primary text-primary-foreground enabled:hover:bg-(--ui-action-primary-hover) enabled:active:bg-(--ui-action-primary-pressed)",
  secondary: "border-input bg-background text-foreground enabled:hover:bg-(--ui-action-secondary-hover) enabled:active:bg-accent",
  text: "text-(--ui-link) enabled:hover:bg-(--ui-action-secondary-hover) enabled:active:bg-accent",
  icon: "px-2 text-(--ui-link) enabled:hover:bg-(--ui-action-secondary-hover) enabled:active:bg-accent",
  destructive: "bg-destructive text-primary-foreground enabled:hover:bg-destructive enabled:hover:underline enabled:active:underline enabled:active:inset-ring-2 enabled:active:inset-ring-current",
} as const;

const glyph = "inline-grid size-(--icon-supporting) shrink-0 place-items-center leading-none";

export function Button({
  variant = "primary", pending = false, loadingLabel = "Sedang memproses",
  disabled, type = "button", className, children, icon, ...props
}: ButtonProps) {
  return (
    <span className="inline-flex max-w-full">
      <ShadcnButton
        {...props}
        variant="ghost"
        className={cn(
          "h-auto min-h-(--target-web) min-w-(--target-web) max-w-full cursor-pointer py-2 wrap-anywhere [font:var(--type-label)] transition-colors focus-visible:ring-0 disabled:cursor-default disabled:opacity-100!",
          "[&:disabled:not([aria-busy=true])]:border-input [&:disabled:not([aria-busy=true])]:bg-muted [&:disabled:not([aria-busy=true])]:text-(--ui-disabled-foreground)",
          "[&[aria-pressed=true]:enabled]:border-(--ui-action-selected-indicator) [&[aria-pressed=true]:enabled]:bg-accent [&[aria-pressed=true]:enabled]:text-(--ui-action-selected-foreground)",
          appearance[variant],
          className,
        )}
        type={type}
        data-variant={variant}
        disabled={disabled || pending}
        aria-busy={pending || undefined}
      >
        {pending ? (
          <span
            className={cn(glyph, "motion-safe:animate-spin rounded-full border-2 border-current border-e-transparent [animation-duration:calc(4*var(--motion-light))]")}
            aria-hidden="true"
          />
        ) : icon && <span className={glyph} aria-hidden="true">{icon}</span>}
        {children}
      </ShadcnButton>
      <span className="sr-only" role="status">{pending ? loadingLabel : ""}</span>
    </span>
  );
}
