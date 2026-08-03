/**
 * 文影数理盘 · 核心计算引擎
 * 实现：数字根、0转5、七魄(E/F/G)、12组联合码、血亲关系
 * 纯离线计算，与网页版完全一致
 */

import { unionCode81Optimized, unionCode19Optimized } from './union-code81-optimized'
import { CHAR_STROKES } from './char-strokes'

// ==================== 基础函数 ====================

/** 数字根：num % 9，余0则返回9 */
export function root(num: number): number {
  if (num === 0) return 0
  const r = num % 9
  return r === 0 ? 9 : r
}

/** 五行映射 */
const ELEMENT_MAP: Record<number, string> = {
  1: '金', 6: '金',
  2: '水', 7: '水',
  3: '火', 8: '火',
  4: '木', 9: '木',
  5: '土', 0: '土',
}

/** 获取五行 */
export function getElement(n: number): string {
  return ELEMENT_MAP[n] || '土'
}

/** 获取阴阳 */
export function getYinYang(n: number): string {
  if (n === 0) return '阴'
  return n % 2 === 1 ? '阳' : '阴'
}

/** 日期合法性校验 */
export function isValidDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12) return false
  if (day < 1 || day > 31) return false
  const maxDays = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  let maxDay = maxDays[month]
  if (month === 2) {
    if ((year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0)) {
      maxDay = 29
    }
  }
  return day <= maxDay
}

// ==================== 核心计算 ====================

/** 计算结果类型 */
export interface CalcResult {
  error?: string
  yearDisplay: string
  year?: number
  month?: number
  day?: number
  gender?: string
  A: number; B: number; C: number; D: number
  E: number; F: number; G: number
  H: number; I: number; J: number
  K: number; L: number; M: number
  N: number; O: number; P: number
  sevenPowers: number[]
  missingNumbers: number[]
  codes: string[]
  codeLabels: string[]
  masterNumber: number
  masterDesc: string
  combinedCodes: string[]
  dayStr: string
  monStr: string
  centuryStr: string
  yearLastStr: string
}

/** 主性格描述 */
const masterDescMap: Record<number, string> = {
  1: '阳金·领袖', 2: '阴水·智谋', 3: '阳火·行动',
  4: '阴木·策划', 5: '阳土·方向', 6: '阴金·忠诚',
  7: '阳水·人缘', 8: '阴火·权力', 9: '阳木·机会',
}

const codeLabels = [
  '父亲基因', '母亲基因', '主性格',
  '父亲内1', '父亲内2', '父亲三角',
  '母亲内1', '母亲内2', '母亲三角',
  '我内1', '我内2', '我三角',
]

/** 主计算函数 */
export function calculateLifeCode(
  year: number, month: number, day: number, gender: string = '男'
): CalcResult {
  // 1. 校验
  if (!year || !month || !day) {
    return emptyResult('请完整填写年、月、日')
  }
  if (year <= 0 || year > 9999) {
    return emptyResult('年份必须在1～9999之间')
  }
  if (month < 1 || month > 12) {
    return emptyResult('月份必须在1～12之间')
  }
  if (day < 1 || day > 31) {
    return emptyResult('日期必须在1～31之间')
  }
  if (!isValidDate(year, month, day)) {
    return emptyResult(`日期不合法：${year}年${month}月${day}日不存在`)
  }

  // 2. 年份补0到四位，拆世纪和年代，分别做数字根
  const yearStr = String(year).padStart(4, '0')
  const centuryStr = yearStr.substring(0, 2)
  const yearLastStr = yearStr.substring(2, 4)
  const C = root(parseInt(centuryStr[0]) + parseInt(centuryStr[1])) || 5
  const D = root(parseInt(yearLastStr[0]) + parseInt(yearLastStr[1])) || 5

  // 3. 日期和月份
  const dayStr = String(day).padStart(2, '0')
  const monStr = String(month).padStart(2, '0')
  const A = root(parseInt(dayStr[0]) + parseInt(dayStr[1]))
  const B = root(parseInt(monStr[0]) + parseInt(monStr[1]))

  // 4. 七魄
  const E = root(A + B)  // 父亲基因顶点
  const F = root(C + D)  // 母亲基因顶点
  const G = root(E + F)  // 主性格

  // 5. 12组联合码
  const H = root(A + E)
  const I = root(B + E)
  const J = root(H + I)

  const K = root(C + F)
  const L = root(D + F)
  const M = root(K + L)

  const N = root(E + G)
  const O = root(F + G)
  const P = root(O + N)

  const codes = [
    [A, B, E],   // ① 父亲基因
    [C, D, F],   // ② 母亲基因
    [E, F, G],   // ③ 主性格
    [A, E, H],   // ④ 父亲内1
    [B, E, I],   // ⑤ 父亲内2
    [H, I, J],   // ⑥ 父亲三角
    [C, F, K],   // ⑦ 母亲内1
    [D, F, L],   // ⑧ 母亲内2
    [K, L, M],   // ⑨ 母亲三角
    [E, G, N],   // ⑩ 我内1
    [F, G, O],   // ⑪ 我内2
    [O, N, P],   // ⑫ 我三角
  ]

  // 6. 缺数
  const po = [A, B, C, D, E, F, G]
  const allNums = [1, 2, 3, 4, 5, 6, 7, 8, 9]
  const missing = allNums.filter(x => !po.includes(x))

  return {
    yearDisplay: yearStr,
    year, month, day, gender,
    A, B, C, D, E, F, G, H, I, J, K, L, M, N, O, P,
    sevenPowers: po,
    missingNumbers: missing,
    codes: codes.map(arr => arr.join('')),
    codeLabels,
    masterNumber: G,
    masterDesc: masterDescMap[G] || '未知',
    combinedCodes: codes.map(arr => arr.join('')),
    dayStr, monStr, centuryStr, yearLastStr,
  }
}

// ==================== 手机号解读 ====================

/** 手机号计算结果类型 */
export interface CalcPhoneResult {
  error?: string
  phoneDigits: string
  gender?: string
  A: number; B: number; C: number; D: number
  E: number; F: number; G: number
  H: number; I: number; J: number
  K: number; L: number; M: number
  N: number; O: number; P: number
  sevenPowers: number[]
  missingNumbers: number[]
  codes: string[]
  codeLabels: string[]
  masterNumber: number
  masterDesc: string
  combinedCodes: string[]
  /** A/B/C/D 四位联合码（digit+G+root） */
  baseCodes: string[]
  /** 输入类型标记 */
  inputType: 'phone'
}

/** 手机号后四位解读 */
export function calculatePhoneNumber(
  phoneDigits: string, gender: string = '男'
): CalcPhoneResult {
  // 1. 校验
  const clean = phoneDigits.replace(/\D/g, '')
  if (clean.length !== 4) {
    return emptyPhoneResult('请输入手机号后四位数字')
  }

  const digits = clean.split('').map(Number)

  // 2. 逆序映射：D=第一位, C=第二位, B=第三位, A=第四位
  // 0 保留为 0（伤官/女儿），不转换为 5
  const D = digits[0]
  const C = digits[1]
  const B = digits[2]
  const A = digits[3]

  // 4. 数字根计算时0当5算（显示保持0）
  const calcA = A === 0 ? 5 : A
  const calcB = B === 0 ? 5 : B
  const calcC = C === 0 ? 5 : C
  const calcD = D === 0 ? 5 : D

  const E = root(calcA + calcB)
  const F = root(calcC + calcD)
  const G = root(E + F)

  // H~P 计算也使用 0转5 后的值
  const H = root(calcA + E)
  const I = root(calcB + E)
  const J = root(H + I)

  const K = root(calcC + F)
  const L = root(calcD + F)
  const M = root(K + L)

  const N = root(E + G)
  const O = root(F + G)
  const P = root(O + N)

  // 5. A/B/C/D 联合码 (digit + G + root(digit+G))
  // 显示用原始值，计算用 0转5 后的值
  const baseCodes = [
    `${A}${G}${root(calcA + G)}`,
    `${B}${G}${root(calcB + G)}`,
    `${C}${G}${root(calcC + G)}`,
    `${D}${G}${root(calcD + G)}`,
  ]

  // 6. 12组联合码
  // ABCD位置显示原始值，E~P位置使用 0转5 后的计算结果
  const codesRaw = [
    [A, B, E],   // ABE
    [C, D, F],   // CDF
    [E, F, G],   // EFG
    [A, E, H],   // AEH
    [B, E, I],   // BEI
    [H, I, J],   // HIJ
    [C, F, K],   // CFK
    [D, F, L],   // DFL
    [K, L, M],   // KLM
    [E, G, N],   // EGN
    [F, G, O],   // FGO
    [O, N, P],   // ONP
  ]

  const codes = codesRaw.map(arr => arr.join(''))

  // 7. 缺数
  const po = [A, B, C, D, E, F, G]
  const allNums = [1, 2, 3, 4, 5, 6, 7, 8, 9]
  const missing = allNums.filter(x => !po.includes(x))

  return {
    phoneDigits: clean,
    gender,
    A, B, C, D, E, F, G, H, I, J, K, L, M, N, O, P,
    sevenPowers: po,
    missingNumbers: missing,
    codes,
    codeLabels: [
      '父亲基因', '母亲基因', '主性格',
      '父亲内1', '父亲内2', '父亲三角',
      '母亲内1', '母亲内2', '母亲三角',
      '我内1', '我内2', '我三角',
    ],
    masterNumber: G,
    masterDesc: masterDescMap[G] || '未知',
    combinedCodes: codes,
    baseCodes,
    inputType: 'phone',
  }
}

function emptyPhoneResult(err: string): CalcPhoneResult {
  return {
    error: err,
    phoneDigits: '',
    A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, G: 0,
    H: 0, I: 0, J: 0, K: 0, L: 0, M: 0, N: 0, O: 0, P: 0,
    sevenPowers: [], missingNumbers: [],
    codes: [], codeLabels: [],
    masterNumber: 0, masterDesc: '',
    combinedCodes: [], baseCodes: [],
    inputType: 'phone',
  }
}

export type CalcNameResult = {
  error?: string
  nameInput: string
  A: number; B: number; C: number; D: number; E: number; F: number; G: number
  H: number; I: number; J: number; K: number; L: number; M: number; N: number; O: number; P: number
  sevenPowers: number[]
  missingNumbers: number[]
  codes: number[]
  codeLabels: string[]
  masterNumber: number
  masterDesc: string
  combinedCodes: number[]
  baseCodes: number[]
  inputType: 'name'
}

export function calculateName(name: string, gender: string): CalcNameResult {
  const trimmed = name.trim()
  if (trimmed.length < 1) return emptyNameResult('请输入姓名')
  const lastChars = trimmed.slice(-2)
  const strokes: number[] = []
  for (const ch of lastChars) {
    const s = CHAR_STROKES[ch]
    if (!s) return emptyNameResult(`暂不支持"${ch}"字的解读`)
    strokes.push(s[0], s[1])
  }
  // D=部首1, C=非部首1, B=部首2, A=非部首2
  const D = strokes[0], C = strokes[1], B = strokes[2], A = strokes[3]
  const digits = `${D}${C}${B}${A}`
  return calculatePhoneNumber(digits, gender) as unknown as CalcNameResult
}

function emptyNameResult(err: string): CalcNameResult {
  return {
    error: err,
    nameInput: '',
    A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, G: 0,
    H: 0, I: 0, J: 0, K: 0, L: 0, M: 0, N: 0, O: 0, P: 0,
    sevenPowers: [], missingNumbers: [],
    codes: [], codeLabels: [],
    masterNumber: 0, masterDesc: '',
    combinedCodes: [], baseCodes: [],
    inputType: 'name',
  }
}

function emptyResult(err: string): CalcResult {
  return {
    error: err,
    yearDisplay: '',
    A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, G: 0,
    H: 0, I: 0, J: 0, K: 0, L: 0, M: 0, N: 0, O: 0, P: 0,
    sevenPowers: [], missingNumbers: [], codes: [], codeLabels: [],
    masterNumber: 0, masterDesc: '', combinedCodes: [],
    dayStr: '', monStr: '', centuryStr: '', yearLastStr: '',
  }
}

// ==================== 血亲关系 ====================

/** 五行关系判断 */
function getRelation(dm: number, tg: number): string {
  const sheng: Record<string, string> = { '金': '水', '水': '木', '木': '火', '火': '土', '土': '金' }
  const ke: Record<string, string> = { '金': '木', '水': '火', '木': '土', '火': '金', '土': '水' }
  const de = getElement(dm)
  const te = getElement(tg)

  if (te === de) return '同我'
  if (sheng[te] === de) return '生我'
  if (sheng[de] === te) return '我生'
  if (ke[te] === de) return '克我'
  if (ke[de] === te) return '我克'
  return '未知'
}

/** 十神判断 */
export function getShiShen(dayMaster: number, target: number): string {
  const rel = getRelation(dayMaster, target)
  const dmYin = getYinYang(dayMaster)
  const tgYin = getYinYang(target)
  const isSame = dmYin === tgYin

  const map: Record<string, Record<string, string>> = {
    '克我': { '同': '七杀', '异': '正官' },
    '生我': { '同': '偏印', '异': '正印' },
    '我生': { '同': '食神', '异': '伤官' },
    '我克': { '同': '偏财', '异': '正财' },
    '同我': { '同': '比肩', '异': '劫财' },
  }

  const key = isSame ? '同' : '异'
  return map[rel] ? map[rel][key] : '未知'
}

/** 根据十神查找对应数字 */
function findNumberByShiShen(dayMaster: number, targetShiShen: string): number | null {
  for (let i = 0; i <= 9; i++) {
    const ss = getShiShen(dayMaster, i)
    if (ss === targetShiShen) return i
  }
  return null
}

/** 血亲关系接口 */
export interface BloodRelativeNumbers {
  妈妈: number | null
  爸爸: number | null
  外婆: number | null
  外公: number | null
  舅舅: number | null
  姨妈: number | null
  奶奶: number | null
  爷爷: number | null
  叔叔伯伯: number | null
  姑姑: number | null
  兄弟: string
  姐妹: string
  儿子: string
  女儿: string
  妻子: string | null
  丈夫: string | null
}

/** 血亲链推演 */
export function getBloodRelativeNumbers(dayMaster: number, gender: string): BloodRelativeNumbers {
  const dm = dayMaster
  const result: Partial<BloodRelativeNumbers> = {}

  // 核心血亲
  result.妈妈 = findNumberByShiShen(dm, '正印')
  result.爸爸 = findNumberByShiShen(dm, '偏财')

  const mom = result.妈妈
  const dad = result.爸爸

  // 母系血亲链（印星链）
  if (mom !== null) {
    result.外婆 = findNumberByShiShen(mom, '正印')
    result.外公 = findNumberByShiShen(mom, '偏财')
    result.舅舅 = findNumberByShiShen(mom, '劫财')
    result.姨妈 = findNumberByShiShen(mom, '比肩')
  } else {
    result.外婆 = null; result.外公 = null
    result.舅舅 = null; result.姨妈 = null
  }

  // 父系血亲链（财星链）
  if (dad !== null) {
    result.奶奶 = findNumberByShiShen(dad, '正印')
    result.爷爷 = findNumberByShiShen(dad, '偏财')
    result.叔叔伯伯 = findNumberByShiShen(dad, '比肩')
    result.姑姑 = findNumberByShiShen(dad, '劫财')
  } else {
    result.奶奶 = null; result.爷爷 = null
    result.叔叔伯伯 = null; result.姑姑 = null
  }

  // 同辈血亲
  result.兄弟 = (gender === '男') ? '比肩' : '劫财'
  result.姐妹 = (gender === '男') ? '劫财' : '比肩'

  // 子女血亲
  result.儿子 = (gender === '男') ? '食神' : '伤官'
  result.女儿 = (gender === '男') ? '伤官' : '食神'

  // 配偶
  result.妻子 = (gender === '男') ? '正财' : null
  result.丈夫 = (gender === '女') ? '正官' : null

  return result as BloodRelativeNumbers
}

/** 十神→血亲称谓速查表（按新规则：所有十神都有血亲称谓） */
const SHISHEN_TO_BLOOD: Record<string, { male: string[]; female: string[] }> = {
  '正印': { male: ['妈妈'], female: ['妈妈'] },
  '偏印': { male: ['继母', '养母', '干妈', '爷爷', '舅舅'], female: ['继母', '养母', '干妈', '爷爷', '舅舅'] },
  '七杀': { male: ['外婆'], female: ['外婆'] },
  '偏财': { male: ['爸爸', '叔叔/伯伯'], female: ['爸爸', '叔叔/伯伯'] },
  '伤官': { male: ['奶奶', '女儿', '外公'], female: ['奶奶', '儿子', '外公'] },
  '正财': { male: ['妻子', '姑姑'], female: ['姑姑'] },
  '比肩': { male: ['兄弟'], female: ['姐妹'] },
  '劫财': { male: ['姐妹'], female: ['兄弟'] },
  '食神': { male: ['儿子'], female: ['女儿'] },
  '正官': { male: ['舅公'], female: ['丈夫', '舅公'] },
}

/** 根据十神和性别获取血亲称谓 */
export function getBloodNameByShiShen(shiShen: string, gender: string): string[] {
  const info = SHISHEN_TO_BLOOD[shiShen]
  if (!info) return []
  return gender === '男' ? info.male : info.female
}

/** 血亲定位信息 */
export interface PositionBloodInfo {
  pos: string
  digit: number
  shiShen: string
  bloodNames: string[]
  desc: string
}

/** 获取16个位置的血亲定位（除G外） */
export function getAllPositionsBlood(
  dayMaster: number,
  gender: string,
  positions: { A: number; B: number; C: number; D: number; E: number; F: number; H: number; I: number; J: number; K: number; L: number; M: number; N: number; O: number; P: number }
): PositionBloodInfo[] {
  const result: PositionBloodInfo[] = []

  const posDesc: Record<string, string> = {
    A: '日期根', B: '月份根', C: '世纪根', D: '年代根',
    E: '父亲基因顶点', F: '母亲基因顶点',
    H: '父亲内1', I: '父亲内2', J: '父亲三角',
    K: '母亲内1', L: '母亲内2', M: '母亲三角',
    N: '我内1', O: '我内2', P: '我三角',
  }

  const posList = ['A', 'B', 'C', 'D', 'E', 'F', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P']

  for (const pos of posList) {
    const digit = positions[pos as keyof typeof positions]
    const shiShen = getShiShen(dayMaster, digit)
    const bloodNames = getBloodNameByShiShen(shiShen, gender)

    result.push({
      pos, digit, shiShen, bloodNames,
      desc: posDesc[pos] || '',
    })
  }

  return result
}

/** 血亲展示数据 */
export interface BloodDisplay {
  [key: string]: string | null
}

/** 获取血亲展示 */
export function getBloodDisplay(dayMaster: number, gender: string): BloodDisplay {
  const data = getBloodRelativeNumbers(dayMaster, gender)
  const display: BloodDisplay = {}

  if (data.妈妈 !== null) display['妈妈'] = getShiShen(dayMaster, data.妈妈)
  if (data.爸爸 !== null) display['爸爸'] = getShiShen(dayMaster, data.爸爸)
  if (data.外婆 !== null) display['外婆'] = getShiShen(dayMaster, data.外婆)
  if (data.外公 !== null) display['外公'] = getShiShen(dayMaster, data.外公)
  if (data.舅舅 !== null) display['舅舅'] = getShiShen(dayMaster, data.舅舅)
  if (data.姨妈 !== null) display['姨妈'] = getShiShen(dayMaster, data.姨妈)
  if (data.奶奶 !== null) display['奶奶'] = getShiShen(dayMaster, data.奶奶)
  if (data.爷爷 !== null) display['爷爷'] = getShiShen(dayMaster, data.爷爷)
  if (data.叔叔伯伯 !== null) display['叔叔/伯伯'] = getShiShen(dayMaster, data.叔叔伯伯)
  if (data.姑姑 !== null) display['姑姑'] = getShiShen(dayMaster, data.姑姑)
  display['兄弟'] = data.兄弟
  display['姐妹'] = data.姐妹
  display['儿子'] = data.儿子
  display['女儿'] = data.女儿
  if (data.妻子) display['妻子'] = data.妻子
  if (data.丈夫) display['丈夫'] = data.丈夫

  return display
}

// ==================== 知识库索引 ====================

/** 判断联合码是否为 X0 或 0X 型（特殊联合码） */
export function isSpecialUnionCode(code: string): boolean {
  if (code.length !== 3) return false
  return code[0] === '0' || code[2] === '0'
}

/** 根据联合码和位置选择库 */
export function selectKnowledgeBase(position: string, code: string): '81' | '19' {
  const basePositions = ['A', 'B', 'C', 'D']
  if (basePositions.includes(position) && isSpecialUnionCode(code)) {
    return '19'
  }
  return '81'
}

/** 获取联合码解读（使用优化版，删除敏感字眼） */
export function getUnionCodeInterpretation(code: string, position: string): string {
  const kb = selectKnowledgeBase(position, code)
  if (kb === '19') {
    return unionCode19Optimized[code] || '暂无详细解读'
  }
  return unionCode81Optimized[code] || '暂无详细解读'
}