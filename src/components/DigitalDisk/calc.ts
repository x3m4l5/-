import { root } from '@/utils/numerology'

export interface DiskValues {
  a: number; b: number; c: number; d: number
  e: number; f: number; g: number
  h: number; i: number; j: number
  k: number; l: number; m: number
  n: number; o: number; p: number
}

export function calcDiskValues(a: number, b: number, c: number, d: number): DiskValues {
  // ABCD 保持原始值（包括0），用于显示
  // 计算 E~P 时，0转5
  const calcA = a === 0 ? 5 : a
  const calcB = b === 0 ? 5 : b
  const calcC = c === 0 ? 5 : c
  const calcD = d === 0 ? 5 : d

  const e = root(calcA + calcB)
  const f = root(calcC + calcD)
  const g = root(e + f)
  const h = root(calcA + e)
  const i = root(calcB + e)
  const j = root(h + i)
  const k = root(calcC + f)
  const l = root(calcD + f)
  const m = root(k + l)
  const n = root(e + g)
  const o = root(f + g)
  const p = root(o + n)
  // 返回的 a, b, c, d 保持原始值，用于显示
  return { a, b, c, d, e, f, g, h, i, j, k, l, m, n, o, p }
}
