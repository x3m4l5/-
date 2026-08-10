import { useState, useRef, useCallback, useMemo } from 'react'
import { View, Text, Image } from '@tarojs/components'
import { renderToStaticMarkup } from 'react-dom/server'
import { calcDiskValues, type DiskValues } from './calc'
import './index.scss'

const IS_WEAPP = process.env.TARO_ENV === 'weapp'

function svgToBase64(svg: string): string {
  try {
    // 中文、emoji 等需要先 UTF-8 编码再 base64，否则微信小程序解析会乱码
    const utf8 = encodeURIComponent(svg).replace(
      /%([0-9A-F]{2})/g,
      (_, hex) => String.fromCharCode(parseInt(hex, 16))
    )
    return `data:image/svg+xml;base64,${btoa(utf8)}`
  } catch (e) {
    console.error('[DigitalDisk] svgToBase64 failed', e)
    return ''
  }
}

export interface DigitalDiskProps {
  a: number
  b: number
  c: number
  d: number
  inputLabels?: { a?: string; b?: string; c?: string; d?: string }
  inputValues?: { a?: string; b?: string; c?: string; d?: string }
  onCodeClick?: (code: string) => void
  readOnly?: boolean
}

export default function DigitalDisk(props: DigitalDiskProps) {
  const { a, b, c, d, inputLabels, inputValues, onCodeClick, readOnly } = props
  const [enlarged, setEnlarged] = useState(false)
  const v: DiskValues = calcDiskValues(a, b, c, d)
  const tap = !!onCodeClick && !readOnly
  const hit = (code: string) => { if (tap) onCodeClick!(code) }

  // Pinch-to-zoom state
  const [scale, setScale] = useState(1)
  const [translateX, setTranslateX] = useState(0)
  const [translateY, setTranslateY] = useState(0)
  const touchRef = useRef({ dist: 0, cx: 0, cy: 0, tx: 0, ty: 0, s: 1 })

  const getDist = (t0: { clientX: number; clientY: number }, t1: { clientX: number; clientY: number }) =>
    Math.sqrt((t0.clientX - t1.clientX) ** 2 + (t0.clientY - t1.clientY) ** 2)

  const handleTouchStart = useCallback((e: any) => {
    if (e.touches.length === 2) {
      const [t0, t1] = e.touches
      touchRef.current = {
        dist: getDist(t0, t1),
        cx: (t0.clientX + t1.clientX) / 2,
        cy: (t0.clientY + t1.clientY) / 2,
        tx: translateX,
        ty: translateY,
        s: scale,
      }
    }
  }, [translateX, translateY, scale])

  const handleTouchMove = useCallback((e: any) => {
    if (e.touches.length === 2) {
      const [t0, t1] = e.touches
      const newDist = getDist(t0, t1)
      const newCx = (t0.clientX + t1.clientX) / 2
      const newCy = (t0.clientY + t1.clientY) / 2
      const { dist, cx, cy, tx, ty, s } = touchRef.current

      // Scale
      const newScale = Math.min(4, Math.max(1, s * (newDist / dist)))
      setScale(newScale)

      // Pan (only when zoomed)
      if (newScale > 1) {
        setTranslateX(tx + (newCx - cx))
        setTranslateY(ty + (newCy - cy))
      }
    }
  }, [])

  const handleTouchEnd = useCallback(() => {
    // Snap back to 1 if close to 1
    if (scale < 1.15) {
      setScale(1)
      setTranslateX(0)
      setTranslateY(0)
    }
  }, [scale])

  const closeOverlay = useCallback(() => {
    setEnlarged(false)
    setScale(1)
    setTranslateX(0)
    setTranslateY(0)
  }, [])

  const abe = `${v.a}${v.b}${v.e}`, cdf = `${v.c}${v.d}${v.f}`, efg = `${v.e}${v.f}${v.g}`
  const aeh = `${v.a}${v.e}${v.h}`, bei = `${v.b}${v.e}${v.i}`, hij = `${v.h}${v.i}${v.j}`
  const cfk = `${v.c}${v.f}${v.k}`, dfl = `${v.d}${v.f}${v.l}`, klm = `${v.k}${v.l}${v.m}`
  const egn = `${v.e}${v.g}${v.n}`, fgo = `${v.f}${v.g}${v.o}`, onp = `${v.o}${v.n}${v.p}`

  const la = inputLabels?.a || '', lb = inputLabels?.b || ''
  const lc = inputLabels?.c || '', ld = inputLabels?.d || ''
  const va = inputValues?.a || `${v.a}`, vb = inputValues?.b || `${v.b}`
  const vc = inputValues?.c || `${v.c}`, vd = inputValues?.d || `${v.d}`

  const aDigits = va.split('')
  const bDigits = vb.split('')
  const cDigits = vc.split('')
  const dDigits = vd.split('')

  const renderSvg = (idSuffix: string) => (
    <svg viewBox="0 0 351 340" xmlns="http://www.w3.org/2000/svg" className="dd-svg">
      <defs>
        <linearGradient id={`gGrad${idSuffix}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E8A87C" />
          <stop offset="100%" stopColor="#D4956A" />
        </linearGradient>
        <marker id={`arr${idSuffix}`} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
          <path d="M0,0 L7,3.5 L0,7 Z" fill="#8B7355" />
        </marker>
      </defs>

      {/* 竖线 */}
      <line x1="108" y1="42" x2="108" y2="298" stroke="#C0392B" strokeWidth="2.5" />

      {/* 妈妈肚子括号 */}
      <path
        d="M 108,60 C 108,50 118,46 128,46 L 268,46 C 280,46 286,53 286,65 L 286,270 C 286,282 280,288 268,288 L 128,288 C 118,288 108,284 108,274"
        stroke="#C0392B" strokeWidth="2.5" fill="rgba(200,80,60,0.03)" strokeLinecap="round"
      />

      {/* ===== HIJ 横排（括号外上方）===== */}
      <text x="155" y="10" fontSize="9" fill="#4a9b5f" fontWeight="700">青年 / 工作和朋友</text>
      <rect x="155" y="16" width="26" height="22" rx="5" fill="#d4f0dd" stroke="#6BC78F" strokeWidth="1.5"
        className={tap ? 'dd-tap' : ''} onClick={() => hit(aeh)} />
      <text x="168" y="31" fontSize="13" fill="#4a9b5f" fontWeight="800" textAnchor="middle">{v.h}</text>
      <text x="150" y="14" fontSize="8" fill="#4a9b5f" fontWeight="700">H</text>

      <rect x="191" y="16" width="26" height="22" rx="5" fill="#d4f0dd" stroke="#6BC78F" strokeWidth="1.5"
        className={tap ? 'dd-tap' : ''} onClick={() => hit(bei)} />
      <text x="204" y="31" fontSize="13" fill="#4a9b5f" fontWeight="800" textAnchor="middle">{v.i}</text>
      <text x="186" y="14" fontSize="8" fill="#4a9b5f" fontWeight="700">I</text>

      <rect x="227" y="16" width="26" height="22" rx="5" fill="#d4f0dd" stroke="#6BC78F" strokeWidth="1.5"
        className={tap ? 'dd-tap' : ''} onClick={() => hit(hij)} />
      <text x="240" y="31" fontSize="13" fill="#4a9b5f" fontWeight="800" textAnchor="middle">{v.j}</text>
      <text x="262" y="14" fontSize="8" fill="#4a9b5f" fontWeight="700">J</text>

      <text x="188" y="44" fontSize="7" fill="#4a9b5f" fontWeight="600">{aeh} {bei} {hij}</text>

      {/* ===== 日期 → A ===== */}
      {la && <text x="6" y="80" fontSize="9" fill="#8B7355" fontWeight="600">{la}</text>}
      {aDigits.map((_d, idx) => (
        <rect key={`ad${idSuffix}${idx}`} x={33 + idx * 23} y="70" width="20" height="20" rx="3" fill="#fff" stroke="#C4A882" strokeWidth="1" />
      ))}
      {aDigits.map((_d, idx) => (
        <text key={`an${idSuffix}${idx}`} x={43 + idx * 23} y="84" fontSize="11" fill="#C0392B" fontWeight="700" textAnchor="middle">{_d}</text>
      ))}
      <line x1="78" y1="80" x2="110" y2="80" stroke="#C4A882" strokeWidth="1.2" markerEnd={`url(#arr${idSuffix})`} />
      <rect x="112" y="69" width="26" height="22" rx="5" fill="#FFFDF8" stroke="#8B7355" strokeWidth="1.5" />
      <text x="125" y="84" fontSize="13" fill="#5A4632" fontWeight="800" textAnchor="middle">{v.a}</text>
      <text x="140" y="67" fontSize="8" fill="#8B7355" fontWeight="700">A</text>

      {/* ===== 月份 → B ===== */}
      {lb && <text x="6" y="110" fontSize="9" fill="#8B7355" fontWeight="600">{lb}</text>}
      {bDigits.map((_d, idx) => (
        <rect key={`bd${idSuffix}${idx}`} x={33 + idx * 23} y="100" width="20" height="20" rx="3" fill="#fff" stroke="#C4A882" strokeWidth="1" />
      ))}
      {bDigits.map((_d, idx) => (
        <text key={`bn${idSuffix}${idx}`} x={43 + idx * 23} y="114" fontSize="11" fill="#C0392B" fontWeight="700" textAnchor="middle">{_d}</text>
      ))}
      <line x1="78" y1="110" x2="110" y2="110" stroke="#C4A882" strokeWidth="1.2" markerEnd={`url(#arr${idSuffix})`} />
      <rect x="112" y="99" width="26" height="22" rx="5" fill="#FFFDF8" stroke="#8B7355" strokeWidth="1.5" />
      <text x="125" y="114" fontSize="13" fill="#5A4632" fontWeight="800" textAnchor="middle">{v.b}</text>
      <text x="140" y="97" fontSize="8" fill="#8B7355" fontWeight="700">B</text>

      {/* A,B → E 打勾 */}
      <line x1="139" y1="80" x2="162" y2="100" stroke="#8B7355" strokeWidth="1.5" />
      <line x1="139" y1="110" x2="162" y2="100" stroke="#8B7355" strokeWidth="1.5" />
      <text x="145" y="97" fontSize="7" fill="#A89070" fontWeight="600"
        className={tap ? 'dd-tap' : ''} onClick={() => hit(abe)}>{abe}</text>

      {/* E */}
      <rect x="162" y="89" width="28" height="24" rx="6" fill="#8B7355" stroke="#5A4632" strokeWidth="1.5"
        className={tap ? 'dd-tap' : ''} onClick={() => hit(abe)} />
      <text x="176" y="105" fontSize="14" fill="#fff" fontWeight="800" textAnchor="middle">{v.e}</text>
      <text x="192" y="87" fontSize="8" fill="#8B7355" fontWeight="700">E</text>

      {/* E → G 连线 */}
      <line x1="190" y1="101" x2="216" y2="155" stroke="#8B7355" strokeWidth="2" />
      {/* F → G 连线 */}
      <line x1="190" y1="219" x2="216" y2="175" stroke="#8B7355" strokeWidth="2" />
      <text x="196" y="135" fontSize="8" fill="#E8A87C" fontWeight="700"
        className={tap ? 'dd-tap' : ''} onClick={() => hit(efg)}>{efg}</text>

      {/* G circle */}
      <circle cx="238" cy="165" r="24" fill={`url(#gGrad${idSuffix})`} stroke="#8B7355" strokeWidth="3"
        className={tap ? 'dd-tap' : ''} onClick={() => hit(efg)} />
      <text x="238" y="163" fontSize="10" fill="#5A4632" fontWeight="700" textAnchor="middle">G</text>
      <text x="238" y="178" fontSize="19" fill="#fff" fontWeight="800" textAnchor="middle">{v.g}</text>

      {/* G → O 直线（右上） */}
      <line x1="260" y1="152" x2="274" y2="130" stroke="#E8A87C" strokeWidth="1.5" />
      <text x="264" y="146" fontSize="7" fill="#E8A87C" fontWeight="600"
        className={tap ? 'dd-tap' : ''} onClick={() => hit(egn)}>{egn}</text>

      {/* G → N 直线（右下） */}
      <line x1="260" y1="178" x2="274" y2="200" stroke="#E8A87C" strokeWidth="1.5" />
      <text x="264" y="194" fontSize="7" fill="#E8A87C" fontWeight="600"
        className={tap ? 'dd-tap' : ''} onClick={() => hit(fgo)}>{fgo}</text>

      {/* O */}
      <rect x="274" y="120" width="26" height="22" rx="5" fill="#fce8d8" stroke="#E8A87C" strokeWidth="1.5"
        className={tap ? 'dd-tap' : ''} onClick={() => hit(fgo)} />
      <text x="287" y="135" fontSize="13" fill="#c87a3e" fontWeight="800" textAnchor="middle">{v.o}</text>
      <text x="303" y="118" fontSize="8" fill="#E8A87C" fontWeight="700">O</text>

      {/* N */}
      <rect x="274" y="188" width="26" height="22" rx="5" fill="#fce8d8" stroke="#E8A87C" strokeWidth="1.5"
        className={tap ? 'dd-tap' : ''} onClick={() => hit(egn)} />
      <text x="287" y="203" fontSize="13" fill="#c87a3e" fontWeight="800" textAnchor="middle">{v.n}</text>
      <text x="303" y="186" fontSize="8" fill="#E8A87C" fontWeight="700">N</text>

      {/* O,N → P 打勾 */}
      <line x1="300" y1="131" x2="314" y2="165" stroke="#E8A87C" strokeWidth="1.5" />
      <line x1="300" y1="199" x2="314" y2="165" stroke="#E8A87C" strokeWidth="1.5" />
      <text x="307" y="155" fontSize="7" fill="#E8A87C" fontWeight="600"
        className={tap ? 'dd-tap' : ''} onClick={() => hit(onp)}>{onp}</text>

      {/* P */}
      <rect x="314" y="154" width="26" height="22" rx="5" fill="#fce8d8" stroke="#E8A87C" strokeWidth="2"
        className={tap ? 'dd-tap' : ''} onClick={() => hit(onp)} />
      <text x="327" y="169" fontSize="13" fill="#c87a3e" fontWeight="800" textAnchor="middle">{v.p}</text>
      <text x="332" y="152" fontSize="8" fill="#E8A87C" fontWeight="700">P</text>

      {/* ===== 世纪 → C ===== */}
      {lc && <text x="6" y="200" fontSize="9" fill="#8B7355" fontWeight="600">{lc}</text>}
      {cDigits.map((_d, idx) => (
        <rect key={`cd${idSuffix}${idx}`} x={33 + idx * 23} y="190" width="20" height="20" rx="3" fill="#fff" stroke="#C4A882" strokeWidth="1" />
      ))}
      {cDigits.map((_d, idx) => (
        <text key={`cn${idSuffix}${idx}`} x={43 + idx * 23} y="204" fontSize="11" fill="#C0392B" fontWeight="700" textAnchor="middle">{_d}</text>
      ))}
      <line x1="78" y1="200" x2="110" y2="200" stroke="#C4A882" strokeWidth="1.2" markerEnd={`url(#arr${idSuffix})`} />
      <rect x="112" y="189" width="26" height="22" rx="5" fill="#FFFDF8" stroke="#8B7355" strokeWidth="1.5" />
      <text x="125" y="204" fontSize="13" fill="#5A4632" fontWeight="800" textAnchor="middle">{v.c}</text>
      <text x="140" y="187" fontSize="8" fill="#8B7355" fontWeight="700">C</text>

      {/* ===== 年代 → D ===== */}
      {ld && <text x="6" y="230" fontSize="9" fill="#8B7355" fontWeight="600">{ld}</text>}
      {dDigits.map((_d, idx) => (
        <rect key={`dd${idSuffix}${idx}`} x={33 + idx * 23} y="220" width="20" height="20" rx="3" fill="#fff" stroke="#C4A882" strokeWidth="1" />
      ))}
      {dDigits.map((_d, idx) => (
        <text key={`dn${idSuffix}${idx}`} x={43 + idx * 23} y="234" fontSize="11" fill="#C0392B" fontWeight="700" textAnchor="middle">{_d}</text>
      ))}
      <line x1="78" y1="230" x2="110" y2="230" stroke="#C4A882" strokeWidth="1.2" markerEnd={`url(#arr${idSuffix})`} />
      <rect x="112" y="219" width="26" height="22" rx="5" fill="#FFFDF8" stroke="#8B7355" strokeWidth="1.5" />
      <text x="125" y="234" fontSize="13" fill="#5A4632" fontWeight="800" textAnchor="middle">{v.d}</text>
      <text x="140" y="217" fontSize="8" fill="#8B7355" fontWeight="700">D</text>

      {/* C,D → F 打勾 */}
      <line x1="139" y1="200" x2="162" y2="215" stroke="#8B7355" strokeWidth="1.5" />
      <line x1="139" y1="230" x2="162" y2="215" stroke="#8B7355" strokeWidth="1.5" />
      <text x="145" y="220" fontSize="7" fill="#A89070" fontWeight="600"
        className={tap ? 'dd-tap' : ''} onClick={() => hit(cdf)}>{cdf}</text>

      {/* F */}
      <rect x="162" y="204" width="28" height="24" rx="6" fill="#8B7355" stroke="#5A4632" strokeWidth="1.5"
        className={tap ? 'dd-tap' : ''} onClick={() => hit(cdf)} />
      <text x="176" y="220" fontSize="14" fill="#fff" fontWeight="800" textAnchor="middle">{v.f}</text>
      <text x="192" y="202" fontSize="8" fill="#8B7355" fontWeight="700">F</text>

      {/* ===== KLM 横排（括号外下方）===== */}
      <text x="155" y="334" fontSize="9" fill="#8B7355" fontWeight="700">晚年 / 家庭</text>

      <rect x="155" y="298" width="26" height="22" rx="5" fill="#f0e6d0" stroke="#B8860B" strokeWidth="1.5"
        className={tap ? 'dd-tap' : ''} onClick={() => hit(cfk)} />
      <text x="168" y="313" fontSize="13" fill="#8B7355" fontWeight="800" textAnchor="middle">{v.k}</text>
      <text x="150" y="296" fontSize="8" fill="#B8860B" fontWeight="700">K</text>

      <rect x="191" y="298" width="26" height="22" rx="5" fill="#f0e6d0" stroke="#B8860B" strokeWidth="1.5"
        className={tap ? 'dd-tap' : ''} onClick={() => hit(dfl)} />
      <text x="204" y="313" fontSize="13" fill="#8B7355" fontWeight="800" textAnchor="middle">{v.l}</text>
      <text x="186" y="296" fontSize="8" fill="#B8860B" fontWeight="700">L</text>

      <rect x="227" y="298" width="26" height="22" rx="5" fill="#f0e6d0" stroke="#B8860B" strokeWidth="1.5"
        className={tap ? 'dd-tap' : ''} onClick={() => hit(klm)} />
      <text x="240" y="313" fontSize="13" fill="#8B7355" fontWeight="800" textAnchor="middle">{v.m}</text>
      <text x="262" y="296" fontSize="8" fill="#B8860B" fontWeight="700">M</text>

      <text x="188" y="326" fontSize="7" fill="#B8860B" fontWeight="600">{cfk} {dfl} {klm}</text>
    </svg>
  )

  // 微信小程序 fixed 弹层里直接渲染 SVG 容易全黑，序列化成 base64 Image 更稳
  const enlargedSvgSrc = useMemo(() => {
    if (!IS_WEAPP) return ''
    try {
      return svgToBase64(renderToStaticMarkup(renderSvg('_lg')))
    } catch (e) {
      console.error('[DigitalDisk] render enlarged svg failed', e)
      return ''
    }
  }, [a, b, c, d, inputLabels?.a, inputLabels?.b, inputLabels?.c, inputLabels?.d, inputValues?.a, inputValues?.b, inputValues?.c, inputValues?.d])

  return (
    <View className="dd-wrap">
      <View className="dd-zoom-btn" onClick={() => setEnlarged(true)}>
        <Text className="block text-xs text-[#8B7355]">点击放大查看</Text>
      </View>
      {renderSvg('')}

      {/* Legend */}
      <View className="dd-legend">
        <View className="dd-legend-item">
          <View className="dd-legend-dot" style={{ background: '#6BC78F' }} />
          <text className="dd-legend-text">青年</text>
        </View>
        <View className="dd-legend-item">
          <View className="dd-legend-dot" style={{ background: '#E8A87C' }} />
          <text className="dd-legend-text">中年</text>
        </View>
        <View className="dd-legend-item">
          <View className="dd-legend-dot" style={{ background: '#B8860B' }} />
          <text className="dd-legend-text">晚年</text>
        </View>
      </View>

      {/* 全屏放大弹层 */}
      {enlarged && (
        <View
          className="dd-overlay"
          style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.85)', zIndex: 9999,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          }}
          onClick={closeOverlay}
        >
          <View className="dd-overlay-close" onClick={closeOverlay}>
            <Text className="block text-white text-sm">关闭</Text>
          </View>
          {scale > 1 && (
            <View className="dd-overlay-reset" onClick={(e) => { e.stopPropagation(); setScale(1); setTranslateX(0); setTranslateY(0) }}>
              <Text className="block text-white text-xs">还原</Text>
            </View>
          )}
          <View
            className="dd-overlay-content"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            {IS_WEAPP ? (
              <Image
                src={enlargedSvgSrc}
                mode="widthFix"
                style={{
                  width: '92vw',
                  height: 'calc(92vw * 340 / 351)',
                  transform: `scale(${scale}) translate(${translateX / scale}px, ${translateY / scale}px)`,
                  transformOrigin: 'center center',
                }}
              />
            ) : (
              <View style={{
                transform: `scale(${scale}) translate(${translateX / scale}px, ${translateY / scale}px)`,
                transformOrigin: 'center center',
              }}>
                {renderSvg('_lg')}
              </View>
            )}
          </View>
          <View className="dd-overlay-hint">
            <Text className="block text-xs" style={{ color: 'rgba(255,255,255,0.5)' }}>
              双指缩放 · 双指拖拽
            </Text>
          </View>
        </View>
      )}
    </View>
  )
}
