import { posterPagesOfActivity, content } from "../../data/content";
import type { Activity, Domain } from "../../data/types";
import { DOMAIN_COLORS } from "../../data/overrides";
import { hrefPoster } from "../../nav/route";
import { Blocks, blockText } from "../../ui/Blocks";
import { IconChevronDown, IconImage } from "../../ui/icons";
import { useState, type CSSProperties, type ReactNode } from "react";

interface Props {
  act: Activity;
  domain: Domain;
  open: boolean;
  onToggle: () => void;
}

/** Kaedah ringkas daripada Senarai Aktiviti Domain, cth. "(LDK mikro)". Hanya dibaca daripada manuskrip. */
function methodTag(domain: Domain, id: string): string | null {
  const line = domain.senarai.map(blockText).find((t) => t.startsWith(id));
  const m = line?.match(/\(([^)]+)\)\s*$/);
  return m ? m[1] : null;
}

const pad = (n: number) => String(n).padStart(2, "0");

function LampiranItem({ code, kind, page, children }: { code: string; kind: string; page?: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className={`lamp ${open ? "is-open" : ""}`} data-testid={`lampiran-${code}`}>
      <div className="lamp-head">
        <button className="lamp-toggle" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <span className="lamp-title">
            Lampiran {code} <span className="lamp-kind">• {kind}</span>
          </span>
          <IconChevronDown className="chev" width={20} height={20} />
        </button>
        {page ? (
          <a className="btn btn-sm btn-ghost" href={hrefPoster(page)}>
            <IconImage width={16} height={16} /> Poster hlm. {page}
          </a>
        ) : null}
      </div>
      {open && <div className="lamp-body">{children}</div>}
    </section>
  );
}

export function ActivityCard({ act, domain, open, onToggle }: Props) {
  const color = DOMAIN_COLORS[domain.id];
  const pages = posterPagesOfActivity(act.id);
  const tag = methodTag(domain, act.id);
  const style = { "--dc": color.base, "--dc-ink": color.ink, "--dc-soft": color.soft } as CSSProperties;
  const lampPage = new Map(pages.lampiran.map((l) => [l.code, l.page]));
  const hdr = act.header;

  return (
    <article id={`act-${act.id}`} className={`act ${open ? "is-open" : ""}`} style={style} data-testid={`act-${act.id}`}>
      <button className="act-head" aria-expanded={open} aria-controls={`act-body-${act.id}`} onClick={onToggle}>
        <span className="act-num" aria-hidden="true">{pad(act.number)}</span>
        <span className="act-titles">
          <span className="act-kicker">AKTIVITI {pad(act.number)} · {hdr.code}</span>
          <span className="act-title">{act.title}</span>
          <span className="act-chips">
            {tag && <span className="chip chip-dc">{tag}</span>}
            <span className="chip">30 minit</span>
          </span>
        </span>
        <IconChevronDown className="chev" width={22} height={22} />
      </button>

      {open && (
        <div className="act-body" id={`act-body-${act.id}`}>
          <p className="act-domain">
            {hdr.code} | DOMAIN {hdr.domainNo}: {hdr.domainName}
          </p>
          <div className="act-actions">
            <a className="btn btn-primary btn-sm" href={hrefPoster(pages.activity)} data-testid={`poster-link-${act.id}`}>
              <IconImage width={18} height={18} /> Lihat Poster Asal
            </a>
          </div>

          <dl className="meta">
            {act.meta.map((m) => (
              <div className="meta-row" key={m.label}>
                <dt>{m.label}</dt>
                <dd>{m.value}</dd>
              </div>
            ))}
          </dl>

          {act.sections.map((s) => (
            <section className="act-sec" key={s.s} data-src={`docx:${s.s}`}>
              <h4 className="act-sec-title">{s.title}</h4>
              <Blocks blocks={s.blocks} />
            </section>
          ))}

          {act.lampiran.length > 0 && (
            <div className="lamp-list">
              {act.lampiran.map((l) => (
                <LampiranItem key={l.code} code={l.code} kind={l.kind} page={lampPage.get(l.code)}>
                  <Blocks blocks={l.blocks} level={4} />
                </LampiranItem>
              ))}
            </div>
          )}

          <p className="src-note">
            Sumber: {content.source.file} ({content.source.date}) · elemen Word {act.src[0]}–{act.src[1]} · poster hlm. PDF {pages.activity}
            {pages.lampiran.length ? `, ${pages.lampiran.map((l) => `${l.page} (Lamp. ${l.code})`).join(", ")}` : ""}
          </p>
        </div>
      )}
    </article>
  );
}
