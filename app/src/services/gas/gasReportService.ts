import { NOTICE_LOAD_FAILED } from "../reportNotices";
import { BackendError, type ReportLoadResult, type ReportRecord, type ReportService, type SubmitResult } from "../types";
import { gasCall } from "./gasClient";

const NOTICE_SERVER = "Pelayan mengalami ralat semasa memuatkan rekod pelaksanaan. Sila cuba lagi sebentar lagi.";

export function createGasReportService(): ReportService {
  return {
    async load(): Promise<ReportLoadResult> {
      const now = () => new Date().toISOString();
      try {
        const d = await gasCall<{ records: ReportRecord[] }>("listPublicReports", {});
        if (!d || !Array.isArray(d.records)) throw new BackendError("BAD_RESPONSE", "Respons tidak sah.");
        return { records: d.records, source: "server", loadedAt: now() };
      } catch (e) {
        const code = e instanceof BackendError ? e.code : "SERVER_ERROR";
        // PENTING: kegagalan TIDAK pernah ditukar kepada senarai kosong ("Belum Ada Rekod"); source = "error".
        if (code === "NETWORK" || code === "TIMEOUT") return { records: [], source: "error", loadedAt: now(), notice: NOTICE_LOAD_FAILED };
        return { records: [], source: "error", loadedAt: now(), notice: NOTICE_SERVER };
      }
    },

    async history(activityId): Promise<ReportRecord[]> {
      const d = await gasCall<{ records: ReportRecord[] }>("listPublicReports", { activity_id: activityId });
      if (!d || !Array.isArray(d.records)) throw new BackendError("BAD_RESPONSE", "Respons tidak sah.");
      return d.records;
    },

    /** Hantar laporan. Guna report_id yang SAMA apabila mencuba semula; backend menjamin tiada pendua. */
    async submit(record): Promise<SubmitResult> {
      const d = await gasCall<SubmitResult>("submitPublicReport", { report: record });
      return d;
    },
    async update(record): Promise<ReportRecord> {
      const d = await gasCall<{ status: "updated"; record: ReportRecord }>("updatePublicReport", { report: record });
      return d.record;
    },

    async delete(reportId): Promise<void> {
      await gasCall<{ status: "deleted"; report_id: string }>("deletePublicReport", { report_id: reportId });
    },
  };
}
