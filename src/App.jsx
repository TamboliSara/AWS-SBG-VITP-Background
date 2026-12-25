/*
  Original project: ASTRAL by Felipe Henrique — Felipe H Design.
  Source: https://felipehdesign.com/labs/astral/
  Portfolio: https://felipehdesign.com/
*/

import { BrowserRouter } from 'react-router-dom'
import Home from './pages/Home'
import RocketCursor from './components/RocketCursor'

export default function App() {
  return (
    <BrowserRouter>
      <RocketCursor />
      <Home />
    </BrowserRouter>
  )
}
