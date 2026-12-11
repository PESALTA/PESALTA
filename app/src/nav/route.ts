import { useEffect, useState } from "react";

export type Route =
  | { name: "home" }
  | { name: "modul"; part: string; activity?: string }
  | { name: "poster"; page: number }
  | { name: "cari"; activity?: string }
  | { name: "laporan" }
  | { name: "akaun" };

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  switch (parts[0]) {
    case "modul":
      return { name: "modul", part: parts[1] ?? "kulit", activity: parts[2] };
    case "poster": {
      const n = Number(parts[1]);
      return { name: "poster", page: Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1 };
    }
    case "cari":
      return { name: "cari", activity: parts[1] };
    case "laporan":
    case "akaun":
      return { name: parts[0] };
    default:
      return { name: "home" };
  }
}

export const hrefModul = (part: string, activity?: string) => `#/modul/${part}${activity ? `/${activity}` : ""}`;
export const hrefPoster = (page: number) => `#/poster/${page}`;

export function navigate(href: string, replace = false) {
  if (replace) {
    history.replaceState(null, "", href);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else {
    location.hash = href.replace(/^#/, "");
  }
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(location.hash));
  useEffect(() => {
    const on = () => setRoute(parseHash(location.hash));
    window.addEventListener("hashchange", on);
    // Segerak semula: komponen anak (cth. ReaderPage) boleh menukar hash sebelum pendengar ini dipasang.
    on();
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}
