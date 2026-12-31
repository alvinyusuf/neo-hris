import type { ComponentPropsWithRef, ReactNode } from "react";
import styles from "./components.module.css";

type ButtonProps = Omit<ComponentPropsWithRef<"button">, "children" | "aria-label" | "aria-busy"> & {
  loadingLabel?: string;
  pending?: boolean;
} & (
  | { variant?: "primary" | "secondary" | "text" | "destructive"; children: ReactNode; icon?: ReactNode }
  | { variant: "icon"; "aria-label": string; icon: ReactNode; children?: never }
);

export function Button({
  variant = "primary", pending = false, loadingLabel = "Sedang memproses",
  disabled, type = "button", className, children, icon, ...props
}: ButtonProps) {
  return (
    <span className={styles.buttonGroup}>
      <button
        {...props}
        className={[styles.button, className].filter(Boolean).join(" ")}
        type={type}
        data-variant={variant}
        disabled={disabled || pending}
        aria-busy={pending || undefined}
      >
        {pending ? <span className={styles.spinner} aria-hidden="true" /> :
          icon && <span className={styles.icon} aria-hidden="true">{icon}</span>}
        {children}
      </button>
      <span className={styles.srOnly} role="status">{pending ? loadingLabel : ""}</span>
    </span>
  );
}
