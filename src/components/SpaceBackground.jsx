/*
  Original project: ASTRAL by Felipe Henrique — Felipe H Design.
  Source: https://felipehdesign.com/labs/astral/
  Portfolio: https://felipehdesign.com/
*/

import Particles from './Particles'

export default function SpaceBackground({
  interactive = true,
  skyOnly = false,
  phase = 'hub',
  destination = null,
  flightRef = null,
}) {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none"
      style={{
        background: 'radial-gradient(ellipse at 50% 45%, #050B18 0%, #020308 65%, #010205 100%)',
      }}
    >
      <div className="absolute inset-0 pointer-events-none">
        <Particles
          interactive={interactive}
          skyOnly={skyOnly}
          phase={phase}
          destination={destination}
          flightRef={flightRef}
        />
      </div>

      {/* Subtle dark cinematic vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, transparent 52%, rgba(2, 3, 8, 0.72) 100%)',
        }}
      />
    </div>
  )
}
