/*
  Original project: ASTRAL by Felipe Henrique — Felipe H Design.
  Source: https://felipehdesign.com/labs/astral/
  Portfolio: https://felipehdesign.com/
*/

import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { lazy, Suspense, useEffect } from 'react'
import './index.css'
import Home from './pages/Home'
import GlowCursor from './components/GlowCursor'
import { TransitionProvider } from './context/TransitionContext'

const JoinPage = lazy(() => import('./pages/JoinPage'))

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    }
  }, [pathname, hash])
  return null
}

function App() {
  return (
    <BrowserRouter>
      <TransitionProvider>
        <ScrollToTop />
        <GlowCursor>
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/join" element={<JoinPage />} />
              <Route path="/apply" element={<JoinPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </GlowCursor>
      </TransitionProvider>
    </BrowserRouter>
  )
}

export default App
