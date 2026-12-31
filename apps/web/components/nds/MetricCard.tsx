import type { ReactNode } from "react";
import styles from "./components.module.css";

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
    <div className={styles.metric}>
      <dl>
        <dt>{props.title}</dt>
        <dd>
          <span role="status" aria-atomic="true">
            {"value" in props
              ? <span className={styles.metricValue}>{props.value}</span>
              : <span className={styles.metricStatus} data-state={props.state}>{props.message}</span>}
          </span>
        </dd>
      </dl>
      {props.meta && <p className={styles.helper}>{props.meta}</p>}
      {props.action}
    </div>
  );
}
