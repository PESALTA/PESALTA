import { domains, findActivity, posterPages, TOTAL_POSTER_PAGES } from "../data/content";
import type { PosterPage } from "../data/types";

/**
 * Katalog cetakan — diterbitkan SEPENUHNYA daripada pemetaan poster sedia ada (poster-map.json).
 * Tiada pemetaan halaman direka: domain, aktiviti dan lampiran dibaca terus daripada medan halaman.
 * Pilihan disimpan sebagai set nombor halaman PDF (1..111), jadi halaman pendua tidak mungkin berlaku
 * dan susunan cetakan sentiasa mengikut susunan modul asal.
 */

export const ALL_PAGES: number[] = posterPages.map((p) => p.n);

/** Purata saiz fail `lg` (manifest.json: 41 832 480 bait / 111 halaman). Untuk anggaran sahaja. */
const LG_AVG_BYTES = 41832480 / 111;
export const estimateMB = (pages: number) => Math.max(0.1, (pages * LG_AVG_BYTES) / 1048576);

export const posterSrc = (tier: "md" | "lg", n: number) => `${import.meta.env.BASE_URL}poster/${tier}/${String(n).padStart(3, "0")}.webp`;

const page = (n: number): PosterPage | undefined => posterPages[n - 1];

export const LAMPIRAN_KIND: Record<string, string> = {
  lembaran_murid: "Lembaran murid",
  panduan_guru: "Panduan guru",
};

export function domainPages(domainId: string): number[] {
  return posterPages.filter((p) => p.domain === domainId).map((p) => p.n);
}

export interface ActivityPart {
  n: number;
  kind: "utama" | "lampiran";
  label: string;
}

/** Halaman utama aktiviti + lampirannya sendiri sahaja (tiada lampiran aktiviti lain). */
export function activityParts(activityId: string): ActivityPart[] {
  return posterPages
    .filter((p) => p.activity === activityId)
    .map((p) =>
      p.type === "aktiviti"
        ? { n: p.n, kind: "utama" as const, label: "Halaman utama aktiviti" }
        : { n: p.n, kind: "lampiran" as const, label: `Lampiran ${p.lampiran ?? ""} · ${LAMPIRAN_KIND[p.type] ?? p.type}` },
    );
}

/** Penerangan satu halaman, cth. "Aktiviti 1 · Peta Kekuatan Diri" atau "Lampiran 1A · Lembaran murid". */
export function describePage(n: number): { title: string; sub: string } {
  const p = page(n);
  if (!p) return { title: `Halaman ${n}`, sub: "" };
  const act = p.activity ? findActivity(p.activity) : undefined;
  const sub = `hlm. PDF ${p.n}${p.printed ? ` · cetak ${p.printed}` : ""}`;
  if (p.type === "aktiviti" && act) return { title: `Aktiviti ${act.number} · ${act.title}`, sub };
  if ((p.type === "lembaran_murid" || p.type === "panduan_guru") && act)
    return { title: `Lampiran ${p.lampiran} · ${LAMPIRAN_KIND[p.type]}`, sub: `${act.id} ${act.title} · ${sub}` };
  if (p.type === "domain_pembuka") return { title: `Pembuka domain ${p.domain}`, sub };
  return { title: p.label, sub };
}

/** Kumpulan halaman bagi Pilihan Mengikut Halaman (susunan modul asal). */
export interface PageGroup {
  id: string;
  title: string;
  pages: number[];
}
export const PAGE_GROUPS: PageGroup[] = [
  { id: "awal", title: "Bahagian awal", pages: posterPages.filter((p) => !p.domain && p.n < 50).map((p) => p.n) },
  ...domains.map((d) => ({ id: d.id, title: `${d.id} · ${d.name}`, pages: domainPages(d.id) })),
  { id: "akhir", title: "Bahagian akhir", pages: posterPages.filter((p) => !p.domain && p.n >= 50).map((p) => p.n) },
];

/** Ringkasan pilihan: halaman berturutan dalam kumpulan yang sama digabungkan (aktiviti, pembuka domain, lain-lain). */
export function summarize(selected: number[]): { key: string; title: string; pages: number[] }[] {
  const out: { key: string; title: string; pages: number[] }[] = [];
  for (const n of selected) {
    const p = page(n);
    if (!p) continue;
    const act = p.activity ? findActivity(p.activity) : undefined;
    const key = act ? act.id : p.type === "domain_pembuka" ? `buka-${p.domain}` : `hlm-${n}`;
    const title = act ? `${act.id} · ${act.title}` : p.type === "domain_pembuka" ? `Pembuka domain ${p.domain}` : p.label;
    const last = out[out.length - 1];
    if (last && last.key === key) last.pages.push(n);
    else out.push({ key, title, pages: [n] });
  }
  return out;
}

export const sortPages = (s: Iterable<number>) => Array.from(s).sort((a, b) => a - b);
export { TOTAL_POSTER_PAGES };
