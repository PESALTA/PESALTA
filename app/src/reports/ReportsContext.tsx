import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getReportService } from "../services/reportService";
import type { ReportLoadResult, ReportRecord, ReportService } from "../services/types";
import { currentYearMy, groupByActivity, recordsInYear } from "./helpers";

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

export function ReportsProvider({ children }: { children: ReactNode }) {
  const [service, setService] = useState<ReportService | null>(null);
  const [result, setResult] = useState<ReportLoadResult | null>(null);
  const [version, setVersion] = useState(0);
  const [currentYear, setCurrentYear] = useState(() => currentYearMy());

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
      setResult(r);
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
        setResult((r) => (r && r.source === "server" ? { ...r, records: [...r.records.filter((x) => x.activity_id !== activityId), ...fresh] } : r));
      } catch {
        /* kekalkan data sedia ada; senarai penuh ialah sumber utama */
      }
    },
    [service],
  );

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
      deleteReport: service?.delete?.bind(service),
      refreshActivity,
      testControls: service?.testControls,
      version,
      reload,
      changeScenario,
      allRecords: [...(result?.records ?? [])].sort((a, b) => b.implementation_date.localeCompare(a.implementation_date) || b.start_time.localeCompare(a.start_time) || b.created_at.localeCompare(a.created_at)),
    }),
    [result, grouped, yearGrouped, currentYear, service, version, reload, changeScenario, refreshActivity],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useReports(): ReportsValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useReports mesti dalam ReportsProvider");
  return v;
}
