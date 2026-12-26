// Original artwork for the landing page, drawn in code. Decorative, so hidden from VoiceOver.

const wave = (y: number, shift: number) =>
  `M-80 ${y}${Array.from({ length: 14 }, (_, i) => `q60 ${i % 2 ? 16 : -16} 120 0`).join("")}V900H-80Z`.replace("M-80", `M${-80 - shift}`)

/** A lighthouse throws its light like a projector, and friends on the headland watch. */
export function LampScene({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 1440 880" preserveAspectRatio="xMaxYMax slice" className={className}>
      <rect width="1440" height="880" fill="#F7B267" />
      <path d="M0 250h1440v400H0z" fill="#F79D65" />
      <path d="M0 410h1440v240H0z" fill="#F4845F" />
      <path d="M0 520h1440v130H0z" fill="#F27059" />
      <circle cx="850" cy="600" r="196" fill="#FFD9A0" />
      <circle cx="850" cy="600" r="150" fill="#FFEBC9" />
      <path d="M1138 232 0 -60V560Z" fill="#FFF3DC" opacity=".55" />
      <path d="M1138 232 0 60V420Z" fill="#FFFBF2" opacity=".8" />
      <g fill="#FFE9D2" opacity=".75">
        <path d="M560 470h210a22 22 0 0 0 0-44h-22a40 40 0 0 0-76-10 34 34 0 0 0-56 10h-56a22 22 0 0 0 0 44z" />
        <path d="M1250 380h150a18 18 0 0 0 0-36h-20a32 32 0 0 0-60-6 26 26 0 0 0-42 6h-28a18 18 0 0 0 0 36z" />
      </g>
      <path d={wave(600, 0)} fill="#2C5F7C" />
      <path d={wave(650, 50)} fill="#244C6B" />
      <path d={wave(708, 10)} fill="#1D3B59" />
      <path d={wave(770, 70)} fill="#172C47" />
      <path d={wave(830, 30)} fill="#112238" />
      <g stroke="#FFD9A0" strokeWidth="5" strokeLinecap="round" opacity=".85">
        <path d="M740 632h90M860 632h64M790 652h120M700 672h70M800 676h54M880 672h70M770 700h96M840 722h70M790 744h44" />
      </g>
      {/* A small boat on its way in. */}
      <g transform="translate(44 -4)">
        <path d="M604 622h92l-16 26h-62z" fill="#8C2F39" />
        <path d="M648 614v-78l42 70z" fill="#FFF3DC" />
        <path d="M642 614v-62l-30 54z" fill="#F7B267" />
      </g>
      {/* The headland. */}
      <path d="M900 880c30-92 74-122 128-150 34-60 96-78 160-82 96-8 180 14 252 62v170z" fill="#0E2A2B" />
      <path d="M1000 880c10-64 50-96 110-116 70-22 200-18 330 40v76z" fill="#143B39" />
      {/* The keeper's house. */}
      <path d="M1216 584h96v72h-96z" fill="#FFF3DC" />
      <path d="M1204 588l60-44 60 44z" fill="#8C2F39" />
      <path d="M1236 606h22v22h-22zM1272 606h22v22h-22z" fill="#F7B267" />
      {/* The tower. */}
      <path d="M1104 268h68l22 388h-112z" fill="#FFF8EA" />
      <path d="M1148 268h24l22 388h-34z" fill="#E3D3BC" />
      <path d="M1098.600 364h78.900l4.400 78h-87.700zM1089.800 520h96.500l4.400 78h-105.300z" fill="#1F4E5F" />
      <path d="M1126 656v-36a12 12 0 0 1 24 0v36z" fill="#0E2A2B" />
      <path d="M1086 256h104v14h-104z" fill="#0E2A2B" />
      <path d="M1108 206h60v50h-60z" fill="#FFF3B8" />
      <path d="M1108 206h6v50h-6zM1135 206h6v50h-6zM1162 206h6v50h-6z" fill="#0E2A2B" />
      <path d="M1100 206a38 38 0 0 1 76 0z" fill="#8C2F39" />
      <path d="M1135 146h6v24h-6z" fill="#0E2A2B" />
      {/* Friends on the grass, facing the light. */}
      {[["#FFD166", 986, 738], ["#EF6F6C", 1012, 726], ["#7FC8A9", 1038, 716], ["#A7B8F0", 1063, 706]].map(([color, x, y]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <path d="M-10 26v-12a10 10 0 0 1 20 0v12z" fill={color as string} />
          <circle cy="-3" r="7.500" fill="#3A1F1B" />
        </g>
      ))}
    </svg>
  )
}

/** A made-up film still: a lit tent under a big moon. */
export function TentScene({ className }: { className?: string }) {
  const stars = Array.from({ length: 46 }, (_, i) => [(i * 173) % 409, (i * 71) % 263, 0.8 + (i % 3) * 0.6])
  return (
    <svg aria-hidden="true" viewBox="0 0 411 460" preserveAspectRatio="xMidYMid slice" className={className}>
      <rect width="411" height="460" fill="#1B1B3A" />
      <path d="M0 210h411v250H0z" fill="#26264F" />
      <g fill="#fff">{stars.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />)}</g>
      <circle cx="282" cy="124" r="70" fill="#FFE2A8" />
      <circle cx="262" cy="104" r="13" fill="#F2CB82" />
      <circle cx="304" cy="142" r="18" fill="#F2CB82" />
      <circle cx="292" cy="86" r="7" fill="#F2CB82" />
      <path d="M0 330 90 230l70 74 84-98 96 104 71-56v206H0z" fill="#34346B" />
      <path d="M0 356c90-40 280-46 411-8v112H0z" fill="#123A3A" />
      {[24, 62, 330, 366, 398].map((x, i) => (
        <path key={x} d={`M${x} ${262 + (i % 2) * 22}l26 46h-14l20 40h-64l20-40h-14z`} fill="#0D2A2C" />
      ))}
      <path d="M206 268 132 372h148z" fill="#FF9F4A" />
      <path d="M206 268l-22 104h44z" fill="#FFE2A8" />
      <path d="M206 268l74 104h-18z" fill="#D9742B" />
    </svg>
  )
}

/** Three heads on a couch, seen from behind, in the light of the screen. */
export function CouchScene({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 411 460" preserveAspectRatio="xMidYMid slice" className={className}>
      <rect width="411" height="460" fill="#25406B" />
      <path d="M0 330h411v130H0z" fill="#1A2C4D" />
      <path d="M66 74h280v166H66z" fill="#0E1526" />
      <path d="M76 84h260v146H76z" fill="#8FD3E8" />
      <path d="M76 180c60-40 130-30 170-4s70 14 90 0v54H76z" fill="#2F8F83" />
      <circle cx="270" cy="124" r="22" fill="#FFE2A8" />
      <path d="M66 240 0 330h411l-65-90z" fill="#8FD3E8" opacity=".22" />
      <path d="M352 150h8v160h-8z" fill="#0E1526" />
      <path d="M330 150h52l-12-44h-28z" fill="#F7B267" />
      {[["#EF6F6C", 134], ["#FFD166", 206], ["#7FC8A9", 278]].map(([color, x]) => (
        <g key={x} transform={`translate(${x} 292)`}>
          <circle r="24" fill="#3A1F1B" />
          <path d="M-34 70V54a34 34 0 0 1 68 0v16z" fill={color as string} />
        </g>
      ))}
      <path d="M58 344a22 22 0 0 1 22-22h252a22 22 0 0 1 22 22v116H58z" fill="#8C2F39" />
      <path d="M36 374a20 20 0 0 1 40 0v86H36zM336 374a20 20 0 0 1 40 0v86h-40z" fill="#6E2430" />
    </svg>
  )
}
