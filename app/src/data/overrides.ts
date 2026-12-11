/**
 * Keputusan pemilik projek yang menimpa/menambah kandungan manuskrip.
 * Rujukan: docs/KEPUTUSAN_PROJEK.md. JANGAN ubah tanpa kelulusan.
 */

/** K-03 — format rasmi pengarang. Tanda baca TEPAT; jangan tukar. */
export const AUTHOR = {
  name: "Suryadi bin Lagga",
  quals: "K.B.; P.A.",
  /** K.B.; P.A. lebih kecil 2 pt daripada nama (reka bentuk asal) */
  qualsSizeDeltaPt: -2,
} as const;

/** Nama penuh modul (arahan asal + K-03). */
export const MODULE_TITLE = "Modul Pengembangan Sahsiah melalui Latihan Tingkah Laku Aktif";
export const MODULE_SHORT = "PESALTA";
export const MODULE_TAGLINE = "42 aktiviti • 9 domain • Murid Tahun 1–6";

/** K-04 — Kod HENTI (sumber: halaman PDF 4; "&" diseragamkan kepada "dan"). */
export const KOD_HENTI = {
  term: "Kod HENTI",
  text: "Kod HENTI – Arahan untuk berhenti bergerak; murid pandang ke hadapan dan tangan direhatkan.",
  source: { pdfPage: 4, printed: "iii" },
} as const;

/** Senarai Singkatan — sumber: halaman PDF 3 (ii). Hanya tiga entri; Kod HENTI TIDAK termasuk. */
export const SENARAI_SINGKATAN = {
  source: { pdfPage: 3, printed: "ii" },
  items: [
    { abbr: "PA", meaning: "Sistem pembesar suara (Public Address)" },
    { abbr: "LDK Mikro", meaning: "Latihan dalam kumpulan mikro" },
    { abbr: "MBPK", meaning: "Murid Berkeperluan Pendidikan Khas" },
  ],
} as const;

/** Warna domain (selaras palet PESALTA). `ink` = versi gelap untuk teks atas latar cerah (kontras). */
export const DOMAIN_COLORS: Record<string, { base: string; ink: string; soft: string }> = {
  D1: { base: "#10B981", ink: "#047857", soft: "#D1FAE5" },
  D2: { base: "#38BDF8", ink: "#0369A1", soft: "#E0F2FE" },
  D3: { base: "#22C55E", ink: "#15803D", soft: "#DCFCE7" },
  D4: { base: "#FBBF24", ink: "#92400E", soft: "#FEF3C7" },
  D5: { base: "#A78BFA", ink: "#6D28D9", soft: "#EDE9FE" },
  D6: { base: "#F472B6", ink: "#BE185D", soft: "#FCE7F3" },
  D7: { base: "#06B6D4", ink: "#0E7490", soft: "#CFFAFE" },
  D8: { base: "#34D399", ink: "#047857", soft: "#D1FAE5" },
  D9: { base: "#60A5FA", ink: "#1D4ED8", soft: "#DBEAFE" },
};
