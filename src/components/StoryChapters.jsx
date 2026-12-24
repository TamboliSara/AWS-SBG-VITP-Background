export default function StoryChapters({ world, setHover, target, land }) {
  const action = world.approach || 'Land on ' + world.planet
  return (
    <main className="orbit">
      <section key={world.id} className="brief" aria-live="polite">
        <div className="caption">
          {world.number} / {world.planet} / {world.id}
        </div>
        <h1>
          {world.lines.map((line, i) => (
            <span key={line} style={{ animationDelay: i * 55 + 'ms' }}>
              {line}{' '}
            </span>
          ))}
        </h1>
        <p>{world.intro}</p>
      </section>
      <div className="planet-zone">
        <button
          className="planet"
          onClick={land}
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
    </main>
  )
}
