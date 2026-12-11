import { findDomain, posterPagesOfActivity } from "../data/content";
import type { Activity } from "../data/types";
import { hrefModul, hrefPoster } from "../nav/route";
import type { ReportRecord } from "../services/types";
import { Blocks } from "../ui/Blocks";
import { IconBook, IconChevronLeft, IconPoster } from "../ui/icons";
import { domainStyle } from "./domainStyle";
import { RecordHistory, RecordSummary } from "./RecordViews";

/**
 * Bahagian manuskrip dalam ringkasan (tajuk persis seperti manuskrip), dipaparkan mengikut URUTAN MANUSKRIP.
 * "Skrip Pembukaan Guru" dan "Demonstrasi Sebelum Latihan" sengaja dikekalkan dalam Kandungan Penuh sahaja (arahan 5 Nov 2026).
 */
export const SUMMARY_SECTIONS = [
  "RASIONAL AKTIVITI",
  "OBJEKTIF OPERASIONAL",
  "LANGKAH-LANGKAH PELAKSANAAN",
  "CONTOH AYAT / TINDAKAN YANG BOLEH DITIRU MURID",
  "PENYESUAIAN ARAS DAN INKLUSIVITI",
  "KESELAMATAN DAN TINDAKAN ALTERNATIF",
  "RUMUSAN GURU",
  "INDIKATOR PEMERHATIAN",
  "MISI PENGUKUHAN / AMALAN SUSULAN",
];

interface Props {
  activity: Activity;
  /** semua rekod (semua tahun), terkini dahulu — sejarah penuh */
  records: ReportRecord[];
  /** rekod tahun semasa sahaja — menentukan status pelaksanaan */
  yearRecords: ReportRecord[];
  currentYear: number;
  /** false = status pelaksanaan belum diketahui (backend belum disambung / gagal) — JANGAN tunjuk status */
  statusKnown: boolean;
  notice?: string;
  failed?: boolean;
  test?: boolean;
  onRetry?: () => void;
}

export function ActivityDetail({ activity, records, yearRecords, currentYear, statusKnown, notice, failed, test, onRetry }: Props) {
  const dom = findDomain(activity.domainId);
  const done = yearRecords.length > 0;
  const hasHistory = records.length > 0;
  const sections = activity.sections.filter((s) => SUMMARY_SECTIONS.includes(s.title));
  return (
    <article className="page detail" data-testid="activity-detail" data-activity={activity.id} style={domainStyle(activity.domainId)}>
      <a href="#/cari" className="back-link" data-testid="detail-back">
        <IconChevronLeft width={18} height={18} /> Senarai aktiviti
      </a>
      <header className="detail-head card">
        <p className="detail-kicker">
          <span className="act-no">Aktiviti {activity.number}</span> · {activity.id}
        </p>
        <h1 className="detail-title" data-testid="detail-title">{activity.title}</h1>
        <p className="detail-domain" data-testid="detail-domain">{activity.domainId} · {dom?.name}</p>
        {statusKnown && (
          <p className="status-line">
            <span className={`status ${done ? "status-done" : "status-none"}`} data-testid="detail-status">{done ? "Telah Dilaksanakan" : "Belum Dilaksanakan"} {currentYear}</span>
          </p>
        )}
        <div className="detail-actions">
          <a className="btn btn-primary" href={hrefModul(activity.domainId, activity.id)} data-testid="open-content">
            <IconBook width={20} height={20} /> Buka Kandungan Penuh Aktiviti
          </a>
          <a className="btn btn-ghost" href={hrefPoster(posterPagesOfActivity(activity.id).activity)} data-testid="open-poster">
            <IconPoster width={20} height={20} /> Lihat Poster Asal
          </a>
        </div>
      </header>

      <section className="card detail-sec" aria-labelledby="sej-h" data-testid="history-section">
        <h2 id="sej-h" className="sec-h">Sejarah laporan{statusKnown && hasHistory ? ` (${records.length})` : ""}</h2>
        {!statusKnown ? (
          failed ? (
            <div className="banner banner-error" role="alert" data-testid="history-error">
              <span>{notice}</span>{" "}
              {onRetry && <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>Cuba lagi</button>}
            </div>
          ) : (
            <p className="muted" data-testid="history-pending">{notice ?? "Rekod pelaksanaan akan dipaparkan selepas sambungan sistem diaktifkan."}</p>
          )
        ) : hasHistory ? (
          <>
            <p className="sec-sub">Semua tahun; rekod terkini ditunjukkan dahulu. Status di atas dikira bagi tahun {currentYear} sahaja.</p>
            <RecordSummary record={records[0]} testid="detail-latest" test={test} />
            {records.length > 1 && <RecordHistory records={records} testid="detail-history" test={test} />}
          </>
        ) : (
          <p className="muted" data-testid="history-empty">Belum ada rekod laporan bagi aktiviti ini pada peringkat sekolah.</p>
        )}
      </section>

      <section className="card detail-sec" aria-labelledby="mak-h">
        <h2 id="mak-h" className="sec-h">Maklumat aktiviti</h2>
        <p className="sec-sub">Daripada manuskrip modul (tidak diubah).</p>
        <dl className="kv meta-kv" data-testid="detail-meta">
          {activity.meta.map((m) => (
            <div key={m.label} className="kv-row">
              <dt>{m.label}</dt>
              <dd>{m.value}</dd>
            </div>
          ))}
        </dl>
        {sections.map((s) => (
          <details key={s.s} className="man-sec" data-testid="man-section" open>
            <summary className="man-h">{s.title}</summary>
            <div className="man-body">
              <Blocks blocks={s.blocks} level={4} />
            </div>
          </details>
        ))}
        <p className="sec-sub man-note">Skrip Pembukaan Guru dan Demonstrasi Sebelum Latihan terdapat dalam Kandungan Penuh Aktiviti.</p>
      </section>
    </article>
  );
}
