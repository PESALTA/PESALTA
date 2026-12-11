/** Logo rasmi PESALTA — tanpa mengubah bentuk/nisbah (3:1). Hanya saiz paparan. */
export function Logo({ width = 180, className = "" }: { width?: number; className?: string }) {
  const src = width > 300 ? "brand/logo-1086.png" : "brand/logo-543.png";
  return (
    <img
      className={`logo ${className}`}
      src={`${import.meta.env.BASE_URL}${src}`}
      alt="PESALTA"
      width={width}
      height={Math.round(width / 3)}
      decoding="async"
    />
  );
}
