/**
 * 数理盘可视化组件 (DigitalDisk)
 * 展示 A~P 共 16 个变量和 12 组联合码的关系图
 * 纯 Taro View + SCSS，全 rpx 单位，不引入新依赖
 */
import { View, Text } from '@tarojs/components'
import { root } from '@/utils/numerology'
import './index.scss'

interface DigitalDiskProps {
  a: number
  b: number
  c: number
  d: number
  inputLabels?: { a?: string; b?: string; c?: string; d?: string }
  inputValues?: { a?: string; b?: string; c?: string; d?: string }
  onCodeClick?: (code: string) => void
  readOnly?: boolean
}

/* ---------- 坐标辅助（百分比定位） ---------- */

const PC = (cx: number, cy: number, w: number, h: number) => ({
  left: `${cx - w / 2}%`,
  top: `${cy - h / 2}%`,
  width: `${w}%`,
  height: `${h}%`,
})

/** 计算连线样式（起点/终点为百分比坐标） */
function lineStyle(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thickness = 2,
): React.CSSProperties {
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.sqrt(dx * dx + dy * dy)
  const angle = Math.atan2(dy, dx) * (180 / Math.PI)
  return {
    position: 'absolute',
    left: `${(x1 + x2) / 2}%`,
    top: `${(y1 + y2) / 2}%`,
    width: `${len}%`,
    height: `${thickness}rpx`,
    transform: `translate(-50%, -50%) rotate(${angle}deg)`,
    transformOrigin: 'center center',
  }
}

/* ---------- 常量：布局坐标（基于 viewBox 351×340 → 百分比） ---------- */

// 竖线 x
const VL_X = 30.8

// 括号区域
const BK_L = 33.0
const BK_R = 83.0
const BK_T = 17.6
const BK_B = 85.0

// 输入行（A/B/C/D 变量框中心 y）
const ROW_A_Y = 23.5
const ROW_B_Y = 32.4
const ROW_C_Y = 58.8
const ROW_D_Y = 67.6

// 变量框尺寸 (%w, %h)
const VB_W = 7.4
const VB_H = 6.5

// 输入小框尺寸
const SB_W = 5.7
const SB_H = 5.9

// 标签 x
const LBL_X = 1.7
// 小框起始 x
const SB_X = 9.4
// 箭头范围
const ARR_S = 22.2
const ARR_E = 30.8
// 变量框中心 x
const VB_CX = 34.2

// 计算节点中心坐标
const E_C = { x: 50.1, y: 29.4 }
const F_C = { x: 50.1, y: 63.2 }
const G_C = { x: 67.8, y: 48.5 }
const O_C = { x: 81.8, y: 37.1 }
const N_C = { x: 81.8, y: 59.7 }
const P_C = { x: 92.3, y: 48.5 }

// 节点尺寸
const NODE_W = 7.4
const NODE_H = 7.1
const G_R = 14.2 // G 圆直径

// HIJ / KLM
const HIJ_Y = 8.2
const HIJ_LABEL_Y = 2.9
const HIJ_CODE_Y = 12.9
const KLM_Y = 87.6
const KLM_LABEL_Y = 96.5
const KLM_CODE_Y = 91.2
const HIJ_KLM_W = 7.4
const HIJ_KLM_H = 6.5
const H_CX = 47.0
const I_CX = 58.1
const J_CX = 68.4
const K_CX = 47.0
const L_CX = 58.1
const M_CX = 68.4

/* ---------- 子组件 ---------- */

/** 输入行：[标签] [小框×N] →箭头→ [变量框] */
function InputRow({
  yPct,
  label,
  value,
  varLetter,
  varValue,
  hasLabels,
  hasValues,
}: {
  yPct: number
  label?: string
  value?: string
  varLetter: string
  varValue: number
  hasLabels: boolean
  hasValues: boolean
}) {
  const digits = value ? value.split('') : []
  return (
    <>
      {/* 标签 */}
      {hasLabels && label && (
        <Text
          className="dd-input-label"
          style={{ position: 'absolute', left: `${LBL_X}%`, top: `${yPct - 2.9}%` }}
        >
          {label}
        </Text>
      )}

      {/* 输入小框 */}
      {hasValues &&
        digits.map((d, i) => (
          <View
            key={i}
            className="dd-small-box"
            style={{
              position: 'absolute',
              left: `${SB_X + i * (SB_W + 0.85)}%`,
              top: `${yPct - SB_H / 2}%`,
              width: `${SB_W}%`,
              height: `${SB_H}%`,
            }}
          >
            <Text className="dd-small-num">{d}</Text>
          </View>
        ))}

      {/* 箭头 */}
      <View
        className="dd-arrow"
        style={{
          position: 'absolute',
          left: `${ARR_S}%`,
          top: `${yPct}%`,
          width: `${ARR_E - ARR_S}%`,
        }}
      />

      {/* 变量框 */}
      <View
        className="dd-var-box"
        style={{
          position: 'absolute',
          left: `${VB_CX - VB_W / 2}%`,
          top: `${yPct - VB_H / 2}%`,
          width: `${VB_W}%`,
          height: `${VB_H}%`,
        }}
      >
        <Text className="dd-var-num">{varValue}</Text>
        <Text className="dd-var-label">{varLetter}</Text>
      </View>
    </>
  )
}

/** 计算节点框 */
function CalcNode({
  cx,
  cy,
  value,
  letter,
  type,
  size,
}: {
  cx: number
  cy: number
  value: number
  letter: string
  type: 'ef' | 'g' | 'opn' | 'hij' | 'klm'
  size?: number
}) {
  const w = size || NODE_W
  const h = size || NODE_H
  const cls =
    type === 'ef'
      ? 'dd-node-ef'
      : type === 'g'
        ? 'dd-node-g'
        : type === 'opn'
          ? 'dd-node-opn'
          : type === 'hij'
            ? 'dd-node-hij'
            : 'dd-node-klm'

  return (
    <View className={`dd-node ${cls}`} style={PC(cx, cy, w, h)}>
      {type === 'g' ? (
        <>
          <Text className="dd-g-letter">{letter}</Text>
          <Text className="dd-g-num">{value}</Text>
        </>
      ) : (
        <>
          <Text className={`dd-node-num ${type === 'ef' ? 'dd-node-num-ef' : ''}`}>{value}</Text>
          <Text className={`dd-node-letter ${cls}-letter`}>{letter}</Text>
        </>
      )}
    </View>
  )
}

/** 连线 */
function Line({
  x1,
  y1,
  x2,
  y2,
  color,
  thickness = 3,
  dashed = false,
}: {
  x1: number
  y1: number
  x2: number
  y2: number
  color: string
  thickness?: number
  dashed?: boolean
}) {
  return (
    <View
      className={dashed ? 'dd-line dd-line-dashed' : 'dd-line'}
      style={{ ...lineStyle(x1, y1, x2, y2, thickness), backgroundColor: color }}
    />
  )
}

/** 可点击联合码标签 */
function CodeLabel({
  x,
  y,
  code,
  color,
  onClick,
}: {
  x: number
  y: number
  code: string
  color: string
  onClick: () => void
}) {
  return (
    <Text
      className="dd-code-label"
      style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, color }}
      onClick={onClick}
    >
      {code}
    </Text>
  )
}

/* ---------- 主组件 ---------- */

export default function DigitalDisk({
  a,
  b,
  c,
  d,
  inputLabels,
  inputValues,
  onCodeClick,
  readOnly = false,
}: DigitalDiskProps) {
  // 计算 E~P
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

  const hasLabels = !!inputLabels
  const hasValues = !!inputValues

  // 12 组联合码
  const codes = {
    ABE: `${a}${b}${e}`,
    CDF: `${c}${d}${f}`,
    EFG: `${e}${f}${g}`,
    EGN: `${e}${g}${n}`,
    FGO: `${f}${g}${o}`,
    ONP: `${o}${n}${p}`,
    AEH: `${a}${e}${h}`,
    BEI: `${b}${e}${i}`,
    HIJ: `${h}${i}${j}`,
    CFK: `${c}${f}${k}`,
    DFL: `${d}${f}${l}`,
    KLM: `${k}${l}${m}`,
  }

  const handleClick = (code: string) => {
    if (!readOnly && onCodeClick) {
      onCodeClick(code)
    }
  }

  // 颜色常量
  const BROWN = '#8B7355'
  const ORANGE = '#E8A87C'
  const GREEN = '#6BC78F'
  const GOLD = '#B8860B'

  return (
    <View className="dd-container">
      {/* 括号背景填充 */}
      <View
        className="dd-bracket-bg"
        style={{
          position: 'absolute',
          left: `${BK_L}%`,
          top: `${BK_T}%`,
          width: `${BK_R - BK_L}%`,
          height: `${BK_B - BK_T}%`,
        }}
      />

      {/* ===== 连线层（z-index 低） ===== */}
      <View className="dd-lines-layer">
        {/* A→E, B→E 打勾 */}
        <Line x1={VB_CX + VB_W / 2} y1={ROW_A_Y} x2={E_C.x - NODE_W / 2} y2={E_C.y} color={BROWN} />
        <Line x1={VB_CX + VB_W / 2} y1={ROW_B_Y} x2={E_C.x - NODE_W / 2} y2={E_C.y} color={BROWN} />

        {/* C→F, D→F 打勾 */}
        <Line x1={VB_CX + VB_W / 2} y1={ROW_C_Y} x2={F_C.x - NODE_W / 2} y2={F_C.y} color={BROWN} />
        <Line x1={VB_CX + VB_W / 2} y1={ROW_D_Y} x2={F_C.x - NODE_W / 2} y2={F_C.y} color={BROWN} />

        {/* E→G, F→G（粗线） */}
        <Line x1={E_C.x + NODE_W / 2} y1={E_C.y} x2={G_C.x - G_R / 2} y2={G_C.y} color={BROWN} thickness={4} />
        <Line x1={F_C.x + NODE_W / 2} y1={F_C.y} x2={G_C.x - G_R / 2} y2={G_C.y} color={BROWN} thickness={4} />

        {/* G→O, G→N */}
        <Line x1={G_C.x + G_R / 2} y1={G_C.y - 2} x2={O_C.x - NODE_W / 2} y2={O_C.y} color={ORANGE} />
        <Line x1={G_C.x + G_R / 2} y1={G_C.y + 2} x2={N_C.x - NODE_W / 2} y2={N_C.y} color={ORANGE} />

        {/* O→P, N→P 打勾 */}
        <Line x1={O_C.x + NODE_W / 2} y1={O_C.y} x2={P_C.x - NODE_W / 2} y2={P_C.y} color={ORANGE} />
        <Line x1={N_C.x + NODE_W / 2} y1={N_C.y} x2={P_C.x - NODE_W / 2} y2={P_C.y} color={ORANGE} />

        {/* HIJ 虚线：A→H, B→I */}
        <Line x1={VB_CX} y1={ROW_A_Y - VB_H / 2} x2={H_CX} y2={HIJ_Y + HIJ_KLM_H / 2} color={GREEN} dashed />
        <Line x1={VB_CX} y1={ROW_B_Y - VB_H / 2} x2={I_CX} y2={HIJ_Y + HIJ_KLM_H / 2} color={GREEN} dashed />

        {/* KLM 虚线：C→K, D→L */}
        <Line x1={VB_CX} y1={ROW_C_Y + VB_H / 2} x2={K_CX} y2={KLM_Y - HIJ_KLM_H / 2} color={GOLD} dashed />
        <Line x1={VB_CX} y1={ROW_D_Y + VB_H / 2} x2={L_CX} y2={KLM_Y - HIJ_KLM_H / 2} color={GOLD} dashed />

        {/* HIJ 之间连接 */}
        <Line x1={H_CX + HIJ_KLM_W / 2} y1={HIJ_Y} x2={I_CX - HIJ_KLM_W / 2} y2={HIJ_Y} color={GREEN} dashed />
        <Line x1={I_CX + HIJ_KLM_W / 2} y1={HIJ_Y} x2={J_CX - HIJ_KLM_W / 2} y2={HIJ_Y} color={GREEN} dashed />

        {/* KLM 之间连接 */}
        <Line x1={K_CX + HIJ_KLM_W / 2} y1={KLM_Y} x2={L_CX - HIJ_KLM_W / 2} y2={KLM_Y} color={GOLD} dashed />
        <Line x1={L_CX + HIJ_KLM_W / 2} y1={KLM_Y} x2={M_CX - HIJ_KLM_W / 2} y2={KLM_Y} color={GOLD} dashed />
      </View>

      {/* ===== 竖线 ===== */}
      <View
        className="dd-vertical-line"
        style={{
          position: 'absolute',
          left: `${VL_X}%`,
          top: '12.4%',
          height: '75.2%',
        }}
      />

      {/* ===== 括号（D 形） ===== */}
      <View
        className="dd-bracket"
        style={{
          position: 'absolute',
          left: `${BK_L}%`,
          top: `${BK_T}%`,
          width: `${BK_R - BK_L}%`,
          height: `${BK_B - BK_T}%`,
        }}
      />

      {/* ===== 输入区 ===== */}
      <InputRow yPct={ROW_A_Y} label={inputLabels?.a} value={inputValues?.a} varLetter="A" varValue={a} hasLabels={hasLabels} hasValues={hasValues} />
      <InputRow yPct={ROW_B_Y} label={inputLabels?.b} value={inputValues?.b} varLetter="B" varValue={b} hasLabels={hasLabels} hasValues={hasValues} />
      <InputRow yPct={ROW_C_Y} label={inputLabels?.c} value={inputValues?.c} varLetter="C" varValue={c} hasLabels={hasLabels} hasValues={hasValues} />
      <InputRow yPct={ROW_D_Y} label={inputLabels?.d} value={inputValues?.d} varLetter="D" varValue={d} hasLabels={hasLabels} hasValues={hasValues} />

      {/* ===== 计算节点 ===== */}
      {/* E, F（实心深色） */}
      <CalcNode cx={E_C.x} cy={E_C.y} value={e} letter="E" type="ef" />
      <CalcNode cx={F_C.x} cy={F_C.y} value={f} letter="F" type="ef" />

      {/* G（核心大圆） */}
      <CalcNode cx={G_C.x} cy={G_C.y} value={g} letter="G" type="g" size={G_R} />

      {/* O, N, P（橙色系） */}
      <CalcNode cx={O_C.x} cy={O_C.y} value={o} letter="O" type="opn" />
      <CalcNode cx={N_C.x} cy={N_C.y} value={n} letter="N" type="opn" />
      <CalcNode cx={P_C.x} cy={P_C.y} value={p} letter="P" type="opn" />

      {/* ===== HIJ 横排（括号外上方）===== */}
      <Text
        className="dd-section-label dd-section-label-green"
        style={{ position: 'absolute', left: `${H_CX - 5}%`, top: `${HIJ_LABEL_Y}%` }}
      >
        青年 / 工作和朋友
      </Text>
      <CalcNode cx={H_CX} cy={HIJ_Y} value={h} letter="H" type="hij" />
      <CalcNode cx={I_CX} cy={HIJ_Y} value={i} letter="I" type="hij" />
      <CalcNode cx={J_CX} cy={HIJ_Y} value={j} letter="J" type="hij" />

      {/* ===== KLM 横排（括号外下方）===== */}
      <CalcNode cx={K_CX} cy={KLM_Y} value={k} letter="K" type="klm" />
      <CalcNode cx={L_CX} cy={KLM_Y} value={l} letter="L" type="klm" />
      <CalcNode cx={M_CX} cy={KLM_Y} value={m} letter="M" type="klm" />
      <Text
        className="dd-section-label dd-section-label-brown"
        style={{ position: 'absolute', left: `${K_CX - 3}%`, top: `${KLM_LABEL_Y}%` }}
      >
        晚年 / 家庭
      </Text>

      {/* ===== 联合码标签（可点击） ===== */}
      {/* 括号内 */}
      <CodeLabel x={42} y={27} code={codes.ABE} color="#A89070" onClick={() => handleClick(codes.ABE)} />
      <CodeLabel x={42} y={59} code={codes.CDF} color="#A89070" onClick={() => handleClick(codes.CDF)} />
      <CodeLabel x={55} y={43} code={codes.EFG} color={ORANGE} onClick={() => handleClick(codes.EFG)} />
      <CodeLabel x={74} y={33} code={codes.EGN} color={ORANGE} onClick={() => handleClick(codes.EGN)} />
      <CodeLabel x={74} y={56} code={codes.FGO} color={ORANGE} onClick={() => handleClick(codes.FGO)} />
      <CodeLabel x={86} y={47} code={codes.ONP} color={ORANGE} onClick={() => handleClick(codes.ONP)} />

      {/* 括号内中间标签 */}
      <Text
        className="dd-section-label dd-section-label-orange"
        style={{ position: 'absolute', left: `${O_C.x - 8}%`, top: `${N_C.y + NODE_H / 2 + 2}%` }}
      >
        中年/下属子女
      </Text>

      {/* HIJ 区域 */}
      <CodeLabel
        x={(H_CX + J_CX) / 2 - 5}
        y={HIJ_CODE_Y}
        code={`${codes.AEH} ${codes.BEI} ${codes.HIJ}`}
        color="#4a9b5f"
        onClick={() => handleClick(codes.HIJ)}
      />

      {/* KLM 区域 */}
      <CodeLabel
        x={(K_CX + M_CX) / 2 - 5}
        y={KLM_CODE_Y}
        code={`${codes.CFK} ${codes.DFL} ${codes.KLM}`}
        color="#8B7355"
        onClick={() => handleClick(codes.KLM)}
      />

      {/* ===== 底部图例 ===== */}
      <View className="dd-legend">
        <View className="dd-legend-item">
          <View className="dd-legend-dot" style={{ backgroundColor: GREEN }} />
          <Text className="dd-legend-text">青年</Text>
        </View>
        <View className="dd-legend-item">
          <View className="dd-legend-dot" style={{ backgroundColor: ORANGE }} />
          <Text className="dd-legend-text">中年</Text>
        </View>
        <View className="dd-legend-item">
          <View className="dd-legend-dot" style={{ backgroundColor: GOLD }} />
          <Text className="dd-legend-text">晚年</Text>
        </View>
      </View>
    </View>
  )
}
