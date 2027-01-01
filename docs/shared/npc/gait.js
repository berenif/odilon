import {tirage} from '../random.js'
import {lerp,cubic} from '../math.js'

// Stable across trips and independent of the order in which people are drawn.
// Retain the original fields stored on Rue Laffitte's walking actors.
export function gaitProfile(person){
  const r=n=>tirage(person,3400+n)
  const dominant=r(0)<.5?-1:1
  return {dominant,ecart:.063+.048*r(1),ouverture:.025+.174*r(2),
    asym:dominant*(.007+.019*r(3)),bassin:.13+.15*r(4),epaules:.12+.23*r(5),
    roulis:.009+.016*r(6),balancement:.032+.023*r(7),rebond:.017+.014*r(8),
    degagement:.057+.042*r(9),attaque:.17+.13*r(10),poussee:.57+.34*r(11),
    rythme:.38+.28*r(12),decalage:2*Math.PI*r(13),accent:.018+.041*r(14),
    demarrage:2.55+.45*r(15),repos:.057+.064*r(16)}
}

// Right foot = +1. One cycle spans two heel strikes. A loaded walker keeps
// both feet on the ground longer, while running introduces a flight phase.
export const footOffset=(style,side)=>side===1?0:.5+style.asym
export function footTiming(style,side,cycle,load=0,run=0){
  const age=cycle-footOffset(style,side)
  const phase=age-Math.floor(age)
  const walk=.588+.042*load
  const stance=lerp(walk,.37,run)+.01*side*style.dominant
  const swing=Math.max(0,phase-stance)/(1-stance)
  return {phase,stance,swing,progress:cubic(swing)}
}

// In the shoe's vertical section, positive pitch lowers the toe. Keep the
// lowest point of the rotated outsole on the ground as the pivot rolls.
export function soleSupport(profile,pitch,pivot){
  const sn=Math.sin(pitch),cs=Math.cos(pitch)
  let base=Infinity
  for(const [x,z] of profile)base=Math.min(base,z*cs-(x-pivot)*sn)
  return -base
}
