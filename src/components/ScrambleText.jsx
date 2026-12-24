import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../hooks/useReducedMotion'

const SYMBOLS = '!@#$%&*?+/=[]'

export function ScrambleText({ text }) {
  const [chars, setChars] = useState(() => text.split(''))
  const rafRef = useRef(0)
  const reduced = useReducedMotion()

  useEffect(() => {
    setChars(text.split(''))
    return () => cancelAnimationFrame(rafRef.current)
  }, [text])

  const trigger = () => {
    if (reduced) return
    cancelAnimationFrame(rafRef.current)
    const start = performance.now()
    const perCharDelay = 28
    const resolveDuration = 220

    const step = (now) => {
      const elapsed = now - start
      let done = true
      const next = text.split('').map((orig, idx) => {
        if (orig === ' ') return ' '
        const charStart = idx * perCharDelay
        const charEnd = charStart + resolveDuration
        if (elapsed < charStart) {
          done = false
          return orig
        }
        if (elapsed >= charEnd) {
          return orig
        }
        done = false
        return SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]
      })
      setChars(next)
      if (!done) {
        rafRef.current = requestAnimationFrame(step)
      }
    }

    rafRef.current = requestAnimationFrame(step)
  }

  return (
    <span onMouseEnter={trigger} className="inline-flex">
      {chars.map((ch, idx) => (
        <span key={idx} className="inline-block w-[1ch] text-center">
          {ch}
        </span>
      ))}
    </span>
  )
}
