import { useCallback, useState, type ReactNode } from "react";
import { IconMenu } from "../ui/icons";
import { Logo } from "../ui/Logo";
import { Sidebar } from "./Sidebar";
import type { Route } from "./route";

interface Props {
  route: Route;
  schoolName: string;
  children: ReactNode;
}

/** Rangka aplikasi: butang hamburger (kiri atas), logo, kandungan, sidebar terapung. */
export function AppShell({ route, schoolName, children }: Props) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const isReader = route.name === "home" || route.name === "modul" || route.name === "poster";
  return (
    <div className={`shell ${isReader ? "shell-reader" : ""}`}>
      <header className="topbar">
        <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Buka menu" aria-expanded={open} data-testid="hamburger">
          <IconMenu />
        </button>
        <a href="#/" className="topbar-brand" aria-label="PESALTA — kulit modul">
          <Logo width={108} />
        </a>
        <div id="topbar-slot" />
      </header>
      <main id="main" className="main">{children}</main>
      <Sidebar
        open={open}
        onClose={close}
        route={route}
        schoolName={schoolName}
      />
    </div>
  );
}
