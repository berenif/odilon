export const TAU = 2 * Math.PI
export const DEG = Math.PI / 180
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = t => t * t * (3 - 2 * t)
export const ease = (a, b, x) => smooth(clamp((x - a) / (b - a)))
export const mod = (x, n) => ((x % n) + n) % n
export const lerpAngle = (a, b, t) => a + t * (mod(b - a + Math.PI, TAU) - Math.PI)
export const len3 = a => Math.hypot(a[0], a[1], a[2])
export const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const plus = (a, b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]]
export const minus = (a, b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const scale = (a, r) => [a[0]*r, a[1]*r, a[2]*r]
export const unit = a => scale(a,1/Math.max(1e-10,len3(a)))
export const lerp3 = (a,b,t) => [mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
export const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
// Deterministic random access. Every choice is addressed by seed, date or slot,
// and channel. Calling the renderer can never consume simulation randomness.
export function hash(x) {
  x = Math.imul(x ^ x >>> 16, 0x7feb352d)
  x = Math.imul(x ^ x >>> 15, 0x846ca68b)
  return (x ^ x >>> 16) >>> 0
}
export function random(seed, slot, channel=0) {
  return hash((seed ^ Math.imul(slot,0x9e3779b9)) ^ Math.imul(channel,0x827aa73d)) / 4294967296
}
export function keyOf(text,seed=2166136261) {
  for(let i=0;i<text.length;i++)seed=Math.imul(seed^text.charCodeAt(i),16777619)
  return seed>>>0
}
export function string2(n) { return String(n).padStart(2,'0') }
