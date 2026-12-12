import { BackendError, type BackendErrorCode } from "../types";

/**
 * Klien HTTP untuk web app Google Apps Script. SATU-SATUNYA tempat frontend bercakap dengan backend.
 *
 * Protokol: POST badan JSON dengan `Content-Type: text/plain;charset=utf-8` (permintaan "ringkas" — tiada preflight CORS;
 * Apps Script tidak menyokong OPTIONS). Respons JSON: {ok:true,data} | {ok:false,error:{code,message,fields?}}.
 * Laluan Open Access tidak menghantar token atau kata laluan. Data sekolah ditentukan backend.
 */
export const GAS_URL: string = (import.meta.env.VITE_GAS_URL ?? "").trim();

/** URL mesti https (atau http://localhost untuk ujian setempat). */
export function isGasConfigured(): boolean {
  if (!GAS_URL) return false;
  try {
    const u = new URL(GAS_URL);
    return u.protocol === "https:" || (u.protocol === "http:" && (u.hostname === "localhost" || u.hostname === "127.0.0.1"));
  } catch {
    return false;
  }
}

const KNOWN: ReadonlySet<string> = new Set<BackendErrorCode>([
  "BAD_REQUEST", "UNAUTHENTICATED", "INVALID_CREDENTIALS", "RATE_LIMITED", "VALIDATION", "FORBIDDEN", "CONFLICT", "BUSY", "NOT_FOUND", "SERVER_ERROR", "NOT_CONFIGURED",
  "KEY_REQUIRED", "LOCKED", "DISABLED",
]);

export interface CallOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
}

export async function gasCall<T>(action: string, body: Record<string, unknown>, opts: CallOptions = {}): Promise<T> {
  if (!isGasConfigured()) throw new BackendError("NOT_CONFIGURED", "Sambungan pelayan belum dikonfigurasi.");
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort("timeout"), opts.timeoutMs ?? 20000);
  opts.signal?.addEventListener("abort", () => ctrl.abort("aborted"), { once: true });
  let res: Response;
  try {
    res = await fetch(GAS_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, ...body }),
      redirect: "follow",
      credentials: "omit",
      cache: "no-store",
      signal: ctrl.signal,
    });
  } catch (e) {
    if (ctrl.signal.aborted && ctrl.signal.reason === "timeout") throw new BackendError("TIMEOUT", "Pelayan tidak membalas pada masanya.");
    throw new BackendError("NETWORK", "Tiada sambungan ke pelayan.");
  } finally {
    clearTimeout(timeout);
  }
  let json: unknown;
  try {
    json = await res.json();
  } catch {
    // cth. halaman HTML ralat Google, 5xx tanpa JSON
    throw new BackendError("BAD_RESPONSE", "Respons pelayan tidak dapat difahami.");
  }
  const r = json as { ok?: boolean; data?: T; error?: { code?: string; message?: string; fields?: Record<string, string>; retry_after?: unknown } };
  if (r && r.ok === true) return r.data as T;
  if (r && r.ok === false && r.error && typeof r.error.code === "string") {
    const code = (KNOWN.has(r.error.code) ? r.error.code : "SERVER_ERROR") as BackendErrorCode;
    const ra = typeof r.error.retry_after === "number" && r.error.retry_after > 0 ? Math.min(3600, Math.ceil(r.error.retry_after)) : undefined;
    throw new BackendError(code, String(r.error.message ?? "Ralat pelayan."), r.error.fields, ra);
  }
  throw new BackendError("BAD_RESPONSE", "Respons pelayan tidak dapat difahami.");
}

/** UUID v4 untuk report_id. Dijana SEKALI semasa laporan dicipta dan dikekalkan semasa hantar semula. */
export function newReportId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
