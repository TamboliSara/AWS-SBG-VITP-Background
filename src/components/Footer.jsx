import { useLocation, useNavigate } from 'react-router-dom'
import {
  GithubLogo,
  DiscordLogo,
  LinkedinLogo,
  InstagramLogo,
  EnvelopeSimple,
  MapPin,
  ArrowUpRight,
  Cloud,
} from '@phosphor-icons/react'
import { scrollToTarget, scrollToTop } from '../utils/smoothScroll'
import { handlePanelPointerMove } from './SectorHud'
import MagneticButton from './MagneticButton'

const QUICK_LINKS = [
  { label: 'About', href: '#about' },
  { label: 'Events', href: '#events' },
  { label: 'Team', href: '#team' },
  { label: 'Gallery', href: '#gallery' },
]

const SOCIAL_LINKS = [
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

export default function Footer() {
  const location = useLocation()
  const navigate = useNavigate()
  const isHomePage = location.pathname === '/'

  const handleNav = (e, href) => {
    e.preventDefault()
    if (isHomePage) {
      scrollToTarget(href, -85)
    } else {
      navigate(`/${href}`)
    }
  }

  const handleJoin = (e) => {
    e.preventDefault()
    navigate('/join')
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }

  return (
    <footer id="contact" className="relative z-10 px-4 sm:px-6 md:px-8 pt-16 pb-12">
      <div className="max-w-6xl mx-auto">
        <div
          onMouseMove={handlePanelPointerMove}
          className="console-panel rounded-3xl p-6 sm:p-10 md:p-12"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-white/10">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-cyan-300 mb-2">
                SECTOR 07 / DOCKING
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                AWS SBG x VIT (vCloudOps)
              </h2>
              <p className="text-sm text-slate-300 mt-1">
                The official AWS Student Builder Group at VIT Pune
              </p>
            </div>

            <MagneticButton
              as="a"
              href="/join"
              onClick={handleJoin}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#FF9900] hover:bg-[#FFB020] text-slate-950 font-bold text-sm transition-colors shrink-0"
            >
              <span>Join the Crew</span>
              <ArrowUpRight weight="bold" className="w-4 h-4" />
            </MagneticButton>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 py-8">
            <div>
              <h3 className="font-mono text-xs uppercase tracking-widest text-slate-400 mb-3">
                Route Stops
              </h3>
              <ul className="space-y-2 list-none p-0 m-0">
                {QUICK_LINKS.map((link) => (
                  <li key={link.label}>
                    <a
                      href={isHomePage ? link.href : `/${link.href}`}
                      onClick={(e) => handleNav(e, link.href)}
                      className="text-sm text-slate-300 hover:text-cyan-300 transition-colors"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-mono text-xs uppercase tracking-widest text-slate-400 mb-3">
                Contact
              </h3>
              <div className="space-y-3 text-sm text-slate-200">
                <a
                  href="mailto:vcloudops@vit.edu"
                  className="flex items-center gap-2.5 hover:text-cyan-300 transition-colors"
                >
                  <EnvelopeSimple weight="duotone" className="w-4 h-4 text-cyan-300 shrink-0" />
                  <span>vcloudops@vit.edu</span>
                </a>
                <p className="flex items-center gap-2.5 m-0">
                  <MapPin weight="duotone" className="w-4 h-4 text-cyan-300 shrink-0" />
                  <span>VIT Pune, Bibwewadi</span>
                </p>
              </div>
            </div>

            <div>
              <h3 className="font-mono text-xs uppercase tracking-widest text-slate-400 mb-3">
                Channels
              </h3>
              <div className="flex flex-wrap gap-2.5">
                {SOCIAL_LINKS.map(({ icon: Icon, label, href }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    title={label}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-200 hover:text-white hover:border-cyan-400/40 transition-colors"
                  >
                    <Icon weight="bold" className="w-4 h-4 text-cyan-300" />
                    <span>{label}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 font-mono text-xs text-slate-400">
            <span>© {new Date().getFullYear()} AWS SBG x VIT (vCloudOps)</span>
            <button
              type="button"
              onClick={scrollToTop}
              className="text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer"
            >
              Back to top ↑
            </button>
          </div>
        </div>
      </div>
    </footer>
  )
}
