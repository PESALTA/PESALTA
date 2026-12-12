import { findActivity, findDomain } from "../data/content";
import { BackendError, type ReportRecord } from "./types";
import { KEY_RE } from "./gas/editKeys";

/** Rekod awam v3 daripada backend (7 medan). Medan lain diabaikan. */
export interface PublicRecord {
  ref: string;
  domain_id: string;
  activity_id: string;
  implementation_date: string;
  start_time: string;
  end_time: string;
  teacher_name: string;
}

const STR = ["ref", "domain_id", "activity_id", "implementation_date", "start_time", "end_time", "teacher_name"] as const;

/** Sahkan + perkaya satu rekod awam. Tajuk domain/aktiviti diambil daripada content.json (sumber yang sama dengan backend KATALOG). */
export function toRecord(x: unknown, seq: number): ReportRecord {
  const p = x as Record<string, unknown>;
  if (!p || typeof p !== "object" || STR.some((k) => typeof p[k] !== "string") || !KEY_RE.test(p.ref as string)) {
    throw new BackendError("BAD_RESPONSE", "Respons pelayan tidak sah (rekod laporan).");
  }
  const r = p as unknown as PublicRecord;
  return {
    ref: r.ref,
    domain_id: r.domain_id,
    domain_name: findDomain(r.domain_id)?.name ?? r.domain_id,
    activity_id: r.activity_id,
    activity_title: findActivity(r.activity_id)?.title ?? r.activity_id,
    implementation_date: r.implementation_date,
    start_time: r.start_time,
    end_time: r.end_time,
    teacher_name: r.teacher_name,
    seq,
  };
}

export function toRecords(list: unknown): ReportRecord[] {
  if (!Array.isArray(list)) throw new BackendError("BAD_RESPONSE", "Respons tidak sah.");
  return list.map((x, i) => toRecord(x, i));
}
