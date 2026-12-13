import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { activities, domains, findActivity } from "../data/content";
import { cleanTeacherName, formatDate, recordsInYear, yearOptions } from "../reports/helpers";
import { useReports } from "../reports/ReportsContext";
import { BackendError, type NewReportDraft, type ReportFields, type ReportRecord } from "../services/types";
import { newReportId } from "../services/gas/gasClient";
import { keyStore } from "../services/gas/editKeys";
import { reportErrorText } from "../reports/errorText";
import { KeyPanel } from "../reports/KeyPanel";
import type { SchoolInfo } from "../services/gas/gasSchoolService";


function todayMy(): string {
  return new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
function nowMyIso(): string {
  return new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().replace("Z", "+08:00");
}
function sameDraft(a: NewReportDraft | null, b: ReportFields): boolean {
  return !!a && a.domain_id === b.domain_id && a.activity_id === b.activity_id &&
    a.implementation_date === b.implementation_date && a.start_time === b.start_time &&
    a.end_time === b.end_time && a.teacher_name === b.teacher_name;
}

export function LaporanAktivitiPage() {
  const reports = useReports();
  const [domainId, setDomainId] = useState(domains[0]?.id ?? "D1");
  const [activityId, setActivityId] = useState("");
  const [date, setDate] = useState(todayMy);
  const [start, setStart] = useState("07:30");
  const [end, setEnd] = useState("08:00");
  const [teacher, setTeacher] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<ReportRecord | null>(null);
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const pending = useRef<NewReportDraft | null>(null);
  // kunci edit pada peranti ini: dipaparkan semula apabila storan berubah (termasuk tab lain)
  const [keyVer, setKeyVer] = useState(0);
  useEffect(() => {
    const bump = () => setKeyVer((v) => v + 1);
    const off = keyStore().subscribe(bump);
    const onStorage = (e: StorageEvent) => { if (e.key === "pesalta.kunci.v1") bump(); };
    window.addEventListener("storage", onStorage);
    return () => { off(); window.removeEventListener("storage", onStorage); };
  }, []);
  const ownKeys = useMemo(() => ({ has: (ref: string) => keyStore().has(ref), count: keyStore().count(), persisted: keyStore().isPersisted() }), [keyVer]); // eslint-disable-line react-hooks/exhaustive-deps
  // C3: kunci yang hanya ada dalam memori (storan gagal) — beri amaran sebelum halaman ditutup supaya pengguna sempat mengeksport
  useEffect(() => {
    if (ownKeys.persisted || ownKeys.count === 0) return;
    const onUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [ownKeys.persisted, ownKeys.count]);
  // null = ikut tahun semasa (bertukar automatik pada 1 Januari); nombor = tahun yang dipilih pengguna
  const [pickedYear, setPickedYear] = useState<number | null>(null);
  const year = pickedYear ?? reports.currentYear;
  const years = useMemo(() => yearOptions(reports.allRecords, reports.currentYear, year), [reports.allRecords, reports.currentYear, year]);
  const yearRecords = useMemo(() => recordsInYear(reports.allRecords, year), [reports.allRecords, year]);
  const isCurrentYear = year === reports.currentYear;

  const choices = useMemo(() => activities.filter((a) => a.domainId === domainId), [domainId]);
  const canSubmit = reports.source === "server" && (editing ? typeof reports.update === "function" : typeof reports.submit === "function");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);
    setFieldErrors({});
    const activity = findActivity(activityId);
    if (!activity || activity.domainId !== domainId) {
      setFieldErrors({ activity_id: "Sila pilih aktiviti yang sah." });
      return;
    }
    if (end <= start) {
      setFieldErrors({ end_time: "Masa tamat mesti selepas masa mula." });
      return;
    }
    const teacherName = cleanTeacherName(teacher);
    if (!teacherName) {
      setFieldErrors({ teacher_name: "Sila masukkan nama guru." });
      return;
    }
    const fields: ReportFields = {
      domain_id: domainId,
      activity_id: activity.id,
      implementation_date: date,
      start_time: start,
      end_time: end,
      teacher_name: teacherName,
    };
    const draft: NewReportDraft | null = editing
      ? null
      : sameDraft(pending.current, fields)
        ? pending.current!
        : { ...fields, report_id: newReportId(), created_at: nowMyIso() };
    if (draft) pending.current = draft;
    setBusy(true);
    try {
      if (editing) {
        if (!reports.update) throw new Error("Fungsi kemas kini belum tersedia.");
        await reports.update(editing.ref, fields);
        // Kosongkan borang supaya nilai rekod yang diedit tidak dihantar semula sebagai laporan baharu.
        resetForm();
        setMessage({ kind: "success", text: "Laporan berjaya dikemas kini." });
      } else {
        const submitReport = reports.submit;
        if (!submitReport) throw new Error("Fungsi penghantaran belum tersedia. Sila semak sambungan sistem.");
        const result = await submitReport(draft!);
        const sent = result.status === "duplicate" ? "Laporan ini telah diterima sebelum ini. Tiada rekod pendua ditambah." : "Laporan berjaya dihantar dan direkodkan.";
        // C3: jangan dakwa kunci telah disimpan jika storan pelayar gagal
        setMessage(keyStore().isPersisted()
          ? { kind: "success", text: sent }
          : { kind: "error", text: `${sent} AMARAN: kunci edit laporan ini TIDAK dapat disimpan dalam pelayar ini dan akan hilang apabila halaman ditutup. Buka “Kunci laporan pada peranti ini” dan eksport kunci sekarang.` });
        setTeacher("");
      }
      pending.current = null;
      reports.reload();
    } catch (error) {
      const op = editing ? "update" : "submit";
      setMessage({ kind: "error", text: error instanceof BackendError ? reportErrorText(error, op) : error instanceof Error ? error.message : reportErrorText(error, op) });
      if (error instanceof BackendError) {
        // medan edit_key/ref bukan medan borang; jangan paparkan nilai kunci
        const { edit_key: _k, ref: _r, ...rest } = error.fields ?? {};
        setFieldErrors(rest);
        if (error.code === "NOT_FOUND" && editing) { resetForm(); reports.reload(); }
        // Konflik report_id: draf baharu diperlukan (kunci lama telah dibuang oleh servis).
        if (error.code === "CONFLICT" && !editing) pending.current = null;
      }
      // Selain itu, report_id, created_at dan kunci yang sama dikekalkan untuk percubaan semula (tiada pendua).
    } finally {
      setBusy(false);
    }
  };

  const beginEdit = (record: ReportRecord) => {
    if (!keyStore().has(record.ref)) {
      setMessage({ kind: "error", text: reportErrorText(new BackendError("KEY_REQUIRED", ""), "update") });
      return;
    }
    setEditing(record);
    setDomainId(record.domain_id);
    setActivityId(record.activity_id);
    setDate(record.implementation_date);
    setStart(record.start_time);
    setEnd(record.end_time);
    setTeacher(record.teacher_name);
    setMessage(null);
    setFieldErrors({});
    pending.current = null;
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  function resetForm() {
    setEditing(null);
    setDomainId(domains[0]?.id ?? "D1");
    setActivityId("");
    setDate(todayMy());
    setStart("07:30");
    setEnd("08:00");
    setTeacher("");
    setFieldErrors({});
    pending.current = null;
  }

  const cancelEdit = () => {
    resetForm();
    setMessage(null);
  };

  const deleteRecord = async (record: ReportRecord) => {
    if (!keyStore().has(record.ref)) {
      setMessage({ kind: "error", text: reportErrorText(new BackendError("KEY_REQUIRED", ""), "delete") });
      return;
    }
    if (!window.confirm(`Padam laporan "${record.activity_title}" bertarikh ${formatDate(record.implementation_date)} oleh ${record.teacher_name}? Laporan akan dikeluarkan daripada senarai. Hanya pentadbir sekolah boleh memulihkannya.`)) return;
    if (!reports.deleteReport) {
      setMessage({ kind: "error", text: "Fungsi pemadaman belum tersedia." });
      return;
    }
    setBusy(true);
    try {
      await reports.deleteReport(record.ref);
      if (editing?.ref === record.ref) cancelEdit();
      setMessage({ kind: "success", text: "Rekod laporan berjaya dipadam." });
      reports.reload();
    } catch (error) {
      setMessage({ kind: "error", text: reportErrorText(error, "delete") });
      if (error instanceof BackendError && error.code === "NOT_FOUND") reports.reload();
    } finally { setBusy(false); }
  };

  return (
    <section className="page reports-page">
      <header className="reports-heading">
        <p className="eyebrow">PESALTA · REKOD PELAKSANAAN</p>
        <h1 className="page-title">Laporan Aktiviti</h1>
        <p className="muted">Rekod pelaksanaan aktiviti di peringkat sekolah.</p>
      </header>

      {reports.status === "loading" && <p className="banner banner-info" role="status">Memuatkan sambungan dan rekod laporan…</p>}
      {reports.source === "unavailable" && <p className="banner banner-info" role="status">{reports.notice ?? "Sambungan Google Apps Script belum dikonfigurasi."}</p>}
      {reports.source === "error" && (
        <div className="banner banner-error" role="alert">
          {reports.notice ?? "Rekod laporan tidak dapat dimuatkan."} <button className="btn btn-ghost btn-sm" type="button" onClick={reports.reload}>Cuba lagi</button>
        </div>
      )}

      <section className="card report-form-card" aria-labelledby="report-form-title">
        <div className="report-section-head">
          <div>
            <h2 id="report-form-title" className="sec-h">{editing ? "Edit laporan pelaksanaan" : "Borang laporan pelaksanaan"}</h2>
            <p className="sec-sub">Lengkapkan maklumat selepas aktiviti dilaksanakan.</p>
          </div>
        </div>
        <form className="report-form" onSubmit={submit}>
          <label className="field">
            <span className="field-label">Domain</span>
            <select value={domainId} onChange={(e) => { setDomainId(e.target.value); setActivityId(""); }} required>
              {domains.map((d) => <option key={d.id} value={d.id}>{d.id} · {d.name}</option>)}
            </select>
          </label>
          <label className="field report-field-wide">
            <span className="field-label">Aktiviti</span>
            <select value={activityId} onChange={(e) => setActivityId(e.target.value)} required>
              <option value="">Pilih aktiviti</option>
              {choices.map((a) => <option key={a.id} value={a.id}>{a.id} · {a.title}</option>)}
            </select>
            {fieldErrors.activity_id && <small className="field-error">{fieldErrors.activity_id}</small>}
          </label>
          <label className="field">
            <span className="field-label">Tarikh pelaksanaan</span>
            <input type="date" value={date} min="2020-01-01" max={todayMy()} onChange={(e) => setDate(e.target.value)} required />
            {fieldErrors.implementation_date && <small className="field-error">{fieldErrors.implementation_date}</small>}
          </label>
          <label className="field">
            <span className="field-label">Masa mula</span>
            <input type="time" value={start} onChange={(e) => setStart(e.target.value)} required />
            {fieldErrors.start_time && <small className="field-error">{fieldErrors.start_time}</small>}
          </label>
          <label className="field">
            <span className="field-label">Masa tamat</span>
            <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} required />
            {fieldErrors.end_time && <small className="field-error">{fieldErrors.end_time}</small>}
          </label>
          <label className="field report-field-wide">
            <span className="field-label">Nama guru</span>
            <input type="text" value={teacher} onChange={(e) => setTeacher(e.target.value)} minLength={2} maxLength={100} autoComplete="name" placeholder="Masukkan nama guru pelaksana" required />
            {fieldErrors.teacher_name && <small className="field-error">{fieldErrors.teacher_name}</small>}
          </label>
          {message && <p className={`report-message ${message.kind === "success" ? "is-success" : "is-error"}`} role={message.kind === "success" ? "status" : "alert"}>{message.text}</p>}
          <div className="report-submit-row">
            <p className="report-privacy-note">Jangan masukkan maklumat peribadi atau data sensitif murid. Nama guru yang dihantar akan kelihatan kepada pengguna sistem.</p>
            <button className="btn btn-primary" type="submit" disabled={!canSubmit || busy}>
              {busy ? (editing ? "Menyimpan…" : "Menghantar…") : (editing ? "Simpan Perubahan" : "Hantar Laporan")}
            </button>
            {editing && <button className="btn btn-ghost" type="button" onClick={cancelEdit} disabled={busy}>Batal Edit</button>}
          </div>
          {!canSubmit && reports.status !== "loading" && reports.source !== "error" && (
            <p className="muted form-disabled-note">Borang akan diaktifkan selepas sambungan backend PESALTA tersedia.</p>
          )}
        </form>
      </section>

      <section className="card report-history-card" aria-labelledby="report-history-title">
        <div className="report-section-head">
          <div>
            <h2 id="report-history-title" className="sec-h">Rekod laporan {year}</h2>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={reports.reload} disabled={reports.status === "loading"}>Muat semula</button>
        </div>
        <div className="report-year-bar">
          <label className="field report-year-field">
            <span className="field-label">Tahun</span>
            <select value={year} onChange={(e) => { const y = Number(e.target.value); setPickedYear(y === reports.currentYear ? null : y); }} data-testid="year-select">
              {years.map((y) => <option key={y} value={y}>{y}{y === reports.currentYear ? " (tahun semasa)" : ""}</option>)}
            </select>
          </label>
          {!isCurrentYear && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPickedYear(null)} data-testid="year-current">Kembali ke tahun semasa ({reports.currentYear})</button>}
        </div>
        {reports.statusKnown && yearRecords.length === 0 && (
          <p className="muted" data-testid="year-empty">{reports.allRecords.length === 0 ? "Belum ada laporan aktiviti direkodkan." : `Tiada laporan bagi tahun ${year}.`}</p>
        )}
        {yearRecords.length > 0 && (
          <div className="report-table-wrap">
            <table className="report-table">
              <thead><tr><th>Bil.</th><th>Tarikh</th><th>Domain</th><th>Tajuk Aktiviti</th><th>Nama Guru</th><th>Tindakan</th></tr></thead>
              <tbody>{yearRecords.slice(0, 30).map((r, index) => <tr key={r.ref}>
                <td data-label="Bil.">{index + 1}</td>
                <td data-label="Tarikh">{formatDate(r.implementation_date)}</td>
                <td data-label="Domain"><span className="chip">{r.domain_id}</span></td>
                <td data-label="Tajuk Aktiviti"><strong>{r.activity_title}</strong><small className="report-time">{r.start_time}–{r.end_time}</small></td>
                <td data-label="Nama Guru">{r.teacher_name}</td>
                <td data-label="Tindakan"><div className="report-actions">
                  {ownKeys.has(r.ref) ? <>
                    <button className="btn btn-ghost btn-sm" type="button" onClick={() => beginEdit(r)} disabled={busy}>Edit</button>
                    <button className="btn btn-danger btn-sm" type="button" onClick={() => deleteRecord(r)} disabled={busy}>Padam</button>
                  </> : <span className="muted report-nokey" data-testid="no-key" title="Laporan ini dihantar dari peranti lain. Import kunci dari peranti asal untuk mengubahnya.">Baca sahaja</span>}
                </div></td>
              </tr>)}</tbody>
            </table>
          </div>
        )}
        {reports.source === "server" && <KeyPanel keyCount={ownKeys.count} persisted={ownKeys.persisted} records={reports.allRecords} onImported={() => setMessage(null)} />}
        {yearRecords.length > 30 && <p className="muted report-more-note">Memaparkan 30 rekod terkini daripada {yearRecords.length} rekod tahun {year}.</p>}
      </section>
    </section>
  );
}

export function AkaunSekolahPage({ school, state, notice, onRetry }: {
  school: SchoolInfo | null;
  state: "loading" | "ready" | "unavailable" | "error";
  notice: string;
  onRetry: () => void;
}) {
  return (
    <section className="page page-narrow">
      <header className="reports-heading">
        <p className="eyebrow">PESALTA · MAKLUMAT ORGANISASI</p>
        <h1 className="page-title">Akaun Sekolah</h1>
        <p className="muted">Paparan maklumat sekolah secara baca sahaja.</p>
      </header>
      <div className="card school-info-card">
        <div className="school-info-icon" aria-hidden="true">🏫</div>
        {state === "loading" && <p className="muted" role="status">Memuatkan maklumat sekolah…</p>}
        {(state === "unavailable" || state === "error") && <div className="banner banner-info" role="status">{notice} {state === "error" && <button className="btn btn-ghost btn-sm" type="button" onClick={onRetry}>Cuba lagi</button>}</div>}
        {school && state === "ready" && <dl className="kv school-kv">
          <dt>Nama sekolah</dt><dd>{school.school_name}</dd>
          <dt>Lokasi</dt><dd>{school.location}</dd>
          <dt>Kod sekolah</dt><dd>{school.school_code}</dd>
          <dt>Model akses</dt><dd>Akses terbuka · Tanpa log masuk</dd>
        </dl>}
        <p className="school-readonly-note">Maklumat ini ditetapkan oleh pentadbir sistem. Pengguna tidak boleh mengubahnya melalui aplikasi.</p>
      </div>
    </section>
  );
}
