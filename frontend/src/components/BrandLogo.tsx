interface BrandLogoProps {
  variant?: "on-orange" | "on-light" | "on-dark";
}

export function BrandLogo({ variant = "on-orange" }: BrandLogoProps) {
  const isOnOrange = variant === "on-orange";
  const isOnDark = variant === "on-dark";

  const badgeClasses = isOnOrange
    ? "bg-white text-swiggy-orange"
    : "bg-swiggy-orange text-white";

  const textClasses = isOnOrange
    ? "text-white"
    : isOnDark
      ? "text-swiggy-orange"
      : "text-swiggy-orange";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`inline-flex h-10 w-10 items-center justify-center rounded-xl shadow-xs ${badgeClasses}`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor">
          <path d="M12 2.5C7.86 2.5 4.5 5.8 4.5 9.88c0 4.86 6.23 10.7 6.95 11.35a.82.82 0 0 0 1.1 0c.72-.65 6.95-6.49 6.95-11.35C19.5 5.8 16.14 2.5 12 2.5Zm0 10.38a3.13 3.13 0 1 1 0-6.26 3.13 3.13 0 0 1 0 6.26Z" />
        </svg>
      </span>
      <span className={`text-2xl font-extrabold tracking-tight ${textClasses}`}>
        Campus Drops
      </span>
    </div>
  );
}