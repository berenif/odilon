import {tirage} from './random.js'
import {smoothstep} from './math.js'

// Both streets use metres, elapsed seconds, and normalised precipitation.
// The number of available departures still depends on the local road network.
export const roadGrip = (rain=0,snow=0) => 1-.137*rain-.22*snow
export function streetActivity(hour,weekend,rain=0) {
  const pulse=(a,b,c,d)=>smoothstep(a,b,hour)*(1-smoothstep(c,d,hour))
  const rush=weekend?.21*pulse(10,12,17,20):.29*(pulse(6,8,9,11)+pulse(15,17,19,21))
  const open=pulse(weekend?7:5,weekend?10:8,20,23.95)
  return {open,rush,cars:(.15+.54*open+rush)*(1-.118*rain)}
}

const cycle = type => type==='cycle'||type==='bike'||type==='kick'
export const cruiseSpeed = (type,choice) =>
  cycle(type)?2.96+2.07*choice:type==='scooter'?5.46+2.51*choice:5.91+3.26*choice

// Keep the historical Laffitte random channels, independent of how often
// a reservation is retried or a frame is painted.
export function driverProfile(seed,type) {
  const r=n=>tirage(seed,80+n)
  return {
    headway:.98+.69*r(1),reaction:.27+.65*r(2),
    accel:cycle(type)||type==='scooter'?1.06+.55*r(3):1.81+.9*r(3),
    decel:r(4)<.052?4.4+r(5):2.15+1.23*r(5),
    notice:r(6)<.08?.17:.6+.64*r(7),gap:1.04+.76*r(9)
  }
}
export const braking = (type,decel,grip) =>
  grip*(cycle(type)?1.13+.14*decel:Math.min(3.2,decel))

export function cornerSpeed(type,radius,grip) {
  const lateral=type==='van'?2.08:cycle(type)?1.91:type==='scooter'?2.84:2.46
  return Math.sqrt(lateral*radius)*grip
}

// v * headway + v² / (2b) <= free space + leader speed² / (2b).
// The planner can include travel time to a future point in the headway.
export function followingSpeed(headway,b,free,leader) {
  const h=b*headway
  return Math.sqrt(h*h+leader*leader+2*b*Math.max(0,free))-h
}

export const crossingSetback = 1.35
export const crossingDelay = (reaction,grip) => reaction+.32+.41*(1-grip)
