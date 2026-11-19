// Drawn coin tiles, 18 Nov ruling: proper coins, never letter squares, and
// never a gray one that reads disabled. Real coin art stayed out of reach
// (image credits and stock libraries all refused), so the shop draws its own:
// one template, five faces, palette colours only, ticker root on the face.
// Rendered inline in the DOM on purpose, so Fredoka and the CSS variables
// apply to the svg. Faces are fixed like the old medallion colours were.
const FACES = {
  NVDAc: { face: "var(--amber)", mark: "var(--ink)", root: "NVDA" },
  MSTRc: { face: "var(--teal)", mark: "var(--surface)", root: "MSTR" },
  AAPLc: { face: "var(--ink)", mark: "var(--surface)", root: "AAPL" },
  TSLAc: { face: "var(--cherry)", mark: "var(--surface)", root: "TSLA" },
  CRWVc: { face: "var(--floor)", mark: "var(--ink)", root: "CRWV" },
};

const FALLBACK = { face: "var(--field)", mark: "var(--ink)", root: "?" };

export default function CoinArt({ symbol }) {
  const f = FACES[symbol] || FALLBACK;
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {/* rim, milled edge, one shine arc, ticker on the face */}
      <circle cx="50" cy="50" r="47" fill={f.face} stroke="var(--ink)" strokeWidth="5" />
      <circle
        cx="50"
        cy="50"
        r="38"
        fill="none"
        stroke={f.mark}
        strokeWidth="2.5"
        strokeDasharray="2 6"
        strokeLinecap="round"
        opacity="0.85"
      />
      <path
        d="M24 33 A 32 32 0 0 1 43 18"
        fill="none"
        stroke={f.mark}
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.5"
      />
      <text
        x="50"
        y="51"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="var(--font-heading)"
        fontWeight="700"
        fontSize="24"
        letterSpacing="0.5"
        fill={f.mark}
      >
        {f.root}
      </text>
    </svg>
  );
}
