export const CHAPTER_SPACING = 2100
export const CHAPTER_COUNT = 7
export const LOOP_LENGTH = CHAPTER_SPACING * CHAPTER_COUNT
export const CELL_SIZE = 700
export const STAR_DEPTH = 2800
export const PLANET_HORIZON = 5200

const SECTORS = [
  'OUTER REACHES',
  'THE NEBULAE',
  'DEEP SPACE',
  'BEYOND THE LIGHT',
]

export const spaceCamera = {
  z: 0,
  targetZ: 0,
  velocity: 0,
  idleDriftEnabled: true,
  panelOpen: false,
  listeners: new Set(),

  subscribe(fn) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  },

  notify() {
    for (const fn of this.listeners) fn(this)
  },

  setPanelOpen(open) {
    this.panelOpen = open
    this.notify()
  },

  nudge(deltaZ) {
    if (this.panelOpen) return
    this.targetZ += deltaZ
    this.notify()
  },

  flyToChapter(chapterIndex) {
    const targetMod = (((chapterIndex % CHAPTER_COUNT) + CHAPTER_COUNT) % CHAPTER_COUNT) * CHAPTER_SPACING
    const currentMod = ((this.z % LOOP_LENGTH) + LOOP_LENGTH) % LOOP_LENGTH
    let diff = targetMod - currentMod
    if (diff > LOOP_LENGTH / 2) diff -= LOOP_LENGTH
    if (diff < -LOOP_LENGTH / 2) diff += LOOP_LENGTH
    this.targetZ = this.z + diff
    this.notify()
  },

  reset() {
    this.flyToChapter(0)
  },

  getWrappedZ() {
    return ((this.z % LOOP_LENGTH) + LOOP_LENGTH) % LOOP_LENGTH
  },

  getActiveChapter() {
    const wz = this.getWrappedZ()
    // Chapter 05 (index 4) stays visible longer
    const halfWinDefault = CHAPTER_SPACING * 0.34
    const halfWinCrew = CHAPTER_SPACING * 0.48

    for (let i = 0; i < CHAPTER_COUNT; i++) {
      const center = i * CHAPTER_SPACING
      let dist = Math.abs(wz - center)
      if (dist > LOOP_LENGTH / 2) dist = LOOP_LENGTH - dist
      const halfWin = i === 4 ? halfWinCrew : halfWinDefault
      if (dist <= halfWin) {
        return { index: i, distance: dist, strength: 1 - dist / halfWin }
      }
    }
    return null
  },

  getSectorTelemetry() {
    const sectorIdx = Math.floor((((this.z / 3200) % SECTORS.length) + SECTORS.length) % SECTORS.length)
    const au = Math.round(128 + this.z * 0.04)
    const sign = au >= 0 ? '+' : '-'
    const absStr = String(Math.abs(au)).padStart(4, '0')
    return {
      code: String(sectorIdx + 1).padStart(2, '0'),
      name: SECTORS[sectorIdx],
      au: `${sign}${absStr}`,
    }
  },
}
