import { useRef } from 'react'
import { useReducedMotion } from '../hooks/useReducedMotion'

export default function MagneticButton({
  as: Component = 'button',
  strength = 0.25,
  className = '',
  children,
  ...props
}) {
  const ref = useRef(null)
  const reduced = useReducedMotion()

  const handleMouseMove = (event) => {
    if (reduced || (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches)) return
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const dx = (event.clientX - (rect.left + rect.width / 2)) * strength
    const dy = (event.clientY - (rect.top + rect.height / 2)) * strength
    el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`
  }

  const handleMouseLeave = () => {
    if (ref.current) {
      ref.current.style.transform = 'translate3d(0, 0, 0)'
    }
  }

  return (
    <Component
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`transition-transform duration-200 ease-out will-change-transform ${className}`}
      {...props}
    >
      {children}
    </Component>
  )
}
