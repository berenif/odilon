// Choices are addressed by identity and channel. Keep the two historical
// channel salts so a saved walk or replay still selects the same people.
export function hash(x) {
  x = Math.imul(x ^ x >>> 16, 0x7feb352d)
  x = Math.imul(x ^ x >>> 15, 0x846ca68b)
  return (x ^ x >>> 16) >>> 0
}
export const cle = (id, slot) => hash(id ^ Math.imul(slot, 0x9e3779b1))
export const tirage = (id, slot) => cle(id, slot) / 4294967296
