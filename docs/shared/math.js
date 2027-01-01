// Identical easing for the two renderers, including decreasing intervals.
export const limit = (x, a=0, b=1) => Math.min(b, Math.max(a, x))
export const lerp = (a, b, t) => a + (b - a) * t
export const cubic = t => t * t * (3 - 2 * t)
export const smoothstep = (a, b, x) => cubic(limit((x - a) / (b - a)))
