export default function StoryChapters({ world, setHover, target, land }) {
  const action = world.approach || 'Land on ' + world.planet
  const planetSide = world.index % 2 === 0 ? 'right' : 'left'
  const metaLabel = world.station ? world.station.toUpperCase() : 'PLANETARY SURFACE'
  return (
    <main className="orbit" data-planet-side={planetSide}>
      <section key={world.id} className="brief" aria-live="polite">
        <div className="caption">
          {world.number} / {world.planet} / {world.id}
        </div>
        <h1>
          {world.lines.map((line, i) => (
            <span key={line} style={{ animationDelay: i * 65 + 'ms' }}>
              {line}{' '}
            </span>
          ))}
        </h1>
        <i className="brief-rule" aria-hidden="true" />
        <p>{world.intro}</p>
        <div className="brief-meta" aria-hidden="true">
          <span>{metaLabel}</span>
          <span>SECTOR {world.number} · {world.planet.toUpperCase()}</span>
        </div>
      </section>
      <div className="planet-zone">
        <button
          className="planet"
          onClick={(e) => land(e.currentTarget)}
          aria-label={world.station ? action + ' · ' + world.planet : action}
          onPointerEnter={() => {
            setHover(true)
          }}
          onPointerLeave={() => {
            setHover(false)
          }}
          onFocus={() => {
            setHover(true)
          }}
          onBlur={() => {
            setHover(false)
          }}
        >
          <span ref={target} className="globe" data-rings={!!world.rings}>
            <span className="backup-globe" style={{ '--map': 'url(' + world.texture + ')' }} />
          </span>
          <span className="land-label">
            {action} <span aria-hidden="true">↗</span>
          </span>
        </button>
      </div>
      <div className="drift-indicator" aria-hidden="true">
        <span>Open space · Drifting</span>
        <small>Move to look around · Scroll to approach next world</small>
      </div>
    </main>
  )
}
