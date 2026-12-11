import { useEffect, useRef, useState, type CSSProperties } from "react";
import { content, domains, findDomain, PARTS, posterPageForPart } from "../../data/content";
import { DOMAIN_COLORS, KOD_HENTI, MODULE_TAGLINE, MODULE_TITLE, SENARAI_SINGKATAN } from "../../data/overrides";
import { hrefModul, hrefPoster } from "../../nav/route";
import { Author } from "../../ui/Author";
import { Blocks, blockText } from "../../ui/Blocks";
import { IconChevronLeft, IconChevronRight, IconImage, IconStop } from "../../ui/icons";
import { ActivityCard } from "./ActivityCard";

const BASE = import.meta.env.BASE_URL;

function PosterButton({ page, label = "Lihat Poster Asal" }: { page: number; label?: string }) {
  return (
    <a className="btn btn-primary btn-sm" href={hrefPoster(page)} data-testid="poster-link-part">
      <IconImage width={18} height={18} /> {label}
    </a>
  );
}

function KulitPart() {
  const cover = content.front.cover.filter((b) => b.style !== "Title" && !blockText(b).startsWith("SURYADI"));
  const toc = content.front.toc;
  return (
    <>
      <section className="hero">
        <img className="hero-cover" src={`${BASE}poster/md/001.webp`} alt="Kulit hadapan modul PESALTA" width={620} height={877} />
        <div className="hero-text">
          <h1 className="hero-title">{MODULE_TITLE}</h1>
          <p className="hero-tag">{MODULE_TAGLINE}</p>
          <p className="hero-author"><Author /></p>
          <PosterButton page={1} />
        </div>
      </section>

      <h2 className="part-h2">Domain PESALTA</h2>
      <div className="dom-grid">
        {domains.map((d) => {
          const c = DOMAIN_COLORS[d.id];
          return (
            <a key={d.id} className="dom-card" href={hrefModul(d.id)} style={{ "--dc": c.base, "--dc-ink": c.ink, "--dc-soft": c.soft } as CSSProperties} data-testid={`dom-card-${d.id}`}>
              <span className="dom-badge">D{d.number}</span>
              <span className="dom-name">{d.name}</span>
              <span className="dom-count">{d.activities.length} aktiviti</span>
            </a>
          );
        })}
      </div>

      <div className="quick-links">
        <a className="chip chip-link" href={hrefModul("singkatan")}>Senarai Singkatan</a>
        <a className="chip chip-link" href={hrefModul("protokol")}>Protokol Operasi Seragam</a>
        <a className="chip chip-link" href={hrefModul("rujukan")}>Rujukan</a>
      </div>

      <details className="card fold">
        <summary>Maklumat manuskrip dan panduan lampiran</summary>
        <div className="fold-body">
          {cover.map((b) => (
            <p key={b.s} className="blk-p" data-src={`docx:${b.s}`} style={{ whiteSpace: "pre-line" }}>{blockText(b)}</p>
          ))}
          <p className="blk-p" data-override="K-03"><Author /></p>
          <h3 className="blk-h">Isi kandungan manuskrip</h3>
          {toc.map((b) => (
            <p key={b.s} className="blk-p" data-src={`docx:${b.s}`}>{blockText(b).replace(/\t/g, " · ")}</p>
          ))}
          <Blocks blocks={content.front.lampiranGuide} level={3} />
        </div>
      </details>
    </>
  );
}

function SingkatanPart() {
  return (
    <>
      <h1 className="part-h1">Senarai Singkatan</h1>
      <div className="abbr-list">
        {SENARAI_SINGKATAN.items.map((i) => (
          <div className="abbr" key={i.abbr}>
            <span className="abbr-key">{i.abbr}</span>
            <span className="abbr-val">{i.meaning}</span>
          </div>
        ))}
      </div>
      <p className="src-note">Sumber: poster hlm. PDF {SENARAI_SINGKATAN.source.pdfPage} (cetak {SENARAI_SINGKATAN.source.printed}). Bahagian ini tiada dalam manuskrip Word.</p>
      <div className="act-actions"><PosterButton page={SENARAI_SINGKATAN.source.pdfPage} /></div>
    </>
  );
}

function ProtokolPart() {
  const p = content.protokol;
  const b = content.protokolBahan;
  return (
    <>
      <h1 className="part-h1">Protokol Operasi Seragam</h1>
      <dl className="proto">
        {p.table.map((r) => (
          <div className="proto-row" key={r.label} data-src={`docx:${r.s}`}>
            <dt>{r.label}</dt>
            <dd>{r.value}</dd>
          </div>
        ))}
      </dl>
      <Blocks blocks={p.blocks} />

      <aside className="callout callout-stop" data-testid="kod-henti" data-override="K-04">
        <span className="callout-ico"><IconStop width={30} height={30} /></span>
        <div>
          <p className="callout-text">{KOD_HENTI.text}</p>
          <p className="src-note">Sumber: poster hlm. PDF {KOD_HENTI.source.pdfPage} (cetak {KOD_HENTI.source.printed}).</p>
        </div>
      </aside>

      <h2 className="part-h2">Protokol • Bahan dan Akses</h2>
      <Blocks blocks={b.blocks} />
      {b.sections.map((s) => (
        <section key={s.s} data-src={`docx:${s.s}`}>
          <h3 className="blk-h blk-h2">{s.title}</h3>
          <Blocks blocks={s.blocks} />
        </section>
      ))}
      <p className="src-note">Sumber: manuskrip (elemen Word {p.src[0]}–{b.src[1]}) · poster hlm. PDF 4 (ringkasan).</p>
      <div className="act-actions"><PosterButton page={posterPageForPart("protokol")} /></div>
    </>
  );
}

function DomainPart({ id, activity }: { id: string; activity?: string }) {
  const d = findDomain(id);
  const [open, setOpen] = useState<Set<string>>(() => new Set(activity ? [activity] : []));
  useEffect(() => {
    if (activity) setOpen((s) => new Set(s).add(activity));
  }, [activity]);
  if (!d) return <p>Domain tidak ditemui.</p>;
  const c = DOMAIN_COLORS[d.id];
  const toggle = (aid: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(aid)) n.delete(aid);
      else n.add(aid);
      return n;
    });
  const allOpen = d.activities.every((a) => open.has(a.id));
  return (
    <>
      <header className="dom-head" style={{ "--dc": c.base, "--dc-ink": c.ink, "--dc-soft": c.soft } as CSSProperties}>
        <span className="dom-badge dom-badge-lg">DOMAIN {d.number}</span>
        <h1 className="part-h1">{d.name}</h1>
        <PosterButton page={posterPageForPart(d.id)} />
      </header>

      <section className="dom-sec">
        <h2 className="sec-label">KOMPETENSI DOMAIN</h2>
        <Blocks blocks={d.kompetensi} />
      </section>
      <section className="dom-sec">
        <h2 className="sec-label">PRINSIP PELAKSANAAN</h2>
        <Blocks blocks={d.prinsip} />
      </section>
      <section className="dom-sec">
        <h2 className="sec-label">SENARAI AKTIVITI DOMAIN</h2>
        <ul className="act-index">
          {d.senarai.map((b, i) => {
            const a = d.activities[i];
            return (
              <li key={b.s} data-src={`docx:${b.s}`}>
                <a href={hrefModul(d.id, a?.id)} onClick={() => a && setOpen((s) => new Set(s).add(a.id))}>{blockText(b)}</a>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="act-toolbar">
        <h2 className="part-h2">Aktiviti</h2>
        <button className="btn btn-ghost btn-sm" onClick={() => setOpen(allOpen ? new Set() : new Set(d.activities.map((a) => a.id)))} data-testid="toggle-all">
          {allOpen ? "Tutup semua" : "Buka semua"}
        </button>
      </div>
      {d.activities.map((a) => (
        <ActivityCard key={a.id} act={a} domain={d} open={open.has(a.id)} onToggle={() => toggle(a.id)} />
      ))}
    </>
  );
}

function RujukanPart() {
  const r = content.rujukan;
  return (
    <>
      <h1 className="part-h1">Rujukan</h1>
      <div className="refs">
        <Blocks blocks={r.blocks} />
      </div>
      {content.overrides.map((o) => (
        <p className="src-note" key={o.where}>
          Catatan sumber ({o.id}): {o.reason}
        </p>
      ))}
      <p className="src-note">Sumber: manuskrip (elemen Word {r.src[0]}–{r.src[1]}) · poster hlm. PDF 110.</p>
      <div className="act-actions"><PosterButton page={posterPageForPart("rujukan")} /></div>
    </>
  );
}

export function ResponsiveReader({ part, activity }: { part: string; activity?: string }) {
  const barRef = useRef<HTMLDivElement>(null);
  const idx = Math.max(0, PARTS.findIndex((p) => p.id === part));
  const prev = PARTS[idx - 1];
  const next = PARTS[idx + 1];

  // tatal: ke aktiviti jika ditentukan, jika tidak ke atas
  useEffect(() => {
    if (activity) {
      requestAnimationFrame(() => document.getElementById(`act-${activity}`)?.scrollIntoView({ block: "start", behavior: "instant" }));
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [part, activity]);

  // pastikan chip bahagian aktif kelihatan
  useEffect(() => {
    barRef.current?.querySelector<HTMLElement>(".is-on")?.scrollIntoView({ inline: "center", block: "nearest", behavior: "instant" });
  }, [part]);

  return (
    <div className="resp">
      <nav className="part-bar" ref={barRef} aria-label="Bahagian modul">
        {PARTS.map((p) => (
          <a key={p.id} href={hrefModul(p.id)} className={`part-chip ${p.id === part ? "is-on" : ""}`} aria-current={p.id === part ? "page" : undefined} data-testid={`part-${p.id}`}>
            {p.label}
          </a>
        ))}
      </nav>
      <div className="resp-body" data-part={part}>
        {part === "kulit" && <KulitPart />}
        {part === "singkatan" && <SingkatanPart />}
        {part === "protokol" && <ProtokolPart />}
        {/^D[1-9]$/.test(part) && <DomainPart key={part} id={part} activity={activity} />}
        {part === "rujukan" && <RujukanPart />}
        {!PARTS.some((p) => p.id === part) && <p>Bahagian tidak ditemui.</p>}
      </div>
      <div className="pager">
        {prev ? (
          <a className="btn btn-ghost" href={hrefModul(prev.id)}><IconChevronLeft width={18} height={18} /> {prev.label}</a>
        ) : <span />}
        {next ? (
          <a className="btn btn-ghost" href={hrefModul(next.id)}>{next.label} <IconChevronRight width={18} height={18} /></a>
        ) : <span />}
      </div>
      <p className="src-note resp-foot">
        <Author /> · Sumber kandungan: manuskrip {content.source.date}
      </p>
    </div>
  );
}
