import type { ReportRecord } from "../services/types";

/** Susunan terkini dahulu: tarikh pelaksanaan, masa mula (menurun), kemudian susunan pelayan (seq; pelayan mengisih ikut created_at). */
export function compareNewestFirst(a: ReportRecord, b: ReportRecord): number {
  return (
    b.implementation_date.localeCompare(a.implementation_date) ||
    b.start_time.localeCompare(a.start_time) ||
    a.seq - b.seq ||
    a.ref.localeCompare(b.ref)
  );
}

export function groupByActivity(records: ReportRecord[]): Map<string, ReportRecord[]> {
  const m = new Map<string, ReportRecord[]>();
  for (const r of records) {
    const list = m.get(r.activity_id);
    if (list) list.push(r);
    else m.set(r.activity_id, [r]);
  }
  for (const list of m.values()) list.sort(compareNewestFirst);
  return m;
}

// ---- Tahun pelaksanaan --------------------------------------------------------------------
// Tahun laporan = tahun pada implementation_date ("YYYY-MM-DD", tarikh tempatan Malaysia), BUKAN created_at.
// Tahun semasa dikira mengikut Asia/Kuala_Lumpur (UTC+8 tetap, tiada waktu jimat siang).
const MY_OFFSET_MS = 8 * 60 * 60 * 1000;

/** Tahun semasa di Malaysia bagi masa `nowMs` (lalai: sekarang). */
export function currentYearMy(nowMs: number = Date.now()): number {
  return new Date(nowMs + MY_OFFSET_MS).getUTCFullYear();
}

/** Tahun daripada "YYYY-MM-DD"; NaN jika format tidak sah. */
export function yearOf(isoDate: string): number {
  const m = /^(\d{4})-\d{2}-\d{2}$/.exec(isoDate);
  return m ? Number(m[1]) : Number.NaN;
}

export function recordsInYear<T extends { implementation_date: string }>(records: T[], year: number): T[] {
  return records.filter((r) => yearOf(r.implementation_date) === year);
}

/** Senarai tahun untuk pilihan: tahun semasa + setiap tahun yang mempunyai rekod (+ tahun tambahan), terkini dahulu. */
export function yearOptions(records: { implementation_date: string }[], currentYear: number, ...extra: number[]): number[] {
  const set = new Set<number>([currentYear, ...extra]);
  for (const r of records) {
    const y = yearOf(r.implementation_date);
    if (!Number.isNaN(y)) set.add(y);
  }
  return [...set].sort((a, b) => b - a);
}

const BULAN = ["Januari", "Februari", "Mac", "April", "Mei", "Jun", "Julai", "Ogos", "September", "Oktober", "November", "Disember"];
const HARI = ["Ahad", "Isnin", "Selasa", "Rabu", "Khamis", "Jumaat", "Sabtu"];

/** "2026-10-05" -> "5 Oktober 2026" (tanpa Intl; tidak bergantung pada tempatan pelayar/zon waktu). */
export function formatDate(iso: string, withWeekday = false): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const s = `${d} ${BULAN[mo - 1] ?? m[2]} ${y}`;
  return withWeekday ? `${HARI[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()]}, ${s}` : s;
}

/** Nama guru selepas pangkas; null jika kosong atau hanya ruang kosong. */
export function cleanTeacherName(raw: string): string | null {
  const t = raw.trim();
  return t ? t : null;
}
