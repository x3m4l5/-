import { root } from '@/utils/numerology'

export interface DiskValues {
  a: number; b: number; c: number; d: number
  e: number; f: number; g: number
  h: number; i: number; j: number
  k: number; l: number; m: number
  n: number; o: number; p: number
}

export function calcDiskValues(a: number, b: number, c: number, d: number): DiskValues {
  const e = root(a + b)
  const f = root(c + d)
  const g = root(e + f)
  const h = root(a + e)
  const i = root(b + e)
  const j = root(h + i)
  const k = root(c + f)
  const l = root(d + f)
  const m = root(k + l)
  const n = root(e + g)
  const o = root(f + g)
  const p = root(o + n)
  return { a, b, c, d, e, f, g, h, i, j, k, l, m, n, o, p }
}
