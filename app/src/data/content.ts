import raw from "./content.json";
import posterMapRaw from "./poster-map.json";
import type { Activity, Content, Domain, PosterPage } from "./types";

/** Lapisan data kandungan. UI hanya membaca melalui modul ini (bukan terus daripada JSON). */
export const content = raw as unknown as Content;
export const posterPages = posterMapRaw as unknown as PosterPage[];

export const domains: Domain[] = content.domains;
export const activities: Activity[] = domains.flatMap((d) => d.activities);

const byId = new Map(activities.map((a) => [a.id, a]));
export const findActivity = (id: string): Activity | undefined => byId.get(id);
export const findDomain = (id: string): Domain | undefined => domains.find((d) => d.id === id);

export const TOTAL_POSTER_PAGES = posterPages.length; // 111

// ---- Pemetaan halaman poster ----------------------------------------------------------
const firstPage = (pred: (p: PosterPage) => boolean): number => posterPages.find(pred)?.n ?? 1;

export function posterPagesOfActivity(id: string): { activity: number; lampiran: { code: string; page: number }[] } {
  const act = posterPages.find((p) => p.type === "aktiviti" && p.activity === id);
  const lamp = posterPages
    .filter((p) => (p.type === "lembaran_murid" || p.type === "panduan_guru") && p.activity === id)
    .map((p) => ({ code: p.lampiran ?? "", page: p.n }));
  return { activity: act?.n ?? 1, lampiran: lamp };
}

/** Bahagian modul (Mod Responsif) -> halaman poster pertama yang sepadan. */
export function posterPageForPart(part: string, activityId?: string): number {
  if (activityId) return posterPagesOfActivity(activityId).activity;
  if (part === "kulit") return 1;
  if (part === "singkatan") return firstPage((p) => p.type === "senarai_singkatan");
  if (part === "protokol") return firstPage((p) => p.type === "protokol");
  if (part === "rujukan") return firstPage((p) => p.type === "rujukan");
  return firstPage((p) => p.type === "domain_pembuka" && p.domain === part);
}

/** Halaman poster -> bahagian modul (Mod Responsif). */
export function partForPosterPage(n: number): { part: string; activity?: string } {
  const p = posterPages[n - 1];
  if (!p) return { part: "kulit" };
  switch (p.type) {
    case "senarai_singkatan":
      return { part: "singkatan" };
    case "protokol":
      return { part: "protokol" };
    case "rujukan":
      return { part: "rujukan" };
    case "domain_pembuka":
      return { part: p.domain ?? "kulit" };
    case "aktiviti":
    case "lembaran_murid":
    case "panduan_guru":
      return { part: p.domain ?? "kulit", activity: p.activity };
    default:
      return { part: "kulit" };
  }
}

export const PARTS: { id: string; label: string }[] = [
  { id: "kulit", label: "Kulit" },
  { id: "singkatan", label: "Singkatan" },
  { id: "protokol", label: "Protokol" },
  ...domains.map((d) => ({ id: d.id, label: d.id })),
  { id: "rujukan", label: "Rujukan" },
];
