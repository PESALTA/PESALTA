import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-500.css";
import "@fontsource/poppins/latin-600.css";
import "@fontsource/poppins/latin-700.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/layout.css";
import "./styles/reader.css";
import "./styles/poster.css";
import "./styles/cari.css";
import "./styles/print.css";
import App from "./App";

// Selepas penerbitan baharu, fail JS lama (nama berhash) dibuang daripada GitHub Pages. Tab yang masih memegang
// versi lama akan gagal memuat bahagian seperti Cari Aktiviti: muat semula SEKALI untuk mendapatkan versi terkini.
// Dikawal supaya tiada gelung muat semula (sekali setiap 30 s) dan tidak dilakukan semasa luar talian.
const RELOAD_KEY = "pesalta.reloadForUpdate";
window.addEventListener("vite:preloadError", (e) => {
  if (navigator.onLine === false) return;
  let last = 0;
  try {
    last = Number(sessionStorage.getItem(RELOAD_KEY)) || 0;
    if (Date.now() - last < 30_000) return; // sudah cuba baru-baru ini: biarkan ralat asal
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return; // tiada sessionStorage: elak risiko gelung
  }
  e.preventDefault();
  window.location.reload();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
