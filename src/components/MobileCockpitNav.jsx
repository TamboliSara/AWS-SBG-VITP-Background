import { useEffect, useRef, useState } from 'react'
import { ShareNetwork, X } from '@phosphor-icons/react'
import { worlds } from '../data/worlds'
import { WORLD_SPACING } from '../utils/spaceCamera'
import { ambientAudio } from '../utils/ambientAudio'
import './MobileCockpitNav.css'

const LOOP_LENGTH = WORLD_SPACING * worlds.length

export default function MobileCockpitNav({
  world,
  flight,
  go,
  land,
  phase,
  open,
  setOpen,
  audio,
  onToggleAudio,
  socials,
  onShare,
  shareCopied,
}) {
  const [volume, setVolume] = useState(ambientAudio.volume ?? 0.7)
  const [readout, setReadout] = useState({ au: '+0128 AU', progress: 0.08 })
  const deckRef = useRef(null)

  useEffect(() => {
    if (phase !== 'HUB' && open) setOpen(false)
  }, [phase, open, setOpen])

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, setOpen])

  useEffect(() => {
    const update = () => {
      const z = flight.current?.z ?? 0
      const auNum = Math.round(128 + z * 0.04)
      const au = (auNum < 0 ? '−' : '+') + String(Math.abs(auNum)).padStart(4, '0') + ' AU'
      const wrapped = ((z % LOOP_LENGTH) + LOOP_LENGTH) % LOOP_LENGTH
      const progress = Math.min(1, Math.max(0.06, wrapped / LOOP_LENGTH))
      setReadout((prev) =>
        prev.au === au && Math.abs(prev.progress - progress) < 0.005 ? prev : { au, progress },
      )
    }
    update()
    const timer = window.setInterval(update, open ? 150 : 350)
    return () => window.clearInterval(timer)
  }, [flight, open])

  const handleVolumeChange = (e) => {
    const next = parseFloat(e.target.value)
    setVolume(next)
    ambientAudio.setVolume(next)
    if (next > 0.01 && !audio) onToggleAudio()
    else if (next <= 0.01 && audio) onToggleAudio()
  }

  const handleLand = () => {
    setOpen(false)
    land?.()
  }

  const handleSelectWorld = (w) => {
    setOpen(false)
    go(w)
  }

  const action = (world.approach || 'Land on ' + world.planet).toUpperCase()
  const knobAngle = audio ? -135 + volume * 270 : -135

  return (
    <div
      className={`mobile-cockpit${open ? ' is-open' : ''}`}
      data-cockpit-open={open ? 'true' : 'false'}
      style={{ '--cockpit-accent': world.accent }}
    >
      <div
        className="cockpit-backdrop"
        aria-hidden="true"
        onClick={() => setOpen(false)}
      />

      {/* Expanded brushed-titanium control deck — hidden until navbar button is tapped */}
      <section
        ref={deckRef}
        id="mobile-cockpit-deck"
        className="cockpit-deck"
        aria-label="Flight control console"
        aria-hidden={!open}
        inert={!open}
      >
        <div className="cockpit-plate">
          <i className="cockpit-rivet r-tl" aria-hidden="true" />
          <i className="cockpit-rivet r-tr" aria-hidden="true" />
          <i className="cockpit-rivet r-bl" aria-hidden="true" />
          <i className="cockpit-rivet r-br" aria-hidden="true" />

          {/* Row 1: LCD Land button + Rotary audio knob + Tick-scale volume slider */}
          <div className="cockpit-instruments">
            <button
              type="button"
              className="cockpit-lcd"
              onClick={handleLand}
              aria-label={action}
            >
              <span className="cockpit-lcd-top">
                <span className="cockpit-lcd-label">{action}</span>
                <span className="cockpit-lcd-arrow" aria-hidden="true">↗</span>
              </span>
              <span className="cockpit-lcd-track" aria-hidden="true">
                <span
                  className="cockpit-lcd-fill"
                  style={{ transform: `scaleX(${readout.progress})` }}
                />
              </span>
            </button>

            <button
              type="button"
              className={`cockpit-knob${audio ? ' is-on' : ''}`}
              onClick={onToggleAudio}
              aria-label={audio ? 'Mute ambient sound' : 'Play ambient sound'}
              aria-pressed={audio}
              title={audio ? 'Sound: On' : 'Sound: Off'}
            >
              <span className="cockpit-knob-ring" aria-hidden="true" />
              <span
                className="cockpit-knob-dial"
                aria-hidden="true"
                style={{ transform: `rotate(${knobAngle}deg)` }}
              >
                <i className="cockpit-knob-mark" />
              </span>
            </button>

            <div className="cockpit-slider-wrap">
              <div className="cockpit-ticks" aria-hidden="true">
                <span /><span /><span /><span className="mid" /><span /><span /><span />
              </div>
              <div className="cockpit-slider-row">
                <span className="cockpit-sign" aria-hidden="true">−</span>
                <input
                  type="range"
                  className="cockpit-slider"
                  min="0"
                  max="1"
                  step="0.02"
                  value={audio ? volume : 0}
                  onChange={handleVolumeChange}
                  aria-label="Ambient sound volume"
                />
                <span className="cockpit-sign" aria-hidden="true">+</span>
              </div>
            </div>
          </div>

          <div className="cockpit-seam" aria-hidden="true" />

          {/* Row 2: Tactile destination push-buttons */}
          <nav className="cockpit-keys" aria-label="Mobile destinations">
            {worlds.map((w) => {
              const active = w === world
              return (
                <button
                  key={w.id}
                  type="button"
                  className={`cockpit-key${active ? ' is-active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => handleSelectWorld(w)}
                >
                  <span>{w.id.toUpperCase()}</span>
                  <i className="cockpit-led" aria-hidden="true" />
                </button>
              )
            })}
          </nav>

          {/* Row 3: Telemetry readout, share, socials, close */}
          <div className="cockpit-footer">
            <div className="cockpit-meta">
              <span className="cockpit-sector">
                {world.number} / {world.planet.toUpperCase()}
              </span>
              <span className="cockpit-au">{readout.au}</span>
            </div>
            <div className="cockpit-social-row">
              <button
                type="button"
                className="cockpit-icon-btn"
                onClick={onShare}
                aria-label="Share link"
              >
                {shareCopied ? <span className="cockpit-check">✓</span> : <ShareNetwork size={14} weight="bold" />}
              </button>
              {socials.map(({ label, href, icon: Icon }) => (
                <a
                  key={label}
                  className="cockpit-icon-btn"
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                >
                  <Icon size={14} weight="fill" />
                </a>
              ))}
              <button
                type="button"
                className="cockpit-icon-btn cockpit-close-btn"
                onClick={() => setOpen(false)}
                aria-label="Close control bar"
              >
                <X size={14} weight="bold" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
