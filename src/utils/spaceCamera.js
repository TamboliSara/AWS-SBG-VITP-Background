export const CELL_SIZE = 700
export const STAR_DEPTH = 2800

export function createFlight({ world, surface }) {
  return {
    world,
    phase: surface ? 'LANDED' : 'HUB',
    z: world.index * 1400,
    destinationZ: world.index * 1400,
    zoom: surface ? 1 : 0,
    visibility: 1,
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
