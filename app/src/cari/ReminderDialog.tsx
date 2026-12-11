import { useEffect, useRef, useState } from "react";
import type { Activity } from "../data/types";
import type { ReportRecord } from "../services/types";
import { RecordHistory, RecordSummary } from "./RecordViews";

interface Props {
  activity: Activity;
  records: ReportRecord[]; // rekod TAHUN SEMASA, terkini dahulu, sekurang-kurangnya 1
  year: number;
  /** true = data ujian (mock) */
  test?: boolean;
  onContinue: () => void;
  onBack: () => void;
}

const FOCUSABLE = "button, a[href], [tabindex]:not([tabindex='-1'])";

/** PERINGATAN PELAKSANAAN — bukan sekatan mutlak: "Lihat Aktiviti" sentiasa tersedia. */
export function ReminderDialog({ activity, records, year, test, onContinue, onBack }: Props) {
  const [showAll, setShowAll] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const latest = records[0];

  // kunci tatalan latar + fokus awal + perangkap fokus + Escape = Kembali
  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    boxRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onBack();
      } else if (e.key === "Tab" && boxRef.current) {
        const els = Array.from<HTMLElement>(boxRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el: HTMLElement) => !el.hasAttribute("disabled"));
        if (!els.length) return;
        const first = els[0];
        const last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, [onBack]);

  return (
    <div className="dlg-backdrop" data-testid="reminder-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onBack()}>
      <div ref={boxRef} className="dlg" role="dialog" aria-modal="true" aria-labelledby="dlg-title" data-testid="reminder-dialog">
        <h2 id="dlg-title" className="dlg-title">PERINGATAN PELAKSANAAN</h2>
        <p className="dlg-activity" data-testid="reminder-activity">
          <span className="act-no">Aktiviti {activity.number}</span> {activity.title}
        </p>
        <p className="status-line">
          <span className="status status-done" data-testid="reminder-status">Telah Dilaksanakan {year}</span>
          {records.length > 1 && <span className="chip" data-testid="reminder-count">{records.length} rekod pada {year}; rekod terkini ditunjukkan</span>}
        </p>
        <RecordSummary record={latest} testid="reminder-latest" test={test} />
        {records.length > 1 && (
          <div className="dlg-history">
            <button type="button" className="btn btn-ghost btn-sm" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)} data-testid="reminder-history-toggle">
              {showAll ? "Sembunyikan sejarah penuh" : `Lihat sejarah penuh (${records.length} rekod)`}
            </button>
            {showAll && <RecordHistory records={records} testid="reminder-history" test={test} />}
          </div>
        )}
        <p className="dlg-note">Peringatan ini bukan sekatan. Anda masih boleh meneruskan ke paparan aktiviti.</p>
        <div className="dlg-actions">
          <button type="button" className="btn btn-primary" onClick={onContinue} data-autofocus data-testid="reminder-continue">Lihat Aktiviti</button>
          <button type="button" className="btn btn-ghost" onClick={onBack} data-testid="reminder-back">Kembali</button>
        </div>
      </div>
    </div>
  );
}
