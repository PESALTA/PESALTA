import type { CSSProperties } from "react";
import { DOMAIN_COLORS } from "../data/overrides";

export const domainStyle = (id: string): CSSProperties => {
  const c = DOMAIN_COLORS[id];
  return { "--dc": c.base, "--dc-ink": c.ink, "--dc-soft": c.soft } as CSSProperties;
};
