const HORNS =
  "M1 47C5 27 1 12-13 1 8 0 23 11 25 31zM47 47C43 27 47 12 61 1 40 0 25 11 23 31z";

/** Wordmark. The A wears goat horns; on its own it is the app icon (public/favicon.svg). */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 -3 400 102" role="img" aria-label="CHAPS" className={className}>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="18"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M61 38A29 29 0 1 0 61 76" />
        <path d="M95 28v58M143 28v58M95 57h48" />
        <path d="M185 86V54a24 24 0 0 1 48 0v32M185 70h48" />
        <path d="M275 86V28h22a19 19 0 0 1 0 38h-22" />
        <path d="M385 38C376 24 346 25 346 43c0 18 41 10 41 28 0 19-34 20-43 5" />
      </g>
      <path transform="translate(185 0)" d={HORNS} fill="currentColor" />
    </svg>
  );
}

/**
 * The mascot, a young goat. For empty screens, first steps and finished lists only:
 * never beside a FODMAP rating, a warning or an error.
 */
export function Chapsik({ className }: { className?: string }) {
  const coat = "var(--brand)";
  const light = "#f6dfc4";
  const dark = "var(--foreground)";
  const leaf = "var(--primary)";
  return (
    <svg viewBox="0 0 400 400" aria-hidden="true" className={className}>
      <path d="M92 400c0-86 40-138 108-138s108 52 108 138z" fill={coat} />
      <path d="M160 400c0-60 14-96 40-96s40 36 40 96z" fill={light} />
      <path
        d="M164 96C160 56 134 30 100 28c18 18 26 44 30 80zM236 96c4-40 30-66 64-68-18 18-26 44-30 80z"
        fill={dark}
      />
      <path
        d="M136 128C98 104 60 108 40 134c26 24 64 28 100 16zM264 128c38-24 76-20 96 6-26 24-64 28-100 16z"
        fill="#8c3620"
      />
      <path
        d="M126 134c0-40 30-60 74-60s74 20 74 60c0 36-10 70-20 104-8 28-28 44-54 44s-46-16-54-44c-10-34-20-68-20-104z"
        fill={coat}
      />
      <path
        d="M200 74c-16 0-24 6-24 18l12 96c-26 8-40 26-40 48 0 30 22 48 52 48s52-18 52-48c0-22-14-40-40-48l12-96c0-12-8-18-24-18z"
        fill={light}
      />
      <path d="M184 282c2 26 8 40 18 48 8-10 14-24 14-48z" fill={light} />
      <ellipse cx="153" cy="152" rx="10" ry="13" fill={dark} />
      <ellipse cx="247" cy="152" rx="10" ry="13" fill={dark} />
      <circle cx="156" cy="147" r="3.5" fill="#fff" />
      <circle cx="250" cy="147" r="3.5" fill="#fff" />
      <g fill="none" strokeLinecap="round">
        <path d="M184 214q5 7 9 1M216 214q-5 7-9 1" stroke={dark} strokeWidth="5" />
        <path d="M176 247c14 12 34 12 52-4" stroke={dark} strokeWidth="5.5" />
        <path d="M226 244c26 4 48-2 70-18" stroke={leaf} strokeWidth="6" />
      </g>
      <path
        d="M258 245c4-22 18-30 34-30-2 18-14 30-34 30zM264 246c12 16 28 18 42 10-10-14-24-18-42-10zM292 228c4-16 16-24 32-24-2 16-14 26-32 24z"
        fill={leaf}
      />
    </svg>
  );
}
