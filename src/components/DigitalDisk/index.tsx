import { View, Text } from '@tarojs/components'
import { calcDiskValues, type DiskValues } from './calc'
import './index.scss'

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

function V({ n, label, color, big, cls, onClick }: {
  n: number; label: string; color: string; big?: boolean; cls?: string; onClick?: () => void
}) {
  return (
    <View className={`dd-v ${big ? 'dd-v-big' : ''} dd-c-${color} ${cls || ''} ${onClick ? 'dd-tap' : ''}`} onClick={onClick}>
      {big ? (
        <>
          <Text className="dd-vl2">{label}</Text>
          <Text className="dd-vn2">{n}</Text>
        </>
      ) : (
        <>
          <Text className="dd-vn">{n}</Text>
          <Text className="dd-vl">{label}</Text>
        </>
      )}
    </View>
  )
}

function CL({ text, color, cls, onClick }: { text: string; color: string; cls?: string; onClick?: () => void }) {
  return <Text className={`dd-cl dd-cl-${color} ${cls || ''} ${onClick ? 'dd-tap' : ''}`} onClick={onClick}>{text}</Text>
}

export default function DigitalDisk(props: DigitalDiskProps) {
  const { a, b, c, d, inputLabels, inputValues, onCodeClick, readOnly } = props
  const v: DiskValues = calcDiskValues(a, b, c, d)
  const tap = !!onCodeClick && !readOnly
  const hit = (code: string) => { if (tap) onCodeClick!(code) }

  const abe = `${v.a}${v.b}${v.e}`, cdf = `${v.c}${v.d}${v.f}`, efg = `${v.e}${v.f}${v.g}`
  const aeh = `${v.a}${v.e}${v.h}`, bei = `${v.b}${v.e}${v.i}`, hij = `${v.h}${v.i}${v.j}`
  const cfk = `${v.c}${v.f}${v.k}`, dfl = `${v.d}${v.f}${v.l}`, klm = `${v.k}${v.l}${v.m}`
  const egn = `${v.e}${v.g}${v.n}`, fgo = `${v.f}${v.g}${v.o}`, onp = `${v.o}${v.n}${v.p}`

  return (
    <View className="dd">
      {/* HIJ top row */}
      <View className="dd-top">
        <Text className="dd-top-title">青年 / 工作和朋友</Text>
        <View className="dd-top-boxes">
          <V n={v.h} label="H" color="grn" onClick={() => hit(aeh)} />
          <V n={v.i} label="I" color="grn" onClick={() => hit(bei)} />
          <V n={v.j} label="J" color="grn" onClick={() => hit(hij)} />
        </View>
        <CL text={`${aeh}  ${bei}  ${hij}`} color="grn" />
      </View>

      {/* Main diagram */}
      <View className="dd-main">
        {/* Input rows */}
        <View className="dd-inputs">
          <View className="dd-ir">
            {inputLabels?.a && <Text className="dd-ir-label">{inputLabels.a}</Text>}
            <View className="dd-ir-cells">
              {inputValues?.a && <View className="dd-cell"><Text className="dd-cell-n">{inputValues.a}</Text></View>}
            </View>
            <View className="dd-arr" />
            <View className="dd-iv"><Text className="dd-iv-n">{v.a}</Text><Text className="dd-iv-l">A</Text></View>
          </View>
          <View className="dd-ir">
            {inputLabels?.b && <Text className="dd-ir-label">{inputLabels.b}</Text>}
            <View className="dd-ir-cells">
              {inputValues?.b && <View className="dd-cell"><Text className="dd-cell-n">{inputValues.b}</Text></View>}
            </View>
            <View className="dd-arr" />
            <View className="dd-iv"><Text className="dd-iv-n">{v.b}</Text><Text className="dd-iv-l">B</Text></View>
          </View>
          <View className="dd-gap" />
          <View className="dd-ir">
            {inputLabels?.c && <Text className="dd-ir-label">{inputLabels.c}</Text>}
            <View className="dd-ir-cells">
              {inputValues?.c && <View className="dd-cell"><Text className="dd-cell-n">{inputValues.c}</Text></View>}
            </View>
            <View className="dd-arr" />
            <View className="dd-iv"><Text className="dd-iv-n">{v.c}</Text><Text className="dd-iv-l">C</Text></View>
          </View>
          <View className="dd-ir">
            {inputLabels?.d && <Text className="dd-ir-label">{inputLabels.d}</Text>}
            <View className="dd-ir-cells">
              {inputValues?.d && <View className="dd-cell"><Text className="dd-cell-n">{inputValues.d}</Text></View>}
            </View>
            <View className="dd-arr" />
            <View className="dd-iv"><Text className="dd-iv-n">{v.d}</Text><Text className="dd-iv-l">D</Text></View>
          </View>
        </View>

        {/* Bracket area */}
        <View className="dd-bracket">
          {/* AB→E */}
          <View className="dd-ab-e">
            <View className="dd-ln dd-ln-ae" />
            <View className="dd-ln dd-ln-be" />
            <CL text={abe} color="brn" onClick={() => hit(abe)} />
          </View>
          <V n={v.e} label="E" color="brn" cls="dd-pos-e" onClick={() => hit(abe)} />

          {/* E→G */}
          <View className="dd-ln dd-ln-eg" />
          <CL text={efg} color="brn" cls="dd-cl-eg" onClick={() => hit(efg)} />
          <V n={v.g} label="G" color="brn" big cls="dd-pos-g" onClick={() => hit(efg)} />

          {/* G→O,N */}
          <View className="dd-ln dd-ln-go" />
          <CL text={egn} color="tan" cls="dd-cl-go" onClick={() => hit(egn)} />
          <View className="dd-ln dd-ln-gn" />
          <CL text={fgo} color="tan" cls="dd-cl-gn" onClick={() => hit(fgo)} />

          <V n={v.o} label="O" color="tan" cls="dd-pos-o" onClick={() => hit(fgo)} />
          <V n={v.n} label="N" color="tan" cls="dd-pos-n" onClick={() => hit(egn)} />

          {/* ON→P */}
          <View className="dd-on-p">
            <View className="dd-ln dd-ln-op" />
            <View className="dd-ln dd-ln-np" />
            <CL text={onp} color="tan" onClick={() => hit(onp)} />
          </View>
          <V n={v.p} label="P" color="tan" cls="dd-pos-p" onClick={() => hit(onp)} />

          {/* CD→F */}
          <View className="dd-cd-f">
            <View className="dd-ln dd-ln-cf" />
            <View className="dd-ln dd-ln-df" />
            <CL text={cdf} color="brn" onClick={() => hit(cdf)} />
          </View>
          <V n={v.f} label="F" color="brn" cls="dd-pos-f" onClick={() => hit(cdf)} />
        </View>
      </View>

      {/* KLM bottom row */}
      <View className="dd-bot">
        <CL text={`${cfk}  ${dfl}  ${klm}`} color="brn" />
        <View className="dd-bot-boxes">
          <V n={v.k} label="K" color="brn" onClick={() => hit(cfk)} />
          <V n={v.l} label="L" color="brn" onClick={() => hit(dfl)} />
          <V n={v.m} label="M" color="brn" onClick={() => hit(klm)} />
        </View>
        <Text className="dd-bot-title">晚年 / 家庭</Text>
      </View>

      {/* Legend */}
      <View className="dd-leg">
        <View className="dd-leg-i"><View className="dd-leg-d dd-leg-grn" /><Text className="dd-leg-t">青年</Text></View>
        <View className="dd-leg-i"><View className="dd-leg-d dd-leg-tan" /><Text className="dd-leg-t">中年</Text></View>
        <View className="dd-leg-i"><View className="dd-leg-d dd-leg-brn" /><Text className="dd-leg-t">晚年</Text></View>
      </View>
    </View>
  )
}
