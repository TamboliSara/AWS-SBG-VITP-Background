import { useEffect, useRef } from 'react'
import { useReducedMotion } from '../hooks/useReducedMotion'

/**
 * Circular glass control with:
 * - Proximity-sensitive angular border highlight (activates before pointer enters)
 * - Magnetic hover attraction (disabled on touch-only devices & reduced motion)
 */
export default function ProximityCircle({
  as: Component = 'button',
  size = 40,
  magneticStrength = 0.28,
  proximityRadius = 96,
  className = '',
  children,
  ...props
}) {
  const ref = useRef(null)
  const glowRef = useRef(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    if (reduced || (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches)) {
      return undefined
    }

    const onPointerMove = (e) => {
      const el = ref.current
      const glow = glowRef.current
      if (!el || !glow) return

      const rect = el.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const dx = e.clientX - cx
      const dy = e.clientY - cy
      const dist = Math.hypot(dx, dy)

      if (dist < proximityRadius) {
        const strength = 1 - dist / proximityRadius
        const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 90
        glow.style.opacity = String(Math.min(1, strength * 1.15))
        glow.style.transform = `rotate(${angleDeg.toFixed(1)}deg)`

        const pull = strength * magneticStrength
        el.style.transform = `translate3d(${(dx * pull).toFixed(1)}px, ${(dy * pull).toFixed(1)}px, 0)`
      } else {
        glow.style.opacity = '0'
        el.style.transform = 'translate3d(0, 0, 0)'
      }
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    return () => window.removeEventListener('pointermove', onPointerMove)
  }, [magneticStrength, proximityRadius, reduced])

  return (
    <Component
      ref={ref}
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center rounded-full border border-white/15 bg-[rgba(245,248,255,0.027)] hover:bg-[rgba(245,248,255,0.055)] backdrop-blur-[4px] transition-[background-color,transform] duration-200 ease-out will-change-transform cursor-pointer ${className}`}
      {...props}
    >
      <span
        ref={glowRef}
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px rounded-full opacity-0 transition-opacity duration-200"
        style={{
          background:
            'conic-gradient(from -35deg at 50% 50%, rgba(103, 232, 249, 0.9) 0deg, rgba(56, 189, 248, 0.35) 50deg, transparent 105deg, transparent 295deg, rgba(56, 189, 248, 0.35) 335deg, rgba(103, 232, 249, 0.9) 360deg)',
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
          padding: '1px',
        }}
      />
      <span className="relative z-10 flex items-center justify-center">{children}</span>
    </Component>
  )
}
