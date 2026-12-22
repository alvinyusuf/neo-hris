"use client";

import { useSyncExternalStore } from "react";
import { getPrincipal, subscribe, type Principal } from "./session";

export function usePrincipal(): Principal | null {
  return useSyncExternalStore(subscribe, getPrincipal, () => null);
}
