/** Jenis data kandungan manuskrip (dijana oleh tools/build_content.py). */
export type Run = [text: string, flags: number]; // flags: 1 = tebal, 2 = condong

export interface Block {
  t: "p" | "h1" | "h2" | "h3";
  /** indeks elemen dalam dokumen Word sumber — untuk kebolehjejakan */
  s: number;
  /** teks biasa (satu run tanpa format) */
  x?: string;
  /** run berformat */
  r?: Run[];
  /** ID keputusan jika blok ini ditimpa (docs/KEPUTUSAN_PROJEK.md) */
  override?: string;
}

export interface Section {
  title: string;
  blocks: Block[];
  s: number;
}

export interface MetaRow {
  label: string;
  value: string;
}

export interface Lampiran {
  code: string; // cth. "1A", "1B", "3"
  kind: string; // cth. "LEMBARAN MURID", "PANDUAN GURU"
  blocks: Block[];
  src: [number, number];
}

export interface Activity {
  number: number; // 1..42
  id: string; // cth. "D1-A01"
  title: string;
  domainId: string;
  header: { code: string; domainNo: number; domainName: string; s: number };
  meta: MetaRow[];
  sections: Section[];
  lampiran: Lampiran[];
  src: [number, number];
}

export interface Domain {
  id: string; // "D1".."D9"
  number: number;
  name: string;
  kompetensi: Block[];
  prinsip: Block[];
  senarai: Block[];
  activities: Activity[];
  src: [number, number];
}

export interface Content {
  source: { file: string; date: string };
  front: { cover: (Block & { style?: string })[]; toc: Block[]; lampiranGuide: Block[] };
  protokol: { table: { label: string; value: string; s: number }[]; blocks: Block[]; src: [number, number] };
  protokolBahan: { blocks: Block[]; sections: Section[]; src: [number, number] };
  domains: Domain[];
  rujukan: { blocks: Block[]; src: [number, number] };
  overrides: { id: string; where: string; docxIndex: number; docxText: string; usedText: string; reason: string }[];
  counts: { domains: number; activities: number; lampiran: number; docxBodyElements: number };
}

export type PosterPageType =
  | "kulit_hadapan"
  | "isi_kandungan"
  | "senarai_singkatan"
  | "protokol"
  | "domain_pembuka"
  | "aktiviti"
  | "lembaran_murid"
  | "panduan_guru"
  | "rujukan"
  | "kulit_belakang";

export interface PosterPage {
  n: number; // halaman PDF 1..111
  type: PosterPageType;
  printed: string | null; // muka surat bercetak (i, ii, iii, 1..106)
  label: string;
  domain?: string;
  activity?: string;
  lampiran?: string;
}
