import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { List, X, ArrowUpRight, SpeakerHigh, SpeakerSlash } from '@phosphor-icons/react'
import { scrollToTarget, scrollToTop } from '../utils/smoothScroll'
import { useScrolled } from '../hooks/useScrolled'
import { ambientAudio } from '../utils/ambientAudio'
import { ScrambleText } from './ScrambleText'
import MagneticButton from './MagneticButton'

const NAV_LINKS = [
  { label: 'About', href: '#about' },
  { label: 'Events', href: '#events' },
  { label: 'Team', href: '#team' },
  { label: 'Gallery', href: '#gallery' },
]

export default function Navbar() {
  const navigate = useNavigate()
  const location = useLocation()
  const isHomePage = location.pathname === '/'
  const isJoinPage = location.pathname === '/join' || location.pathname === '/apply'

  const [active, setActive] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [audioOn, setAudioOn] = useState(false)
  const menuRef = useRef(null)
  const isScrolled = useScrolled(25)

  useEffect(() => {
    if (!isHomePage) {
      setActive('')
      return undefined
    }
    let ticking = false
    const handleScroll = () => {
      if (ticking) return
      ticking = true
      window.requestAnimationFrame(() => {
        const scrollPos = window.scrollY + 150
        let matched = ''
        for (let i = NAV_LINKS.length - 1; i >= 0; i--) {
          const sec = document.querySelector(NAV_LINKS[i].href)
          if (sec && scrollPos >= sec.offsetTop) {
            matched = NAV_LINKS[i].href
            break
          }
        }
        setActive(matched)
        ticking = false
      })
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    handleScroll()
    return () => window.removeEventListener('scroll', handleScroll)
  }, [isHomePage])

  useEffect(() => {
    if (!menuOpen) {
      document.body.style.overflow = ''
      return undefined
    }
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  const handleNavClick = (e, href) => {
    e.preventDefault()
    setActive(href)
    setMenuOpen(false)
    if (isHomePage) {
      scrollToTarget(href, -85)
    } else {
      navigate(`/${href}`)
    }
  }

  const handleLogoClick = (e) => {
    e.preventDefault()
    setActive('')
    setMenuOpen(false)
    if (isHomePage) {
      scrollToTop()
    } else {
      navigate('/')
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    }
  }

  const handleJoinClick = (e) => {
    e.preventDefault()
    setMenuOpen(false)
    if (!isJoinPage) {
      navigate('/join')
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    } else {
      scrollToTop()
    }
  }

  const handleAudioToggle = () => {
    const playing = ambientAudio.toggle()
    setAudioOn(playing)
  }

  return (
    <>
      <header className="main-nav-header fixed top-0 left-0 w-full z-50 pt-3 sm:pt-4 px-3 sm:px-6 pointer-events-none">
        <nav
          className={`pointer-events-auto mx-auto w-full md:w-max rounded-full px-3 sm:px-4 py-2 border transition-all duration-300 flex items-center justify-between md:justify-center gap-2 sm:gap-4 flex-nowrap nav-blur-island ${
            isScrolled
              ? 'bg-[#050B18]/85 border-sky-400/30 shadow-[0_12px_36px_rgba(0,0,0,0.75)]'
              : 'bg-[#050B18]/65 border-white/15 shadow-[0_8px_28px_rgba(0,0,0,0.5)]'
          }`}
          aria-label="Main Navigation"
        >
          <a
            href={isHomePage ? '#home' : '/'}
            onClick={handleLogoClick}
            className="flex items-center gap-2 pl-1 pr-2 py-1 select-none group shrink-0 whitespace-nowrap"
          >
            <img
              src="/Logo/aws-logo-white.png"
              alt="AWS SBG x VIT Logo"
              className="h-6 sm:h-7 w-auto object-contain transition-transform duration-300 group-hover:scale-105 shrink-0"
            />
            <span className="font-display font-bold text-white text-sm sm:text-base tracking-tight whitespace-nowrap">
              AWS <span className="text-[#FF9900]">SBG</span> <span className="text-white/50 text-xs mx-0.5">x</span>{' '}
              <span className="text-sky-400">VIT</span>
            </span>
          </a>

          <ul className="hidden md:flex items-center gap-1 px-2 border-l border-white/10 list-none m-0">
            {NAV_LINKS.map(({ label, href }) => {
              const isActive = isHomePage && active === href
              return (
                <li key={label}>
                  <a
                    href={isHomePage ? href : `/${href}`}
                    onClick={(e) => handleNavClick(e, href)}
                    className={`relative px-3.5 py-1.5 rounded-full font-mono text-xs uppercase tracking-wider transition-colors duration-200 ${
                      isActive ? 'text-cyan-300 bg-white/10 border border-white/15' : 'text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <ScrambleText text={label} />
                  </a>
                </li>
              )
            })}
          </ul>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleAudioToggle}
              aria-label={audioOn ? 'Mute ambient space audio' : 'Enable ambient space audio'}
              aria-pressed={audioOn}
              title={audioOn ? 'Ambient audio: On' : 'Ambient audio: Muted'}
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                audioOn
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                  : 'bg-white/5 border-white/15 text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              {audioOn ? <SpeakerHigh weight="bold" className="w-4 h-4" /> : <SpeakerSlash weight="bold" className="w-4 h-4" />}
            </button>

            <div className="hidden md:block">
              <MagneticButton
                as="a"
                href="/join"
                onClick={handleJoinClick}
                className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full font-bold text-xs tracking-wide transition-colors cursor-pointer ${
                  isJoinPage
                    ? 'bg-[#FF9900] text-slate-950 ring-2 ring-amber-300/60'
                    : 'bg-[#FF9900] hover:bg-[#FFB020] text-slate-950'
                }`}
              >
                <span>Join</span>
                <ArrowUpRight weight="bold" className="w-3.5 h-3.5" />
              </MagneticButton>
            </div>

            <button
              type="button"
              aria-label={menuOpen ? 'Close Menu' : 'Open Menu'}
              aria-expanded={menuOpen}
              className="md:hidden w-9 h-9 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white hover:bg-white/15 transition-colors cursor-pointer"
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              {menuOpen ? <X weight="bold" className="w-4 h-4 text-sky-400" /> : <List weight="bold" className="w-4 h-4" />}
            </button>
          </div>
        </nav>
      </header>

      {/* Mobile Navigation Drawer */}
      <div
        ref={menuRef}
        className={`fixed inset-0 z-40 bg-[#050B18]/92 backdrop-blur-2xl pt-24 pb-8 px-6 flex flex-col justify-between overflow-y-auto transition-all duration-300 md:hidden ${
          menuOpen ? 'opacity-100 pointer-events-auto translate-y-0' : 'opacity-0 pointer-events-none -translate-y-3'
        }`}
        onClick={(e) => {
          if (e.target === menuRef.current) setMenuOpen(false)
        }}
      >
        <div className="flex flex-col gap-2 max-w-sm mx-auto w-full">
          <p className="text-[11px] font-mono tracking-widest text-sky-400 uppercase mb-2 px-2">Route Navigation</p>
          {NAV_LINKS.map(({ label, href }) => {
            const isActive = isHomePage && active === href
            return (
              <a
                key={label}
                href={isHomePage ? href : `/${href}`}
                onClick={(e) => handleNavClick(e, href)}
                className={`flex items-center justify-between py-3 px-4 rounded-2xl text-xl font-display font-bold transition-colors ${
                  isActive ? 'text-white bg-white/10 border border-white/15' : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <span>{label}</span>
                {isActive && <span className="w-2 h-2 rounded-full bg-cyan-400" />}
              </a>
            )
          })}

          <div className="pt-4">
            <a
              href="/join"
              onClick={handleJoinClick}
              className="w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-2xl bg-[#FF9900] hover:bg-[#FFB020] text-slate-950 font-bold text-base transition-colors"
            >
              <span>Join</span>
              <ArrowUpRight weight="bold" className="w-4 h-4" />
            </a>
          </div>
        </div>

        <p className="text-center text-xs font-mono text-slate-400 pt-6 border-t border-white/10">
          AWS SBG x VIT (vCloudOps) • VIT Pune
        </p>
      </div>
    </>
  )
}
