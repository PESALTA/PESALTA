import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { cspMetaTag } from "./csp.mjs";

/** CSP hanya untuk binaan produksi (dev server Vite memerlukan skrip sebaris untuk HMR). */
function cspPlugin(): Plugin {
  return {
    name: "pesalta-csp",
    apply: "build",
    transformIndexHtml: { order: "post", handler: (html) => html.replace("<head>", `<head>\n    ${cspMetaTag()}`) },
  };
}

// base "./" supaya boleh diterbitkan di sub-laluan (GitHub Pages dsb.). Lihat docs/DEPLOYMENT_PWA.md
// CATATAN: konfigurasi ini BELUM disahkan dengan binaan Vite sebenar (npm registry disekat dalam persekitaran pembangunan).
export default defineConfig({
  base: "./",
  plugins: [react(), cspPlugin()],
  build: { target: "es2022", sourcemap: true },
});
