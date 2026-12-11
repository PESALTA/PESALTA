// Content-Security-Policy untuk binaan produksi (mitigasi XSS bagi token dalam localStorage; BUKAN penghapusan risiko).
// Digunakan oleh vite.config.ts (plugin transformIndexHtml, hanya semasa `vite build`) dan oleh harness ujian esbuild.
// `frame-ancestors`, `report-uri` dan `sandbox` TIDAK berfungsi melalui <meta>; tetapkan sebagai pengepala HTTP di hos jika boleh
// (GitHub Pages tidak membenarkan pengepala tersuai — lihat docs/KESELAMATAN_TOKEN.md).
export const GAS_ORIGINS = ["https://script.google.com", "https://script.googleusercontent.com"];

export function buildCsp(extraConnect = []) {
  const d = {
    "default-src": ["'none'"],
    "script-src": ["'self'"], // tiada 'unsafe-inline' / 'unsafe-eval': skrip sebaris & eval disekat
    "style-src": ["'self'", "'unsafe-inline'"], // atribut style React memerlukan 'unsafe-inline' (risiko CSS-injection lebih rendah; tiada pelaksanaan skrip)
    "img-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", ...GAS_ORIGINS, ...extraConnect],
    "manifest-src": ["'self'"],
    "worker-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
  };
  return Object.entries(d).map(([k, v]) => `${k} ${v.join(" ")}`).join("; ");
}

export function cspMetaTag(extraConnect = []) {
  return `<meta http-equiv="Content-Security-Policy" content="${buildCsp(extraConnect)}" />`;
}
