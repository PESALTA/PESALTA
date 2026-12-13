import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { domains } from "../data/content";
import { IconClose, IconPrinter } from "../ui/icons";
import {
  activityParts,
  ALL_PAGES,
  describePage,
  domainPages,
  estimateMB,
  PAGE_GROUPS,
  posterSrc,
  sortPages,
  summarize,
  TOTAL_POSTER_PAGES,
} from "./printCatalog";

/**
 * PUSAT CETAKAN MODUL PESALTA.
 * Pilih → Pratonton (imej `md`) → Sediakan (imej `lg` 300 DPI dimuat berperingkat) → dialog cetak pelayar.
 * Cetakan menggunakan imej poster asal sahaja (satu imej = satu helaian A4 potret); tiada halaman dibina semula.
 */

type Tab = "semua" | "domain" | "aktiviti" | "halaman";
type Step = "pilih" | "pratonton" | "sedia";
const TABS: { id: Tab; label: string }[] = [
  { id: "semua", label: "Keseluruhan" },
  { id: "domain", label: "Domain" },
  { id: "aktiviti", label: "Aktiviti" },
  { id: "halaman", label: "Halaman" },
];
const PREP_CONCURRENCY = 3; // imej lg dimuat sedikit demi sedikit, bukan serentak
const BIG_SELECTION = 40;

function TriCheck({ pages, sel, onToggle, children, testid }: { pages: number[]; sel: Set<number>; onToggle: (p: number[]) => void; children: ReactNode; testid?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const n = pages.filter((p) => sel.has(p)).length;
  const all = pages.length > 0 && n === pages.length;
  useLayoutEffect(() => {
    if (ref.current) ref.current.indeterminate = n > 0 && !all;
  }, [n, all]);
  return (
    <label className="pc-check">
      <input ref={ref} type="checkbox" checked={all} onChange={() => onToggle(pages)} data-testid={testid} />
      <span className="pc-check-text">{children}</span>
      <span className="pc-count">{n > 0 && !all ? `${n}/${pages.length}` : pages.length} hlm</span>
    </label>
  );
}

export function PrintCenter({ onClose }: { onClose: () => void }) {
  const [sel, setSel] = useState<Set<number>>(() => new Set());
  const [tab, setTab] = useState<Tab>("aktiviti");
  const [step, setStep] = useState<Step>("pilih");
  const [notice, setNotice] = useState("");
  const [showSummary, setShowSummary] = useState(false);
  const [openDomain, setOpenDomain] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(() => sortPages(sel), [sel]);
  const total = selected.length;

  const toggle = useCallback((pages: number[]) => {
    const already = pages.filter((p) => sel.has(p)).length;
    const next = new Set(sel);
    if (already === pages.length) {
      pages.forEach((p) => next.delete(p));
      setNotice("");
    } else {
      pages.forEach((p) => next.add(p));
      setNotice(already > 0 ? `${already} halaman sudah ada dalam pilihan dan tidak digandakan.` : "");
    }
    setSel(next);
  }, [sel]);
  const removePage = (n: number) => setSel((prev) => { const next = new Set(prev); next.delete(n); return next; });

  // kunci tatalan latar, fokus awal, Escape
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    const prevFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    boxRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (step === "pilih") onClose();
      else setStep("pilih");
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [step, onClose]);

  const sizeNote = `±${estimateMB(total).toFixed(total > 20 ? 0 : 1)} MB`;

  return (
    <div className="dlg-backdrop pc-backdrop" onMouseDown={(e) => e.target === e.currentTarget && step !== "sedia" && onClose()}>
      <div ref={boxRef} className="pc" role="dialog" aria-modal="true" aria-labelledby="pc-title" data-testid="print-center">
        <header className="pc-head">
          <IconPrinter width={22} height={22} />
          <h2 id="pc-title" className="pc-title">
            {step === "pilih" ? "PUSAT CETAKAN MODUL PESALTA" : step === "pratonton" ? "Pratonton Cetakan" : "Sediakan Cetakan"}
          </h2>
          <button type="button" className="icon-btn pc-x" aria-label="Tutup Pusat Cetakan" onClick={onClose} data-testid="print-close">
            <IconClose width={20} height={20} />
          </button>
        </header>

        {step === "pilih" && (
          <>
            <div className="pc-tabs" role="tablist" aria-label="Kategori pemilihan">
              {TABS.map((t) => (
                <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`pc-tab ${tab === t.id ? "is-on" : ""}`} onClick={() => setTab(t.id)} data-testid={`print-tab-${t.id}`} {...(t.id === "aktiviti" ? { "data-autofocus": true } : {})}>
                  {t.label}
                </button>
              ))}
            </div>
            <div className="pc-body" data-testid="print-body">
              {tab === "semua" && (
                <div className="pc-panel">
                  <TriCheck pages={ALL_PAGES} sel={sel} onToggle={toggle} testid="print-all">
                    <strong>Keseluruhan modul PESALTA</strong>
                    <small>Kulit hadapan hingga kulit belakang, susunan asal</small>
                  </TriCheck>
                  <p className="pc-warn" role="note">
                    Keseluruhan modul ialah <strong>{TOTAL_POSTER_PAGES} halaman</strong> (±{estimateMB(TOTAL_POSTER_PAGES).toFixed(0)} MB imej 300 DPI). Penyediaan mengambil masa dan menggunakan banyak memori. Pada telefon, cetak mengikut domain lebih stabil.
                  </p>
                </div>
              )}

              {tab === "domain" && (
                <div className="pc-panel">
                  <p className="pc-hint">Setiap domain merangkumi halaman pembuka, semua aktiviti dan lampirannya.</p>
                  {domains.map((d) => (
                    <TriCheck key={d.id} pages={domainPages(d.id)} sel={sel} onToggle={toggle} testid={`print-domain-${d.id}`}>
                      <strong>{d.id}</strong> {d.name}
                    </TriCheck>
                  ))}
                </div>
              )}

              {tab === "aktiviti" && (
                <div className="pc-panel">
                  <p className="pc-hint">Tanda aktiviti untuk halaman utama dan lampirannya sendiri, atau buka aktiviti untuk memilih bahan tertentu.</p>
                  {domains.map((d) => (
                    <section key={d.id} className="pc-group">
                      <button type="button" className="pc-group-head" aria-expanded={openDomain === d.id} onClick={() => setOpenDomain((o) => (o === d.id ? null : d.id))} data-testid={`print-act-domain-${d.id}`}>
                        <span><strong>{d.id}</strong> {d.name}</span>
                        <span className="pc-count">{d.activities.length} aktiviti</span>
                      </button>
                      {openDomain === d.id && d.activities.map((a) => {
                        const parts = activityParts(a.id);
                        return (
                          <div key={a.id} className="pc-act">
                            <TriCheck pages={parts.map((p) => p.n)} sel={sel} onToggle={toggle} testid={`print-act-${a.id}`}>
                              <strong>Aktiviti {a.number}</strong> {a.title} <small>{a.id}</small>
                            </TriCheck>
                            <div className="pc-parts">
                              {parts.map((p) => (
                                <TriCheck key={p.n} pages={[p.n]} sel={sel} onToggle={toggle} testid={`print-page-${p.n}`}>
                                  {p.label} <small>hlm. {p.n}</small>
                                </TriCheck>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </section>
                  ))}
                </div>
              )}

              {tab === "halaman" && (
                <div className="pc-panel">
                  <p className="pc-hint">Pilih mana-mana halaman individu daripada {TOTAL_POSTER_PAGES} halaman modul.</p>
                  {PAGE_GROUPS.map((g) => (
                    <section key={g.id} className="pc-group">
                      <h3 className="pc-group-title">{g.title}</h3>
                      {g.pages.map((n) => {
                        const d = describePage(n);
                        return (
                          <TriCheck key={n} pages={[n]} sel={sel} onToggle={toggle} testid={`print-indiv-${n}`}>
                            {d.title} <small>{d.sub}</small>
                          </TriCheck>
                        );
                      })}
                    </section>
                  ))}
                </div>
              )}
            </div>

            <footer className="pc-foot">
              {notice && <p className="pc-notice" role="status" data-testid="print-dup">{notice}</p>}
              <div className="pc-total">
                <span data-testid="print-total"><strong>{total}</strong> halaman dipilih{total > 0 && <small> · {sizeNote}</small>}</span>
                <span className="pc-mini">
                  <button type="button" className="link-btn" onClick={() => { setSel(new Set(ALL_PAGES)); setNotice(""); }} data-testid="print-select-all">Pilih semua</button>
                  <button type="button" className="link-btn" onClick={() => { setSel(new Set()); setNotice(""); }} disabled={!total} data-testid="print-clear">Nyahpilih semua</button>
                  <button type="button" className="link-btn" aria-expanded={showSummary} onClick={() => setShowSummary((v) => !v)} disabled={!total} data-testid="print-summary-toggle">Ringkasan</button>
                </span>
              </div>
              {showSummary && total > 0 && (
                <ul className="pc-summary" data-testid="print-summary">
                  {summarize(selected).map((s) => (
                    <li key={s.key + s.pages[0]}><span>{s.title}</span> <small>hlm. {s.pages.join(", ")}</small></li>
                  ))}
                </ul>
              )}
              <div className="pc-actions">
                <button type="button" className="btn btn-primary" disabled={!total} onClick={() => setStep("pratonton")} data-testid="print-preview">Pratonton Cetakan</button>
                <button type="button" className="btn btn-ghost" onClick={onClose}>Batal</button>
              </div>
            </footer>
          </>
        )}

        {step === "pratonton" && (
          <>
            <div className="pc-body">
              <p className="pc-hint" data-testid="preview-total">
                <strong>{total}</strong> halaman akan dicetak (A4 potret, susunan modul asal). Tekan × untuk membuang halaman.
              </p>
              {total === 0 ? (
                <p className="pc-empty">Tiada halaman dalam senarai cetakan. Kembali ke pilihan untuk memilih bahan.</p>
              ) : (
                <ol className="pc-thumbs" data-testid="preview-list">
                  {selected.map((n, i) => {
                    const d = describePage(n);
                    return (
                      <li key={n} className="pc-thumb" data-page={n}>
                        <div className="pc-sheet">
                          <img src={posterSrc("md", n)} alt={`Halaman ${n}: ${d.title}`} loading="lazy" decoding="async" width={1240} height={1754} />
                          <button type="button" className="pc-remove" aria-label={`Buang halaman ${n} daripada cetakan`} onClick={() => removePage(n)} data-testid={`preview-remove-${n}`}>
                            <IconClose width={16} height={16} />
                          </button>
                        </div>
                        <p className="pc-cap"><strong>{i + 1} / {total}</strong> <span>{d.title}</span> <small>hlm. PDF {n}</small></p>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
            <footer className="pc-foot">
              <div className="pc-actions">
                <button type="button" className="btn btn-primary" disabled={!total} onClick={() => setStep("sedia")} data-testid="preview-print">Cetak</button>
                <button type="button" className="btn btn-ghost" onClick={() => setStep("pilih")} data-testid="preview-back">Kembali ke Pilihan</button>
                <button type="button" className="btn btn-ghost" onClick={onClose} data-testid="preview-cancel">Batal</button>
              </div>
            </footer>
          </>
        )}

        {step === "sedia" && <PrintJob pages={selected} onBack={() => setStep("pratonton")} onClose={onClose} />}
      </div>
    </div>
  );
}

/**
 * Muat imej lg berperingkat (3 serentak) dan simpan setiap fail sebagai Blob dalam memori.
 * Lapisan cetakan menggunakan URL blob tersebut, jadi kesediaan cetakan ditentukan oleh data imej yang
 * benar-benar sudah dimuat turun — bukan oleh peristiwa `load` imej dalam bekas tersembunyi (display:none),
 * yang tidak dijamin pada semua enjin pelayar mudah alih. Tiada penyahkodan atau pengecilan imej dilakukan.
 */
function PrintJob({ pages, onBack, onClose }: { pages: number[]; onBack: () => void; onClose: () => void }) {
  const [done, setDone] = useState(0);
  const [failed, setFailed] = useState<number[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [urls, setUrls] = useState<Map<number, string> | null>(null);
  const [mounted, setMounted] = useState(false);
  const [noDialog, setNoDialog] = useState(false);
  const prepared = urls !== null && failed.length === 0;
  const ready = prepared && mounted;
  const big = pages.length > BIG_SELECTION;

  useEffect(() => {
    let cancelled = false;
    setDone(0);
    setFailed([]);
    setUrls(null);
    setMounted(false);
    const queue = [...pages];
    const bad: number[] = [];
    const got = new Map<number, string>();
    const worker = async () => {
      while (!cancelled && queue.length) {
        const n = queue.shift()!;
        try {
          const r = await fetch(posterSrc("lg", n), { cache: "force-cache" });
          if (!r.ok) throw new Error(String(r.status));
          const b = await r.blob();
          if (!b.size || !b.type.startsWith("image/")) throw new Error("bukan imej");
          got.set(n, URL.createObjectURL(b));
        } catch {
          bad.push(n);
        }
        if (!cancelled) setDone((d) => d + 1);
      }
    };
    Promise.all(Array.from({ length: PREP_CONCURRENCY }, worker)).then(() => {
      if (cancelled) return;
      if (bad.length) setFailed(sortPages(bad));
      else setUrls(got);
    });
    return () => {
      cancelled = true;
      got.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [pages, attempt]);

  // lapisan cetakan hanya aktif semasa langkah ini
  useEffect(() => {
    if (!prepared) return;
    document.body.classList.add("pesalta-print-ready");
    return () => document.body.classList.remove("pesalta-print-ready");
  }, [prepared]);

  // Pengesanan sahaja (bukan cara memanggil cetakan): jika pelayar tidak membuka dialog cetak selepas sentuhan,
  // `beforeprint` tidak berlaku — maklumkan guru dengan punca yang mungkin pada peranti tersebut.
  const rootRef = useCallback((el: HTMLDivElement | null) => setMounted(!!el), []);
  const waitRef = useRef<number | undefined>(undefined);
  const seenRef = useRef(false);
  useEffect(() => {
    const seen = () => {
      seenRef.current = true;
      window.clearTimeout(waitRef.current);
      setNoDialog(false);
    };
    window.addEventListener("beforeprint", seen);
    return () => {
      window.removeEventListener("beforeprint", seen);
      window.clearTimeout(waitRef.current);
    };
  }, []);
  const openDialog = () => {
    setNoDialog(false);
    window.clearTimeout(waitRef.current);
    seenRef.current = false;
    window.print(); // terus dalam pengendali sentuhan/klik, tanpa await atau pemasa
    // desktop: print() menyekat dan beforeprint sudah berlaku; mudah alih: dialog dibuka tanpa menyekat
    if (!seenRef.current) waitRef.current = window.setTimeout(() => !seenRef.current && setNoDialog(true), 3000);
  };
  const standalone = typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

  const pct = Math.round((Math.min(done, pages.length) / pages.length) * 100);

  return (
    <>
      <div className="pc-body">
        <div className="pc-prep" data-testid="print-prep">
          <p><strong>{pages.length}</strong> halaman · imej asal 2480 × 3507 px (300 DPI) · A4 potret</p>
          <div className="pc-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={prepared ? 100 : pct} aria-label="Kemajuan penyediaan">
            <span style={{ width: `${prepared ? 100 : pct}%` }} />
          </div>
          {!prepared && failed.length === 0 && <p className="pc-hint">Menyediakan halaman {Math.min(done, pages.length)} / {pages.length}…</p>}
          {failed.length > 0 && (
            <p className="pc-warn" role="alert" data-testid="print-failed">
              {failed.length} halaman gagal dimuatkan (hlm. {failed.join(", ")}). Semak sambungan internet dan cuba lagi. Cetakan tidak dibenarkan selagi ada halaman yang hilang.
            </p>
          )}
          {prepared && !ready && <p className="pc-hint">Memasang halaman cetakan…</p>}
          {ready && (
            <p className="pc-ok" role="status" data-testid="print-ready">
              Semua halaman sedia. Dalam dialog cetak, pilih saiz kertas <strong>A4</strong>, orientasi <strong>potret</strong> dan skala <strong>100%</strong> (atau "Muat ke halaman" jika pencetak memotong tepi).
            </p>
          )}
          {noDialog && (
            <p className="pc-warn" role="alert" data-testid="print-no-dialog">
              Pelayar ini tidak membuka dialog cetak.{" "}
              {standalone
                ? "PESALTA sedang dibuka sebagai aplikasi skrin utama; buka https://pesalta.github.io/PESALTA/ dalam Safari atau Chrome dan cuba lagi."
                : "Jika PESALTA dibuka melalui pautan dalam aplikasi lain (cth. Telegram atau WhatsApp), pilih \"Buka dalam Safari/Chrome\" dan cuba lagi. Anda juga boleh menggunakan butang Kongsi → Cetak pada pelayar."}
            </p>
          )}
          {big && <p className="pc-hint">Pilihan besar: jika pelayar telefon menjadi perlahan, cetak mengikut domain.</p>}
        </div>
      </div>
      <footer className="pc-foot">
        <div className="pc-actions">
          {failed.length > 0 ? (
            <button type="button" className="btn btn-primary" onClick={() => setAttempt((a) => a + 1)}>Cuba lagi</button>
          ) : (
            <button type="button" className="btn btn-primary" disabled={!ready} onClick={openDialog} data-testid="print-open-dialog">{ready ? "Buka Dialog Cetak" : "Menyediakan…"}</button>
          )}
          <button type="button" className="btn btn-ghost" onClick={onBack}>Kembali ke Pratonton</button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Batal</button>
        </div>
      </footer>
      {prepared &&
        createPortal(
          <div id="print-root" aria-hidden="true" data-testid="print-root" ref={rootRef}>
            {pages.map((n) => (
              <div key={n} className="print-page">
                <img src={urls!.get(n)} alt="" width={2480} height={3507} onError={() => setFailed((f) => sortPages(new Set([...f, n])))} />
              </div>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
