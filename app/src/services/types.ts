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
 * Kontrak data rekod laporan (diluluskan pemilik projek 5 Nov 2026). Nama medan sama dengan lajur helaian
 * `LaporanAktiviti` dan JSON backend. Laporan lama TIDAK pernah ditindih/dipadam.
 */
export interface ReportRecord {
  /** UUID unik, dijana SEKALI di peranti semasa rekod dicipta; kekal sama apabila disegerakkan (kunci idempotensi) */
  report_id: string;
  /** ditetapkan backend daripada konfigurasi sekolah; tidak dipercayai daripada klien */
  school_code: string;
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
  /** ISO 8601 dengan +08:00; ditetapkan sekali semasa dicipta dan tidak berubah apabila disegerakkan */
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
  /** Hantar laporan baharu tanpa token; `school_code` ditentukan daripada konfigurasi backend. Hantaran semula report_id yang sama = "duplicate". */
  /** Sejarah satu aktiviti (backend: listReports + activity_id), terkini dahulu. Melontar BackendError jika gagal. */
  history?(activityId: string): Promise<ReportRecord[]>;
  submit?(record: Omit<ReportRecord, "school_code" | "domain_name" | "activity_title">): Promise<SubmitResult>;
  update?(record: ReportRecord): Promise<ReportRecord>;
  delete?(reportId: string): Promise<void>;
  testControls?: ReportTestControls;
}

/** Ralat panggilan backend (rangkaian/ditolak/ralat pelayan). `network` = tiada respons sah daripada pelayan. */
export type BackendErrorCode =
  | "NETWORK" | "TIMEOUT" | "BAD_RESPONSE" | "NOT_CONFIGURED" | "BAD_REQUEST" | "UNAUTHENTICATED" | "INVALID_CREDENTIALS"
  | "RATE_LIMITED" | "VALIDATION" | "FORBIDDEN" | "CONFLICT" | "BUSY" | "NOT_FOUND" | "SERVER_ERROR";
export class BackendError extends Error {
  code: BackendErrorCode;
  fields?: Record<string, string>;
  constructor(code: BackendErrorCode, message: string, fields?: Record<string, string>) {
    super(message);
    this.code = code;
    this.fields = fields;
  }
}
