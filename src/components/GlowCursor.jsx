/*
  Original project: ASTRAL by Felipe Henrique — Felipe H Design.
  Source: https://felipehdesign.com/labs/astral/
  Portfolio: https://felipehdesign.com/
*/

import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../hooks/useReducedMotion'
import './GlowCursor.css'

const TRAIL_COUNT = 16

export default function GlowCursor({ children }) {
  const canvasRef = useRef(null)
  const reduced = useReducedMotion()
  const [disabled, setDisabled] = useState(() => {
    if (typeof window === 'undefined') return true
    return Boolean(
      window.matchMedia?.('(pointer: coarse)').matches ||
      window.matchMedia?.('(hover: none)').matches
    )
  })

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const mq = window.matchMedia('(pointer: coarse)')
    const update = () => setDisabled(mq.matches)
    mq.addEventListener?.('change', update)
    return () => mq.removeEventListener?.('change', update)
  }, [])

  useEffect(() => {
    if (disabled || reduced) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return undefined

    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize, { passive: true })

    const points = Array.from({ length: TRAIL_COUNT }, () => ({ x: -100, y: -100 }))
    const pointer = { x: -100, y: -100, inside: false, lastMove: 0, speed: 0 }
    let rafId = 0
    let sleeping = true

    const wake = () => {
      if (sleeping) {
        sleeping = false
        rafId = requestAnimationFrame(render)
      }
    }

    const onPointerMove = (e) => {
      const dx = e.clientX - pointer.x
      const dy = e.clientY - pointer.y
      pointer.speed = Math.min(60, Math.hypot(dx, dy))
      if (!pointer.inside) {
        for (const p of points) {
          p.x = e.clientX
          p.y = e.clientY
        }
      }
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.inside = true
      pointer.lastMove = performance.now()
      wake()
    }

    const onPointerLeave = () => {
      pointer.inside = false
      wake()
    }

    const render = (now) => {
      rafId = 0
      ctx.clearRect(0, 0, width, height)

      if (!pointer.inside) {
        sleeping = true
        return
      }

      const idleMs = now - pointer.lastMove
      pointer.speed *= 0.86

      // Keep nucleus at exact pointer position; trail follows smoothly
      points[0].x = pointer.x
      points[0].y = pointer.y
      const trailTightness = Math.max(0.28, 0.55 - pointer.speed * 0.004)
      for (let i = 1; i < TRAIL_COUNT; i++) {
        points[i].x += (points[i - 1].x - points[i].x) * trailTightness
        points[i].y += (points[i - 1].y - points[i].y) * trailTightness
      }

      const trailAlpha = idleMs > 180 ? Math.max(0, 1 - (idleMs - 180) / 360) : 1

      // Draw tapered cyan/blue comet tail
      if (trailAlpha > 0.01) {
        for (let i = 0; i < TRAIL_COUNT - 1; i++) {
          const t = 1 - i / (TRAIL_COUNT - 1)
          ctx.beginPath()
          ctx.moveTo(points[i].x, points[i].y)
          ctx.lineTo(points[i + 1].x, points[i + 1].y)
          ctx.strokeStyle = `rgba(103, 232, 249, ${(t * 0.48 * trailAlpha).toFixed(3)})`
          ctx.lineWidth = Math.max(0.8, t * 4.5)
          ctx.lineCap = 'round'
          ctx.stroke()
        }
      }

      // Subtle blue/cyan halo around nucleus
      const halo = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 16)
      halo.addColorStop(0, 'rgba(255, 255, 255, 0.95)')
      halo.addColorStop(0.25, 'rgba(103, 232, 249, 0.55)')
      halo.addColorStop(1, 'rgba(56, 189, 248, 0)')
      ctx.fillStyle = halo
      ctx.beginPath()
      ctx.arc(pointer.x, pointer.y, 16, 0, Math.PI * 2)
      ctx.fill()

      // Crisp white nucleus
      ctx.fillStyle = '#FFFFFF'
      ctx.beginPath()
      ctx.arc(pointer.x, pointer.y, 2.3, 0, Math.PI * 2)
      ctx.fill()

      if (idleMs < 600 || pointer.speed > 0.2) {
        rafId = requestAnimationFrame(render)
      } else {
        sleeping = true
      }
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', onPointerLeave, { passive: true })

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [disabled, reduced])

  if (disabled || reduced) {
    return <>{children}</>
  }

  return (
    <>
      <div className="glow-cursor glow-cursor--global" aria-hidden="true">
        <canvas ref={canvasRef} className="glow-cursor__canvas" />
      </div>
      {children}
    </>
  )
}
