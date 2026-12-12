import raw from "./mock-reports.json";
import { NOTICE_LOAD_FAILED, NOTICE_NOT_CONNECTED } from "../reportNotices";
import type { ReportLoadResult, ReportService } from "../types";
import { toRecord } from "../normalize";
import { computeRef } from "../gas/editKeys";

/** Bentuk fail mock (medan lama dengan report_id); ditukar kepada rekod awam v3 (ref) semasa dimuat. */
interface MockRow {
  report_id: string;
  domain_id: string;
  activity_id: string;
  implementation_date: string;
  start_time: string;
  end_time: string;
  teacher_name: string;
  created_at: string;
}
async function toPublic(rows: MockRow[]) {
  // susunan pelayan: terkini dahulu (tarikh, masa mula, created_at) — sama seperti sortRecords_ backend
  const sorted = [...rows].sort((a, b) => b.implementation_date.localeCompare(a.implementation_date) || b.start_time.localeCompare(a.start_time) || b.created_at.localeCompare(a.created_at) || b.report_id.localeCompare(a.report_id));
  return Promise.all(sorted.map(async (r, i) => toRecord({ ...r, ref: await computeRef(r.report_id) }, i)));
}

/**
 * SERVIS DATA UJIAN. Rekod di sini BUKAN laporan sebenar sekolah (source = "mock").
 * Hanya dipasang oleh reportService.ts dalam mod pembangunan (`npm run dev`) tanpa backend; tidak wujud dalam binaan produksi.
 * Tiada label ujian dipaparkan dalam antara muka. Senario dipilih melalui localStorage "pesalta.ujian.senario"
 * (contoh | satu | kosong | rentas_tahun | belum_disambung | ralat), kemudian muat semula halaman.
 */
const scenarios = (raw as unknown as { scenarios: Record<string, MockRow[]> }).scenarios;
const LABELS: Record<string, string> = {
  contoh: "Contoh (banyak rekod, semua domain)",
  satu: "Satu rekod sahaja (D1-A01)",
  kosong: "Tiada rekod",
  rentas_tahun: "Rentas tahun (2025 & 2026, termasuk 31 Dis / 1 Jan)",
};
/** Senario keadaan sistem (bukan data): menguji paparan apabila backend belum disambung / gagal. */
const SYSTEM_SCENARIOS = ["belum_disambung", "ralat"] as const;
LABELS.belum_disambung = "Backend belum disambung (status disembunyikan)";
LABELS.ralat = "Sambungan gagal (mesej ralat)";
const KEY = "pesalta.ujian.senario";

function readKey(): string {
  try {
    const v = localStorage.getItem(KEY);
    if (v && (v in scenarios || (SYSTEM_SCENARIOS as readonly string[]).includes(v))) return v;
  } catch {
    /* storan tidak tersedia */
  }
  return "contoh";
}
let current = readKey();
console.info(`[PESALTA] Mod pembangunan: data mock (senario "${current}"), bukan laporan sebenar.`);

export const mockReportService: ReportService = {
  async load(): Promise<ReportLoadResult> {
    if (current === "belum_disambung") return { records: [], source: "unavailable", loadedAt: new Date().toISOString(), notice: NOTICE_NOT_CONNECTED };
    if (current === "ralat") return { records: [], source: "error", loadedAt: new Date().toISOString(), notice: NOTICE_LOAD_FAILED };
    return {
      records: await toPublic(scenarios[current] ?? []),
      source: "mock",
      loadedAt: new Date().toISOString(),
    };
  },
  testControls: {
    scenarios: [...Object.keys(scenarios), ...SYSTEM_SCENARIOS].map((id) => ({ id, label: LABELS[id] ?? id })),
    current: () => current,
    set(id) {
      if (!(id in scenarios) && !(SYSTEM_SCENARIOS as readonly string[]).includes(id)) return;
      current = id;
      try {
        localStorage.setItem(KEY, id);
      } catch {
        /* abaikan */
      }
    },
  },
};
