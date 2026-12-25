import { useEffect, useRef, useState } from 'react'
import {
  GithubLogo,
  LinkedinLogo,
  InstagramLogo,
  DiscordLogo,
  Cloud,
  SpeakerHigh,
  SpeakerSlash,
  ShareNetwork,
  X,
} from '@phosphor-icons/react'
import { worlds } from '../data/worlds'
import { ambientAudio } from '../utils/ambientAudio'
import { ScrambleText } from './ScrambleText'
import MagneticButton from './MagneticButton'
import ProximityCircle from './ProximityCircle'
import MobileCockpitNav from './MobileCockpitNav'

const SOCIALS = [
  { icon: GithubLogo, label: 'GitHub', href: 'https://github.com/AWS-SBG-VITP' },
  { icon: LinkedinLogo, label: 'LinkedIn', href: 'https://www.linkedin.com/company/awssbgvit' },
  { icon: InstagramLogo, label: 'Instagram', href: 'https://www.instagram.com/awssbgvit' },
  { icon: DiscordLogo, label: 'Discord', href: 'https://discord.gg/yMZhKMhc2n' },
  {
    icon: Cloud,
    label: 'AWS Builder Center',
    href: 'https://builder.aws.com/connect/space/2efa3167-3e35-315f-968c-671760a05a75/student-builder-x-vit-pune',
  },
]

function AnimatedStarLogo() {
  return (
    <svg viewBox="0 0 40 40" className="w-8 h-8 shrink-0" aria-hidden="true">
      {/* Layer 3: Thin circular orbital border of alternating lines & dots (36s) */}
      <g className="logo-orbit-ring" style={{ transformOrigin: '20px 20px' }}>
        <circle
          cx="20"
          cy="20"
          r="17"
          fill="none"
          stroke="rgba(186, 230, 253, 0.45)"
          strokeWidth="1"
          strokeDasharray="6 4 1.5 4"
          strokeLinecap="round"
        />
      </g>
      {/* Layer 2: Rear 4-point star, lower opacity (21s CCW) */}
      <g className="logo-star-rear" style={{ transformOrigin: '20px 20px' }}>
        <path
          d="M20 7 L22.2 17.8 L33 20 L22.2 22.2 L20 33 L17.8 22.2 L7 20 L17.8 17.8 Z"
          fill="rgba(56, 189, 248, 0.35)"
        />
      </g>
      {/* Layer 1: Solid front 4-point star (14s CW) */}
      <g className="logo-star-front" style={{ transformOrigin: '20px 20px' }}>
        <path d="M20 9 L21.8 18.2 L31 20 L21.8 21.8 L20 31 L18.2 21.8 L9 20 L18.2 18.2 Z" fill="#F8FAFC" />
      </g>
    </svg>
  )
}

export function Socials() {
  return (
    <div className="socials">
      {SOCIALS.map(({ label, href, icon: Icon }) => (
        <ProximityCircle
          key={label}
          as="a"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
        >
          <Icon weight="fill" size={17} />
        </ProximityCircle>
      ))}
    </div>
  )
}

const sectors = ['Outer reaches', 'The nebulae', 'Deep space', 'Beyond the light']

export default function SpaceHud({ world, flight, go, land, phase, menu, setMenu }) {
  const dialog = useRef(null)
  const distance = useRef(null)
  const [audio, setAudio] = useState(ambientAudio.isPlaying)
  const [cockpitOpen, setCockpitOpen] = useState(false)
  const shareTimer = useRef()
  useEffect(() => () => clearTimeout(shareTimer.current), [])
  const [shareCopied, setShareCopied] = useState(false)
  useEffect(() => {
    if (menu) dialog.current.showModal()
    else dialog.current.close()
  }, [menu])
  useEffect(() => {
    const update = () => {
      const au = Math.round(128 + flight.current.z * 0.04)
      const value = 'Flight — ' + (au < 0 ? '−' : '+') + String(Math.abs(au)).padStart(4, '0') + ' AU'
      if (distance.current.textContent !== value) distance.current.textContent = value
    }
    update()
    const timer = setInterval(update, 150)
    return () => clearInterval(timer)
  }, [flight])
  const handleShare = async () => {
    const shareData = {
      title: 'AWS SBG x VIT (vCloudOps)',
      text: 'The official AWS Student Builder Group at VIT Pune',
      url: window.location.href,
    }
    if (navigator.share) {
      try {
        await navigator.share(shareData)
        return
      } catch (error) {
        if (error.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(window.location.href)
      setShareCopied(true)
      clearTimeout(shareTimer.current)
      shareTimer.current = setTimeout(() => setShareCopied(false), 1800)
    } catch {}
  }

  const handleMenuButton = () => {
    const isMobilePortrait = window.matchMedia(
      '(max-width: 760px) and (orientation: portrait), (max-aspect-ratio: 4/5)',
    ).matches
    if (isMobilePortrait) setCockpitOpen((v) => !v)
    else setMenu(true)
  }

  const sector = world.index % sectors.length
  return (
    <>
      <header className="controls">
        <button className="brand" onClick={() => go(worlds[0])} aria-label="AWS SBG × VIT home">
          <AnimatedStarLogo /> AWS <b>SBG</b> <small>×</small> <em>VIT</em>
        </button>
        <nav aria-label="Destinations">
          {worlds.slice(1).map((w) => (
            <MagneticButton
              key={w.id}
              aria-label={w.id}
              aria-current={w === world ? 'page' : undefined}
              onClick={() => go(w)}
            >
              <ScrambleText text={w.id.toUpperCase()} />
            </MagneticButton>
          ))}
        </nav>
        <button
          className="squares"
          aria-label={cockpitOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={cockpitOpen || menu}
          onClick={handleMenuButton}
        >
          <i />
          <i />
          <i />
          <i />
        </button>
      </header>
      <div className="frame" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <aside aria-hidden="true">
        <span>vCloudOps / Deep field · Scan 07 / 04:28</span>
        <span>Trajectory / Open space · AZ 248.06 / EL 17.82</span>
      </aside>
      <Socials />
      <div className="dots">
        {worlds.map((w) => (
          <button
            key={w.id}
            onClick={() => go(w)}
            aria-label={'Travel to ' + w.planet + ' / ' + w.id}
            aria-current={world === w ? 'step' : undefined}
          />
        ))}
      </div>
      <footer className="instruments">
        <div>
          <span>
            0{sector + 1} / {sectors[sector]}
          </span>
          <br />
          <span ref={distance} />
        </div>
        <div className="guide">
          <span>Scroll</span>
          <span>Swipe</span> to explore
        </div>
        <div className="tools">
          <ProximityCircle aria-label="Share link" onClick={handleShare}>
            {shareCopied ? '✓' : <ShareNetwork size={17} />}
          </ProximityCircle>
          <ProximityCircle
            aria-label="Ambient sound"
            aria-pressed={audio}
            onClick={() => setAudio(ambientAudio.toggle())}
          >
            {audio ? <SpeakerHigh size={18} /> : <SpeakerSlash size={18} />}
          </ProximityCircle>
        </div>
      </footer>
      <MobileCockpitNav
        world={world}
        flight={flight}
        go={go}
        land={land}
        phase={phase}
        open={cockpitOpen}
        setOpen={setCockpitOpen}
        audio={audio}
        onToggleAudio={() => setAudio(ambientAudio.toggle())}
        socials={SOCIALS}
        onShare={handleShare}
        shareCopied={shareCopied}
      />
      <dialog ref={dialog} aria-label="Destinations" onCancel={() => setMenu(false)}>
        <button aria-label="Close menu" onClick={() => setMenu(false)}>
          <X size={24} />
        </button>
        {worlds.map((w) => (
          <button key={w.id} onClick={() => go(w)} aria-current={world === w ? 'page' : undefined}>
            {w.number} / {w.planet} · {w.id}
          </button>
        ))}
        <Socials />
      </dialog>
    </>
  )
}
