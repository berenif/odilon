import {tirage} from '../random.js'
import {lerp,cubic,smoothstep} from '../math.js'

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
export const footSpread=(style,side,load=0)=>style.ecart+.013*load+.008*side*style.dominant
export const toeAngle=(style,side)=>side*style.ouverture*(side===style.dominant?1.13:.87)
export const carriedLoad=cargo=>cargo==='crate'||cargo==='box'?1:cargo==='parcels'?.84:
  cargo==='frame'?.68:cargo==='tray'?.49:cargo==='shopping'||cargo==='marketBag'?.34:
    cargo==='luggage'?.28:cargo==='bread'||cargo==='paper'?.09:0

export function footTiming(style,side,cycle,load=0,run=0){
  const age=cycle-footOffset(style,side)
  const phase=age-Math.floor(age)
  const walk=.588+.042*load
  const stance=lerp(walk,.37,run)+.01*side*style.dominant
  const swing=Math.max(0,phase-stance)/(1-stance)
  return {phase,stance,swing,progress:cubic(swing)}
}

// One shoe profile in metres and radians, independent of the sole geometry.
// The contact pivot changes with the pitch. Positive pitch raises the toe.
export function shoeMotion(style,side,timing,move,load,run=false,rise=0,flight=0){
  const {phase:p,stance,swing,progress}=timing
  const air=lerp(progress,swing,flight)
  const height=(run?.206:style.degagement+.036*rise)*(1+.072*side*style.dominant-.18*load)
  const lift=height*4*air*(1-air)*move
  const pitch=move*(style.attaque*(1-smoothstep(0,.076,p)+smoothstep(.86,1,p))
    -(run?1.103:style.poussee)*smoothstep(stance*.71,stance+.061,p)*(1-smoothstep(stance+.12,.866,p)))
  return {pitch,lift}
}

// Anatomical right is positive. Counter-rotate the chest a fraction after
// the pelvis. The load quiets the shoulders and lowers the centre of mass.
export function bodyMotion(style,cycle,move,load,balance,run=false){
  const t=cycle*2*Math.PI
  const support=Math.sin(t-.16)*move
  const shift=style.balancement*support*(1+.08*style.dominant*support)
  const pelvis=style.bassin*Math.cos(t-.18)*move*(1-.38*load)
  const shoulders=-style.epaules*Math.cos(t-.51)*move*(1-.72*load)
  const roll=style.roulis*(support+.94*(1-move)*balance)
  const bounce=run?-.068*Math.cos(2*t-2.32):style.rebond*Math.cos(2*t-3.69)
  return {t,shift,pelvis,shoulders,roll,bounce,swing:move*Math.cos(t)}
}

// Free arm angles before the hands reach for props or gesture. The wrist
// follows the elbow and a laden arm has a shorter, more guarded swing.
export function armMotion(person,style,side,t,move,load,amplitude,carrying,run=false,hunch=0){
  const port=tirage(person,3520+side)
  const drive=-amplitude*side*move*Math.cos(t-.16-.19*port)*(carrying?.19:1)*(1-.32*load)*
    (.88+.24*port+side*style.dominant*.084)
  const up=run?2.36*drive-.37:1.69*drive-.074-.103*port
  const low=up+(run?1.57:.236+.32*port+.42*hunch+.19*Math.max(0,drive))
  return {port,drive,up,low,out:.202+.093*port+.26*Math.abs(drive),inward:-.044-.06*port}
}

// In the shoe's vertical section, positive pitch lowers the toe. Keep the
// lowest point of the rotated outsole on the ground as the pivot rolls.
export function soleSupport(profile,pitch,pivot){
  const sn=Math.sin(pitch),cs=Math.cos(pitch)
  let base=Infinity
  for(const [x,z] of profile)base=Math.min(base,z*cs-(x-pivot)*sn)
  return -base
}
