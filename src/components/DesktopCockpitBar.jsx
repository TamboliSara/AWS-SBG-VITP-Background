import { useEffect, useState } from 'react'
import { ShareNetwork } from '@phosphor-icons/react'
import { worlds } from '../data/worlds'
import { WORLD_SPACING } from '../utils/spaceCamera'
import { ambientAudio } from '../utils/ambientAudio'
import './DesktopCockpitBar.css'

const LOOP_LENGTH = WORLD_SPACING * worlds.length

export default function DesktopCockpitBar({
  world,
  flight,
  go,
  land,
  audio,
  onToggleAudio,
  socials,
  onShare,
  shareCopied,
}) {
  const [volume, setVolume] = useState(ambientAudio.volume ?? 0.7)
  const [progress, setProgress] = useState(0.08)

  useEffect(() => {
    const update = () => {
      const z = flight.current?.z ?? 0
      const wrapped = ((z % LOOP_LENGTH) + LOOP_LENGTH) % LOOP_LENGTH
      const next = Math.min(1, Math.max(0.05, wrapped / LOOP_LENGTH))
      setProgress((prev) => (Math.abs(prev - next) < 0.004 ? prev : next))
    }
    update()
    const timer = window.setInterval(update, 180)
    return () => window.clearInterval(timer)
  }, [flight])

  const handleVolumeChange = (e) => {
    const next = parseFloat(e.target.value)
    setVolume(next)
    ambientAudio.setVolume(next)
    if (next > 0.01 && !audio) onToggleAudio()
    else if (next <= 0.01 && audio) onToggleAudio()
  }

  const action = (world.approach || 'Land on ' + world.planet).toUpperCase()
  const knobAngle = audio ? -135 + volume * 270 : -135

  return (
    <footer
      className="desktop-cockpit"
      aria-label="Spaceship navigation console"
      style={{ '--cockpit-accent': world.accent }}
    >
      <i className="dc-rivet dc-rl" aria-hidden="true" />
      <i className="dc-rivet dc-rr" aria-hidden="true" />

      {/* Left: Tactile destination push-buttons */}
      <nav className="dc-keys" aria-label="Destinations">
        {worlds.map((w) => {
          const active = w === world
          return (
            <button
              key={w.id}
              type="button"
              className={`dc-key${active ? ' is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => go(w)}
            >
              <span>{w.id.toUpperCase()}</span>
              <i className="dc-led" aria-hidden="true" />
            </button>
          )
        })}
      </nav>

      <span className="dc-divider" aria-hidden="true" />

      {/* Center: LCD Land button + Rotary audio knob + Tick-scale volume slider */}
      <div className="dc-mid">
        <button
          type="button"
          className="dc-lcd"
          onClick={land}
          aria-label={action}
        >
          <span className="dc-lcd-text">{action}</span>
          <span className="dc-lcd-arrow" aria-hidden="true">↗</span>
          <span className="dc-lcd-track" aria-hidden="true">
            <span className="dc-lcd-fill" style={{ transform: `scaleX(${progress})` }} />
          </span>
        </button>

        <button
          type="button"
          className={`dc-knob${audio ? ' is-on' : ''}`}
          onClick={onToggleAudio}
          aria-label={audio ? 'Mute ambient sound' : 'Play ambient sound'}
          aria-pressed={audio}
          title={audio ? 'Ambient sound: On' : 'Ambient sound: Off'}
        >
          <span className="dc-knob-ring" aria-hidden="true" />
          <span
            className="dc-knob-dial"
            aria-hidden="true"
            style={{ transform: `rotate(${knobAngle}deg)` }}
          >
            <i className="dc-knob-mark" />
          </span>
        </button>

        <div className="dc-slider-wrap">
          <div className="dc-ticks" aria-hidden="true">
            <span /><span /><span /><span className="mid" /><span /><span /><span />
          </div>
          <div className="dc-slider-row">
            <span className="dc-sign" aria-hidden="true">−</span>
            <input
              type="range"
              className="dc-slider"
              min="0"
              max="1"
              step="0.02"
              value={audio ? volume : 0}
              onChange={handleVolumeChange}
              aria-label="Ambient sound volume"
            />
            <span className="dc-sign" aria-hidden="true">+</span>
          </div>
        </div>
      </div>

      <span className="dc-divider" aria-hidden="true" />

      {/* Right: Share + Social icon buttons */}
      <div className="dc-socials">
        <button
          type="button"
          className="dc-icon-btn"
          onClick={onShare}
          aria-label="Share link"
          title="Share link"
        >
          {shareCopied ? <span className="dc-check">✓</span> : <ShareNetwork size={14} weight="bold" />}
        </button>
        {socials.map(({ label, href, icon: Icon }) => (
          <a
            key={label}
            className="dc-icon-btn"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            title={label}
          >
            <Icon size={14} weight="fill" />
          </a>
        ))}
      </div>
    </footer>
  )
}
