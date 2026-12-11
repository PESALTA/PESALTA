import { activities, findDomain } from "../data/content";
import { blockText } from "../ui/Blocks";
import type { Activity } from "../data/types";

/** Normalisasi: huruf kecil, buang diakritik, ganti bukan-alfanumerik dengan ruang. */
export function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
export const tokenize = (s: string): string[] => (s ? normalize(s).split(" ").filter(Boolean) : []);

interface Field {
  weight: number;
  text: string; // dinormalisasi
  words: Set<string>;
}
export interface Indexed {
  activity: Activity;
  fields: Field[];
}

const field = (weight: number, raw: string): Field => {
  const text = normalize(raw);
  return { weight, text, words: new Set(text.split(" ")) };
};

/** Indeks dibina SEKALI (malas, pada kali pertama Cari Aktiviti dibuka) daripada kandungan manuskrip. */
let cache: Indexed[] | null = null;
export function getIndex(): Indexed[] {
  if (cache) return cache;
  cache = activities.map((a) => {
    const dom = findDomain(a.domainId);
    const fields: Field[] = [
      field(10, a.title),
      field(8, `${a.id} aktiviti ${a.number} ${a.number}`),
      field(4, dom?.name ?? ""),
      field(4, a.meta.find((m) => /subdomain/i.test(m.label))?.value ?? ""),
      field(2, a.meta.map((m) => m.value).join(" ")),
      field(1, a.sections.map((s) => s.title + " " + s.blocks.map(blockText).join(" ")).join(" ")),
    ];
    return { activity: a, fields };
  });
  return cache;
}

/** Skor satu token bagi satu aktiviti; 0 = tiada padanan. Token nombor hanya padan perkataan tepat. */
function scoreToken(tok: string, fields: Field[]): number {
  const numeric = /^\d+$/.test(tok);
  let best = 0;
  for (const f of fields) {
    let hit = 0;
    if (numeric) {
      if (f.words.has(tok)) hit = f.weight;
    } else if (f.words.has(tok)) {
      hit = f.weight;
    } else if (tok.length >= 2) {
      for (const w of f.words) {
        if (w.startsWith(tok)) {
          hit = f.weight * 0.8;
          break;
        }
      }
      if (!hit && tok.length >= 3 && f.weight >= 8 && f.text.includes(tok)) hit = f.weight * 0.5;
    }
    if (hit > best) best = hit;
  }
  return best;
}

/** Semua token mesti padan (AND). Pulangkan aktiviti + skor, atau semua jika pertanyaan kosong. */
export function search(query: string): { activity: Activity; score: number }[] {
  const idx = getIndex();
  const toks = tokenize(query);
  if (toks.length === 0) return idx.map((i) => ({ activity: i.activity, score: 0 }));
  const out: { activity: Activity; score: number }[] = [];
  for (const it of idx) {
    let total = 0;
    let ok = true;
    for (const t of toks) {
      const s = scoreToken(t, it.fields);
      if (!s) {
        ok = false;
        break;
      }
      total += s;
    }
    if (ok) out.push({ activity: it.activity, score: total });
  }
  out.sort((a, b) => b.score - a.score || a.activity.number - b.activity.number);
  return out;
}
