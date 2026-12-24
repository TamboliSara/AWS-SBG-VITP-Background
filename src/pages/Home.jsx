import { pageMeta } from '../pageMeta'
import { usePageMeta } from '../hooks/usePageMeta'
import { useEffect } from 'react'
import SpaceBackground from '../components/SpaceBackground'
import SpaceHud from '../components/SpaceHud'
import StoryChapters from '../components/StoryChapters'
import { spaceCamera } from '../utils/spaceCamera'

const HASH_TO_CHAPTER = {
  '#home': 0,
  '#about': 1,
  '#pillars': 2,
  '#events': 3,
  '#team': 4,
  '#gallery': 5,
  '#contact': 6,
}

export default function Home() {
  usePageMeta(pageMeta.home)
  useEffect(() => {
    spaceCamera.setPanelOpen(false)
    if (window.location.hash && HASH_TO_CHAPTER[window.location.hash] !== undefined) {
      spaceCamera.flyToChapter(HASH_TO_CHAPTER[window.location.hash])
    }
  }, [])

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#050B18] text-[#F8FAFC] selection:bg-sky-500/30 selection:text-sky-200">
      <SpaceBackground interactive />
      <SpaceHud />
      <main className="relative w-full h-full">
        <StoryChapters />
      </main>
    </div>
  )
}
