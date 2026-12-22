/** A small picture of what a lesson is about, for the lists. */
const ART: Record<string, JSX.Element> = {
  'fy5-kaarteessa': (
    <>
      <path className="road" d="M44 84V66a36 36 0 0 1 36-36h48" />
      <path className="dash" d="M44 84V66a36 36 0 0 1 36-36h48" />
      <g transform="translate(54.5 40.5) rotate(-45)">
        <rect className="car" x="-12" y="-6" width="24" height="12" rx="3.5" />
        <path className="pane" d="M3.5-4.5H7v9H3.5z" />
      </g>
      <path className="force" d="M58 44l16 16M66 60.5h8.5V52" />
    </>
  ),
  'fy6-mittarit': (
    <>
      <path className="wire" d="M24 58V24h22M74 24h22v34H72M48 58H24" />
      <circle className="lit" cx="60" cy="24" r="22" />
      <circle className="part on" cx="60" cy="24" r="12" />
      <path className="line" d="M51.5 15.5l17 17M68.5 15.5l-17 17" />
      <path className="line" d="M54 49v18" />
      <path className="line thick" d="M62 53v10" />
      <path className="line" d="M48 58h6M62 58h10" />
      <circle className="part" cx="96" cy="41" r="11" />
      <text x="96" y="45.5" textAnchor="middle">
        A
      </text>
    </>
  ),
}

export default function Thumb({ id }: { id: string }) {
  return (
    <svg className="sim-thumb" viewBox="0 0 120 80" preserveAspectRatio="xMidYMid slice" aria-hidden focusable="false">
      <rect className="ground" width="120" height="80" />
      {ART[id]}
    </svg>
  )
}
