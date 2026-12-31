"use client";

import { useId, type ComponentPropsWithRef } from "react";
import styles from "./components.module.css";

type TextFieldProps = Omit<ComponentPropsWithRef<"input">, "type" | "aria-invalid"> & {
  label: string;
  helper?: string;
  error?: string;
  type?: "text" | "email" | "password" | "number" | "search";
};

export function TextField({
  id, label, helper, error, type = "text", className,
  "aria-describedby": describedBy, ...props
}: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helperId = helper ? inputId + "-helper" : undefined;
  const errorId = error ? inputId + "-error" : undefined;
  const description = [describedBy, helperId, errorId].filter(Boolean).join(" ");

  return (
    <div className={styles.field}>
      <label htmlFor={inputId}>{label}</label>
      <input
        {...props}
        id={inputId}
        type={type}
        className={[styles.input, className].filter(Boolean).join(" ")}
        aria-describedby={description || undefined}
        aria-invalid={error ? true : undefined}
      />
      {helper && <span className={styles.helper} id={helperId}>{helper}</span>}
      <span className={styles.error} aria-live="polite">
        {error && <span id={errorId}>{error}</span>}
      </span>
    </div>
  );
}
