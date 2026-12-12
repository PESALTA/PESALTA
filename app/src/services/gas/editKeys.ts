/**
 * Kunci edit laporan (kontrak API v3) — HANYA disimpan pada peranti yang menghantar laporan.
 *
 * - `edit_key`: 32 bait rawak (crypto.getRandomValues) → base64url tanpa pad, 43 aksara. Dijana sekali bagi setiap
 *   laporan baharu dan disimpan SEBELUM dihantar supaya percubaan semula menggunakan kunci yang sama.
 * - `ref`: rujukan awam = base64url(SHA-256("pesalta-ref-v1\0" + report_id huruf kecil)). Dikira setempat;
 *   senarai awam hanya memulangkan `ref` (tiada report_id). `ref` BUKAN kebenaran — kunci tetap diperlukan.
 * - Storan: localStorage "pesalta.kunci.v1". Kunci TIDAK pernah dilog, dipaparkan dalam mesej ralat atau dihantar
 *   kecuali dalam badan permintaan edit/padam/hantar ke backend sendiri. Eksport hanya atas tindakan pengguna.
 * - Import dua fasa (planImport → applyImport): kunci sedia ada TIDAK pernah diganti tanpa pilihan sengaja pengguna.
 * - Jika storan gagal ditulis, kunci kekal dalam memori tab (isPersisted() = false) dan UI memberi amaran untuk eksport.
 */
export const KEY_RE = /^[A-Za-z0-9_-]{43}$/;
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STORE_KEY = "pesalta.kunci.v1";
const REF_PREFIX = "pesalta-ref-v1\u0000";

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function newEditKey(): string {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return b64url(b);
}

/** Rujukan awam bagi report_id. Memerlukan WebCrypto (konteks selamat: https atau localhost). */
export async function computeRef(reportId: string): Promise<string> {
  if (typeof crypto === "undefined" || !crypto.subtle) throw new Error("WebCrypto tidak tersedia (perlukan https).");
  const data = new TextEncoder().encode(REF_PREFIX + reportId.toLowerCase());
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", data)));
}

export interface KeyEntry {
  ref: string;
  report_id: string;
  edit_key: string;
  /** ISO; masa kunci disimpan pada peranti ini */
  saved_at: string;
}

export interface KeyStorage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem?(k: string): void;
}

function defaultStorage(): KeyStorage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

function validEntry(e: unknown): e is KeyEntry {
  const x = e as KeyEntry;
  return !!x && typeof x.ref === "string" && KEY_RE.test(x.ref) && typeof x.report_id === "string" && UUID_RE.test(x.report_id) &&
    typeof x.edit_key === "string" && KEY_RE.test(x.edit_key);
}

/** Satu kunci daripada teks import (sudah disahkan; ref dikira semula). */
export interface ImportItem {
  ref: string;
  report_id: string;
  edit_key: string;
}
/**
 * Pelan import (C2) — TIADA perubahan storan sehingga applyImport dipanggil.
 *  add       = laporan belum mempunyai kunci pada peranti ini → akan ditambah
 *  same      = kunci yang sama sudah ada → dilangkau
 *  conflicts = laporan SUDAH mempunyai kunci LAIN → TIDAK diganti melainkan dipilih secara sengaja
 *  ambiguous = report_id sama muncul dengan kunci berbeza dalam teks yang sama → dilangkau (tidak boleh dipilih)
 *  invalid   = entri tidak sah (bukan UUID / bukan kunci 43 aksara base64url)
 */
export interface ImportPlan {
  add: ImportItem[];
  same: ImportItem[];
  conflicts: ImportItem[];
  ambiguous: number;
  invalid: number;
}
export interface ImportResult {
  added: number;
  replaced: number;
  /** sama + konflik yang tidak dipilih + konflik baharu semasa dilaksanakan + taksa */
  skipped: number;
  invalid: number;
  /** false = storan kekal gagal; kunci hanya dalam memori tab ini (C3) */
  persisted: boolean;
}

/** Storan kunci. Semua kaedah selamat jika storan tiada/rosak (kunci dianggap tiada; tiada pengecualian). */
export function createKeyStore(storage: KeyStorage | null = defaultStorage()) {
  const listeners = new Set<() => void>();
  let mem: Record<string, KeyEntry> | null = null; // salinan memori jika storan tidak boleh ditulis

  function read(): Record<string, KeyEntry> {
    if (mem) return mem;
    try {
      const raw = storage?.getItem(STORE_KEY);
      const obj = raw ? (JSON.parse(raw) as { v?: number; entries?: Record<string, unknown> }) : null;
      const out: Record<string, KeyEntry> = {};
      if (obj && obj.v === 1 && obj.entries && typeof obj.entries === "object") {
        for (const [ref, e] of Object.entries(obj.entries)) if (validEntry(e) && e.ref === ref) out[ref] = e;
      }
      return out;
    } catch {
      return {};
    }
  }
  /**
   * → false jika storan kekal tidak dapat ditulis (kuota penuh / disekat). Kunci TIDAK dibuang: ia kekal dalam memori tab ini
   * (isPersisted() = false) supaya pengguna boleh mengeksportnya; tulisan berjaya berikutnya menyimpan semua entri memori.
   */
  function write(entries: Record<string, KeyEntry>): boolean {
    try {
      if (!storage) throw new Error("tiada storan");
      storage.setItem(STORE_KEY, JSON.stringify({ v: 1, entries }));
      mem = null;
      return true;
    } catch {
      mem = entries;
      return false;
    } finally {
      listeners.forEach((f) => f());
    }
  }

  return {
    get(ref: string): KeyEntry | undefined {
      return read()[ref];
    },
    has(ref: string): boolean {
      return !!read()[ref];
    },
    byReportId(reportId: string): KeyEntry | undefined {
      const id = reportId.toLowerCase();
      return Object.values(read()).find((e) => e.report_id.toLowerCase() === id);
    },
    /** Simpan kunci BAHARU. Tidak pernah menimpa kunci lain bagi laporan yang sama (penggantian hanya melalui applyImport). */
    put(e: KeyEntry): boolean {
      if (!validEntry(e)) throw new Error("Entri kunci tidak sah.");
      const all = read();
      if (all[e.ref] && all[e.ref].edit_key !== e.edit_key) throw new Error("Laporan ini sudah mempunyai kunci lain pada peranti ini.");
      all[e.ref] = e;
      return write(all);
    },
    remove(ref: string): void {
      const all = read();
      if (!all[ref]) return;
      delete all[ref];
      write(all);
    },
    count(): number {
      return Object.keys(read()).length;
    },
    /** Teks eksport untuk dipindahkan ke peranti lain: hanya report_id + edit_key (ref dikira semula semasa import). */
    exportText(): string {
      const list = Object.values(read()).map((e) => ({ report_id: e.report_id, edit_key: e.edit_key }));
      return JSON.stringify({ pesalta_kunci: 1, kunci: list });
    },
    /**
     * Fasa 1 import (C2): baca & sahkan teks, bandingkan dengan storan. TIDAK mengubah apa-apa.
     * Terima eksport aplikasi / teks pentadbir ({pesalta_kunci, kunci:[…]}), tatasusunan, atau satu objek {report_id, edit_key}.
     */
    async planImport(text: string): Promise<ImportPlan> {
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error("Teks kunci tidak dapat dibaca. Tampal teks eksport atau teks daripada pentadbir sepenuhnya.");
      }
      const p = parsed as { kunci?: unknown };
      const items: unknown[] = Array.isArray(parsed) ? parsed : p && typeof p === "object" && Array.isArray(p.kunci) ? p.kunci : [parsed];
      const plan: ImportPlan = { add: [], same: [], conflicts: [], ambiguous: 0, invalid: 0 };
      const seen = new Map<string, ImportItem | null>(); // ref → item (null = taksa)
      for (const it of items) {
        const x = it as { report_id?: unknown; edit_key?: unknown };
        if (!x || typeof x.report_id !== "string" || !UUID_RE.test(x.report_id) || typeof x.edit_key !== "string" || !KEY_RE.test(x.edit_key)) {
          plan.invalid++;
          continue;
        }
        const ref = await computeRef(x.report_id);
        const item = { ref, report_id: x.report_id.toLowerCase(), edit_key: x.edit_key };
        if (!seen.has(ref)) seen.set(ref, item);
        else if (seen.get(ref) && seen.get(ref)!.edit_key !== item.edit_key) seen.set(ref, null); // kunci berbeza dalam teks sama
      }
      const all = read();
      for (const [, item] of seen) {
        if (!item) { plan.ambiguous++; continue; }
        const cur = all[item.ref];
        if (!cur) plan.add.push(item);
        else if (cur.edit_key === item.edit_key) plan.same.push(item);
        else plan.conflicts.push(item);
      }
      return plan;
    },
    /**
     * Fasa 2 import: tambah kunci baharu; ganti kunci sedia ada HANYA bagi ref dalam `replaceRefs` (pilihan sengaja pengguna;
     * lalai = tiada). Storan dibaca semula: laporan yang mendapat kunci lain sejak pelan dibuat juga TIDAK diganti.
     */
    applyImport(plan: ImportPlan, replaceRefs: ReadonlySet<string> = new Set()): ImportResult {
      const all = read();
      const now = new Date().toISOString();
      const res: ImportResult = { added: 0, replaced: 0, skipped: plan.same.length + plan.ambiguous, invalid: plan.invalid, persisted: true };
      for (const it of plan.add) {
        const cur = all[it.ref];
        if (!cur) { all[it.ref] = { ...it, saved_at: now }; res.added++; }
        else if (cur.edit_key === it.edit_key) res.skipped++;
        else res.skipped++; // berubah sejak pelan: jangan ganti tanpa pengesahan baharu
      }
      for (const it of plan.conflicts) {
        if (replaceRefs.has(it.ref) && all[it.ref]) { all[it.ref] = { ...it, saved_at: now }; res.replaced++; }
        else res.skipped++;
      }
      if (res.added || res.replaced) res.persisted = write(all);
      else res.persisted = mem === null;
      return res;
    },
    /** true jika semua kunci tersimpan dalam storan kekal pelayar; false = sebahagian/semua hanya dalam memori tab ini (C3). */
    isPersisted(): boolean {
      return mem === null;
    },
    /** Uji sama ada storan kekal boleh ditulis (tanpa mengubah kunci). */
    probe(): boolean {
      try {
        if (!storage) return false;
        storage.setItem(STORE_KEY + ".uji", "1");
        storage.removeItem?.(STORE_KEY + ".uji");
        return true;
      } catch {
        return false;
      }
    },
    subscribe(f: () => void): () => void {
      listeners.add(f);
      return () => listeners.delete(f);
    },
  };
}

export type KeyStore = ReturnType<typeof createKeyStore>;

let shared: KeyStore | null = null;
/** Storan kunci tunggal aplikasi (localStorage). */
export function keyStore(): KeyStore {
  if (!shared) shared = createKeyStore();
  return shared;
}
