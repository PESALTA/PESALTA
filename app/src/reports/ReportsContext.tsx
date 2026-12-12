import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getReportService } from "../services/reportService";
import type { ReportLoadResult, ReportRecord, ReportService } from "../services/types";
import { compareNewestFirst, currentYearMy, groupByActivity, recordsInYear } from "./helpers";

interface ReportsValue {
  status: "loading" | "ready";
  source: ReportLoadResult["source"] | null;
  /** true hanya jika rekod sebenar (atau ujian) telah dimuat. Jika false, JANGAN paparkan sebarang status pelaksanaan. */
  statusKnown: boolean;
  notice?: string;
  /** rekod bagi aktiviti (SEMUA tahun = sejarah penuh), terkini dahulu (tatasusunan kosong jika tiada) */
  recordsOf(activityId: string): ReportRecord[];
  /** rekod bagi aktiviti pada TAHUN SEMASA sahaja (penentu status pelaksanaan), terkini dahulu */
  yearRecordsOf(activityId: string): ReportRecord[];
  /** tahun semasa (Asia/Kuala_Lumpur); dikemas kini automatik apabila tahun bertukar */
  currentYear: number;
  /** rekod terkini bagi aktiviti, atau undefined */
  latestOf(activityId: string): ReportRecord | undefined;
  /** true jika aktiviti ada sekurang-kurangnya satu rekod (hanya bermakna jika statusKnown) */
  hasRecord(activityId: string): boolean;
  submit?: ReportService["submit"];
  update?: ReportService["update"];
  deleteReport?: ReportService["delete"];
  /** Muat semula sejarah SATU aktiviti daripada backend (penapis activity_id). Senyap jika gagal; data sedia ada kekal. */
  refreshActivity(activityId: string): Promise<void>;
  testControls?: ReportService["testControls"];
  /** kunci yang bertukar apabila senario ujian berubah */
  version: number;
  reload(): void;
  changeScenario(id: string): void;
  allRecords: ReportRecord[];
}

const Ctx = createContext<ReportsValue | null>(null);
const NONE: ReportRecord[] = [];
/**
 * M3-D (O1): tempoh rekod yang baru dipadam DALAM TAB INI disembunyikan daripada senarai yang dimuat semula. Cache senarai
 * pelayan boleh lapuk sehingga LIST_CACHE_SEC (30 s) jika invalidasi CacheService lewat; 60 s memberi margin. Hanya senarai
 * ref dalam memori (tiada storan, tiada cache respons); padam yang berjaya sudah disahkan oleh pelayan.
 */
export const DELETE_HIDE_MS = 60_000;
/** Buang rekod yang ref-nya masih dalam tempoh sembunyi; entri tamat tempoh dibuang daripada peta. */
export function withoutRecentlyDeleted(records: ReportRecord[], hidden: Map<string, number>, now = Date.now()): ReportRecord[] {
  for (const [ref, until] of hidden) if (until <= now) hidden.delete(ref);
  return hidden.size ? records.filter((x) => !hidden.has(x.ref)) : records;
}

export function ReportsProvider({ children }: { children: ReactNode }) {
  const [service, setService] = useState<ReportService | null>(null);
  const [result, setResult] = useState<ReportLoadResult | null>(null);
  const [version, setVersion] = useState(0);
  const [currentYear, setCurrentYear] = useState(() => currentYearMy());
  const recentlyDeleted = useRef(new Map<string, number>());

  // Tahun semasa disemak semula setiap minit dan apabila tab kembali aktif, supaya status ditetapkan semula
  // secara automatik pada 1 Januari tanpa muat semula halaman. setState dengan nilai sama tidak memaparkan semula.
  useEffect(() => {
    const check = () => setCurrentYear(currentYearMy());
    const timer = window.setInterval(check, 60_000);
    const onVisible = () => { if (document.visibilityState === "visible") check(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", check);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    getReportService().then((s) => alive && setService(s));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!service) return;
    let alive = true;
    service.load().then((r) => {
      if (!alive) return;
      setResult({ ...r, records: withoutRecentlyDeleted(r.records, recentlyDeleted.current) });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [service, version]);

  const refreshActivity = useCallback(
    async (activityId: string) => {
      if (!service?.history) return;
      try {
        const fresh = await service.history(activityId);
        // seq daripada senarai penuh dikekalkan bagi ref yang sama; rekod baharu diletakkan di hadapan (lebih baharu)
        setResult((r) => {
          if (!r || r.source !== "server") return r;
          const prev = new Map(r.records.map((x) => [x.ref, x.seq]));
          const merged = withoutRecentlyDeleted(fresh, recentlyDeleted.current).map((x, i) => ({ ...x, seq: prev.get(x.ref) ?? -fresh.length + i }));
          return { ...r, records: [...r.records.filter((x) => x.activity_id !== activityId), ...merged] };
        });
      } catch {
        /* kekalkan data sedia ada; senarai penuh ialah sumber utama */
      }
    },
    [service],
  );

  /** Padam di pelayan; selepas BERJAYA, rekod dibuang serta-merta daripada senarai tempatan dan disembunyikan DELETE_HIDE_MS. */
  const deleteReport = useMemo<ReportService["delete"] | undefined>(() => {
    const del = service?.delete?.bind(service);
    if (!del) return undefined;
    return async (ref: string) => {
      await del(ref);
      recentlyDeleted.current.set(ref, Date.now() + DELETE_HIDE_MS);
      setResult((r) => (r ? { ...r, records: r.records.filter((x) => x.ref !== ref) } : r));
    };
  }, [service]);

  const grouped = useMemo(() => groupByActivity(result?.records ?? []), [result]);
  const yearGrouped = useMemo(() => groupByActivity(recordsInYear(result?.records ?? [], currentYear)), [result, currentYear]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const changeScenario = useCallback(
    (id: string) => {
      service?.testControls?.set(id);
      setVersion((v) => v + 1);
    },
    [service],
  );

  const value = useMemo<ReportsValue>(
    () => ({
      status: result ? "ready" : "loading",
      source: result?.source ?? null,
      statusKnown: result?.source === "mock" || result?.source === "server" || result?.source === "cache",
      notice: result?.notice,
      recordsOf: (id) => grouped.get(id) ?? NONE,
      yearRecordsOf: (id) => yearGrouped.get(id) ?? NONE,
      currentYear,
      latestOf: (id) => grouped.get(id)?.[0],
      hasRecord: (id) => (grouped.get(id)?.length ?? 0) > 0,
      submit: service?.submit?.bind(service),
      update: service?.update?.bind(service),
      deleteReport,
      refreshActivity,
      testControls: service?.testControls,
      version,
      reload,
      changeScenario,
      allRecords: [...(result?.records ?? [])].sort(compareNewestFirst),
    }),
    [result, grouped, yearGrouped, currentYear, service, version, reload, changeScenario, refreshActivity, deleteReport],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useReports(): ReportsValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useReports mesti dalam ReportsProvider");
  return v;
}
