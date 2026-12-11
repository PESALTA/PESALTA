import { AUTHOR } from "../data/overrides";

/**
 * K-03: "Suryadi bin Lagga K.B.; P.A." — tanda baca tepat.
 * "K.B.; P.A." lebih kecil 2 pt daripada nama (calc(1em - 2pt)).
 */
export function Author({ className = "" }: { className?: string }) {
  return (
    <span className={`author ${className}`} data-testid="author">
      <span className="author-name">{AUTHOR.name}</span>{" "}
      <span className="author-quals" style={{ fontSize: "calc(1em - 2pt)" }}>
        {AUTHOR.quals}
      </span>
    </span>
  );
}
