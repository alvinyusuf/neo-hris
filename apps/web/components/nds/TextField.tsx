"use client";

import { useId, type ComponentPropsWithRef } from "react";
import { Input } from "@/components/ui/input";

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
    <div className="grid min-w-0 gap-1 text-foreground [font:var(--type-label)]">
      <label htmlFor={inputId}>{label}</label>
      <Input
        {...props}
        id={inputId}
        type={type}
        className={className}
        aria-describedby={description || undefined}
        aria-invalid={error ? true : undefined}
      />
      {helper && <span className="wrap-anywhere text-muted-foreground [font:var(--type-supporting)]" id={helperId}>{helper}</span>}
      <span className="wrap-anywhere text-destructive [font:var(--type-supporting)] empty:-mt-1" aria-live="polite">
        {error && <span id={errorId}>{error}</span>}
      </span>
    </div>
  );
}
