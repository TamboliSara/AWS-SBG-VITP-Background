import { pageMeta } from '../pageMeta'
import { usePageMeta } from '../hooks/usePageMeta'
import { useState, useEffect } from 'react'
import {
  DeviceMobile,
  Globe,
  Cloud,
  ShieldCheck,
  Brain,
  Terminal,
  Gear,
  CurrencyDollar,
  Palette,
  Megaphone,
  ArrowUpRight,
  DiscordLogo,
} from '@phosphor-icons/react'
import { initSmoothScroll, destroySmoothScroll, scrollToTarget } from '../utils/smoothScroll'
import SpaceBackground from '../components/SpaceBackground'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { handlePanelPointerMove } from '../components/SectorHud'

const DOMAINS = [
  { id: 'app-dev', name: 'App Development', icon: DeviceMobile, category: 'technical', description: 'Native iOS and Android apps with real-time cloud sync.' },
  { id: 'web-dev', name: 'Web Development', icon: Globe, category: 'technical', description: 'Modern full-stack web platforms and cloud-native services.' },
  { id: 'cloud', name: 'Cloud', icon: Cloud, category: 'technical', description: 'Automated CI/CD pipelines, Kubernetes, and cloud infrastructure.' },
  { id: 'cybersecurity', name: 'Cybersecurity', icon: ShieldCheck, category: 'security', description: 'Zero-trust architecture, threat defense, and security audits.' },
  { id: 'aiml', name: 'AI/ML', icon: Brain, category: 'security', description: 'Generative models, neural networks, and scalable MLOps.' },
  { id: 'comp-prog', name: 'Competitive Programming', icon: Terminal, category: 'technical', description: 'Advanced algorithms, data structures, and ICPC prep.' },
  { id: 'operations', name: 'Operations', icon: Gear, category: 'operations', description: 'Sprint roadmaps, hackathon logistics, and team execution.' },
  { id: 'finance-spons', name: 'Finance & Sponsorship', icon: CurrencyDollar, category: 'operations', description: 'Corporate partnerships, cloud credits, and grant funding.' },
  { id: 'multimedia', name: 'Multimedia', icon: Palette, category: 'creative', description: 'UI/UX design systems, 3D assets, and motion graphics.' },
  { id: 'publicity-outreach', name: 'Publicity and Outreach', icon: Megaphone, category: 'creative', description: 'Campus brand growth, developer outreach, and media campaigns.' },
]

const CATEGORIES = [
  { id: 'all', label: 'All Domains' },
  { id: 'technical', label: 'Technical' },
  { id: 'security', label: 'AI & Security' },
  { id: 'operations', label: 'Operations' },
  { id: 'creative', label: 'Creative' },
]

export default function JoinPage() {
  usePageMeta(pageMeta.join)
  const [selectedCategory, setSelectedCategory] = useState('all')

  useEffect(() => {
    initSmoothScroll()
    window.scrollTo(0, 0)
    return () => destroySmoothScroll()
  }, [])

  const filteredDomains =
    selectedCategory === 'all'
      ? DOMAINS
      : DOMAINS.filter((d) => d.category === selectedCategory)

  return (
    <div className="relative min-h-screen bg-[#050B18] text-[#F8FAFC]">
      <SpaceBackground interactive={false} />
      <Navbar />

      <main className="relative px-4 sm:px-6 md:px-8 max-w-6xl mx-auto z-10">
        <section className="flex flex-col items-center justify-center text-center min-h-[75dvh] pt-28 pb-12 max-w-3xl mx-auto">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-cyan-300 mb-4">
            AWS SBG x VIT (vCloudOps) · RECRUITMENT
          </p>
          <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-white mb-5">
            Applications Opening Soon
          </h1>
          <p className="text-base sm:text-lg text-slate-200 leading-relaxed mb-8">
            We haven&apos;t kicked off our recruitment drive just yet, but doors open shortly. Join our Discord community to catch announcements and weekly builder workshops.
          </p>
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <a
              href="https://discord.gg/yMZhKMhc2n"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#FF9900] hover:bg-[#FFB020] text-slate-950 font-bold text-sm transition-colors"
            >
              <DiscordLogo weight="fill" className="w-4 h-4" />
              <span>Join Discord</span>
            </a>
            <button
              type="button"
              onClick={() => scrollToTarget('#domains-grid', -85)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/15 text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              <span>Explore Domains</span>
              <ArrowUpRight weight="bold" className="w-4 h-4 text-cyan-300" />
            </button>
          </div>
        </section>

        <section id="domains-grid" className="pt-8 pb-24">
          <div className="flex flex-wrap items-center justify-center gap-2 mb-10">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-4 py-2 rounded-full font-mono text-xs transition-colors cursor-pointer border ${
                    active
                      ? 'bg-cyan-400 text-slate-950 font-bold border-cyan-300'
                      : 'bg-white/5 text-slate-300 border-white/10 hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              )
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredDomains.map((domain) => {
              const Icon = domain.icon
              return (
                <article
                  key={domain.id}
                  onMouseMove={handlePanelPointerMove}
                  className="console-panel rounded-2xl p-6"
                >
                  <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-400/25 flex items-center justify-center text-cyan-300 mb-4">
                    <Icon weight="duotone" className="w-5 h-5" />
                  </div>
                  <h2 className="font-display text-xl font-bold text-white mb-2">
                    {domain.name}
                  </h2>
                  <p className="text-sm text-slate-300 leading-relaxed m-0">
                    {domain.description}
                  </p>
                </article>
              )
            })}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
