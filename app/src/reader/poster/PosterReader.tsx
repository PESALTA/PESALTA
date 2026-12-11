import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { posterPages, TOTAL_POSTER_PAGES } from "../../data/content";
import type { PosterPage } from "../../data/types";
import { IconFit, IconZoomIn, IconZoomOut } from "../../ui/icons";

/**
 * Mod Poster A4 — menyusun halaman poster asal secara menegak, nisbah A4 asal.
 * Sumber imej: eksport Canva beresolusi tinggi (docs/ASET_POSTER.md):
 *   md = 1240 px (150 DPI A4), lg = 2480 px (300 DPI A4). Hanya pengecilan, tiada pembesaran.
 * STATUS: aset disahkan muktamad oleh pemilik projek (K-02, 5 Nov 2026).
 */
const A4 = 297 / 210;
const ZOOM_MIN = 0.5;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.25;
const MAX_FIT_WIDTH = 860; // lebar paparan maksimum pada "muat lebar" (skrin lebar)

const TYPE_LABEL: Record<string, string> = {
  kulit_hadapan: "Kulit hadapan",
  isi_kandungan: "Isi Kandungan",
  senarai_singkatan: "Senarai Singkatan",
  protokol: "Protokol Operasi Seragam",
  domain_pembuka: "Pembuka domain",
  aktiviti: "Aktiviti",
  lembaran_murid: "Lembaran murid",
  panduan_guru: "Panduan guru",
  rujukan: "Rujukan",
  kulit_belakang: "Kulit belakang",
};

const pageAlt = (p: PosterPage) => `Halaman poster ${p.n}: ${TYPE_LABEL[p.type]}${p.activity ? ` ${p.activity}` : ""} — ${p.label}`;
const imgSrc = (tier: "md" | "lg", n: number) => `${import.meta.env.BASE_URL}poster/${tier}/${String(n).padStart(3, "0")}.webp`;

interface PageProps {
  p: PosterPage;
  width: number;
  show: boolean;
  tier: "md" | "lg";
}

const PosterPageView = memo(function PosterPageView({ p, width, show, tier }: PageProps) {
  return (
    <figure className="poster-page" data-page={p.n} style={{ width, height: Math.round(width * A4) }}>
      {show ? (
        <img src={imgSrc(tier, p.n)} alt={pageAlt(p)} width={width} height={Math.round(width * A4)} decoding="async" draggable={false} />
      ) : (
        <div className="poster-skel" aria-hidden="true">
          <span>{p.n}</span>
        </div>
      )}
    </figure>
  );
});

export function PosterReader({ page }: { page: number }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [hostW, setHostW] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [visible, setVisible] = useState<Set<number>>(() => new Set([page]));
  const [current, setCurrent] = useState(page);
  const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 3) : 1;

  const fitW = Math.max(240, Math.min(hostW - 24, MAX_FIT_WIDTH));
  const width = Math.round(fitW * zoom);
  const tier: "md" | "lg" = width * dpr > 1240 ? "lg" : "md";

  // ukur lebar bekas
  useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHostW(el.clientWidth));
    ro.observe(el);
    setHostW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // "instant": mengatasi `scroll-behavior: smooth` global supaya lompatan terus tepat (halaman semasa dikira betul)
  const scrollToPage = useCallback((n: number) => {
    const el = hostRef.current?.querySelector<HTMLElement>(`[data-page="${n}"]`);
    el?.scrollIntoView({ block: "start", behavior: "instant" });
  }, []);

  // ke halaman daripada laluan (pautan "Lihat Poster Asal", butang undur)
  const lastRoutePage = useRef<number | null>(null);
  useEffect(() => {
    if (hostW === 0) return;
    if (lastRoutePage.current === page) return;
    lastRoutePage.current = page;
    setVisible((s) => new Set(s).add(page));
    // tunggu reka letak dikira sebelum menatal
    requestAnimationFrame(() => scrollToPage(page));
  }, [page, hostW, scrollToPage]);

  // paparan malas: hanya halaman hampir kelihatan dimuatkan (jimat memori)
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const io = new IntersectionObserver(
      (entries) => {
        setVisible((prev) => {
          const next = new Set(prev);
          for (const e of entries) {
            const n = Number((e.target as HTMLElement).dataset.page);
            if (e.isIntersecting) next.add(n);
            else next.delete(n);
          }
          return next;
        });
      },
      { rootMargin: "120% 0px 120% 0px" },
    );
    host.querySelectorAll<HTMLElement>("[data-page]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [width, hostW > 0]);

  // halaman semasa = yang paling hampir dengan tengah paparan; kemas kini URL tanpa mencetus tatalan
  useEffect(() => {
    let raf = 0;
    const calc = () => {
      raf = 0;
      const mid = window.innerHeight * 0.4;
      let best = current;
      let bestD = Infinity;
      hostRef.current?.querySelectorAll<HTMLElement>("[data-page]").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) return;
        const d = Math.abs((r.top + r.bottom) / 2 - mid);
        if (d < bestD) {
          bestD = d;
          best = Number(el.dataset.page);
        }
      });
      if (best !== current) {
        setCurrent(best);
        history.replaceState(null, "", `#/poster/${best}`);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(calc);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [current]);

  const changeZoom = (z: number) => {
    const keep = current;
    setZoom(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(z * 100) / 100)));
    requestAnimationFrame(() => scrollToPage(keep));
  };

  const jumpOptions = useMemo(
    () =>
      posterPages.map((p) => ({
        n: p.n,
        text: `${p.n}${p.printed ? ` (${p.printed})` : ""} · ${p.activity ? `${p.activity} ` : p.domain && p.type === "domain_pembuka" ? `${p.domain} ` : ""}${p.label}${
          p.lampiran ? ` — Lampiran ${p.lampiran}` : ""
        }`,
      })),
    [],
  );

  const cur = posterPages[current - 1];

  return (
    <div className="poster">
      <div className="poster-bar" role="toolbar" aria-label="Kawalan poster">
        <label className="poster-jump">
          <span className="sr-only">Pergi ke halaman</span>
          <select
            value={current}
            onChange={(e) => {
              const n = Number(e.target.value);
              setVisible((s) => new Set(s).add(n));
              setCurrent(n);
              history.replaceState(null, "", `#/poster/${n}`);
              requestAnimationFrame(() => scrollToPage(n));
            }}
            data-testid="poster-jump"
          >
            {jumpOptions.map((o) => (
              <option key={o.n} value={o.n}>
                {o.text}
              </option>
            ))}
          </select>
        </label>
        <div className="poster-zoom">
          <button className="icon-btn icon-btn-sm" onClick={() => changeZoom(zoom - ZOOM_STEP)} disabled={zoom <= ZOOM_MIN} aria-label="Zum keluar" data-testid="zoom-out">
            <IconZoomOut width={20} height={20} />
          </button>
          <span className="poster-zoom-val" aria-live="polite" data-testid="zoom-val">{Math.round(zoom * 100)}%</span>
          <button className="icon-btn icon-btn-sm" onClick={() => changeZoom(zoom + ZOOM_STEP)} disabled={zoom >= ZOOM_MAX} aria-label="Zum masuk" data-testid="zoom-in">
            <IconZoomIn width={20} height={20} />
          </button>
          <button className="icon-btn icon-btn-sm" onClick={() => changeZoom(1)} aria-label="Muat lebar" data-testid="zoom-fit">
            <IconFit width={20} height={20} />
          </button>
        </div>
        <p className="poster-pos" data-testid="poster-pos">
          Halaman {current} / {TOTAL_POSTER_PAGES}
          {cur?.printed ? ` · cetak ${cur.printed}` : ""}
        </p>
      </div>
      <div className="poster-scroller" ref={hostRef}>
        <div className="poster-stack" style={{ width: Math.max(width, 0) }}>
          {hostW > 0 &&
            posterPages.map((p) => <PosterPageView key={p.n} p={p} width={width} show={visible.has(p.n)} tier={tier} />)}
        </div>
      </div>
    </div>
  );
}
