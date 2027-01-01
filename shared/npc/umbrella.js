import {limit,smoothstep} from '../math.js'

// rain is the normalized intensity, wind is the sustained speed in m/s.
// The same person has the same tolerance at the door and on the street.
export function umbrellaNeed(rain, tolerance, wind=0) {
  return wind >= 12.51 ? 0 : smoothstep(.03,.38,rain - .54*tolerance)
}

// Anatomical right = +1. A shopper already holding an umbrella takes the
// purchase in the free hand. An existing bag keeps its hand if rain starts.
export function carryingHands(cargo, covered, handleFirst=false) {
  const heavy=['frame','crate','parcels','box','tray'].includes(cargo)
  const parcel=!cargo||heavy ? 0 : covered&&handleFirst ? -1 : 1
  const handle=!covered||heavy ? 0 : parcel===1 ? -1 : 1
  return {heavy,parcel,handle}
}

// Move the hand clear of the body before extending the ribs. Run the same
// motion backwards on approaching a doorway, shelter or parked vehicle.
export function opening(amount) {
  return {open:smoothstep(.296,.845,amount), lift:smoothstep(0,.348,amount),
    back:smoothstep(.73,1,amount)}
}

// Rest pose in le-quartier/model/canopy.py. The close street view builds
// the same canopy in the hand frame, without loading the entire cast.
export const canopyArch=[[0,.917],[.22,.909],[.51,.87],[.761,.805],[.96,.724],[1,.693]]
  .map(([r,z])=>[.547*r,z])
export const canopyRunner=.664

// A rib is a chain of rigid sections in the radius/height plane. Solving
// for the sliding collar keeps both ends of each strut on their pivots.
export function foldRibs(chain, restRunner, open) {
  const closure=1-limit(open)
  const angles=[],after=[[...chain[0]]]
  for(let j=0;j<chain.length-1;j++){
    const [x,z]=chain[j],dx=chain[j+1][0]-x,dz=chain[j+1][1]-z
    const a=closure*(Math.atan2(dx,-dz)-.045)
    const s=Math.sin(a),c=Math.cos(a)
    after.push([after[j][0]+c*dx+s*dz,after[j][1]-s*dx+c*dz])
    angles.push(a)
  }
  const [radius,z]=chain[2],[reach,height]=after[2]
  const length=Math.hypot(radius,z-restRunner)
  const runner=height-Math.sqrt(Math.max(0,length*length-reach*reach))
  const strut=Math.atan2(reach,height-runner)-Math.atan2(radius,z-restRunner)
  return {angles,after,runner,strut}
}
