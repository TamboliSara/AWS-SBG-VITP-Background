import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { X, ArrowsOutSimple } from '@phosphor-icons/react'
import { handlePanelPointerMove } from './SectorHud'

const EVENT_PHOTOS = [
  { src: '/gallery/real-1.png', alt: 'Community members at a team event', title: 'Community', subtitle: 'Team Event' },
  { src: '/gallery/real-2.png', alt: 'Players celebrating after a match', title: 'Game day', subtitle: 'Sports Event' },
  { src: '/gallery/real-3.png', alt: 'The community gathered for a group photo', title: 'Together', subtitle: 'Team Building' },
  { src: '/gallery/real-4.png', alt: 'A team cheering together', title: 'The big cheer', subtitle: 'Celebration' },
  { src: '/gallery/real-5.png', alt: 'A team huddled together before an event', title: 'In formation', subtitle: 'Community' },
]

export default function GallerySection() {
  const [selectedPhoto, setSelectedPhoto] = useState(null)

  useEffect(() => {
    if (!selectedPhoto) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setSelectedPhoto(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedPhoto])

  return (
    <section
      id="gallery"
      className="relative px-4 sm:px-6 md:px-8 py-24 z-10"
      aria-label="Community Memory Bank"
    >
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-cyan-300 mb-3">
            SECTOR 06 / MEMORY BANK
          </p>
          <h2
            className="font-display font-bold tracking-tight text-white mb-3"
            style={{ fontSize: 'clamp(1.75rem, 4vw, 3rem)' }}
          >
            Moments in Orbit
          </h2>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto">
            The people, ideas, and memories that bring our community together.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {EVENT_PHOTOS.map((photo) => (
            <button
              key={photo.src}
              type="button"
              onMouseMove={handlePanelPointerMove}
              onClick={() => setSelectedPhoto(photo)}
              className="console-panel group relative rounded-2xl overflow-hidden text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-400"
              aria-label={`Open ${photo.title}: ${photo.alt}`}
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-slate-900">
                <img
                  src={photo.src}
                  alt={photo.alt}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-4 flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-base text-white">
                    {photo.title}
                  </h3>
                  <p className="font-mono text-xs text-slate-400">
                    {photo.subtitle}
                  </p>
                </div>
                <ArrowsOutSimple
                  weight="bold"
                  className="w-4 h-4 text-cyan-300 opacity-70 group-hover:opacity-100 transition-opacity shrink-0"
                />
              </div>
            </button>
          ))}
        </div>
      </div>

      {selectedPhoto &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-[#020612]/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
            role="dialog"
            aria-modal="true"
            aria-label={selectedPhoto.title || selectedPhoto.alt}
            onClick={() => setSelectedPhoto(null)}
          >
            <button
              type="button"
              onClick={() => setSelectedPhoto(null)}
              aria-label="Close image"
              className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 border border-white/20 text-white flex items-center justify-center hover:bg-white/20 transition-colors cursor-pointer"
            >
              <X weight="bold" className="w-5 h-5" />
            </button>

            <figure
              className="max-w-4xl w-full rounded-3xl overflow-hidden bg-[#050B18] border border-white/15 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={selectedPhoto.src}
                alt={selectedPhoto.alt}
                className="w-full max-h-[75vh] object-contain bg-black"
              />
              <figcaption className="p-4 sm:p-5 flex items-center justify-between gap-4 border-t border-white/10">
                <div>
                  <strong className="font-display text-white text-base block">
                    {selectedPhoto.title}
                  </strong>
                  <span className="font-mono text-xs text-slate-400">
                    {selectedPhoto.subtitle}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-400">ESC to close</span>
              </figcaption>
            </figure>
          </div>,
          document.body
        )}
    </section>
  )
}
