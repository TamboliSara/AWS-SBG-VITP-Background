import { useMemo } from 'react'
import { CalendarBlank, MapPin, ArrowUpRight, Broadcast } from '@phosphor-icons/react'
import { CLUB_EVENTS, partitionEventsByIST } from '../data/events'
import { handlePanelPointerMove } from './SectorHud'
import EventCalendarButton from './EventCalendarButton'
import MagneticButton from './MagneticButton'

function EventCard({ event, isPast }) {
  return (
    <article
      onMouseMove={handlePanelPointerMove}
      className={`console-panel rounded-3xl p-5 sm:p-7 flex flex-col justify-between gap-5 ${
        isPast ? 'opacity-80' : ''
      }`}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono text-[11px] uppercase tracking-wider border ${
              isPast
                ? 'bg-slate-800/70 border-slate-600/40 text-slate-300'
                : 'bg-cyan-500/10 border-cyan-400/30 text-cyan-300'
            }`}
          >
            <Broadcast weight="bold" className="w-3.5 h-3.5" />
            {isPast ? 'Past' : 'Upcoming'}
          </span>

          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-300">
            <CalendarBlank weight="duotone" className="w-4 h-4 text-[#FF9900]" />
            {event.dateLabel}
          </span>
        </div>

        <h3 className="font-display text-xl sm:text-2xl font-bold text-white mb-2">
          {event.title}
        </h3>

        <p className="inline-flex items-center gap-1.5 font-mono text-xs text-sky-300/90 mb-3">
          <MapPin weight="duotone" className="w-4 h-4 shrink-0" />
          <span>{event.venueOrMode}</span>
        </p>

        <p className="text-sm text-slate-300 leading-relaxed mb-4">
          {event.description}
        </p>

        <div className="flex flex-wrap gap-2">
          {event.topics.map((topic) => (
            <span
              key={topic}
              className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 font-mono text-[11px] text-slate-200"
            >
              {topic}
            </span>
          ))}
        </div>
      </div>

      {(event.registrationUrl || (!isPast && event.calendarStart)) && (
        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-white/10">
          {event.registrationUrl && (
            <MagneticButton
              as="a"
              href={event.registrationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FF9900] hover:bg-[#FFB020] text-slate-950 font-bold text-xs sm:text-sm transition-colors"
            >
              <span>{event.registrationLabel || 'Register'}</span>
              <ArrowUpRight weight="bold" className="w-4 h-4" />
            </MagneticButton>
          )}
          {!isPast && <EventCalendarButton event={event} />}
        </div>
      )}
    </article>
  )
}

export default function EventsSection() {
  const { upcoming, past } = useMemo(() => partitionEventsByIST(CLUB_EVENTS), [])

  return (
    <section
      id="events"
      className="relative px-4 sm:px-6 md:px-8 py-24 z-10"
      aria-label="Events and Workshops"
    >
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-cyan-300 mb-3">
            SECTOR 03 / MISSION LOG
          </p>
          <h2
            className="font-display font-bold tracking-tight text-white mb-3"
            style={{ fontSize: 'clamp(1.75rem, 4vw, 3rem)' }}
          >
            Events &amp; Workshops
          </h2>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto">
            Sorted automatically in India Standard Time (IST).
          </p>
        </div>

        {/* Trajectory Timeline */}
        <div className="relative pl-6 sm:pl-8 border-l border-sky-400/25 space-y-12">
          <div>
            <div className="flex items-center gap-3 mb-5 -ml-[31px] sm:-ml-[39px]">
              <span className="w-3.5 h-3.5 rounded-full bg-cyan-400 ring-4 ring-[#050B18]" />
              <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-cyan-300 font-semibold">
                Upcoming ({upcoming.length})
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {upcoming.map((ev) => (
                <EventCard key={ev.id} event={ev} isPast={false} />
              ))}
            </div>
          </div>

          {past.length > 0 && (
            <div>
              <div className="flex items-center gap-3 mb-5 -ml-[31px] sm:-ml-[39px]">
                <span className="w-3.5 h-3.5 rounded-full bg-slate-500 ring-4 ring-[#050B18]" />
                <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-slate-400 font-semibold">
                  Past ({past.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {past.map((ev) => (
                  <EventCard key={ev.id} event={ev} isPast />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
