import { formatDate } from "../reports/helpers";
import type { ReportRecord } from "../services/types";

/** Ringkasan satu rekod: tarikh, masa mula, masa tamat, nama guru. */
export function RecordSummary({ record, testid }: { record: ReportRecord; testid?: string }) {
  return (
    <div className="rec-sum" data-testid={testid}>
      <dl className="kv rec-kv">
        <dt>Tarikh pelaksanaan</dt>
        <dd data-f="date">{formatDate(record.implementation_date, true)}</dd>
        <dt>Masa mula</dt>
        <dd data-f="start">{record.start_time}</dd>
        <dt>Masa tamat</dt>
        <dd data-f="end">{record.end_time}</dd>
        <dt>Nama guru</dt>
        <dd data-f="teacher">{record.teacher_name}</dd>
      </dl>
    </div>
  );
}

/** Sejarah penuh (terkini dahulu). `records` mesti sudah diisih. */
export function RecordHistory({ records, testid }: { records: ReportRecord[]; testid?: string }) {
  return (
    <ol className="rec-list" data-testid={testid}>
      {records.map((r, i) => (
        <li key={r.ref} className="rec-item" data-testid="history-item">
          <div className="rec-head">
            <strong>{formatDate(r.implementation_date)}</strong>
            {i === 0 && <span className="chip">Terkini</span>}
          </div>
          <div className="rec-meta">
            {r.start_time}–{r.end_time} · {r.teacher_name}
          </div>
        </li>
      ))}
    </ol>
  );
}
