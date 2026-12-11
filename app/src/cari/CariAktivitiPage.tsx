import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { domains, findActivity } from "../data/content";
import type { Activity } from "../data/types";
import { navigate } from "../nav/route";
import { formatDate } from "../reports/helpers";
import { useReports } from "../reports/ReportsContext";
import { IconSearch } from "../ui/icons";
import { ActivityDetail } from "./ActivityDetail";
import { domainStyle } from "./domainStyle";
import { ReminderDialog } from "./ReminderDialog";
import { search } from "./searchIndex";

type StatusFilter = "semua" | "ada" | "tiada";
const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "semua", label: "Semua Status" },
  { value: "ada", label: "Telah Dilaksanakan" },
  { value: "tiada", label: "Belum Dilaksanakan" },
];

/** Keadaan penapis disimpan di peringkat modul supaya kekal apabila guru kembali dari paparan aktiviti. */
const saved = { q: "", domain: "", status: "semua" as StatusFilter };

export default function CariAktivitiPage({ activityId }: { activityId?: string }) {
  const reports = useReports();
  const [q, setQ] = useState(saved.q);
  const [domain, setDomain] = useState(saved.domain);
  const [status, setStatus] = useState<StatusFilter>(saved.status);
  const dq = useDeferredValue(q);
  // aktiviti yang peringatannya sudah diakui (guru menekan "Lihat Aktiviti") — dikosongkan apabila kembali ke senarai
  const ackRef = useRef<Set<string>>(new Set());
  const listScroll = useRef(0);

  useEffect(() => {
    saved.q = q;
    saved.domain = domain;
    saved.status = status;
  }, [q, domain, status]);

  useEffect(() => {
    if (!activityId) ackRef.current.clear();
  }, [activityId]);

  // pulihkan kedudukan tatalan senarai apabila kembali; atas apabila masuk paparan aktiviti
  useEffect(() => {
    if (activityId) {
      window.scrollTo({ top: 0, behavior: "instant" });
    } else if (listScroll.current > 0) {
      window.scrollTo({ top: listScroll.current, behavior: "instant" });
    }
  }, [activityId]);

  const results = useMemo(() => {
    const hits = search(dq);
    return hits
      .filter((h) => !domain || h.activity.domainId === domain)
      .filter((h) => {
        if (status === "semua" || !reports.statusKnown) return true;
        // status pelaksanaan = ada laporan pada TAHUN SEMASA sahaja (laporan tahun lepas tidak dikira)
        const has = reports.yearRecordsOf(h.activity.id).length > 0;
        return status === "ada" ? has : !has;
      })
      .map((h) => h.activity);
    // yearRecordsOf bertukar apabila rekod ATAU tahun semasa berubah => senarai dikira semula
  }, [dq, domain, status, reports.yearRecordsOf, reports.statusKnown]);

  const open = useCallback((id: string) => {
    listScroll.current = window.scrollY;
    navigate(`#/cari/${id}`);
  }, []);
  const reset = () => {
    setQ("");
    setDomain("");
    setStatus("semua");
  };

  const activity = activityId ? findActivity(activityId) : undefined;
  const records = activity ? reports.recordsOf(activity.id) : [];
  const yearRecords = activity ? reports.yearRecordsOf(activity.id) : [];
  const acked = activity ? ackRef.current.has(activity.id) : false;
  // peringatan hanya jika aktiviti telah dilaksanakan pada tahun semasa
  const showDialog = !!activity && reports.status === "ready" && reports.statusKnown && yearRecords.length > 0 && !acked;
  const showDetail = !!activity && reports.status === "ready" && !showDialog;
  const [, force] = useState(0);

  const onContinue = useCallback(() => {
    if (activity) ackRef.current.add(activity.id);
    force((n) => n + 1);
  }, [activity]);
  // "Kembali": tutup peringatan dan kekal pada senarai (replace supaya butang Back pelayar tidak membuka semula peringatan)
  const onBack = useCallback(() => navigate("#/cari", true), []);

  const refreshActivity = reports.refreshActivity;
  const detailId = showDetail ? activity?.id : undefined;
  useEffect(() => {
    if (!detailId) return;
    // pengguna sudah berada dalam paparan aktiviti: rekod baharu yang tiba kemudian tidak boleh membuka pop-up di atasnya
    ackRef.current.add(detailId);
    void refreshActivity(detailId);
  }, [detailId, refreshActivity]);

  if (showDetail && activity) return <ActivityDetail activity={activity} records={records} yearRecords={yearRecords} currentYear={reports.currentYear} statusKnown={reports.statusKnown} notice={reports.notice} failed={reports.source === "error"} test={reports.source === "mock"} onRetry={reports.reload} />;

  const filtered = q !== "" || domain !== "" || (reports.statusKnown && status !== "semua");
  return (
    <section className="page cari" data-testid="cari-page" aria-busy={reports.status === "loading"}>
      <h1 className="page-title">Cari Aktiviti</h1>
      <p className="muted cari-intro">Cari antara 42 aktiviti modul mengikut tajuk atau kata kunci{reports.statusKnown ? `, domain dan status pelaksanaan tahun ${reports.currentYear}` : " dan domain"}.</p>

      {reports.source === "mock" && (
        <div className="banner banner-test" role="note" data-testid="banner-test">
          <strong>DATA UJIAN</strong> — rekod pelaksanaan yang dipaparkan ialah contoh untuk ujian, bukan laporan sebenar sekolah.
        </div>
      )}
      {reports.source === "unavailable" && (
        <div className="banner banner-info" role="note" data-testid="banner-unavailable">{reports.notice}</div>
      )}
      {reports.source === "error" && (
        <div className="banner banner-error" role="alert" data-testid="banner-error">
          <span>{reports.notice}</span>{" "}
          <button type="button" className="btn btn-ghost btn-sm" onClick={reports.reload} data-testid="retry-reports">Cuba lagi</button>
        </div>
      )}
      {reports.testControls && (
        <label className="test-ctl" data-testid="test-controls">
          <span>Senario data ujian (pembangunan sahaja)</span>
          <select value={reports.testControls.current()} onChange={(e) => reports.changeScenario(e.target.value)} data-testid="scenario-select">
            {reports.testControls.scenarios.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
        </label>
      )}

      <form className="filters card" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="field field-q">
          <span className="field-label">Tajuk atau kata kunci</span>
          <span className="input-wrap">
            <IconSearch width={20} height={20} className="input-ico" />
            <input
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              placeholder="cth. emosi, salam, buli"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              data-testid="search-input"
            />
          </span>
        </label>
        <label className="field">
          <span className="field-label">Domain</span>
          <select value={domain} onChange={(e) => setDomain(e.target.value)} data-testid="domain-select">
            <option value="">Semua Domain</option>
            {domains.map((d) => (
              <option key={d.id} value={d.id}>{d.id} · {d.name}</option>
            ))}
          </select>
        </label>
        {reports.statusKnown && (
          <label className="field">
            <span className="field-label">Status</span>
            <select value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)} data-testid="status-select">
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </label>
        )}
        {filtered && (
          <button type="button" className="btn btn-ghost btn-sm reset-btn" onClick={reset} data-testid="reset-filters">Set semula</button>
        )}
      </form>

      <p className="result-count" role="status" aria-live="polite" data-testid="result-count">
        {reports.status === "loading" ? "Memuatkan rekod…" : `${results.length} daripada 42 aktiviti`}
      </p>

      {results.length === 0 ? (
        <div className="card empty" data-testid="no-results">
          <p><strong>Tiada aktiviti sepadan.</strong></p>
          <p className="muted">Cuba kata kunci lain atau set semula penapis.</p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>Set semula</button>
        </div>
      ) : (
        <ul className="result-list" data-testid="result-list">
          {results.map((a) => (
            <ResultCard key={a.id} a={a} onOpen={open} />
          ))}
        </ul>
      )}

      {showDialog && activity && <ReminderDialog activity={activity} records={yearRecords} year={reports.currentYear} test={reports.source === "mock"} onContinue={onContinue} onBack={onBack} />}
      {!!activityId && !activity && (
        <div className="banner banner-info" role="alert">Aktiviti “{activityId}” tidak ditemui.</div>
      )}
    </section>
  );
}

function ResultCard({ a, onOpen }: { a: Activity; onOpen: (id: string) => void }) {
  const { recordsOf, yearRecordsOf, currentYear, status: loadStatus, statusKnown } = useReports();
  const recs = yearRecordsOf(a.id);
  const done = recs.length > 0;
  const latest = recs[0];
  // laporan tahun terdahulu tidak menentukan status, tetapi tarikh terakhirnya dipaparkan sebagai rujukan
  const lastPast = done ? undefined : recordsOf(a.id)[0];
  const dom = domains.find((d) => d.id === a.domainId);
  return (
    <li className="result-card" style={domainStyle(a.domainId)} data-testid="result-card" data-activity={a.id} data-status={statusKnown ? (done ? "ada" : "tiada") : undefined}>
      <a
        href={`#/cari/${a.id}`}
        className="result-link"
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          onOpen(a.id);
        }}
      >
        <span className="act-badge" aria-hidden="true">{a.number}</span>
        <span className="result-body">
          <span className="result-title" data-f="title">
            <span className="act-no">Aktiviti {a.number}</span> {a.title}
          </span>
          <span className="result-domain" data-f="domain">{a.domainId} · {dom?.name}</span>
          <span className="result-meta">
            {loadStatus === "ready" && statusKnown && (
              <span className={`status ${done ? "status-done" : "status-none"}`} data-f="status">{done ? "Telah Dilaksanakan" : "Belum Dilaksanakan"} {currentYear}</span>
            )}
            {done && latest && (
              <>
                <span className="meta-item" data-f="latest">Terkini: {formatDate(latest.implementation_date)}</span>
                <span className="meta-item" data-f="teacher">{latest.teacher_name}</span>
                {recs.length > 1 && <span className="meta-item" data-f="count">{recs.length} rekod</span>}
              </>
            )}
            {statusKnown && lastPast && <span className="meta-item" data-f="last-past">Rekod terakhir: {formatDate(lastPast.implementation_date)}</span>}
          </span>
        </span>
      </a>
    </li>
  );
}
