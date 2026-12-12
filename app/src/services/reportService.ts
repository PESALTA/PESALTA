import { createGasReportService } from "./gas/gasReportService";
import { isGasConfigured } from "./gas/gasClient";
import { NOTICE_NOT_CONNECTED } from "./reportNotices";
import type { ReportLoadResult, ReportService } from "./types";

/**
 * Kilang servis rekod laporan. Google Apps Script Open Access ialah sumber sebenar apabila VITE_GAS_URL tersedia.
 * Data mock HANYA untuk pelayan pembangunan Vite (`npm run dev`) tanpa backend; ia dimuat secara dinamik dan
 * dihapuskan sepenuhnya daripada binaan produksi. Tiada fallback ke mock apabila backend gagal: paparan ralat sahaja.
 */
const unavailable: ReportService = {
  async load(): Promise<ReportLoadResult> {
    return {
      records: [],
      source: "unavailable",
      loadedAt: new Date().toISOString(),
      notice: NOTICE_NOT_CONNECTED,
    };
  },
};

let cached: Promise<ReportService> | null = null;
export function getReportService(): Promise<ReportService> {
  if (!cached) {
    // Syarat ditulis sebaris supaya pembundel dapat menghapuskan import mock daripada binaan produksi.
    // Backend sebenar (VITE_GAS_URL) sentiasa diutamakan; mock hanya dalam mod pembangunan tanpa backend.
    cached = isGasConfigured()
      ? Promise.resolve(createGasReportService())
      : import.meta.env.DEV
        ? import("./mock/mockReportService").then((m) => m.mockReportService)
        : Promise.resolve(unavailable);
  }
  return cached;
}
