/*
  Original project: ASTRAL by Felipe Henrique — Felipe H Design.
  Source: https://felipehdesign.com/labs/astral/
  Portfolio: https://felipehdesign.com/
*/
import Particles from './Particles'

export default function SpaceBackground(props) {
  return (
    <div className="universe" aria-hidden="true">
      <Particles {...props} />
    </div>
  )
}
