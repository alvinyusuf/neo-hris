import { notFound } from "next/navigation";
import { Showcase } from "./showcase";

export default function DesignSystemPlayground() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <Showcase />;
}
