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
  'fy2-energia': (
    <>
      <path className="line" d="M6 68h108" />
      <path className="fill" d="M0 22h34v22L0 34z" />
      <path className="line" d="M34 14l10 48M34 22v20" />
      <path className="wire" d="M38 38h8l18 20h8" />
      <circle className="part" cx="74" cy="58" r="8" />
      <path className="line" d="M74 51v14M67 58h14" />
      <path className="wire" d="M82 58h14V40" />
      <circle className="lit" cx="96" cy="30" r="17" />
      <circle className="part on" cx="96" cy="30" r="9" />
    </>
  ),
  'fy2-hyotysuhde': (
    <>
      <path className="line" d="M18 66V24M10 34h16M12 66l6-20 6 20M60 66V24M52 34h16M54 66l6-20 6 20" />
      <path className="wire" d="M-4 32Q8 40 18 32Q39 46 60 32Q76 42 86 48" />
      <path className="car b" d="M84 66V50l11-9 11 9v16z" />
      <path className="pane" d="M91 53h8v8h-8z" />
      <path className="force" d="M39 20q-4-5 0-9t0-9M47 22q-4-5 0-9t0-9" />
      <path className="line" d="M0 66h120" />
    </>
  ),
  'fy2-tuotanto': (
    <>
      <path className="fill" d="M0 68q30-10 60-4t60-2v18H0z" />
      <path className="line thick" d="M44 66V34" />
      <path className="car" d="M44 34q-7-14-2-28 6 12 2 28zM44 34q15-1 25 9-14 1-25-9zM44 34q-9 12-23 14 7-12 23-14z" />
      <circle className="tyre" cx="44" cy="34" r="3.4" />
      <circle className="lit" cx="96" cy="20" r="17" />
      <circle className="part on" cx="96" cy="20" r="9" />
      <path className="wire" d="M82 60l5-14h24l5 14zM86 53h26M93 46l-2 14M105 46l2 14" />
    </>
  ),
  'fy3-tyo': (
    <>
      <path className="snow" d="M0 62h120v18H0z" />
      <rect className="car b" x="22" y="34" width="34" height="28" rx="3" />
      <path className="force" d="M56 48h40M88 41l8 7-8 7" />
      <path className="dash dark" d="M56 48L84 20" />
      <path className="force g" d="M56 48l25-25M72 23h9v9" />
      <path className="axis" d="M22 72h66M22 68v8M88 68v8" />
    </>
  ),
  'fy3-paine': (
    <>
      <path className="fill" d="M0 24h120v56H0z" />
      <path className="line" d="M0 24q6-5 12 0t12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0" />
      <rect className="car b" x="46" y="44" width="28" height="16" rx="8" />
      <path className="force" d="M60 28v13M56 37l4 5 4-5M60 77V64M56 68l4-5 4 5M26 52h16M38 48l5 4-5 4M94 52H78M82 48l-5 4 5 4" />
      <path className="axis" d="M10 28v46M10 40h5M10 52h5M10 64h5" />
    </>
  ),
  'fy3-sisaenergia': (
    <>
      <path className="line thick" d="M40 12v56h40V12" />
      <rect className="car b" x="42" y="30" width="36" height="7" rx="2" />
      <path className="force" d="M60 6v20M55 21l5 6 5-6" />
      <circle className="spot" cx="50" cy="48" r="2.6" />
      <circle className="spot" cx="62" cy="44" r="2.6" />
      <circle className="spot" cx="71" cy="54" r="2.6" />
      <circle className="spot" cx="55" cy="60" r="2.6" />
      <circle className="spot" cx="66" cy="62" r="2.6" />
      <path className="red" d="M96 18v34" />
      <circle className="bulb" cx="96" cy="58" r="6" />
    </>
  ),
  'fy3-olomuoto': (
    <>
      <path className="axis" d="M18 8v62h94" />
      <path className="dash dark" d="M60 50h48M18 24h64" />
      <path className="graph i" d="M18 66L32 50H60L84 24h24" />
      <rect className="car b" x="37" y="29" width="16" height="16" rx="3" />
      <path className="line" d="M41 34l5-1M42 40l7-3" />
    </>
  ),
  'fy3-laajeneminen': (
    <>
      <path className="fill" d="M0 58h120v22H0z" />
      <path className="ground-line" d="M0 42h16v38H0zM104 42h16v38h-16z" />
      <path className="joint" d="M8 34h48v8H8zM64 34h48v8H64zM33 42h5v26h-5zM82 42h5v26h-5z" />
      <path className="force" d="M30 22h20M45 17l5 5-5 5M90 22H70M75 17l-5 5 5 5" />
      <circle className="bulb" cx="106" cy="13" r="7" />
    </>
  ),
  'fy3-kaasu': (
    <>
      <path className="axis" d="M20 8v62h92" />
      <path className="graph v" d="M34 16H90" />
      <path className="graph i" d="M34 16C40 46 62 58 106 61" />
      <circle className="spot b" cx="34" cy="16" r="4.4" />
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
  'fy4-energia': (
    <>
      <path className="ground" d="M0 14C14 50 34 68 60 68S106 50 120 14V80H0z" />
      <path className="line" d="M0 14C14 50 34 68 60 68S106 50 120 14" />
      <path className="dash dark" d="M4 24h112" />
      <g transform="translate(29 50) rotate(34)">
      <path className="line" d="M-10-6h20" />
      <circle className="tyre" cx="-5" cy="-3" r="2.6" />
      <circle className="tyre" cx="5" cy="-3" r="2.6" />
      <path className="line" d="M-3-7l2-8 1-8M3-7l-1-8" />
      <circle className="spot" cx="0" cy="-26" r="4" />
      </g>
      <path className="force" d="M52 48l17 10M69 58l-7 1M69 58l-3-6" />
    </>
  ),
  'fy4-tormays': (
    <>
      <path className="ground-line" d="M0 62h120" />
      <rect className="crate" x="14" y="36" width="34" height="18" rx="3" />
      <circle className="tyre" cx="22" cy="57" r="4.5" />
      <circle className="tyre" cx="40" cy="57" r="4.5" />
      <rect className="crate" x="66" y="36" width="34" height="18" rx="3" />
      <circle className="tyre" cx="74" cy="57" r="4.5" />
      <circle className="tyre" cx="92" cy="57" r="4.5" />
      <path className="line" d="M57 28v-8M50 30l-6-6M64 30l6-6" />
      <path className="force" d="M12 20h24M36 20l-7-4M36 20l-7 4" />
      <path className="force g" d="M108 20H84M84 20l7-4M84 20l7 4" />
    </>
  ),
  'fy5-momentti': (
    <>
      <path className="ground-line" d="M0 70h120" />
      <path className="crate" d="M60 46L48 70h24z" />
      <path className="line thick" d="M10 44h100" />
      <rect className="crate" x="14" y="26" width="16" height="16" rx="2" />
      <rect className="crate" x="78" y="16" width="26" height="26" rx="2" />
      <path className="force g" d="M22 8v14M22 22l-4-6M22 22l4-6" />
      <path className="force" d="M91 0v12M91 12l-4-6M91 12l4-6" />
      <circle className="spot" cx="60" cy="46" r="4" />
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
  'fy5-planeetat': (
    <>
      <rect className="pane" width="120" height="80" />
      <circle className="coil" cx="60" cy="42" r="28" />
      <circle className="spot b" cx="60" cy="42" r="14" />
      <path className="force" d="M80 22l14 14M94 36l-1-6M94 36l-6-1" />
      <circle className="joint lit" cx="80" cy="22" r="4" />
    </>
  ),
  'fy5-varahtely': (
    <>
      <path className="axis" d="M44 10v60M44 40h70" />
      <path className="line" d="M44 22C52 22 54 58 62 58S72 22 80 22S90 58 98 58S108 22 114 22" />
      <path className="wire" d="M20 6v6l-8 4 16 5-16 5 16 5-16 5 8 4v4" />
      <rect className="crate" x="10" y="44" width="20" height="18" rx="2" />
    </>
  ),
  'fy5-aallot': (
    <>
      <path className="axis" d="M10 40h100" />
      <path className="line thick" d="M8 40C16 14 26 14 34 40S52 66 60 40S78 14 86 40S104 66 112 40" />
      <circle className="spot" cx="47" cy="59" r="5" />
      <path className="force" d="M60 12h26M86 12l-6-4M86 12l-6 4" />
    </>
  ),
  'fy5-interferenssi': (
    <>
      <path className="line thick" d="M12 40C24 8 34 8 46 40S68 72 80 40S102 8 112 40" />
      <path className="wire" d="M12 40C24 72 34 72 46 40S68 8 80 40S102 72 112 40" />
      <circle className="spot b" cx="12" cy="40" r="4" />
      <circle className="spot b" cx="46" cy="40" r="4" />
      <circle className="spot b" cx="80" cy="40" r="4" />
      <circle className="spot b" cx="112" cy="40" r="4" />
    </>
  ),
  'fy5-aani': (
    <>
      <path className="part" d="M14 32h12l16-12v40l-16-12h-12z" />
      <path className="line thick" d="M54 30q8 10 0 20" />
      <path className="line thick" d="M68 22q14 18 0 36" />
      <path className="line thick" d="M82 14q20 26 0 52" />
      <path className="wire" d="M97 8q26 32 0 64" />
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
  'fy6-akku': (
    <>
      <rect className="crate" x="18" y="24" width="78" height="36" rx="6" />
      <path className="part" d="M96 34h7v16h-7z" />
      <path className="fill" d="M24 30h16v24h-16z" />
      <path className="fill" d="M44 30h16v24h-16z" />
      <path className="line thick" d="M80 32l-8 12h10l-8 12" />
    </>
  ),
  'fy6-kentta': (
    <>
      <path className="wire" d="M36 40H84" />
      <path className="wire" d="M34 34C46 14 74 14 86 34" />
      <path className="wire" d="M34 46C46 66 74 66 86 46" />
      <path className="wire" d="M22 34C18 20 14 12 8 6M22 46C18 60 14 68 8 74M98 34C102 20 106 12 112 6M98 46C102 60 106 68 112 74" />
      <circle className="spot" cx="28" cy="40" r="10" />
      <circle className="spot b" cx="92" cy="40" r="10" />
    </>
  ),
  'fy6-kondensaattori': (
    <>
      <path className="wire" d="M10 40H50M70 40H110" />
      <path className="line thick" d="M50 12V68" />
      <path className="line thick" d="M70 12V68" />
      <path className="bulb" d="M33 20h10v3H33zM36.500 16.500h3v10h-3zM33 57h10v3H33zM36.500 53.500h3v10h-3z" />
      <path className="minus" d="M77 20h10v3H77zM77 57h10v3H77z" />
    </>
  ),
  'fy6-diodi': (
    <>
      <path className="wire" d="M10 46H44M72 46H110" />
      <path className="part on" d="M44 28L72 46L44 64z" />
      <path className="line thick" d="M72 27V65" />
      <path className="line" d="M66 24L78 10M78 26L90 12" />
    </>
  ),
  'fy7-magneetit': (
    <>
      <path className="axis" d="M88 36C116-2 4-2 32 36M88 44C116 82 4 82 32 44M88 38C104 14 16 14 32 38M88 42C104 66 16 66 32 42M88 40H112M8 40H32" />
      <path className="south" d="M32 31H60V49H32z" />
      <path className="north" d="M60 31H88V49H60z" />
    </>
  ),
  'fy7-hiukkanen': (
    <>
      <path className="axis" d="M16 14l6 6m0-6l-6 6M42 14l6 6m0-6l-6 6M68 14l6 6m0-6l-6 6M94 14l6 6m0-6l-6 6M16 37l6 6m0-6l-6 6M42 37l6 6m0-6l-6 6M68 37l6 6m0-6l-6 6M94 37l6 6m0-6l-6 6M16 60l6 6m0-6l-6 6M42 60l6 6m0-6l-6 6M68 60l6 6m0-6l-6 6M94 60l6 6m0-6l-6 6" />
      <path className="graph" d="M60 68A27 27 0 1 1 87 41" />
      <circle className="spot" cx="87" cy="42" r="7" />
    </>
  ),
  'fy7-johdin': (
    <>
      <path className="line" d="M60 14A26 26 0 0 1 60 66" />
      <path className="line" d="M60 66A26 26 0 0 1 60 14" />
      <path className="joint" d="M56 8l11 6-11 6zM64 60l-11 6 11 6z" />
      <circle className="coil" cx="60" cy="40" r="11" />
      <path className="wire" d="M55 35l10 10m0-10l-10 10" />
    </>
  ),
  'fy7-induktio': (
    <>
      <path className="coil" d="M62 22a6 18 0 0 0 0 36M74 22a6 18 0 0 0 0 36M86 22a6 18 0 0 0 0 36M98 22a6 18 0 0 0 0 36" />
      <path className="south" d="M6 31H27V49H6z" />
      <path className="north" d="M27 31H48V49H27z" />
      <path className="force" d="M14 66H46M38 60l9 6-9 6" />
    </>
  ),
  'fy7-generaattori': (
    <>
      <path className="axis" d="M12 40H108" />
      <path className="graph v" d="M12 40C20 8 28 8 36 40S52 72 60 40S76 8 84 40S100 72 108 40" />
      <path className="dash dark" d="M12 16H108M12 64H108" />
    </>
  ),
  'fy7-sateily': (
    <>
      <path className="axis" d="M14 68V12M14 68H110" />
      <path className="graph" d="M16 66C28 64 32 14 46 14C62 14 66 56 108 62" />
      <path className="graph v" d="M20 66C40 64 48 40 62 40C76 40 84 60 108 64" />
    </>
  ),
  'fy7-valo': (
    <>
      <path className="axis" d="M10 40H110" />
      <path className="line dash" d="M60 8V72" />
      <path className="fill" d="M10 40H110V72H10z" />
      <path className="graph" d="M20 10L60 40L78 72" />
      <path className="graph b" d="M60 40L100 10" />
    </>
  ),
  'fy7-hila': (
    <>
      <path className="graph" d="M8 40H46" />
      <path className="line thick" d="M46 14V34M46 38V42M46 46V66" />
      <path className="graph b" d="M50 40L104 14M50 40L104 40M50 40L104 66" />
      <circle className="spot b" cx="106" cy="14" r="4.500" />
      <circle className="spot b" cx="106" cy="40" r="4.500" />
      <circle className="spot b" cx="106" cy="66" r="4.500" />
    </>
  ),
  'fy8-fotoni': (
    <>
      <path className="line thick" d="M52 12V68" />
      <path className="graph b" d="M6 18q4-9 8 0t8 0 8 0 8 0 6 2" />
      <path className="graph b" d="M6 34q4-9 8 0t8 0 8 0 8 0 6 2" />
      <circle className="spot" cx="78" cy="24" r="5" />
      <circle className="spot" cx="98" cy="40" r="5" />
      <path className="line" d="M58 28L70 25M58 38L90 40" />
      <path className="graph" d="M6 58q8-10 16 0t16 0 8 0" />
    </>
  ),
  'fy8-atomi': (
    <>
      <path className="line thick" d="M12 68H66M12 38H66M12 24H66M12 16H66" />
      <path className="graph" d="M39 26V60M32 53L39 61L46 53" />
      <circle className="spot" cx="39" cy="17" r="5" />
      <path className="graph b" d="M74 44q4-10 8 0t8 0 8 0 8 0 6 2" />
    </>
  ),
  'fy8-ydin': (
    <>
      <circle className="bulb" cx="38" cy="32" r="9" />
      <circle className="fill" cx="52" cy="38" r="9" />
      <circle className="fill" cx="36" cy="48" r="9" />
      <circle className="bulb" cx="50" cy="53" r="9" />
      <circle className="fill" cx="26" cy="41" r="9" />
      <circle className="bulb" cx="41" cy="42" r="9" />
      <path className="line" d="M64 34L88 22" />
      <circle className="bulb" cx="98" cy="18" r="6" />
      <circle className="fill" cx="106" cy="23" r="6" />
    </>
  ),
  'fy8-hajoaminen': (
    <>
      <path className="axis" d="M14 8V68H110" />
      <path className="graph" d="M14 14C24 40 44 60 108 65" />
      <path className="dash dark" d="M14 41H31V68" />
      <circle className="spot" cx="31" cy="41" r="4.500" />
    </>
  ),
  'fy8-reaktiot': (
    <>
      <path className="axis" d="M12 8V68H112" />
      <path className="graph" d="M15 62C20 30 26 18 44 15C66 13 90 20 110 27" />
      <circle className="spot" cx="44" cy="15" r="4.500" />
      <path className="line" d="M22 64Q24 40 34 26M108 34Q86 30 66 24" />
      <path className="line" d="M29 28L35 25L35 32M71 21L65 24L70 29" />
    </>
  ),
  'fy8-ionisoiva': (
    <>
      <circle className="spot" cx="16" cy="40" r="7" />
      <path className="line thick" d="M44 12V68M70 12V68M96 12V68" />
      <path className="graph" d="M24 24H41" />
      <path className="graph b" d="M24 40H67" />
      <path className="graph v" d="M24 56q5-9 10 0t10 0 10 0 10 0 10 0 10 0 10 0 10 0 8-4" />
    </>
  ),
  'fy8-hiukkaset': (
    <>
      <circle className="line" cx="60" cy="40" r="32" />
      <circle className="bulb" cx="47" cy="48" r="9" />
      <circle className="minus" cx="73" cy="48" r="9" />
      <circle className="bulb" cx="60" cy="26" r="9" />
      <path className="graph" d="M54 41l3-7M66 41l-3-7M57 49h6" />
    </>
  ),
  'fy8-kosmos': (
    <>
      <circle className="spot" cx="60" cy="40" r="5" />
      <path className="graph b" d="M44 48C38 34 52 24 68 30M76 32C82 46 68 56 52 50" />
      <path className="line" d="M34 28L18 18M86 28L102 18M34 52L18 62M86 52L102 62" />
      <path className="line" d="M18 26L18 18L27 18M102 26L102 18L93 18M18 54L18 62L27 62M102 54L102 62L93 62" />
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
