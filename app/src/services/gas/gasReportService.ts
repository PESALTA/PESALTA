import { NOTICE_LOAD_FAILED } from "../reportNotices";
import { toRecord, toRecords } from "../normalize";
import { BackendError, type ReportLoadResult, type ReportRecord, type ReportService, type SubmitResult } from "../types";
import { gasCall } from "./gasClient";
import { computeRef, keyStore, newEditKey, type KeyStore } from "./editKeys";

const NOTICE_SERVER = "Pelayan mengalami ralat semasa memuatkan rekod pelaksanaan. Sila cuba lagi sebentar lagi.";
/** Ralat yang membuktikan laporan TIDAK dicipta dengan kunci ini → kunci tersimpan boleh dibuang. Lain-lain (rangkaian, BUSY,
 * SERVER_ERROR …) mungkin sudah dicipta di pelayan, jadi kunci DIKEKALKAN untuk cuba semula. */
const SUBMIT_DEFINITE_FAIL = new Set(["VALIDATION", "CONFLICT", "FORBIDDEN", "KEY_REQUIRED", "BAD_REQUEST", "DISABLED"]);

function noKey(): BackendError {
  return new BackendError("KEY_REQUIRED", "Kunci edit laporan ini tiada pada peranti ini.");
}

export function createGasReportService(keys: KeyStore = keyStore()): ReportService {
  return {
    async load(): Promise<ReportLoadResult> {
      const now = () => new Date().toISOString();
      try {
        const d = await gasCall<{ records: unknown }>("listPublicReports", {});
        if (!d) throw new BackendError("BAD_RESPONSE", "Respons tidak sah.");
        return { records: toRecords(d.records), source: "server", loadedAt: now() };
      } catch (e) {
        const code = e instanceof BackendError ? e.code : "SERVER_ERROR";
        // PENTING: kegagalan TIDAK pernah ditukar kepada senarai kosong ("Belum Ada Rekod"); source = "error".
        if (code === "NETWORK" || code === "TIMEOUT") return { records: [], source: "error", loadedAt: now(), notice: NOTICE_LOAD_FAILED };
        return { records: [], source: "error", loadedAt: now(), notice: NOTICE_SERVER };
      }
    },

    async history(activityId): Promise<ReportRecord[]> {
      const d = await gasCall<{ records: unknown }>("listPublicReports", { activity_id: activityId });
      if (!d) throw new BackendError("BAD_RESPONSE", "Respons tidak sah.");
      return toRecords(d.records);
    },

    /** Hantar laporan. Guna report_id yang SAMA apabila mencuba semula: kunci yang sama dipakai semula daripada storan. */
    async submit(draft): Promise<SubmitResult> {
      const ref = await computeRef(draft.report_id);
      let entry = keys.get(ref);
      if (!entry) {
        entry = { ref, report_id: draft.report_id.toLowerCase(), edit_key: newEditKey(), saved_at: new Date().toISOString() };
        keys.put(entry); // disimpan SEBELUM dihantar
      }
      const report = {
        report_id: draft.report_id, domain_id: draft.domain_id, activity_id: draft.activity_id, implementation_date: draft.implementation_date,
        start_time: draft.start_time, end_time: draft.end_time, teacher_name: draft.teacher_name, created_at: draft.created_at,
      };
      try {
        const d = await gasCall<{ status: SubmitResult["status"]; record: unknown }>("submitPublicReport", { report, edit_key: entry.edit_key });
        const record = toRecord(d?.record, 0);
        if (record.ref !== ref) throw new BackendError("BAD_RESPONSE", "Rujukan laporan daripada pelayan tidak sepadan.");
        if (d.status !== "created" && d.status !== "duplicate") throw new BackendError("BAD_RESPONSE", "Respons tidak sah.");
        return { status: d.status, record };
      } catch (e) {
        if (e instanceof BackendError && SUBMIT_DEFINITE_FAIL.has(e.code)) keys.remove(ref);
        throw e;
      }
    },

    async update(ref, fields): Promise<ReportRecord> {
      const entry = keys.get(ref);
      if (!entry) throw noKey();
      const report = {
        domain_id: fields.domain_id, activity_id: fields.activity_id, implementation_date: fields.implementation_date,
        start_time: fields.start_time, end_time: fields.end_time, teacher_name: fields.teacher_name,
      };
      const d = await gasCall<{ status: "updated"; record: unknown }>("updatePublicReport", { ref, report, edit_key: entry.edit_key });
      const record = toRecord(d?.record, 0);
      if (record.ref !== ref) throw new BackendError("BAD_RESPONSE", "Rujukan laporan daripada pelayan tidak sepadan.");
      return record;
    },

    async delete(ref): Promise<void> {
      const entry = keys.get(ref);
      if (!entry) throw noKey();
      try {
        await gasCall<{ status: "deleted"; ref: string }>("deletePublicReport", { ref, edit_key: entry.edit_key });
      } catch (e) {
        // Laporan sudah tiada di pelayan: kunci tidak berguna lagi.
        if (e instanceof BackendError && e.code === "NOT_FOUND") keys.remove(ref);
        throw e;
      }
      keys.remove(ref);
    },
  };
}
