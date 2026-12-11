import { useEffect, useRef } from "react";
import { IconClose, IconReport, IconSchool, IconSearch } from "../ui/icons";
import { Logo } from "../ui/Logo";
import type { Route } from "./route";

/** Tiga menu utama SAHAJA (arahan C). Tiada menu tambahan tanpa kelulusan. */
const MENU = [
  { name: "cari", label: "Cari Aktiviti", href: "#/cari", Icon: IconSearch },
  { name: "laporan", label: "Laporan Aktiviti", href: "#/laporan", Icon: IconReport },
  { name: "akaun", label: "Akaun Sekolah", href: "#/akaun", Icon: IconSchool },
] as const;

interface Props {
  open: boolean;
  onClose: () => void;
  route: Route;
  schoolName: string;
}

/**
 * Sidebar terapung (glassmorphism) di atas kandungan — tidak menolak kandungan.
 * Ditutup dengan butang X, klik di luar kawasan, atau kekunci Escape.
 */
export function Sidebar({ open, onClose, route, schoolName }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <div className={`sidebar-layer ${open ? "is-open" : ""}`} aria-hidden={!open}>
      <div className="sidebar-backdrop" data-testid="sidebar-backdrop" onClick={onClose} />
      <aside className="sidebar" role="dialog" aria-modal="true" aria-label="Menu utama" data-testid="sidebar">
        <div className="sidebar-head">
          <a href="#/" onClick={onClose} aria-label="Ke kulit modul PESALTA">
            <Logo width={150} />
          </a>
          <button ref={closeRef} className="icon-btn" onClick={onClose} aria-label="Tutup menu" data-testid="sidebar-close" tabIndex={open ? 0 : -1}>
            <IconClose />
          </button>
        </div>
        <nav className="sidebar-nav">
          {MENU.map(({ name, label, href, Icon }) => (
            <a
              key={name}
              href={href}
              className={`nav-item ${route.name === name ? "is-active" : ""}`}
              aria-current={route.name === name ? "page" : undefined}
              onClick={onClose}
              tabIndex={open ? 0 : -1}
            >
              <span className="nav-ico"><Icon /></span>
              <span>{label}</span>
            </a>
          ))}
        </nav>
        <div className="sidebar-foot">
          <p className="sidebar-school">{schoolName}</p>
        </div>
      </aside>
    </div>
  );
}
