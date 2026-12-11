import raw from "./mock-reports.json";
import { NOTICE_LOAD_FAILED, NOTICE_NOT_CONNECTED } from "../reportNotices";
import type { ReportLoadResult, ReportRecord, ReportService } from "../types";

/**
 * SERVIS DATA UJIAN. Rekod di sini BUKAN laporan sebenar sekolah (source = "mock").
 * Hanya dipasang oleh reportService.ts dalam mod pembangunan atau VITE_MOCK_REPORTS="true".
 */
const scenarios = (raw as { scenarios: Record<string, ReportRecord[]> }).scenarios;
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

export const mockReportService: ReportService = {
  async load(): Promise<ReportLoadResult> {
    if (current === "belum_disambung") return { records: [], source: "unavailable", loadedAt: new Date().toISOString(), notice: NOTICE_NOT_CONNECTED };
    if (current === "ralat") return { records: [], source: "error", loadedAt: new Date().toISOString(), notice: NOTICE_LOAD_FAILED };
    return {
      // salinan supaya pemanggil tidak boleh mengubah data sumber
      records: (scenarios[current] ?? []).map((r) => ({ ...r })),
      source: "mock",
      loadedAt: new Date().toISOString(),
      notice: "DATA UJIAN — rekod yang dipaparkan ialah contoh untuk ujian, bukan laporan sebenar sekolah.",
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
