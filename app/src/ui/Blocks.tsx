import { Fragment, type ReactNode } from "react";
import type { Block, Run } from "../data/types";

/** Teks run berformat (tebal/condong). */
function Runs({ runs }: { runs: Run[] }) {
  return (
    <>
      {runs.map(([text, f], i) => {
        let el: ReactNode = text;
        if (f & 2) el = <em>{el}</em>;
        if (f & 1) el = <strong>{el}</strong>;
        return <Fragment key={i}>{el}</Fragment>;
      })}
    </>
  );
}

const isFillLine = (t: string) => /^_{5,}$/.test(t.trim());
const isStep = (t: string) => /^\d+\.\s/.test(t);

export const blockText = (b: Block): string => (b.x !== undefined ? b.x : (b.r ?? []).map((r) => r[0]).join(""));

/**
 * Pemapar blok manuskrip. Teks dipaparkan VERBATIM (tiada ringkasan).
 * Baris isian murid (garis bawah sahaja) dipaparkan sebagai garis kosong boleh ditulis.
 * `data-src` = indeks elemen dokumen Word sumber (kebolehjejakan).
 */
export function Blocks({ blocks, level = 4 }: { blocks: Block[]; level?: 3 | 4 | 5 }) {
  return (
    <>
      {blocks.map((b) => {
        const text = blockText(b);
        const body = b.x !== undefined ? b.x : <Runs runs={b.r ?? []} />;
        if (b.t === "h2" || b.t === "h3") {
          const L = (b.t === "h2" ? level : level + 1) as 3 | 4 | 5 | 6;
          const Tag = `h${L}` as "h3" | "h4" | "h5" | "h6";
          return (
            <Tag key={b.s} className={`blk-h blk-${b.t}`} data-src={`docx:${b.s}`}>
              {body}
            </Tag>
          );
        }
        if (isFillLine(text)) {
          return <div key={b.s} className="fill-line" data-src={`docx:${b.s}`} aria-hidden="true" />;
        }
        return (
          <p key={b.s} className={isStep(text) ? "blk-p blk-step" : "blk-p"} data-src={`docx:${b.s}`}>
            {body}
          </p>
        );
      })}
    </>
  );
}
