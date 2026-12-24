export const CELL_SIZE = 700
export const STAR_DEPTH = 2800
export const WORLD_SPACING = 2400
export const PLANET_HORIZON = 3400
export const FOCAL_Z = 360

export function createFlight({ world, surface }) {
  const startZ = world.index * WORLD_SPACING
  return {
    world,
    phase: surface ? 'LANDED' : 'HUB',
    z: startZ,
    targetZ: startZ,
    destinationZ: startZ,
    zoom: surface ? 1 : 0,
    visibility: 1,
    story: 1,
    proximity: 1,
    autopilot: false,
    hover: false,
    paused: false,
    reduced: false,
    wake: () => {},
  }
}

export function shortestTrip(from, to, count) {
  const delta = to - from
  return Math.abs(delta) > count / 2 ? delta - Math.sign(delta) * count : delta
}
