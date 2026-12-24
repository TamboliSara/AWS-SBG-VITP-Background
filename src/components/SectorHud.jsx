import { useEffect, useState } from 'react'

const SECTORS = [
  { id: 'home', label: 'SECTOR 01 / LAUNCH' },
  { id: 'about', label: 'SECTOR 02 / MISSION' },
  { id: 'pillars', label: 'SECTOR 03 / THREE WORLDS' },
  { id: 'events', label: 'SECTOR 04 / MISSION LOG' },
  { id: 'team', label: 'SECTOR 05 / CREW' },
  { id: 'gallery', label: 'SECTOR 06 / MEMORY BANK' },
  { id: 'contact', label: 'SECTOR 07 / DOCKING' },
]

export function handlePanelPointerMove(event) {
  const el = event.currentTarget
  const rect = el.getBoundingClientRect()
  el.style.setProperty('--pointer-x', `${event.clientX - rect.left}px`)
  el.style.setProperty('--pointer-y', `${event.clientY - rect.top}px`)
}

export function SectorHud() {
  const [activeSector, setActiveSector] = useState(SECTORS[0].label)

  useEffect(() => {
    let ticking = false
    const update = () => {
      const probe = window.scrollY + window.innerHeight * 0.42
      let current = SECTORS[0].label
      for (const sector of SECTORS) {
        const el = document.getElementById(sector.id)
        if (el && probe >= el.offsetTop) {
          current = sector.label
        }
      }
      setActiveSector(current)
      ticking = false
    }

    const onScroll = () => {
      if (!ticking) {
        ticking = true
        requestAnimationFrame(update)
      }
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <div
      className="fixed bottom-4 left-4 z-30 hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[#050B18]/80 border border-sky-400/20 backdrop-blur-md pointer-events-none select-none"
      aria-live="polite"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
      <span className="font-mono text-[11px] tracking-[0.16em] text-sky-200/90 uppercase">
        {activeSector}
      </span>
    </div>
  )
}
