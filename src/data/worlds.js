import { lazy } from 'react'

const Mission = lazy(() => import('../components/AboutTeaser'))

export const worlds = [
  {
    id: 'home',
    planet: 'Saturn',
    station: 'Ring station',
    approach: 'Enter orbit',
    approachSeconds: 4.2,
    accent: '#ffd290',
    speed: 0.15,
    rings: true,
    lines: ['Architect the', 'Cloud.', 'Deploy the', 'Future.'],
    intro:
      'The official AWS Student Builder Group at VIT Pune. We build cloud applications, automate deployments and learn together.',
    title: 'Engineering pillars',
    Content: Mission,
  },
  {
    id: 'about',
    planet: 'Moon',
    accent: '#d4def1',
    speed: 0.044,
    lines: ['We build it.'],
    intro:
      'Find out how students turn classroom ideas into working infrastructure through peer mentoring and hands-on projects.',
    title: 'We build it',
    Content: Mission,
  },
  {
    id: 'events',
    planet: 'Mars',
    accent: '#ff996f',
    speed: 0.083,
    lines: ['Mission log.'],
    intro: 'Find the next AWS workshop, join a hackathon or revisit a past session with the club.',
    title: 'Mission log',
    Content: lazy(() => import('../components/EventsSection')),
  },
  {
    id: 'team',
    planet: 'Earth',
    accent: '#7dd3fc',
    speed: 0.092,
    lines: ['The crew.'],
    intro:
      'Meet the students leading our technical teams, running workshops and bringing the community together.',
    title: 'The crew',
    Content: lazy(() => import('../components/TeamSection')),
  },
  {
    id: 'gallery',
    planet: 'Jupiter',
    station: 'Observation deck',
    approach: 'Enter orbit',
    approachSeconds: 3.1,
    accent: '#ffc295',
    speed: 0.18,
    lines: ['Memory', 'bank.'],
    intro: 'Browse photos from club gatherings, team events and the moments between workshops.',
    title: 'Memory bank',
    Content: lazy(() => import('../components/GallerySection')),
  },
  {
    id: 'join',
    planet: 'Neptune',
    station: 'Launch station',
    approach: 'Dock at station',
    approachSeconds: 3.1,
    accent: '#86abff',
    speed: 0.12,
    lines: ['Join the', 'flight.'],
    intro: 'Explore our teams, check recruitment updates and connect with other builders at VIT Pune.',
    title: 'Join the flight',
    Content: lazy(() => import('../pages/JoinPage')),
  },
].map((world, index) => ({
  ...world,
  index,
  number: String(index + 1).padStart(2, '0'),
  texture: '/textures/' + world.planet.toLowerCase() + '.webp',
  horizon: '/horizons/' + world.id + '.webp',
  color: world.accent
    .slice(1)
    .match(/../g)
    .map((pair) => parseInt(pair, 16) / 255),
}))

export function destination({ pathname, hash }) {
  const path = pathname.replace(/^\/|\/$/g, '')
  const key = path || hash.slice(1)
  const id = { apply: 'join', contact: 'join', pillars: 'home' }[key] || key
  const match = worlds.find((world) => world.id === id)
  return { world: match || worlds[0], surface: Boolean(path && match) }
}
