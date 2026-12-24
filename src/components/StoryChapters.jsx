import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { gsap } from 'gsap'
import { X } from '@phosphor-icons/react'
import { spaceCamera } from '../utils/spaceCamera'
import { useReducedMotion } from '../hooks/useReducedMotion'
import EventsSection from './EventsSection'
import TeamSection from './TeamSection'
import GallerySection from './GallerySection'

const CHAPTERS = [
  {
    id: 'ch1',
    positionClass: 'md:items-start md:justify-center md:text-left md:pl-20 lg:pl-28',
    titleLines: ['ARCHITECT THE CLOUD', 'DEPLOY THE FUTURE'],
    text: 'The official AWS Student Builder Group at VIT Pune. Building hands-on cloud, DevOps, and AI systems together.',
  },
  {
    id: 'ch2',
    positionClass: 'md:items-end md:justify-end md:text-right md:pr-20 lg:pr-28 md:pb-24',
    titleLines: ['WE BUILD IT'],
    text: "We don't just learn the cloud. A student-led engineering collective bridging coursework and production engineering.",
  },
  {
    id: 'ch3',
    positionClass: 'md:items-start md:justify-start md:text-left md:pl-20 lg:pl-28 md:pt-24',
    titleLines: ['THREE WORLDS'],
    text: 'Cloud Systems: AWS infrastructure and serverless. Automated Delivery: CI/CD, Docker, Kubernetes. Student Community: lab sprints, hackathons, mentorship.',
  },
  {
    id: 'ch4',
    positionClass: 'md:items-end md:justify-center md:text-right md:pr-20 lg:pr-28',
    titleLines: ['MISSION LOG'],
    text: 'Events. Upcoming: weekly AWS Builder Workshops (Sundays, online) and the 26 Roadmap AI & Agentic AI Hackathon (TBA). Past: RAG & Roll (5 Dec 2026) and Commit to Git (12 Oct 2026).',
    panelType: 'events',
    panelButton: 'Open Mission Log',
  },
  {
    id: 'ch5',
    positionClass: 'md:items-center md:justify-center md:text-center',
    titleLines: ['THE CREW'],
    text: 'Meet the students leading our 11 teams at VIT Pune.',
    panelType: 'team',
    panelButton: 'Open Crew Roster',
  },
  {
    id: 'ch6',
    positionClass: 'md:items-start md:justify-center md:text-left md:pl-20 lg:pl-28',
    titleLines: ['MEMORY BANK'],
    text: 'Explore photos from our workshops and community events.',
    panelType: 'gallery',
    panelButton: 'Open Memory Bank',
  },
  {
    id: 'ch7',
    positionClass: 'md:items-start md:justify-end md:text-left md:pl-20 lg:pl-28 md:pb-24',
    titleLines: ['JOIN THE FLIGHT'],
    text: 'Contact: vcloudops@vit.edu, VIT Pune, Bibwewadi.',
    joinLink: true,
  },
]

export default function StoryChapters() {
  const navigate = useNavigate()
  const reduced = useReducedMotion()
  const titleRef = useRef(null)
  const [activeState, setActiveState] = useState(() => spaceCamera.getActiveChapter())
  const [openPanel, setOpenPanel] = useState(null) // 'events' | 'team' | 'gallery' | null

  useEffect(() => {
    const unsub = spaceCamera.subscribe(() => {
      const next = spaceCamera.getActiveChapter()
      setActiveState((prev) => {
        if (!prev && !next) return prev
        if (prev?.index === next?.index && Math.abs((prev?.strength ?? 0) - (next?.strength ?? 0)) < 0.04) {
          return prev
        }
        return next
      })
    })
    return unsub
  }, [])

  const chapterIndex = activeState?.index ?? -1
  const chapter = chapterIndex >= 0 ? CHAPTERS[chapterIndex] : null

  // Staggered letter-by-letter title animation (~17ms character stagger)
  useEffect(() => {
    if (reduced || !titleRef.current || chapterIndex < 0) return
    const chars = titleRef.current.querySelectorAll('.story-char')
    if (!chars.length) return

    gsap.fromTo(
      chars,
      { opacity: 0, y: 18, rotate: 4 },
      {
        opacity: 1,
        y: 0,
        rotate: 0,
        duration: 0.42,
        stagger: 0.017,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      }
    )
  }, [chapterIndex, reduced])

  const openOverlay = (type) => {
    setOpenPanel(type)
    spaceCamera.setPanelOpen(true)
  }

  const closeOverlay = () => {
    setOpenPanel(null)
    spaceCamera.setPanelOpen(false)
  }

  useEffect(() => {
    if (!openPanel) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') closeOverlay()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openPanel])

  return (
    <>
      {/* Fixed Narrative Overlay (1 chapter visible at a time) */}
      {chapter && !openPanel && (
        <div
          className={`fixed inset-0 z-20 pointer-events-none flex flex-col items-center justify-center text-center px-8 sm:px-12 py-24 transition-opacity duration-300 ${chapter.positionClass}`}
          style={{ opacity: Math.min(1, (activeState?.strength ?? 1) * 1.6) }}
        >
          <div className="max-w-xl pointer-events-auto">
            <h1
              ref={titleRef}
              className="font-display font-bold uppercase tracking-tight leading-[0.98] text-white mb-4"
              style={{ fontSize: 'clamp(2.25rem, 5.8vw, 6.25rem)' }}
            >
              {chapter.titleLines.map((line, lIdx) => (
                <span key={lIdx} className="block">
                  {line.split(' ').map((word, index) => (
                    <span key={index}>
                      {index > 0 && ' '}
                      <span className="inline-block whitespace-nowrap">
                        {word.split('').map((ch, cIdx) => (
                          <span key={cIdx} className="story-char inline-block">{ch}</span>
                        ))}
                      </span>
                    </span>
                  ))}
                </span>
              ))}
            </h1>

            <p className="font-mono text-xs sm:text-sm text-slate-200/90 leading-relaxed max-w-md mx-auto md:mx-0">
              {chapter.text}
            </p>

            {chapter.panelType && (
              <button
                type="button"
                onClick={() => openOverlay(chapter.panelType)}
                className="mt-5 inline-flex items-center px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/15 border border-cyan-400/40 font-mono text-xs uppercase tracking-widest text-cyan-200 transition-colors cursor-pointer"
              >
                {chapter.panelButton}
              </button>
            )}

            {chapter.joinLink && (
              <button
                type="button"
                onClick={() => navigate('/join')}
                className="mt-5 inline-flex items-center px-6 py-3 rounded-full bg-[#FF9900] hover:bg-[#FFB020] text-slate-950 font-mono font-bold text-xs uppercase tracking-widest transition-colors cursor-pointer"
              >
                Join Crew
              </button>
            )}
          </div>
        </div>
      )}

      {/* Full Content Glass Panel for Events / Team / Gallery */}
      {openPanel && (
        <div
          className="fixed inset-0 z-40 bg-[#050B18]/85 backdrop-blur-xl overflow-y-auto overscroll-contain px-4 sm:px-8 py-20"
          role="dialog"
          aria-modal="true"
          aria-label={`${openPanel} panel`}
        >
          <button
            type="button"
            onClick={closeOverlay}
            aria-label="Close panel and return to flight"
            className="fixed top-5 right-6 z-50 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X weight="bold" className="w-5 h-5" />
          </button>

          <div className="max-w-6xl mx-auto">
            {openPanel === 'events' && <EventsSection />}
            {openPanel === 'team' && <TeamSection />}
            {openPanel === 'gallery' && <GallerySection />}
          </div>
        </div>
      )}
    </>
  )
}
