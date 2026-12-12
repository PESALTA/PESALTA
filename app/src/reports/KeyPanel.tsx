import { useEffect, useMemo, useState } from "react";
import { keyStore, type ImportPlan } from "../services/gas/editKeys";
import type { ReportRecord } from "../services/types";
import { formatDate } from "./helpers";

/**
 * Pengurusan kunci edit pada peranti ini: bilangan kunci, eksport (pertukaran peranti) dan import (peranti lama atau teks
 * kunci baharu daripada pentadbir). Import DUA LANGKAH (C2): "Semak" menunjukkan apa yang akan berlaku; kunci sedia ada
 * TIDAK diganti melainkan pengguna menandakannya secara sengaja (lalai: kekalkan). Teks kunci hanya dipaparkan atas
 * tindakan pengguna. Jika storan pelayar gagal (C3), amaran dipaparkan dan eksport disyorkan.
 */
export function KeyPanel({ keyCount, persisted, records, onImported }: {
  keyCount: number;
  persisted: boolean;
  records: ReportRecord[];
  onImported: () => void;
}) {
  const [mode, setMode] = useState<"none" | "export" | "import">("none");
  const [text, setText] = useState("");
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [replace, setReplace] = useState<Set<string>>(new Set());
  const [note, setNote] = useState<{ kind: "success" | "error" | "warn"; text: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [storageOk, setStorageOk] = useState(true);
  useEffect(() => { setStorageOk(keyStore().probe()); }, [keyCount, persisted]);
  const byRef = useMemo(() => new Map(records.map((r) => [r.ref, r])), [records]);
  const warn = !persisted || !storageOk;
  // amaran storan: buka panel supaya pilihan eksport kelihatan
  useEffect(() => { if (warn && keyCount > 0) setOpen(true); }, [warn, keyCount]);

  const showExport = () => {
    setNote(null); setPlan(null);
    setText(keyStore().exportText());
    setMode("export");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setNote({ kind: "success", text: "Teks kunci telah disalin. Simpan di tempat selamat (cth. nota peribadi berkata laluan); sesiapa yang memilikinya boleh mengubah laporan anda. Kosongkan papan klip selepas digunakan." });
    } catch {
      setNote({ kind: "error", text: "Tidak dapat menyalin secara automatik. Pilih teks dan salin secara manual." });
    }
  };
  const check = async () => {
    setNote(null); setPlan(null); setReplace(new Set());
    try {
      const p = await keyStore().planImport(text.trim());
      if (!p.add.length && !p.conflicts.length) {
        const why = [p.same.length ? `${p.same.length} kunci sudah ada` : "", p.ambiguous ? `${p.ambiguous} laporan dengan kunci bercanggah dalam teks yang sama` : "", p.invalid ? `${p.invalid} entri tidak sah` : ""].filter(Boolean).join(", ");
        setNote({ kind: p.invalid && !p.same.length ? "error" : "success", text: `Tiada kunci untuk diimport${why ? ` (${why})` : ""}.` });
        return;
      }
      setPlan(p);
    } catch (e) {
      setNote({ kind: "error", text: e instanceof Error ? e.message : "Import gagal." });
    }
  };
  const apply = () => {
    if (!plan) return;
    const r = keyStore().applyImport(plan, replace);
    const parts = [`${r.added} diimport`, `${r.replaced} diganti`, `${r.skipped} dilangkau`, r.invalid ? `${r.invalid} tidak sah` : ""].filter(Boolean);
    setNote(r.persisted
      ? { kind: "success", text: `Import selesai: ${parts.join(", ")}.` }
      : { kind: "warn", text: `Import selesai: ${parts.join(", ")}. AMARAN: kunci TIDAK dapat disimpan dalam pelayar ini dan akan hilang apabila halaman ditutup. Eksport kunci sekarang.` });
    setPlan(null); setReplace(new Set());
    if (r.added || r.replaced) { setText(""); onImported(); }
  };
  const toggle = (ref: string) => setReplace((s) => { const n = new Set(s); if (n.has(ref)) n.delete(ref); else n.add(ref); return n; });
  const describe = (ref: string) => {
    const r = byRef.get(ref);
    return r ? `${r.activity_id} · ${r.activity_title} — ${formatDate(r.implementation_date)}, ${r.start_time}–${r.end_time}, ${r.teacher_name}` : "Laporan tidak terdapat dalam senarai semasa (mungkin telah dipadam)";
  };

  return (
    <details className="key-panel" data-testid="key-panel" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary>Kunci laporan pada peranti ini ({keyCount})</summary>
      {warn && (
        <p className="report-message is-warn" role="alert" data-testid="key-storage-warning">
          Kunci edit TIDAK dapat disimpan secara kekal dalam pelayar ini (storan penuh, disekat atau mod peribadi).
          {keyCount > 0 ? " Kunci sedia ada hanya kekal sehingga halaman ini ditutup." : ""} Tekan “Eksport kunci” dan simpan teks itu di tempat
          selamat; import semula selepas membuka PESALTA dalam pelayar biasa.
        </p>
      )}
      <p className="muted">
        Setiap laporan yang dihantar dari peranti ini mempunyai kunci edit yang disimpan dalam pelayar ini sahaja. Tanpa kunci, laporan
        hanya boleh dibaca. Jika anda menukar peranti atau pelayar, eksport kunci di sini dan import pada peranti baharu. Jika kunci
        hilang, minta pentadbir sekolah mengeluarkan kunci baharu dan tampal teks daripada pentadbir di bahagian Import.
      </p>
      <div className="key-panel-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={showExport} disabled={keyCount === 0}>Eksport kunci</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setNote(null); setPlan(null); setText(""); setMode("import"); }}>Import kunci</button>
      </div>
      {mode !== "none" && (
        <div className="key-panel-body">
          <label className="field">
            <span className="field-label">{mode === "export" ? "Teks kunci (RAHSIA — jangan kongsi dalam kumpulan atau saluran awam)" : "Tampal teks kunci (eksport peranti lain atau teks daripada pentadbir)"}</span>
            <textarea rows={4} value={text} readOnly={mode === "export"} onChange={(e) => { setText(e.target.value); setPlan(null); }} spellCheck={false} autoComplete="off" data-testid="key-text" />
          </label>
          {mode === "export"
            ? <div className="key-panel-actions">
                <button type="button" className="btn btn-ghost btn-sm" onClick={copy}>Salin</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setText(""); setMode("none"); setNote(null); }}>Tutup</button>
              </div>
            : !plan && <button type="button" className="btn btn-primary btn-sm" onClick={check} disabled={!text.trim()} data-testid="key-check">Semak</button>}
        </div>
      )}
      {plan && (
        <div className="key-plan" data-testid="key-plan">
          <p>
            <strong>{plan.add.length}</strong> kunci baharu akan diimport · <strong>{plan.same.length}</strong> sudah ada (dilangkau)
            {plan.ambiguous ? <> · <strong>{plan.ambiguous}</strong> bercanggah dalam teks (dilangkau)</> : null}
            {plan.invalid ? <> · <strong>{plan.invalid}</strong> tidak sah (diabaikan)</> : null}
          </p>
          {plan.conflicts.length > 0 && (
            <fieldset className="key-conflicts" data-testid="key-conflicts">
              <legend>{plan.conflicts.length} laporan SUDAH mempunyai kunci lain pada peranti ini</legend>
              <p className="muted">Lalai: kunci sedia ada DIKEKALKAN. Tandakan hanya jika anda pasti teks ini lebih baharu (cth. kunci baharu daripada pentadbir). Kunci yang diganti tidak boleh dipulihkan melainkan anda ada eksportnya.</p>
              {plan.conflicts.map((c) => (
                <label key={c.ref} className="key-conflict">
                  <input type="checkbox" checked={replace.has(c.ref)} onChange={() => toggle(c.ref)} data-testid="key-replace" />
                  <span>Ganti kunci: {describe(c.ref)}</span>
                </label>
              ))}
            </fieldset>
          )}
          <div className="key-panel-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={apply} data-testid="key-import">
              Import{replace.size ? ` (ganti ${replace.size})` : ""}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setPlan(null); setReplace(new Set()); setNote({ kind: "success", text: "Import dibatalkan. Tiada kunci diubah." }); }} data-testid="key-cancel">Batal</button>
          </div>
        </div>
      )}
      {note && <p className={`report-message ${note.kind === "success" ? "is-success" : note.kind === "warn" ? "is-warn" : "is-error"}`} role={note.kind === "success" ? "status" : "alert"}>{note.text}</p>}
    </details>
  );
}
