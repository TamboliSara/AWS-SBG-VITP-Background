import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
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
import { spaceCamera } from '../utils/spaceCamera'
import { ambientAudio } from '../utils/ambientAudio'
import { ScrambleText } from './ScrambleText'
import MagneticButton from './MagneticButton'
import ProximityCircle from './ProximityCircle'

const NAV_ITEMS = [
  { label: 'ABOUT', chapterIndex: 1 },
  { label: 'EVENTS', chapterIndex: 3 },
  { label: 'TEAM', chapterIndex: 4 },
  { label: 'GALLERY', chapterIndex: 5 },
  { label: 'JOIN', path: '/join' },
]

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
        <path
          d="M20 9 L21.8 18.2 L31 20 L21.8 21.8 L20 31 L18.2 21.8 L9 20 L18.2 18.2 Z"
          fill="#F8FAFC"
        />
      </g>
    </svg>
  )
}

export default function SpaceHud() {
  const navigate = useNavigate()
  const [telemetry, setTelemetry] = useState(() => spaceCamera.getSectorTelemetry())
  const [audioOn, setAudioOn] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [shareCopied, setShareCopied] = useState(false)

  useEffect(() => {
    let lastUpdate = 0
    const unsub = spaceCamera.subscribe(() => {
      const now = performance.now()
      if (now - lastUpdate > 80) {
        lastUpdate = now
        setTelemetry(spaceCamera.getSectorTelemetry())
      }
    })
    return unsub
  }, [])

  const handleNavItem = (item) => {
    setMenuOpen(false)
    if (item.path) {
      navigate(item.path)
      return
    }
    spaceCamera.setPanelOpen(false)
    spaceCamera.flyToChapter(item.chapterIndex)
  }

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
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(window.location.href)
      setShareCopied(true)
      setTimeout(() => setShareCopied(false), 1800)
    } catch {}
  }

  return (
    <div className="fixed inset-0 z-30 pointer-events-none select-none">
      {/* ── Technical Framing Grid (1px low-opacity lines & crosshairs) ── */}
      {/* Top horizontal guide */}
      <div className="absolute top-16 sm:top-[68px] left-6 right-6 md:left-12 md:right-12 lg:left-14 lg:right-14 h-px bg-white/12" />
      {/* Bottom horizontal guide */}
      <div className="absolute bottom-16 sm:bottom-[68px] left-6 right-6 md:left-12 md:right-12 lg:left-14 lg:right-14 h-px bg-white/12" />
      {/* Left vertical guide */}
      <div className="absolute top-16 sm:top-[68px] bottom-16 sm:bottom-[68px] left-6 md:left-12 lg:left-14 w-px bg-white/10" />
      {/* Right vertical guide */}
      <div className="absolute top-16 sm:top-[68px] bottom-16 sm:bottom-[68px] right-6 md:right-12 lg:right-14 w-px bg-white/10" />

      {/* Crosshair intersection marks */}
      <span className="absolute top-[61px] sm:top-[65px] left-[21px] md:left-[45px] lg:left-[53px] w-2 h-2 border-l border-t border-white/35" />
      <span className="absolute top-[61px] sm:top-[65px] right-[21px] md:right-[45px] lg:right-[53px] w-2 h-2 border-r border-t border-white/35" />
      <span className="absolute bottom-[61px] sm:bottom-[65px] left-[21px] md:left-[45px] lg:left-[53px] w-2 h-2 border-l border-b border-white/35" />
      <span className="absolute bottom-[61px] sm:bottom-[65px] right-[21px] md:right-[45px] lg:right-[53px] w-2 h-2 border-r border-b border-white/35" />

      {/* ── Header ── */}
      <header className="absolute top-0 left-0 right-0 h-16 sm:h-[68px] px-6 md:px-12 lg:px-14 flex items-center justify-between pointer-events-auto">
        <button
          type="button"
          onClick={() => {
            spaceCamera.setPanelOpen(false)
            spaceCamera.reset()
          }}
          className="flex items-center gap-2.5 text-left cursor-pointer group"
          aria-label="AWS SBG x VIT — Reset flight to launch"
        >
          <AnimatedStarLogo />
          <span className="font-display font-bold text-sm sm:text-base tracking-wide text-white">
            AWS <span className="text-[#FF9900]">SBG</span>{' '}
            <span className="text-white/50 text-xs">x</span>{' '}
            <span className="text-cyan-300">VIT</span>
          </span>
        </button>

        {/* Centered Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Space Route Navigation">
          {NAV_ITEMS.map((item) => (
            <MagneticButton
              key={item.label}
              as="button"
              type="button"
              onClick={() => handleNavItem(item)}
              className="font-mono text-[14px] uppercase tracking-[0.16em] text-slate-200 hover:text-cyan-300 transition-colors cursor-pointer py-1"
            >
              <ScrambleText text={item.label} />
            </MagneticButton>
          ))}
        </nav>

        {/* Upper-right 2x2 Menu Icon */}
        <MagneticButton
          as="button"
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          className="w-9 h-9 rounded-lg flex items-center justify-center text-white/80 hover:text-white cursor-pointer"
        >
          {menuOpen ? (
            <X weight="bold" className="w-5 h-5" />
          ) : (
            <span className="grid grid-cols-2 gap-1" aria-hidden="true">
              <span className="w-1.5 h-1.5 rounded-[2px] bg-current" />
              <span className="w-1.5 h-1.5 rounded-[2px] bg-current" />
              <span className="w-1.5 h-1.5 rounded-[2px] bg-current" />
              <span className="w-1.5 h-1.5 rounded-[2px] bg-current" />
            </span>
          )}
        </MagneticButton>
      </header>

      {/* ── Lateral Mission Telemetry (Desktop left gutter, rotated 90deg) ── */}
      <div className="hidden md:flex flex-col justify-between items-center absolute top-28 bottom-28 left-2 w-8 pointer-events-none">
        <div className="origin-center -rotate-90 whitespace-nowrap font-mono text-[10px] tracking-[0.2em] uppercase text-slate-400/80">
          <span className="text-slate-200/90">VCLOUDOPS / DEEP FIELD</span>
          <span className="mx-2 text-slate-500">·</span>
          <span>SCAN 07 / 04:28</span>
        </div>
        <div className="origin-center -rotate-90 whitespace-nowrap font-mono text-[10px] tracking-[0.2em] uppercase text-slate-400/80">
          <span className="text-slate-200/90">TRAJECTORY / OPEN SPACE</span>
          <span className="mx-2 text-slate-500">·</span>
          <span>AZ 248.06 / EL 17.82</span>
        </div>
      </div>

      {/* Mobile Upper-Left Horizontal Telemetry */}
      <div className="md:hidden absolute top-[76px] left-[42px] font-mono text-[10px] tracking-[0.18em] uppercase text-slate-300/80">
        VCLOUDOPS / DEEP FIELD · SCAN 07
      </div>

      {/* ── Desktop Right Gutter: Vertical Social Media Controls ── */}
      <div className="hidden md:flex flex-col items-center justify-center gap-3 absolute top-24 bottom-24 right-1.5 w-10 pointer-events-auto">
        {SOCIALS.map(({ icon: Icon, label, href }) => (
          <ProximityCircle
            key={label}
            as="a"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            title={label}
            size={36}
          >
            <Icon weight="fill" className="w-4 h-4 text-slate-200" />
          </ProximityCircle>
        ))}
      </div>

      {/* ── Mobile Centered Telemetry above Bottom Guide Line ── */}
      <div className="md:hidden absolute bottom-[78px] left-1/2 -translate-x-1/2 text-center font-mono text-[10px] tracking-[0.18em] uppercase text-slate-300/85 whitespace-nowrap">
        {telemetry.code} / {telemetry.name} · FLIGHT {telemetry.au} AU
      </div>

      {/* ── Footer Bar ── */}
      <footer className="absolute bottom-0 left-0 right-0 h-16 sm:h-[68px] px-6 md:px-14 lg:px-16 flex items-center justify-between pointer-events-auto">
        {/* Desktop Lower-Left Telemetry / Mobile Share Button */}
        <div className="hidden md:block font-mono text-[11px] tracking-[0.18em] uppercase">
          <div className="text-cyan-300">
            {telemetry.code} / {telemetry.name}
          </div>
          <div className="text-slate-400">FLIGHT — {telemetry.au} AU</div>
        </div>

        <div className="md:hidden">
          <ProximityCircle
            as="button"
            type="button"
            onClick={handleShare}
            aria-label="Share link"
            size={38}
            className="backdrop-blur-[3px]"
          >
            <ShareNetwork weight="bold" className="w-4 h-4 text-slate-200" />
          </ProximityCircle>
          {shareCopied && (
            <span className="ml-2 font-mono text-[10px] text-cyan-300">Copied</span>
          )}
        </div>

        {/* Center Scroll / Swipe Indicator integrated with vertical line */}
        <div className="absolute left-1/2 -translate-x-1/2 bottom-2 flex flex-col items-center gap-1.5 pointer-events-none">
          <span className="font-mono text-[10px] tracking-[0.22em] uppercase text-slate-300/90">
            <span className="hidden md:inline">SCROLL TO WANDER</span>
            <span className="md:hidden">SWIPE TO WANDER</span>
          </span>
          <div className="relative w-px h-7 overflow-hidden">
            <div className="absolute inset-0 bg-white/25" />
            <div className="scroll-indicator-pulse absolute inset-0 bg-white" />
          </div>
        </div>

        {/* Lower-Right Sound Toggle */}
        <ProximityCircle
          as="button"
          type="button"
          onClick={() => setAudioOn(ambientAudio.toggle())}
          aria-label={audioOn ? 'Mute ambient sound' : 'Play ambient sound'}
          aria-pressed={audioOn}
          size={38}
        >
          {audioOn ? (
            <SpeakerHigh weight="bold" className="w-4 h-4 text-cyan-300" />
          ) : (
            <SpeakerSlash weight="bold" className="w-4 h-4 text-slate-300" />
          )}
        </ProximityCircle>
      </footer>

      {/* ── Quick Navigation Overlay (2x2 Menu Icon) ── */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#050B18]/92 backdrop-blur-xl flex flex-col items-center justify-center gap-5 p-6 pointer-events-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Flight Navigation"
        >
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label="Close navigation menu"
            className="absolute top-5 right-6 w-10 h-10 rounded-full border border-white/15 flex items-center justify-center text-white cursor-pointer"
          >
            <X weight="bold" className="w-5 h-5" />
          </button>

          {NAV_ITEMS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleNavItem(item)}
              className="font-display text-2xl sm:text-3xl font-bold tracking-wider text-white hover:text-cyan-300 transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}

          <div className="flex items-center gap-3 pt-6 border-t border-white/10">
            {SOCIALS.map(({ icon: Icon, label, href }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className="w-10 h-10 rounded-full border border-white/15 bg-white/5 flex items-center justify-center text-slate-200 hover:text-cyan-300"
              >
                <Icon weight="fill" className="w-4 h-4" />
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
