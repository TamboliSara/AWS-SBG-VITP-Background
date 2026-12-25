import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { gsap } from 'gsap'
import { pageMeta } from '../pageMeta'
import { usePageMeta } from '../hooks/usePageMeta'
import { useReducedMotion } from '../hooks/useReducedMotion'
import SpaceBackground from '../components/SpaceBackground'
import SpaceHud from '../components/SpaceHud'
import StoryChapters from '../components/StoryChapters'
import Surface from '../components/Surface'
import { createFlight, shortestTrip, WORLD_SPACING } from '../utils/spaceCamera'
import { worlds, destination } from '../data/worlds'
import './Orbit.css'

export default function Home() {
  const location = useLocation()
  const navigate = useNavigate()
  const route = destination(location)
  const flightRef = useRef(createFlight(route))
  const [phase, setPhase] = useState(route.surface ? 'LANDED' : 'HUB')
  const [world, setWorld] = useState(route.world)
  const [menu, setMenu] = useState(false)
  const reduced = useReducedMotion()
  const target = useRef(null)
  const root = useRef(null)
  const previous = useRef(location.key)
  const timelineRef = useRef(null)

  // Expose flight state for the RocketCursor (read via refs in rAF, no React state).
  useEffect(() => {
    window.__flight = flightRef.current
    return () => {
      if (window.__flight === flightRef.current) delete window.__flight
    }
  }, [])
  const { world: next, surface } = route
  usePageMeta(
    !surface
      ? pageMeta.home
      : pageMeta[next.id] && next.id !== 'home'
        ? pageMeta[next.id]
        : { title: next.title + ' | AWS SBG × VIT Pune', description: next.intro, path: '/' + next.id },
  )

  useLayoutEffect(() => {
    const flight = flightRef.current
    flight.paused = menu
    flight.reduced = reduced
    flight.wake()
  }, [menu, reduced])

  useLayoutEffect(() => {
    const flight = flightRef.current
    if (previous.current === location.key) return
    previous.current = location.key
    const el = root.current
    const change = (value) => {
      flight.phase = value
      flight.departing = false
      setPhase(value)
      flight.wake()
    }
    setMenu(false)
    // Save the outgoing scroll position visually while the document returns to orbit.
    const previousY = window.scrollY
    window.scrollTo({ top: 0, behavior: 'instant' })
    // Anchor destination strictly to an integer corridor slot matching next.index
    // so HMR, interrupted travel, or direct navigation can never desync planet vs UI.
    const currentSlot = Math.round(flight.z / WORLD_SPACING)
    const currentWorldIdx = ((currentSlot % worlds.length) + worlds.length) % worlds.length
    const trip = shortestTrip(currentWorldIdx, next.index, worlds.length)
    const targetSlot = currentSlot + trip
    const end = targetSlot * WORLD_SPACING
    const select = () => {
      flight.destinationZ = end
      flight.targetZ = end
      flight.world = next
      setWorld(next)
      flight.wake()
    }
    const finish = () => {
      select()
      flight.z = end
      flight.targetZ = end
      flight.destinationZ = end
      flight.autopilot = false
      flight.visibility = 1
      flight.story = 1
      flight.proximity = 1
      flight.zoom = surface ? 1 : 0
      change(surface ? 'LANDED' : 'HUB')
      el.style.setProperty('--story', 1)
      el.style.setProperty('--drift', 0)
      el.dataset.drift = 'orbit'
      if (surface)
        requestAnimationFrame(() => el.querySelector('.arrival h1')?.focus({ preventScroll: true }))
      else if (!trip)
        requestAnimationFrame(() => target.current?.parentElement.focus({ preventScroll: true }))
    }
    el.style.setProperty('--atmosphere', flight.zoom)
    el.style.setProperty('--touchdown', flight.zoom)
    const timeline = gsap.timeline({
      onComplete: finish,
      onUpdate: () => {
        flight.wake()
        const blend = (start, duration) => Math.min(1, Math.max(0, (flight.zoom - start) / duration))
        el.style.setProperty('--atmosphere', next.station ? blend(0.69, 0.18) : blend(0.58, 0.26))
        el.style.setProperty('--touchdown', next.station ? blend(0.92, 0.08) : blend(0.84, 0.16))
        el.style.setProperty('--story', Math.min(1, flight.story))
      },
    })
    timelineRef.current = timeline
    if (flight.reduced || el.classList.contains('fallback')) {
      flight.z = end
      flight.targetZ = end
      flight.autopilot = false
      select()
      change(surface ? 'LANDING' : flight.zoom ? 'TAKEOFF' : 'TRAVEL')
      timeline.set(flight, { zoom: surface ? 1 : 0 }).to(flight, { duration: 0.12 })
    } else if (surface || flight.zoom > 0 || flight.phase === 'LANDING') {
      // Smoothly seat camera strictly onto the destination world's slot during dive/undock
      // so the zoomed globe, ring pass, station, and horizon always match 100%.
      flight.autopilot = true
      flight.story = 1
      el.style.setProperty('--story', 1)
      el.style.setProperty('--drift', 0)
      el.dataset.drift = 'orbit'
      select()
      flight.visibility = 1
      change(surface ? 'LANDING' : 'TAKEOFF')
      if (!surface && previousY > 0) {
        const outgoing = el.querySelector('.surface')
        timeline.fromTo(
          outgoing,
          { y: -previousY },
          { y: 0, duration: 0.35, ease: 'power2.inOut', clearProps: 'transform' },
          0,
        )
      }
      const duration = surface ? (next.approachSeconds ?? 2.45) : next.station ? 2.1 : 1.55
      if (Math.abs(flight.z - end) > 4) {
        timeline.to(flight, { z: end, duration: Math.min(0.55, duration * 0.35), ease: 'power2.out' }, 0)
      } else {
        flight.z = end
      }
      timeline.to(flight, { zoom: surface ? 1 : 0, duration, ease: 'none' }, 0)
    } else {
      // Autopilot flight (nav link, planet dot, menu, or arrow key): glide smoothly to target world.
      flight.autopilot = true
      flight.visibility = 1
      change('TRAVEL')
      const travelDuration = Math.max(1.85, Math.min(3.0, 1.4 + Math.abs(trip) * 0.6))
      const swapAt = travelDuration * 0.52
      timeline
        .to(flight, { z: end, duration: travelDuration, ease: 'power2.inOut' }, 0)
        .to(flight, { story: 0, duration: 0.3, ease: 'power2.in' }, 0)
        .call(select, [], swapAt)
        .to(flight, { story: 1, duration: 0.65, ease: 'power3.out' }, swapAt + 0.12)
    }
    return () => {
      timeline.kill()
      if (timelineRef.current === timeline) timelineRef.current = null
    }
  }, [location.key, next, surface])

  const lastSyncedSlot = useRef(route.world.index)
  const onWorldChange = useCallback((nearestSlot, prox) => {
    const flight = flightRef.current
    const idx = ((nearestSlot % worlds.length) + worlds.length) % worlds.length
    const nearest = worlds[idx]
    if (flight.world !== nearest) {
      flight.world = nearest
      flight.destinationZ = nearestSlot * WORLD_SPACING
      setWorld(nearest)
    }
    if (prox > 0.85 && lastSyncedSlot.current !== nearestSlot) {
      lastSyncedSlot.current = nearestSlot
      const targetHash = '/#' + nearest.id
      if (window.location.pathname === '/' && window.location.hash !== '#' + nearest.id) {
        window.history.replaceState(window.history.state, '', targetHash)
      }
    }
  }, [])

  const go = (to) => {
    setMenu(false)
    if (flightRef.current.phase === 'HUB') {
      flightRef.current.autopilot = true
      if (to !== world) navigate('/#' + to.id)
      else {
        const slot = Math.round(flightRef.current.z / WORLD_SPACING)
        const end = slot * WORLD_SPACING
        flightRef.current.targetZ = end
        flightRef.current.destinationZ = end
        flightRef.current.autopilot = false
        flightRef.current.wake()
      }
    }
  }
  const land = (triggerEl) => {
    const flight = flightRef.current
    if (flight.phase !== 'HUB' || menu || flight.departing || flight.proximity < 0.25) return
    const slot = Math.round(flight.z / WORLD_SPACING)
    const idx = ((slot % worlds.length) + worlds.length) % worlds.length
    const nearest = worlds[idx]

    // One-time "fly into planet" flourish: turn toward planet, fire briefly, then navigate.
    // (No scrolling involved; respects reduced-motion.)
    const reduce = flight.reduced
    const flyTo = window.__rocketFlyTo
    const rect = triggerEl?.getBoundingClientRect?.()
    const tx = rect ? rect.left + rect.width * 0.5 : window.innerWidth * 0.5
    const ty = rect ? rect.top + rect.height * 0.5 : window.innerHeight * 0.5

    flight.departing = true
    if (!reduce && typeof flyTo === 'function') {
      flyTo(tx, ty)
      window.setTimeout(() => {
        navigate('/' + nearest.id, { state: { fromOrbit: true } })
      }, 1300)
    } else {
      navigate('/' + nearest.id, { state: { fromOrbit: true } })
    }
  }
  const takeoff = () => {
    if (flightRef.current.phase !== 'LANDED' || flightRef.current.departing) return
    flightRef.current.departing = true
    if (location.state?.fromOrbit) navigate(-1)
    else navigate('/#' + world.id)
  }

  useEffect(() => {
    const old = history.scrollRestoration
    history.scrollRestoration = 'manual'
    return () => {
      history.scrollRestoration = old
    }
  }, [])

  useEffect(() => {
    const flight = flightRef.current
    let touchY = null
    const step = (dir) => go(worlds[(world.index + dir + worlds.length) % worlds.length])
    const releaseAutopilot = () => {
      if (flight.phase === 'TRAVEL' || flight.autopilot) {
        timelineRef.current?.kill()
        timelineRef.current = null
        flight.autopilot = false
        flight.targetZ = flight.z
        flight.phase = 'HUB'
        flight.departing = false
        setPhase('HUB')
      }
    }
    const wheel = (e) => {
      if (e.ctrlKey || menu || flight.phase === 'LANDED' || flight.phase === 'LANDING' || flight.phase === 'TAKEOFF')
        return
      e.preventDefault()
      releaseAutopilot()
      const delta = e.deltaY * (e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? window.innerHeight * 0.6 : 2.8)
      flight.targetZ += Math.max(-720, Math.min(720, delta))
      flight.wake()
    }
    const start = (e) => {
      touchY =
        !menu && (flight.phase === 'HUB' || flight.phase === 'TRAVEL') && e.touches.length === 1
          ? e.touches[0].clientY
          : null
    }
    const move = (e) => {
      if (touchY === null || e.touches.length !== 1) return
      releaseAutopilot()
      const y = e.touches[0].clientY
      const dy = touchY - y
      touchY = y
      flight.targetZ += dy * 6.5
      flight.wake()
    }
    const end = () => {
      touchY = null
    }
    const key = (e) => {
      if (
        e.defaultPrevented ||
        menu ||
        e.repeat ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        document.querySelector('dialog[open]')
      )
        return
      if (e.key === 'Escape') takeoff()
      if (flightRef.current.phase !== 'HUB' || e.target.closest('input,textarea,select')) return
      if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        step(['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1)
      } else if (e.key === 'Enter' && !e.target.closest('button,a')) land()
    }
    window.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('touchstart', start, { passive: true })
    window.addEventListener('touchmove', move, { passive: true })
    window.addEventListener('touchend', end)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('wheel', wheel)
      window.removeEventListener('touchstart', start)
      window.removeEventListener('touchmove', move)
      window.removeEventListener('touchend', end)
      window.removeEventListener('keydown', key)
    }
  })

  const setHover = (active) => {
    flightRef.current.hover = active
  }
  const inSpace = phase === 'HUB' || phase === 'TRAVEL'
  return (
    <div ref={root} className="flight" data-phase={phase} style={{ '--accent': world.accent }}>
      <SpaceBackground flight={flightRef} target={target} root={root} onWorldChange={onWorldChange} />
      <div className="hub" inert={phase !== 'HUB'}>
        <SpaceHud {...{ world, flight: flightRef, go, menu, setMenu }} />
        <StoryChapters {...{ world, setHover, target, land }} />
      </div>
      {!inSpace && <Surface world={world} takeoff={takeoff} ready={phase === 'LANDED'} />}
    </div>
  )
}
