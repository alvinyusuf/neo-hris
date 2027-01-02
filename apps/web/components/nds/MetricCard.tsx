import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";

type MetricCardProps = {
  title: string;
  meta?: string;
  action?: ReactNode;
} & (
  | { state?: "data"; value: string | number }
  | { state: "loading" | "empty" | "error"; message: string }
);

export function MetricCard(props: MetricCardProps) {
  return (
    <Card className="grid min-w-0 content-start justify-items-start gap-2 p-5 wrap-anywhere [box-shadow:var(--elevation-raised)]">
      <dl className="m-0">
        <dt className="text-muted-foreground [font:var(--type-label)]">{props.title}</dt>
        <dd className="m-0 mt-1">
          <span role="status" aria-atomic="true">
            {"value" in props
              ? <span className="text-2xl leading-8 font-semibold tabular-nums">{props.value}</span>
              : <span className="text-muted-foreground [font:var(--type-supporting)] data-[state=error]:text-destructive" data-state={props.state}>{props.message}</span>}
          </span>
        </dd>
      </dl>
      {props.meta && <p className="m-0 text-muted-foreground [font:var(--type-supporting)]">{props.meta}</p>}
      {props.action}
    </Card>
  );
}
