import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { partForPosterPage, posterPageForPart } from "../data/content";
import { hrefModul, hrefPoster, navigate, parseHash, type Route } from "../nav/route";
import { IconPoster, IconReading } from "../ui/icons";
import { loadMode, saveMode, type ReadMode } from "./mode";
import { PosterReader } from "./poster/PosterReader";
import { ResponsiveReader } from "./responsive/ResponsiveReader";

type ReaderRoute = Extract<Route, { name: "home" | "modul" | "poster" }>;

/** Penyelaras dua mod bacaan; kedua-duanya mengekalkan susunan modul asal. */
export function ReaderPage({ route }: { route: ReaderRoute }) {
  // "#/" -> pergi ke mod pilihan guru (atau tetapan awal mengikut saiz skrin)
  useEffect(() => {
    if (route.name === "home") {
      const m = loadMode();
      navigate(m === "poster" ? hrefPoster(1) : hrefModul("kulit"), true);
    }
  }, [route.name]);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById("topbar-slot")), []);
  if (route.name === "home") return null;

  const mode: ReadMode = route.name === "poster" ? "poster" : "responsif";

  const switchTo = (target: ReadMode) => {
    if (target === mode) return;
    saveMode(target);
    if (target === "poster" && route.name === "modul") {
      navigate(hrefPoster(posterPageForPart(route.part, route.activity)));
    } else if (target === "responsif" && route.name === "poster") {
      // halaman semasa (URL dikemas kini senyap semasa menatal)
      const cur = parseHash(location.hash);
      const page = cur.name === "poster" ? cur.page : route.page;
      const { part, activity } = partForPosterPage(page);
      navigate(hrefModul(part, activity));
    }
  };

  return (
    <div className="reader">
      {slot && createPortal(
    <div className="seg" role="group" aria-label="Mod pembacaan">
      <button className={`seg-btn ${mode === "responsif" ? "is-on" : ""}`} aria-pressed={mode === "responsif"} aria-label="Mod Bacaan Responsif" onClick={() => switchTo("responsif")} data-testid="mode-responsif">
        <IconReading width={18} height={18} /> <span className="lbl-long">Bacaan Responsif</span><span className="lbl-short">Bacaan</span>
      </button>
      <button className={`seg-btn ${mode === "poster" ? "is-on" : ""}`} aria-pressed={mode === "poster"} aria-label="Mod Poster A4" onClick={() => switchTo("poster")} data-testid="mode-poster">
        <IconPoster width={18} height={18} /> <span className="lbl-long">Poster A4</span><span className="lbl-short">Poster</span>
      </button>
    </div>,
    slot,
  )}
      {route.name === "poster" ? <PosterReader page={route.page} /> : <ResponsiveReader part={route.part} activity={route.activity} />}
    </div>
  );
}
