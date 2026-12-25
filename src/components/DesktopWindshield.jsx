// Responsive brushed-titanium abstract curved spaceship windshield overlay (desktop/laptop only).
// Uses non-scaling strokes so bezels remain razor-sharp at any aspect ratio and hides with .hub on planets.
const WINDSHIELD_PATH =
  'M 92,46 ' +
  'L 510,46 ' +
  'C 548,46 562,74 606,74 ' +
  'L 834,74 ' +
  'C 878,74 892,46 930,46 ' +
  'L 1348,46 ' +
  'C 1396,46 1422,74 1418,128 ' +
  'L 1390,626 ' +
  'C 1386,678 1352,708 1296,708 ' +
  'L 144,708 ' +
  'C 88,708 54,678 50,626 ' +
  'L 22,128 ' +
  'C 18,74 44,46 92,46 Z'

const OUTER_WITH_CUTOUT = `M 0,0 H 1440 V 720 H 0 Z ${WINDSHIELD_PATH}`

export default function DesktopWindshield() {
  return (
    <div className="desktop-windshield" aria-hidden="true">
      <svg
        className="dw-svg"
        viewBox="0 0 1440 720"
        preserveAspectRatio="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Brushed dark titanium outer bulkhead gradient */}
          <linearGradient id="dw-hull-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#323944" />
            <stop offset="8%" stopColor="#1e232c" />
            <stop offset="50%" stopColor="#171b22" />
            <stop offset="92%" stopColor="#151920" />
            <stop offset="100%" stopColor="#262c36" />
          </linearGradient>

          {/* Subtle horizontal brushed aluminum grain */}
          <pattern id="dw-brush" width="6" height="3" patternUnits="userSpaceOnUse">
            <rect width="6" height="1" fill="rgba(255,255,255,0.025)" />
            <rect y="1.5" width="6" height="1" fill="rgba(0,0,0,0.08)" />
          </pattern>

          {/* CNC machined metallic bezel highlight */}
          <linearGradient id="dw-collar-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#596575" />
            <stop offset="30%" stopColor="#2f3641" />
            <stop offset="52%" stopColor="#728094" />
            <stop offset="78%" stopColor="#2a303a" />
            <stop offset="100%" stopColor="#525d6c" />
          </linearGradient>

          {/* Subtle curved glass sheen inside the windshield */}
          <linearGradient id="dw-glass-sheen" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgba(214,234,255,0.05)" />
            <stop offset="14%" stopColor="rgba(214,234,255,0.015)" />
            <stop offset="28%" stopColor="rgba(214,234,255,0)" />
            <stop offset="78%" stopColor="rgba(200,224,255,0)" />
            <stop offset="92%" stopColor="rgba(200,224,255,0.025)" />
            <stop offset="100%" stopColor="rgba(200,224,255,0)" />
          </linearGradient>
        </defs>

        {/* Subtle inner curved-glass specular reflection */}
        <path d={WINDSHIELD_PATH} fill="url(#dw-glass-sheen)" />

        {/* Soft recessed dark inner edge shadow hugging the window curve */}
        <path
          d={WINDSHIELD_PATH}
          fill="none"
          stroke="rgba(0,0,0,0.52)"
          strokeWidth="20"
          vectorEffect="non-scaling-stroke"
        />

        {/* Brushed titanium outer hull bulkhead with curved windshield cutout */}
        <path d={OUTER_WITH_CUTOUT} fill="url(#dw-hull-grad)" fillRule="evenodd" />
        <path d={OUTER_WITH_CUTOUT} fill="url(#dw-brush)" fillRule="evenodd" />

        {/* Outer dark machined groove seam */}
        <path
          d={WINDSHIELD_PATH}
          fill="none"
          stroke="#0a0d12"
          strokeWidth="12"
          vectorEffect="non-scaling-stroke"
        />

        {/* Raised CNC beveled titanium collar */}
        <path
          d={WINDSHIELD_PATH}
          fill="none"
          stroke="url(#dw-collar-grad)"
          strokeWidth="7"
          vectorEffect="non-scaling-stroke"
        />

        {/* Crisp specular inner lip */}
        <path
          d={WINDSHIELD_PATH}
          fill="none"
          stroke="rgba(220,238,255,0.28)"
          strokeWidth="1.6"
          vectorEffect="non-scaling-stroke"
        />

        {/* Inner dark rubber pressure gasket */}
        <path
          d={WINDSHIELD_PATH}
          fill="none"
          stroke="#070a0f"
          strokeWidth="3.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {/* Perfectly circular machined rivets (outside stretched SVG coordinate space) */}
      <i className="dw-rivet dw-l1" />
      <i className="dw-rivet dw-l2" />
      <i className="dw-rivet dw-r1" />
      <i className="dw-rivet dw-r2" />
      <i className="dw-rivet dw-bl" />
      <i className="dw-rivet dw-br" />
    </div>
  )
}
