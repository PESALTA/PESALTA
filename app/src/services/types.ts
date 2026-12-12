/**
 * Antara muka lapisan data/servis. UI bergantung hanya pada antara muka ini, supaya
 * Google Apps Script + Google Sheets (Fasa 4) boleh dipasang — atau diganti Supabase
 * pada masa hadapan — tanpa membina semula UI.
 */
export interface SchoolSession {
  schoolCode: string;
  schoolName: string;
  location: string;
  /** token sesi daripada backend (bukan kata laluan) */
  token: string;
  issuedAt: string; // ISO 8601
  /** ISO 8601; tamat tempoh token pelayan (jika diketahui) */
  expiresAt?: string;
}

export type LoginErrorCode = "INVALID_CREDENTIALS" | "OFFLINE" | "NOT_CONFIGURED" | "SERVER_ERROR" | "RATE_LIMITED";

export class LoginError extends Error {
  code: LoginErrorCode;
  constructor(code: LoginErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export interface AuthService {
  /** Log masuk dengan kod sekolah + kata laluan. Pengesahan MESTI di bahagian server. */
  login(schoolCode: string, password: string): Promise<SchoolSession>;
  /** Pulihkan sesi setempat (tanpa internet). */
  restore(): SchoolSession | null;
  logout(): void;
}

/** Storan sesi setempat. Sementara guna localStorage; Fasa 6 → IndexedDB. */
export interface SessionStore {
  load(): SchoolSession | null;
  save(s: SchoolSession): void;
  clear(): void;
}

// ---- Rekod laporan (Fasa 3: baca sahaja; borang penghantaran = Fasa 5) -------------------
/**
 * Rekod laporan seperti dipaparkan frontend (kontrak API v3, Fasa 2). Backend awam memulangkan 7 medan sahaja
 * (`ref, domain_id, activity_id, implementation_date, start_time, end_time, teacher_name`); `domain_name` dan
 * `activity_title` diisi daripada content.json, dan `seq` = kedudukan dalam susunan pelayan (terkini dahulu).
 * Frontend TIDAK memerlukan atau menerima `report_id` dalaman bagi rekod orang lain.
 */
export interface ReportRecord {
  /** rujukan awam (43 aksara base64url); digunakan untuk edit/padam bersama kunci edit */
  ref: string;
  domain_id: string; // "D1".."D9"
  domain_name: string;
  activity_id: string; // kod asal, cth. "D1-A01"
  activity_title: string;
  /** "YYYY-MM-DD" */
  implementation_date: string;
  /** "HH:mm" 24 jam */
  start_time: string;
  end_time: string;
  teacher_name: string;
  /** indeks susunan pelayan (0 = terkini); pemutus seri apabila tarikh & masa sama */
  seq: number;
}

/** Medan laporan yang diisi pengguna (hantar/edit). */
export interface ReportFields {
  domain_id: string;
  activity_id: string;
  implementation_date: string;
  start_time: string;
  end_time: string;
  teacher_name: string;
}

/** Draf laporan baharu: report_id (UUID v4) dan created_at dijana SEKALI di peranti dan dikekalkan semasa cuba semula. */
export interface NewReportDraft extends ReportFields {
  report_id: string;
  created_at: string;
}

/**
 * mock = data ujian (pembangunan sahaja); server = daripada backend; cache = salinan luar talian (Fasa 6);
 * unavailable = backend belum dikonfigurasi; error = backend dikonfigurasi tetapi gagal dihubungi/ditolak.
 */
export type ReportSource = "mock" | "cache" | "server" | "unavailable" | "error";

export interface ReportLoadResult {
  records: ReportRecord[];
  source: ReportSource;
  loadedAt: string; // ISO 8601
  /** mesej untuk pengguna jika sumber tidak sebenar/tidak tersedia */
  notice?: string;
}

/** Kawalan senario data ujian — hanya wujud pada servis mock. */
export interface ReportTestControls {
  scenarios: { id: string; label: string }[];
  current(): string;
  set(id: string): void;
}

export type SubmitStatus = "created" | "duplicate";
export interface SubmitResult {
  status: SubmitStatus;
  record: ReportRecord;
}

export interface ReportService {
  /** Muat semua rekod laporan sekolah (Google Apps Script `listReports`). */
  load(): Promise<ReportLoadResult>;
  /** Sejarah satu aktiviti (listPublicReports + activity_id), terkini dahulu. Melontar BackendError jika gagal. */
  history?(activityId: string): Promise<ReportRecord[]>;
  /** Hantar laporan baharu dengan kunci edit baharu (disimpan pada peranti SEBELUM dihantar). report_id sama = "duplicate". */
  submit?(draft: NewReportDraft): Promise<SubmitResult>;
  /** Edit laporan milik peranti ini (ref + kunci tersimpan). KEY_REQUIRED tanpa panggilan rangkaian jika kunci tiada. */
  update?(ref: string, fields: ReportFields): Promise<ReportRecord>;
  /** Padam lembut laporan milik peranti ini (ref + kunci tersimpan). */
  delete?(ref: string): Promise<void>;
  testControls?: ReportTestControls;
}

/** Ralat panggilan backend (rangkaian/ditolak/ralat pelayan). `network` = tiada respons sah daripada pelayan. */
export type BackendErrorCode =
  | "NETWORK" | "TIMEOUT" | "BAD_RESPONSE" | "NOT_CONFIGURED" | "BAD_REQUEST" | "UNAUTHENTICATED" | "INVALID_CREDENTIALS"
  | "RATE_LIMITED" | "VALIDATION" | "FORBIDDEN" | "CONFLICT" | "BUSY" | "NOT_FOUND" | "SERVER_ERROR"
  | "KEY_REQUIRED" | "LOCKED" | "DISABLED";
export class BackendError extends Error {
  code: BackendErrorCode;
  fields?: Record<string, string>;
  /** saat sebelum boleh cuba semula (RATE_LIMITED) */
  retryAfter?: number;
  constructor(code: BackendErrorCode, message: string, fields?: Record<string, string>, retryAfter?: number) {
    super(message);
    this.code = code;
    this.fields = fields;
    this.retryAfter = retryAfter;
  }
}
