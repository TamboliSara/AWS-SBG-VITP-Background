/*
  Original project: ASTRAL by Felipe Henrique — Felipe H Design.
  Source: https://felipehdesign.com/labs/astral/
  Portfolio: https://felipehdesign.com/
*/

import { BrowserRouter } from 'react-router-dom'
import Home from './pages/Home'
import GlowCursor from './components/GlowCursor'

export default function App() {
  return <BrowserRouter><GlowCursor><Home /></GlowCursor></BrowserRouter>
}
