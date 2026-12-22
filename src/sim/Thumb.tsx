/** A small picture of what a lesson is about, for the lists. */
const ART: Record<string, JSX.Element> = {
  'fy1-mittakaava': (
    <>
      <circle className="ring" cx="60" cy="38" r="30" />
      <circle className="ring in" cx="60" cy="38" r="17" />
      <circle className="spot" cx="60" cy="38" r="4.5" />
      <path className="axis" d="M14 72h92M14 68v8M37 69v6M60 69v6M83 69v6M106 68v8" />
    </>
  ),
  'fy1-mittaus': (
    <>
      <path className="line" d="M34 10h40M54 10v44" />
      <path className="dash dark" d="M22 47A46 46 0 0 0 86 47" />
      <path className="line" d="M54 10L30 46" />
      <circle className="spot" cx="30" cy="47" r="6.5" />
      <path className="axis" d="M12 70h96M20 66v8M36 66v8M52 66v8M68 66v8M84 66v8M100 66v8" />
    </>
  ),
  'fy1-malli': (
    <>
      <path className="axis" d="M22 12v50h82" />
      <path className="graph i" d="M22 62L98 18" />
      <circle className="spot b" cx="36" cy="56" r="4.5" />
      <circle className="spot b" cx="51" cy="42" r="4.5" />
      <circle className="spot b" cx="66" cy="39" r="4.5" />
      <circle className="spot b" cx="81" cy="25" r="4.5" />
    </>
  ),
  'fy4-auto': (
    <>
      <path className="axis" d="M22 14v46h80" />
      <path className="area" d="M22 60l28-34h26l22 34z" />
      <path className="graph v" d="M22 60l28-34h26l22 34" />
      <path className="road" d="M-6 80h132" />
      <g transform="translate(52 71)">
        <path className="car" d="M-15-1v-5l7-2 4-5h9l5 5 6 2v5z" />
        <circle className="tyre" cx="-8" cy="0" r="3.4" />
        <circle className="tyre" cx="9" cy="0" r="3.4" />
      </g>
    </>
  ),
  'fy4-tyonto': (
    <>
      <path className="line" d="M0 62h120" />
      <rect className="car" x="16" y="38" width="30" height="16" rx="3" />
      <rect className="car b" x="74" y="38" width="30" height="16" rx="3" />
      <rect className="car b" x="80" y="29" width="18" height="8" rx="1.5" />
      <path className="line" d="M46 46l4-4 5 8 5-8 5 8 5-8 4 4" />
      <circle className="tyre" cx="23" cy="57" r="4.5" />
      <circle className="tyre" cx="39" cy="57" r="4.5" />
      <circle className="tyre" cx="81" cy="57" r="4.5" />
      <circle className="tyre" cx="97" cy="57" r="4.5" />
      <path className="force" d="M31 20H11M17 14l-6 6 6 6M89 16h20M103 10l6 6-6 6" />
    </>
  ),
  'fy4-kelkka': (
    <>
      <path className="snow" d="M0 60h120v20H0z" />
      <path className="line" d="M20 59h46q11 0 12-10M30 58v-9M58 58v-9M24 49h42" />
      <rect className="car b" x="29" y="28" width="32" height="20" rx="3" />
      <path className="force" d="M78 48l27-17M97 29l8 2-2 8" />
      <path className="dash dark" d="M105 31V48H78" />
      <path className="force g" d="M45 38v34M39 66l6 6 6-6" />
    </>
  ),
  'fy4-kitka': (
    <>
      <path className="ground-line" d="M0 62h120v18H0z" />
      <rect className="crate" x="38" y="26" width="36" height="36" rx="2" />
      <path className="crate-line" d="M38 34h36M38 54h36M50 34v20M62 34v20" />
      <path className="force g" d="M74 44h32M100 38l6 6-6 6" />
      <path className="force" d="M40 66H14M20 60l-6 6 6 6" />
    </>
  ),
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
  'fy6-ohmin-laki': (
    <>
      <path className="axis" d="M22 12v54h84" />
      <path className="graph b" d="M22 66C32 38 52 30 102 24" />
      <path className="graph i" d="M22 66L94 16" />
      {[0.25, 0.5, 0.75].map((k) => (
        <circle key={k} className="spot" cx={22 + 72 * k} cy={66 - 50 * k} r="4" />
      ))}
    </>
  ),
  'fy6-virran-jako': (
    <>
      <path className="wire" d="M4 42h22V20h68v44H26V42M94 42h22" />
      <circle className="lit" cx="60" cy="20" r="17" />
      <circle className="part on" cx="60" cy="20" r="9.5" />
      <path className="line" d="M53.3 13.3l13.4 13.4M66.7 13.3L53.3 26.7" />
      <rect className="part" x="48" y="57" width="24" height="14" />
      <circle className="joint" cx="26" cy="42" r="4.5" />
      <circle className="joint" cx="94" cy="42" r="4.5" />
      <path className="force" d="M4 31h12M12 27l4 4-4 4" />
    </>
  ),
  'fy6-lampo': (
    <>
      <path className="fill" d="M34 32h44v30q0 6-6 6H40q-6 0-6-6z" />
      <path className="line" d="M34 18v44q0 6 6 6h32q6 0 6-6V18" />
      <path className="coil" d="M44 6v48c1-12 5-12 6 0c1-12 5-12 6 0c1-12 5-12 6 0c1-12 5-12 6 0V6" />
      <path className="line" d="M94 58V20" />
      <path className="red" d="M94 58V36" />
      <circle className="bulb" cx="94" cy="60" r="6" />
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
