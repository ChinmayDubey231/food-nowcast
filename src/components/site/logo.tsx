// Logo B, "Tomato pulse": a tomato with a pulse line across it.
export function LogoMark({
  className = "h-[30px] w-[30px]",
}: {
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 40 40"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="20" cy="22.5" rx="15" ry="15" fill="#c8442a" />
      <path
        d="m20 6 2.4 4.2 5.1-.8-2.9 3.9-4.6-1.1-4.6 1.1-2.9-3.9 5.1.8Z"
        fill="#2f7d4a"
      />
      <path
        d="M7.5 23h5l3-6.5 4 13.5 3-10.5 2.3 3.5h7.7"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
