export type ReadMode = "responsif" | "poster";
const KEY = "pesalta.readMode.v1";

/** Tetapan awal: telefon → Responsif; tablet/komputer → Poster A4. Pilihan guru diingati. */
export function defaultMode(): ReadMode {
  try {
    return window.matchMedia("(min-width: 768px)").matches ? "poster" : "responsif";
  } catch {
    return "responsif";
  }
}

export function loadMode(): ReadMode {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "responsif" || v === "poster") return v;
  } catch {
    /* abaikan */
  }
  return defaultMode();
}

export function saveMode(m: ReadMode) {
  try {
    localStorage.setItem(KEY, m);
  } catch {
    /* abaikan */
  }
}
