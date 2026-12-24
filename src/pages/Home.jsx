import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { gsap } from 'gsap'
import { pageMeta } from '../pageMeta'
import { usePageMeta } from '../hooks/usePageMeta'
import { useReducedMotion } from '../hooks/useReducedMotion'
import SpaceBackground from '../components/SpaceBackground'
import SpaceHud from '../components/SpaceHud'
import StoryChapters from '../components/StoryChapters'
import Surface from '../components/Surface'
import { createFlight, shortestTrip } from '../utils/spaceCamera'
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
    const trip = shortestTrip(flight.world.index, next.index, worlds.length)
    const end = flight.destinationZ + trip * 1400
    const select = () => {
      flight.destinationZ = end
      flight.world = next
      setWorld(next)
      flight.wake()
    }
    const finish = () => {
      select()
      flight.z = end
      flight.visibility = 1
      flight.zoom = surface ? 1 : 0
      change(surface ? 'LANDED' : 'HUB')
      el.style.setProperty('--story', 1)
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
        el.style.setProperty('--story', Math.min(1, flight.visibility * 1.4))
      },
    })
    if (flight.reduced || el.classList.contains('fallback')) {
      select()
      change(surface ? 'LANDING' : flight.zoom ? 'TAKEOFF' : 'TRAVEL')
      timeline.set(flight, { zoom: surface ? 1 : 0 }).to(flight, { duration: 0.12 })
    } else if (surface || flight.zoom > 0 || flight.phase === 'LANDING') {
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
      timeline.to(flight, { zoom: surface ? 1 : 0, duration, ease: 'none' }, 0)
    } else {
      change('TRAVEL')
      timeline
        .to(flight, { z: end, duration: 1, ease: 'power2.inOut' }, 0)
        .to(flight, { visibility: 0, duration: 0.32 }, 0)
        .call(select, [], 0.36)
        .to(flight, { visibility: 1, duration: 0.5 }, 0.5)
    }
    return () => timeline.kill()
  }, [location.key, next, surface])

  const go = (to) => {
    setMenu(false)
    if (flightRef.current.phase === 'HUB' && to !== world) navigate('/#' + to.id)
  }
  const land = () => {
    if (flightRef.current.phase !== 'HUB' || menu || flightRef.current.departing) return
    flightRef.current.departing = true
    navigate('/' + world.id, { state: { fromOrbit: true } })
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

  const wheelState = useRef({ accumulated: 0, last: -Infinity })
  useEffect(() => {
    const flight = flightRef.current
    let touch
    const step = (dir) => go(worlds[(world.index + dir + worlds.length) % worlds.length])
    const wheel = (e) => {
      if (e.ctrlKey || menu || flight.phase === 'LANDED') return
      e.preventDefault()
      const now = performance.now()
      const gesture = wheelState.current
      if (now - gesture.last > 170) gesture.accumulated = 0
      gesture.last = now
      if (flightRef.current.phase !== 'HUB' || gesture.accumulated === null) {
        gesture.accumulated = null
        return
      }
      gesture.accumulated += e.deltaY * (e.deltaMode ? 20 : 1)
      if (Math.abs(gesture.accumulated) >= 38) {
        step(Math.sign(gesture.accumulated))
        gesture.accumulated = null
      }
    }
    const start = (e) => {
      touch = !menu && flight.phase === 'HUB' && e.touches.length === 1 ? e.touches[0] : null
    }
    const end = (e) => {
      if (!touch) return
      const lastTouch = e.changedTouches[0]
      const dy = touch.clientY - lastTouch.clientY
      if (Math.abs(dy) > Math.max(38, Math.abs(touch.clientX - lastTouch.clientX) * 1.2)) step(Math.sign(dy))
      touch = null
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
    window.addEventListener('touchend', end)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('wheel', wheel)
      window.removeEventListener('touchstart', start)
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
      <SpaceBackground flight={flightRef} target={target} root={root} />
      <div className="hub" inert={phase !== 'HUB'}>
        <SpaceHud {...{ world, flight: flightRef, go, menu, setMenu }} />
        <StoryChapters {...{ world, setHover, target, land }} />
      </div>
      {!inSpace && <Surface world={world} takeoff={takeoff} ready={phase === 'LANDED'} />}
    </div>
  )
}
