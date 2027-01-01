import {cle} from '../random.js'

// sRGB swatches, before either renderer converts them to its light space.
const coats=[0x293944,0xad9882,0x586250,0x804234,0x3f4749,0x284652,0xaa8868,0x53576b,
  0xbeac93,0x754559,0x383234,0x536061,0xddd0b6,0x495c63,0x6b563e,0x85826b]
const trousers=[0x3c3942,0x413f3f,0x686665,0x474d53,0xaa9169,0x5e4937,0x56433d,0x3d4d60,
  0x595a4f,0x434141,0x6f523d,0x283135,0x786351,0x565662,0x817668,0x343737]
const fabric=[0x2e313d,0x4e3734,0x2c3433,0x753e41,0x272d33,0x493e4a,0x848175,0x59403c,0x645448,0x3e4955]
export const canopyColour=slot=>fabric[slot%fabric.length]

export function streetColours(style,slot){
  const n=(style*7+slot*11)%coats.length
  return {coat:coats[n],bottom:trousers[(n+slot*3+style)%trousers.length]}
}

// Address outfits by local day and activity, never by frame or leg of a trip.
export const outfitSeed=(person,day,activity=0)=>cle(cle(person,day),18820+activity)
export function dailyLook(person,day,signature){
  // Slot zero preserves a fully hand-painted Blender outfit.
  if(!signature)return 0
  const offset=outfitSeed(person,day)%4
  return 1+(signature-1+offset)%10
}

// Degrees C, normalized rain and wind in m/s.
export const feelsLike=(temperature,rain=0,wind=0)=>
  temperature-3*rain-Math.max(0,wind-5)*.4
