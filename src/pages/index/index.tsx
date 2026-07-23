import { useState, useRef, useCallback, useEffect } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { saveRecord } from '@/utils/history'
import { isPrivacyAgreed, agreePrivacy } from '@/utils/privacy'
import {
  calculateLifeCode,
  calculatePhoneNumber,
  calculateName,
  getShiShen,
  getBloodNameByShiShen,
  getUnionCodeInterpretation,
  isSpecialUnionCode,
  root,
} from '@/utils/numerology'
import { CHAR_STROKES } from '@/utils/char-strokes'
import { combinedCodesFull, unionCode81 } from '@/utils/numerology-data'
import { EDU_KNOWLEDGE } from '@/utils/edu-knowledge'

type GridMode = 'grid' | 'birthday' | 'phone' | 'name' | 'education'
type InputType = 'birthday' | 'phone' | 'name' | 'education'

export default function Index() {
  // 生日输入
  const [year, setYear] = useState('')
  const [month, setMonth] = useState('')
  const [day, setDay] = useState('')
  const [gender, setGender] = useState('男')

  // 手机号输入
  const [phoneDigit, setPhoneDigit] = useState('')
  const [phoneGender, setPhoneGender] = useState('男')

  // 姓名输入
  const [nameInput, setNameInput] = useState('')
  const [nameGender, setNameGender] = useState('男')

  // 教育方案输入
  const [eduYear, setEduYear] = useState('')
  const [eduMonth, setEduMonth] = useState('')
  const [eduDay, setEduDay] = useState('')
  const [eduGender, setEduGender] = useState('男')

  // 计算结果
  const [result, setResult] = useState<any>(null)
  const [inputType, setInputType] = useState<InputType>('birthday')
  const [showResult, setShowResult] = useState(false)

  // 宫格导航
  const [gridMode, setGridMode] = useState<GridMode>('grid')

  // 功能介绍弹窗
  const [showIntroModal, setShowIntroModal] = useState(false)
  // 退出确认弹窗
  const [showExitConfirm, setShowExitConfirm] = useState(false)
  // 隐私协议弹窗
  const [showPrivacyModal, setShowPrivacyModal] = useState(false)

  // 回到顶部
  const scrollRef = useRef<any>(null)
  const [showScrollTop, setShowScrollTop] = useState(false)

  // 进度条
  const [progress, setProgress] = useState(0)
  const [isCalculating, setIsCalculating] = useState(false)
  const progressTimerRef = useRef<any>(null)

  // 加载历史
  // 每次打开小程序检查隐私协议
  useDidShow(() => {
    if (!isPrivacyAgreed()) {
      setShowPrivacyModal(true)
    } else {
      setShowPrivacyModal(false)
      setShowIntroModal(true)
    }
  })

  // 微信小程序端：使用 enableAlertBeforeUnload 拦截退出
  useEffect(() => {
    const env = Taro.getEnv()
    const isMiniApp = env === Taro.ENV_TYPE.WEAPP || env === Taro.ENV_TYPE.TT
    // 仅在小程序环境下调用，H5端这些API不可用会报错
    if (!isMiniApp) return
    if (gridMode === 'grid' && !showResult && !showIntroModal) {
      try {
        Taro.enableAlertBeforeUnload?.({
          message: '确定要退出小程序吗？',
        })
      } catch (_e) { /* 静默失败 */ }
    } else {
      try {
        Taro.disableAlertBeforeUnload?.()
      } catch (_e) { /* 静默失败 */ }
    }
    return () => {
      try { Taro.disableAlertBeforeUnload?.() } catch (_e) { /* 静默失败 */ }
    }
  }, [gridMode, showResult, showIntroModal])

  // 进度条动画
  const startProgress = useCallback(() => {
    setProgress(0)
    setIsCalculating(true)
    let p = 0
    progressTimerRef.current = setInterval(() => {
      p += Math.random() * 15
      if (p >= 95) { clearInterval(progressTimerRef.current); p = 95 }
      setProgress(Math.min(p, 95))
    }, 200)
  }, [])

  const finishProgress = useCallback(() => {
    if (progressTimerRef.current) clearInterval(progressTimerRef.current)
    setProgress(100)
    setTimeout(() => { setIsCalculating(false); setProgress(0) }, 300)
  }, [])

  // 保存历史（仅本地存储）
  const saveHistory = useCallback((type: string, input: string, result: any) => {
    const summaryParts: string[] = []
    if (result?.codes) {
      summaryParts.push(`联合码: ${result.codes.slice(0, 3).join('/')}`)
    }
    if (result?.lifeCode) {
      summaryParts.push(`主性格: ${result.lifeCode}`)
    }
    if (result?.masterNum) {
      summaryParts.push(`主性格: ${result.masterNum}`)
    }
    saveRecord({
      feature_type: type as 'birthday' | 'phone' | 'name' | 'education',
      input_data: input,
      result_summary: summaryParts.join(' | ') || '已解读',
      result: result,
    })
  }, [])

  // 滚动处理
  const handleScroll = useCallback((e: any) => {
    setShowScrollTop(e.detail.scrollTop > 300)
  }, [])

  const scrollToTop = useCallback(() => {
    scrollRef.current?.scrollTo?.({ top: 0, behavior: 'smooth' })
  }, [])

  // 生日解读
  const handleCalculate = useCallback(() => {
    const y = parseInt(year), m = parseInt(month), d = parseInt(day)
    if (!y || y < 1 || y > 9999) { Taro.showToast({ title: '请输入有效年份', icon: 'none' }); return }
    if (!m || m < 1 || m > 12) { Taro.showToast({ title: '请输入有效月份', icon: 'none' }); return }
    if (!d || d < 1 || d > 31) { Taro.showToast({ title: '请输入有效日期', icon: 'none' }); return }

    startProgress()
    setTimeout(() => {
      const r = calculateLifeCode(y, m, d, gender)
      setResult(r)
      setInputType('birthday')
      setShowResult(true)
      finishProgress()
      saveHistory('birthday', `${y}年${m}月${d}日`, r)
    }, 800)
  }, [year, month, day, gender, startProgress, finishProgress, saveHistory])

  // 手机号解读
  const handlePhoneCalculate = useCallback(() => {
    if (phoneDigit.length !== 4 || !/^\d{4}$/.test(phoneDigit)) {
      Taro.showToast({ title: '请输入4位数字', icon: 'none' }); return
    }
    startProgress()
    setTimeout(() => {
      const r = calculatePhoneNumber(phoneDigit, phoneGender)
      setResult(r)
      setInputType('phone')
      setShowResult(true)
      finishProgress()
      saveHistory('phone', phoneDigit, r)
    }, 800)
  }, [phoneDigit, phoneGender, startProgress, finishProgress, saveHistory])

  // 姓名解读
  const handleNameCalculate = useCallback(() => {
    const trimmed = nameInput.trim()
    if (trimmed.length < 1) { Taro.showToast({ title: '请输入姓名', icon: 'none' }); return }
    const lastTwo = trimmed.slice(-2)
    for (const ch of lastTwo) {
      if (!CHAR_STROKES[ch]) { Taro.showToast({ title: `暂不支持"${ch}"字解读`, icon: 'none' }); return }
    }
    startProgress()
    setTimeout(() => {
      const r = calculateName(trimmed, nameGender)
      if (!r) { Taro.showToast({ title: '计算失败，请检查输入', icon: 'none' }); setIsCalculating(false); return }
      setResult(r)
      setInputType('name')
      setShowResult(true)
      finishProgress()
      saveHistory('name', trimmed, r)
    }, 800)
  }, [nameInput, nameGender, startProgress, finishProgress, saveHistory])

  // 教育方案解读
  const handleEduCalculate = useCallback(() => {
    const y = parseInt(eduYear), m = parseInt(eduMonth), d = parseInt(eduDay)
    if (!y || y < 1 || y > 9999) { Taro.showToast({ title: '请输入有效年份', icon: 'none' }); return }
    if (!m || m < 1 || m > 12) { Taro.showToast({ title: '请输入有效月份', icon: 'none' }); return }
    if (!d || d < 1 || d > 31) { Taro.showToast({ title: '请输入有效日期', icon: 'none' }); return }

    startProgress()
    setTimeout(() => {
      const r = calculateLifeCode(y, m, d, eduGender)
      setResult(r)
      setInputType('education')
      setShowResult(true)
      finishProgress()
      saveHistory('education', `${y}年${m}月${d}日`, r)
    }, 800)
  }, [eduYear, eduMonth, eduDay, eduGender, startProgress, finishProgress, saveHistory])

  // 返回输入
  const goBack = useCallback(() => {
    setShowResult(false)
    setResult(null)
    setGridMode('grid')
  }, [])

  // 血亲称谓辅助
  const getBloodLabel = (shiShen: string, g: string): string => {
    const names = getBloodNameByShiShen(shiShen, g)
    return names.length > 0 ? names.join('/') : shiShen
  }

  // 计算A/B/C/D基础联合码（生日模式）
  const getBaseCodes = (r: any): string[] => {
    const { A, B, C, D, G } = r
    const makeCode = (digit: number) => {
      const d = digit
      const g = G
      const third = root(d + g)
      return `${d}${g}${third}`
    }
    return [makeCode(A), makeCode(B), makeCode(C), makeCode(D)]
  }

  // 宫格导航
  function renderGrid() {
    const items = [
      { mode: 'birthday' as GridMode, icon: '🎂', label: '生日解读', desc: '年月日数字密码' },
      { mode: 'phone' as GridMode, icon: '📱', label: '手机号解读', desc: '后四位数字密码' },
      { mode: 'name' as GridMode, icon: '✍️', label: '姓名解读', desc: '部首笔画密码' },
      { mode: 'education' as GridMode, icon: '🎓', label: '孩子教育方案', desc: 'EFG联合码教育规划' },
    ]
    return (
      <View>
        <View className="flex items-center justify-center mb-8 pt-8">
          <Text className="block text-2xl font-bold text-[#f0d68a] tracking-wider">数字性格密码</Text>
          <Text className="block text-sm text-[#a09cb0] mt-2">选择解读方式</Text>
        </View>
        <View className="flex flex-wrap gap-4 justify-center">
          {items.map((item) => (
            <View
              key={item.mode}
              className="w-[calc(50%-8px)] bg-[#1a1530] rounded-2xl p-6 flex flex-col items-center justify-center border border-[#2a2545] active:opacity-80"
              onClick={() => setGridMode(item.mode)}
            >
              <Text className="block text-4xl mb-3">{item.icon}</Text>
              <Text className="block text-base font-semibold text-[#f0d68a]">{item.label}</Text>
              <Text className="block text-xs text-[#a09cb0] mt-1">{item.desc}</Text>
            </View>
          ))}
        </View>

        {/* 历史记录入口 */}
        <View className="mt-8">
          <View
            className="flex items-center justify-center py-3 bg-[#1a1530] rounded-xl border border-[#2a2545] active:opacity-80"
            onClick={() => Taro.navigateTo({ url: '/pages/history/index' })}
          >
            <Text className="block text-sm text-[#a09cb0]">📋 历史记录</Text>
          </View>
        </View>
      </View>
    )
  }

  // 返回按钮
  function renderBackButton() {
    return (
      <View className="flex items-center mb-4 pt-2">
        <View className="flex items-center active:opacity-80" onClick={goBack}>
          <Text className="block text-[#f0d68a] text-sm">← 返回</Text>
        </View>
      </View>
    )
  }

  // 进度条
  function renderProgress() {
    if (!isCalculating) return null
    return (
      <View className="mb-4">
        <View className="w-full bg-[#2a2545] rounded-full h-2">
          <View
            className="bg-[#f0d68a] h-2 rounded-full transition-all"
            style={{ width: `${progress}%` }}
          />
        </View>
      </View>
    )
  }

  // 生日输入区
  function renderBirthdayInput() {
    return (
      <View>
        {renderBackButton()}
        <View className="flex items-center justify-center mb-6">
          <Text className="block text-xl font-bold text-[#f0d68a]">🎂 生日解读</Text>
        </View>
        <Card className="bg-[#1a1530] border-[#2a2545] mb-4">
          <CardContent className="p-5">
            <View className="mb-4">
              <Text className="block text-sm text-[#a09cb0] mb-2">出生年份</Text>
              <View className="bg-[#0f0b1a] rounded-xl px-4 py-3">
                <Input
                  className="w-full bg-transparent text-white text-center text-lg"
                  type="number"
                  placeholder=""
                  value={year}
                  onInput={(e) => setYear(e.detail.value)}
                  maxlength={4}
                />
              </View>
            </View>
            <View className="flex gap-3 mb-4">
              <View className="flex-1">
                <Text className="block text-sm text-[#a09cb0] mb-2">出生月份</Text>
                <View className="bg-[#0f0b1a] rounded-xl px-4 py-3">
                  <Input
                    className="w-full bg-transparent text-white text-center text-lg"
                    type="number"
                    placeholder=""
                    value={month}
                    onInput={(e) => setMonth(e.detail.value)}
                    maxlength={2}
                  />
                </View>
              </View>
              <View className="flex-1">
                <Text className="block text-sm text-[#a09cb0] mb-2">出生日期</Text>
                <View className="bg-[#0f0b1a] rounded-xl px-4 py-3">
                  <Input
                    className="w-full bg-transparent text-white text-center text-lg"
                    type="number"
                    placeholder=""
                    value={day}
                    onInput={(e) => setDay(e.detail.value)}
                    maxlength={2}
                  />
                </View>
              </View>
            </View>
            <View className="mb-5">
              <Text className="block text-sm text-[#a09cb0] mb-2">性别</Text>
              <View className="flex gap-3">
                {['男', '女'].map((g) => (
                  <View
                    key={g}
                    className={`flex-1 py-3 rounded-xl text-center text-sm font-medium transition-colors ${gender === g ? 'bg-[#f0d68a] text-[#1a1530]' : 'bg-[#0f0b1a] text-[#a09cb0]'}`}
                    onClick={() => setGender(g)}
                  >
                    <Text className="block">{g}</Text>
                  </View>
                ))}
              </View>
            </View>
            {renderProgress()}
            <Button
              className="w-full bg-[#f0d68a] text-[#1a1530] font-bold py-3 rounded-xl"
              onClick={handleCalculate}
              disabled={isCalculating}
            >
              <Text className="block font-bold">开始解读</Text>
            </Button>
          </CardContent>
        </Card>
      </View>
    )
  }

  // 手机号输入区
  function renderPhoneInput() {
    return (
      <View>
        {renderBackButton()}
        <View className="flex items-center justify-center mb-6">
          <Text className="block text-xl font-bold text-[#f0d68a]">📱 手机号后四位解读</Text>
        </View>
        <Card className="bg-[#1a1530] border-[#2a2545] mb-4">
          <CardContent className="p-5">
            <View className="mb-4">
              <Text className="block text-sm text-[#a09cb0] mb-2">手机后四位</Text>
              <View className="bg-[#0f0b1a] rounded-xl px-4 py-3">
                <Input
                  className="w-full bg-transparent text-white text-center text-lg tracking-widest"
                  type="number"
                  placeholder=""
                  value={phoneDigit}
                  onInput={(e) => setPhoneDigit(e.detail.value)}
                  maxlength={4}
                />
              </View>
            </View>
            <View className="mb-5">
              <Text className="block text-sm text-[#a09cb0] mb-2">性别</Text>
              <View className="flex gap-3">
                {['男', '女'].map((g) => (
                  <View
                    key={g}
                    className={`flex-1 py-3 rounded-xl text-center text-sm font-medium transition-colors ${phoneGender === g ? 'bg-[#f0d68a] text-[#1a1530]' : 'bg-[#0f0b1a] text-[#a09cb0]'}`}
                    onClick={() => setPhoneGender(g)}
                  >
                    <Text className="block">{g}</Text>
                  </View>
                ))}
              </View>
            </View>
            {renderProgress()}
            <Button
              className="w-full bg-[#f0d68a] text-[#1a1530] font-bold py-3 rounded-xl"
              onClick={handlePhoneCalculate}
              disabled={isCalculating}
            >
              <Text className="block font-bold">开始解读</Text>
            </Button>
          </CardContent>
        </Card>
      </View>
    )
  }

  // 姓名输入区
  function renderNameInput() {
    return (
      <View>
        {renderBackButton()}
        <View className="flex items-center justify-center mb-6">
          <Text className="block text-xl font-bold text-[#f0d68a]">✍️ 姓名解读</Text>
        </View>
        <Card className="bg-[#1a1530] border-[#2a2545] mb-4">
          <CardContent className="p-5">
            <View className="mb-4">
              <Text className="block text-sm text-[#a09cb0] mb-2">中文姓名</Text>
              <View className="bg-[#0f0b1a] rounded-xl px-4 py-3">
                <Input
                  className="w-full bg-transparent text-white text-center text-lg"
                  placeholder=""
                  value={nameInput}
                  onInput={(e) => setNameInput(e.detail.value)}
                />
              </View>
            </View>
            <View className="mb-5">
              <Text className="block text-sm text-[#a09cb0] mb-2">性别</Text>
              <View className="flex gap-3">
                {['男', '女'].map((g) => (
                  <View
                    key={g}
                    className={`flex-1 py-3 rounded-xl text-center text-sm font-medium transition-colors ${nameGender === g ? 'bg-[#f0d68a] text-[#1a1530]' : 'bg-[#0f0b1a] text-[#a09cb0]'}`}
                    onClick={() => setNameGender(g)}
                  >
                    <Text className="block">{g}</Text>
                  </View>
                ))}
              </View>
            </View>
            {renderProgress()}
            <Button
              className="w-full bg-[#f0d68a] text-[#1a1530] font-bold py-3 rounded-xl"
              onClick={handleNameCalculate}
              disabled={isCalculating}
            >
              <Text className="block font-bold">开始解读</Text>
            </Button>
          </CardContent>
        </Card>
      </View>
    )
  }

  // 教育方案输入区
  function renderEducationInput() {
    return (
      <View>
        {renderBackButton()}
        <View className="flex items-center justify-center mb-6">
          <Text className="block text-xl font-bold text-[#f0d68a]">🎓 孩子教育方案</Text>
        </View>
        <Card className="bg-[#1a1530] border-[#2a2545] mb-4">
          <CardContent className="p-5">
            <View className="mb-4">
              <Text className="block text-sm text-[#a09cb0] mb-2">孩子出生年份</Text>
              <View className="bg-[#0f0b1a] rounded-xl px-4 py-3">
                <Input
                  className="w-full bg-transparent text-white text-center text-lg"
                  type="number"
                  placeholder=""
                  value={eduYear}
                  onInput={(e) => setEduYear(e.detail.value)}
                  maxlength={4}
                />
              </View>
            </View>
            <View className="flex gap-3 mb-4">
              <View className="flex-1">
                <Text className="block text-sm text-[#a09cb0] mb-2">出生月份</Text>
                <View className="bg-[#0f0b1a] rounded-xl px-4 py-3">
                  <Input
                    className="w-full bg-transparent text-white text-center text-lg"
                    type="number"
                    placeholder=""
                    value={eduMonth}
                    onInput={(e) => setEduMonth(e.detail.value)}
                    maxlength={2}
                  />
                </View>
              </View>
              <View className="flex-1">
                <Text className="block text-sm text-[#a09cb0] mb-2">出生日期</Text>
                <View className="bg-[#0f0b1a] rounded-xl px-4 py-3">
                  <Input
                    className="w-full bg-transparent text-white text-center text-lg"
                    type="number"
                    placeholder=""
                    value={eduDay}
                    onInput={(e) => setEduDay(e.detail.value)}
                    maxlength={2}
                  />
                </View>
              </View>
            </View>
            <View className="mb-5">
              <Text className="block text-sm text-[#a09cb0] mb-2">性别（仅展示，不影响计算）</Text>
              <View className="flex gap-3">
                {['男', '女'].map((g) => (
                  <View
                    key={g}
                    className={`flex-1 py-3 rounded-xl text-center text-sm font-medium transition-colors ${eduGender === g ? 'bg-[#f0d68a] text-[#1a1530]' : 'bg-[#0f0b1a] text-[#a09cb0]'}`}
                    onClick={() => setEduGender(g)}
                  >
                    <Text className="block">{g}</Text>
                  </View>
                ))}
              </View>
            </View>
            {renderProgress()}
            <Button
              className="w-full bg-[#f0d68a] text-[#1a1530] font-bold py-3 rounded-xl"
              onClick={handleEduCalculate}
              disabled={isCalculating}
            >
              <Text className="block font-bold">生成解读</Text>
            </Button>
          </CardContent>
        </Card>
      </View>
    )
  }

  // 教育方案结果
  function renderEducationResult() {
    if (!result) return null
    const { E, F, G } = result
    const efgCode = `${E}${F}${G}`
    const basicInterpretation = combinedCodesFull[efgCode] || unionCode81[efgCode] || '暂无解读'
    const eduInterpretation = EDU_KNOWLEDGE[efgCode] || '暂无教育方案解读'

    return (
      <View>
        {renderBackButton()}
        <View className="flex items-center justify-center mb-6">
          <Text className="block text-xl font-bold text-[#f0d68a]">🎓 孩子教育方案</Text>
        </View>

        {/* EFG联合码概览 */}
        <Card className="bg-[#1a1530] border-[#2a2545] mb-4">
          <CardContent className="p-5">
            <Text className="block text-sm text-[#a09cb0] mb-3">主性格联合码 EFG</Text>
            <View className="flex items-center justify-center gap-4">
              <View className="flex items-center gap-2">
                <Text className="block text-3xl font-bold text-[#f0d68a]">{E}</Text>
                <Text className="block text-3xl font-bold text-[#a09cb0]">{F}</Text>
                <Text className="block text-3xl font-bold text-[#f0d68a]">{G}</Text>
              </View>
              <Badge className="bg-[#2a2545] text-[#a09cb0] text-xs ml-2">
                <Text className="text-xs">81组</Text>
              </Badge>
            </View>
            <Text className="block text-xs text-[#a09cb0] mt-3 text-center">
              E=root(A+B)={E}, F=root(C+D)={F}, G=root(E+F)={G}
            </Text>
          </CardContent>
        </Card>

        {/* 基本特征 */}
        <Card className="bg-[#1a1530] border-[#2a2545] mb-4">
          <CardContent className="p-5">
            <Text className="block text-lg font-bold text-[#f0d68a] mb-3">基本特征</Text>
            <Text className="block text-sm text-[#c0bcd0] leading-relaxed">{basicInterpretation}</Text>
          </CardContent>
        </Card>

        {/* 教育规划解读 */}
        <Card className="bg-[#1a1530] border-[#2a2545] mb-4">
          <CardContent className="p-5">
            <Text className="block text-lg font-bold text-[#f0d68a] mb-3">教育规划解读</Text>
            <Text className="block text-sm text-[#c0bcd0] leading-relaxed">{eduInterpretation}</Text>
          </CardContent>
        </Card>
      </View>
    )
  }

  // 完整结果页（生日/手机号/姓名共用）
  function renderResult() {
    if (!result) return null
    if (inputType === 'education') return renderEducationResult()

    const { A, B, C, D, E, F, G, H, I, J, K, L, M, N, O, P, missingNumbers, codes, baseCodes } = result
    const dayMaster = G
    const isBirthday = inputType === 'birthday'

    // 获取五行和阴阳
    const getElement = (n: number) => {
      const map: Record<number, string> = { 1: '木', 2: '火', 3: '木', 4: '火', 5: '土', 6: '金', 7: '金', 8: '水', 9: '水' }
      return map[n] || '土'
    }
    const getYinYang = (n: number) => n % 2 === 0 ? '阴' : '阳'
    const fiveElements = getElement(G)
    const yinYang = getYinYang(G)

    // 命盘概览
    const overviewItems = [
      { label: '生日', value: isBirthday ? `${year}年${month}月${day}日` : inputType === 'phone' ? `手机后四位 ${phoneDigit}` : `姓名 ${nameInput}` },
      { label: '主性格', value: `${G} (${yinYang}${fiveElements})` },
      { label: '七魄', value: `${A} ${B} ${C} ${D} ${E} ${F} ${G}` },
      { label: '缺数', value: missingNumbers.length > 0 ? missingNumbers.join(', ') : '无缺数' },
    ]

    // 获取联合码解读（12组）
    const positionLabels = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11']

    return (
      <View>
        {renderBackButton()}

        {/* 命盘概览 */}
        <Card className="bg-[#1a1530] border-[#2a2545] mb-4">
          <CardContent className="p-5">
            <Text className="block text-lg font-bold text-[#f0d68a] mb-4">命盘概览</Text>
            <View className="flex flex-wrap gap-2 mb-4">
              {overviewItems.map((item) => (
                <Badge key={item.label} className="bg-[#2a2545] text-[#c0bcd0] text-xs py-1 px-3">
                  <Text className="text-xs">{item.label}: {item.value}</Text>
                </Badge>
              ))}
            </View>
          </CardContent>
        </Card>

        {/* 12组联合码 */}
        <Card className="bg-[#1a1530] border-[#2a2545] mb-4">
          <CardContent className="p-5">
            <Text className="block text-lg font-bold text-[#f0d68a] mb-4">12组联合码</Text>
            {codes.map((code: string, idx: number) => {
              const isSpecial = isBirthday && isSpecialUnionCode(code)
              const kbLabel = isBirthday ? (isSpecial ? '19组' : '81组') : '81组'
              const interpretation = getUnionCodeInterpretation(code, positionLabels[idx])
              const digit3 = parseInt(code[2])
              const shiShen = getShiShen(dayMaster, digit3)
              const bloodLabel = getBloodLabel(shiShen, gender)
              return (
                <View key={idx} className="mb-4 pb-4 border-b border-[#2a2545] last:border-b-0 last:mb-0 last:pb-0">
                  <View className="flex items-center gap-2 mb-2 flex-wrap">
                    <Text className="block text-base font-bold text-[#f0d68a]">{code}</Text>
                    <Badge className="bg-[#2a2545] text-[#a09cb0] text-xs">
                      <Text className="text-xs">{kbLabel}</Text>
                    </Badge>
                    <Badge className="bg-[#3a2555] text-[#d0b8ff] text-xs">
                      <Text className="text-xs">{shiShen}</Text>
                    </Badge>
                    {bloodLabel && (
                      <Badge className="bg-[#1a3535] text-[#80d0c0] text-xs">
                        <Text className="text-xs">→ {bloodLabel}</Text>
                      </Badge>
                    )}
                  </View>
                  <Text className="block text-sm text-[#c0bcd0] leading-relaxed">{interpretation}</Text>
                </View>
              )
            })}
          </CardContent>
        </Card>

        {/* 基础数字位血亲定位 */}
        <Card className="bg-[#1a1530] border-[#2a2545] mb-4">
          <CardContent className="p-5">
            <Text className="block text-lg font-bold text-[#f0d68a] mb-4">基础数字位血亲定位</Text>
            {(() => {
              const baseCodeList = baseCodes || getBaseCodes(result)
              const posLabels = ['A', 'B', 'C', 'D']
              const digits = [A, B, C, D]
              return posLabels.map((pos, idx) => {
                const digit = digits[idx]
                const code = baseCodeList[idx]
                const isSpecial = isBirthday && isSpecialUnionCode(code)
                const kbLabel = isBirthday ? (isSpecial ? '19组' : '81组') : '81组'
                const interpretation = getUnionCodeInterpretation(code, pos)
                const shiShen = getShiShen(dayMaster, digit)
                const bloodLabel = getBloodLabel(shiShen, gender)
                return (
                  <View key={pos} className="mb-4 pb-4 border-b border-[#2a2545] last:border-b-0 last:mb-0 last:pb-0">
                    <View className="flex items-center gap-2 mb-2 flex-wrap">
                      <Text className="block text-base font-bold text-[#f0d68a]">{pos}位: {code}</Text>
                      <Badge className="bg-[#2a2545] text-[#a09cb0] text-xs">
                        <Text className="text-xs">{kbLabel}</Text>
                      </Badge>
                      <Badge className="bg-[#3a2555] text-[#d0b8ff] text-xs">
                        <Text className="text-xs">{shiShen}</Text>
                      </Badge>
                      {bloodLabel && (
                        <Badge className="bg-[#1a3535] text-[#80d0c0] text-xs">
                          <Text className="text-xs">→ {bloodLabel}</Text>
                        </Badge>
                      )}
                    </View>
                    <Text className="block text-sm text-[#c0bcd0] leading-relaxed">{interpretation}</Text>
                  </View>
                )
              })
            })()}
          </CardContent>
        </Card>

        {/* 十神关系分析（15个位置） */}
        <Card className="bg-[#1a1530] border-[#2a2545] mb-4">
          <CardContent className="p-5">
            <Text className="block text-lg font-bold text-[#f0d68a] mb-4">十神关系分析</Text>
            {(() => {
              const positions: [string, number][] = [
                ['A', A], ['B', B], ['C', C], ['D', D],
                ['E', E], ['F', F], ['H', H], ['I', I], ['J', J],
                ['K', K], ['L', L], ['M', M], ['N', N], ['O', O], ['P', P],
              ]
              const shiShenKeywords: Record<string, string> = {
                '正印': '慈爱、庇护、教育、依赖、仁慈、保守',
                '偏印': '偏门、孤僻、灵感、多变、继母、非传统',
                '比肩': '独立、竞争、合作、自我、刚健、同辈',
                '劫财': '争夺、破耗、义气、冲动、阳刃、竞争',
                '食神': '福寿、温和、艺术、享受、口福、才华',
                '伤官': '才华横溢、傲物任性、创新反叛、口舌是非、锋芒毕露',
                '正财': '勤俭、稳重、诚信、守财、正业、妻子',
                '偏财': '众人之财、横财、慷慨、风流、投机、流动性强',
                '正官': '尊贵、地位、官阶、名望、礼教、法律、纪律、秩序',
                '七杀': '威权、暴戾、勇猛、激进、破坏、竞争对手',
              }
              return positions.map(([pos, num]) => {
                const shiShen = getShiShen(dayMaster, num)
                const bloodLabel = getBloodLabel(shiShen, gender)
                const keywords = shiShenKeywords[shiShen] || ''
                return (
                  <View key={pos} className="mb-3 pb-3 border-b border-[#2a2545] last:border-b-0 last:mb-0 last:pb-0">
                    <View className="flex items-center gap-2 mb-1 flex-wrap">
                      <Text className="block text-sm font-bold text-[#f0d68a]">位置{pos}={num}</Text>
                      <Text className="block text-sm text-[#d0b8ff]">→ {shiShen}</Text>
                      {bloodLabel && <Text className="block text-sm text-[#80d0c0]">→ {bloodLabel}</Text>}
                    </View>
                    <Text className="block text-xs text-[#a09cb0]">{keywords}</Text>
                  </View>
                )
              })
            })()}
          </CardContent>
        </Card>

        {/* 血亲链推演 */}
        <Card className="bg-[#1a1530] border-[#2a2545] mb-4">
          <CardContent className="p-5">
            <Text className="block text-lg font-bold text-[#f0d68a] mb-4">血亲链推演</Text>
            {(() => {
              // 父系链：爸爸=偏财, 爷爷=爸爸的偏财, 奶奶=爸爸的正印, 叔叔=爸爸的比肩, 姑姑=爸爸的劫财
              // 母系链：妈妈=正印, 外婆=妈妈的正印, 外公=妈妈的偏财, 舅舅=妈妈的劫财, 姨妈=妈妈的比肩
              const fatherNum = (() => {
                for (let i = 1; i <= 9; i++) { if (getShiShen(dayMaster, i) === '偏财') return i }
                return null
              })()
              const motherNum = (() => {
                for (let i = 1; i <= 9; i++) { if (getShiShen(dayMaster, i) === '正印') return i }
                return null
              })()

              const getShiShenFrom = (dm: number, target: number) => getShiShen(dm, target)

              const fatherChain: { relative: string; number: number; shiShen: string }[] = []
              if (fatherNum !== null) {
                fatherChain.push({ relative: '爸爸', number: fatherNum, shiShen: getShiShen(dayMaster, fatherNum) })
                // 爷爷 = 爸爸的偏财
                for (let i = 1; i <= 9; i++) {
                  if (getShiShenFrom(fatherNum, i) === '偏财') {
                    fatherChain.push({ relative: '爷爷', number: i, shiShen: getShiShen(dayMaster, i) })
                    break
                  }
                }
                // 奶奶 = 爸爸的正印
                for (let i = 1; i <= 9; i++) {
                  if (getShiShenFrom(fatherNum, i) === '正印') {
                    fatherChain.push({ relative: '奶奶', number: i, shiShen: getShiShen(dayMaster, i) })
                    break
                  }
                }
                // 叔叔 = 爸爸的比肩
                for (let i = 1; i <= 9; i++) {
                  if (i !== fatherNum && getShiShenFrom(fatherNum, i) === '比肩') {
                    fatherChain.push({ relative: '叔叔/伯伯', number: i, shiShen: getShiShen(dayMaster, i) })
                    break
                  }
                }
                // 姑姑 = 爸爸的劫财
                for (let i = 1; i <= 9; i++) {
                  if (i !== fatherNum && getShiShenFrom(fatherNum, i) === '劫财') {
                    fatherChain.push({ relative: '姑姑', number: i, shiShen: getShiShen(dayMaster, i) })
                    break
                  }
                }
              }

              const motherChain: { relative: string; number: number; shiShen: string }[] = []
              if (motherNum !== null) {
                motherChain.push({ relative: '妈妈', number: motherNum, shiShen: getShiShen(dayMaster, motherNum) })
                // 外婆 = 妈妈的正印
                for (let i = 1; i <= 9; i++) {
                  if (getShiShenFrom(motherNum, i) === '正印') {
                    motherChain.push({ relative: '外婆', number: i, shiShen: getShiShen(dayMaster, i) })
                    break
                  }
                }
                // 外公 = 妈妈的偏财
                for (let i = 1; i <= 9; i++) {
                  if (getShiShenFrom(motherNum, i) === '偏财') {
                    motherChain.push({ relative: '外公', number: i, shiShen: getShiShen(dayMaster, i) })
                    break
                  }
                }
                // 舅舅 = 妈妈的劫财
                for (let i = 1; i <= 9; i++) {
                  if (i !== motherNum && getShiShenFrom(motherNum, i) === '劫财') {
                    motherChain.push({ relative: '舅舅', number: i, shiShen: getShiShen(dayMaster, i) })
                    break
                  }
                }
                // 姨妈 = 妈妈的比肩
                for (let i = 1; i <= 9; i++) {
                  if (i !== motherNum && getShiShenFrom(motherNum, i) === '比肩') {
                    motherChain.push({ relative: '姨妈', number: i, shiShen: getShiShen(dayMaster, i) })
                    break
                  }
                }
              }

              return (
                <View>
                  <View className="mb-4">
                    <Text className="block text-sm font-semibold text-[#d0b8ff] mb-2">父系链</Text>
                    <View className="flex flex-wrap gap-2">
                      {fatherChain.map((item, idx) => (
                        <Badge key={idx} className="bg-[#2a2545] text-[#c0bcd0] text-xs py-1 px-2">
                          <Text className="text-xs">{item.relative}: {item.number}({item.shiShen})</Text>
                        </Badge>
                      ))}
                      {fatherChain.length === 0 && <Text className="block text-xs text-[#a09cb0]">无法推算</Text>}
                    </View>
                  </View>
                  <View>
                    <Text className="block text-sm font-semibold text-[#d0b8ff] mb-2">母系链</Text>
                    <View className="flex flex-wrap gap-2">
                      {motherChain.map((item, idx) => (
                        <Badge key={idx} className="bg-[#2a2545] text-[#c0bcd0] text-xs py-1 px-2">
                          <Text className="text-xs">{item.relative}: {item.number}({item.shiShen})</Text>
                        </Badge>
                      ))}
                      {motherChain.length === 0 && <Text className="block text-xs text-[#a09cb0]">无法推算</Text>}
                    </View>
                  </View>
                </View>
              )
            })()}
          </CardContent>
        </Card>
      </View>
    )
  }

  // 渲染输入区
  function renderInput() {
    if (gridMode === 'grid') return renderGrid()
    if (gridMode === 'birthday') return renderBirthdayInput()
    if (gridMode === 'phone') return renderPhoneInput()
    if (gridMode === 'name') return renderNameInput()
    if (gridMode === 'education') return renderEducationInput()
    return renderGrid()
  }

  return (
    <View className="h-full relative">
      <ScrollView
        className="h-full"
        ref={scrollRef}
        onScroll={handleScroll}
        scrollY
      >
        <View className="min-h-screen bg-[#0f0b1a] p-4">
          {showResult ? renderResult() : renderInput()}

          {/* 回到顶部按钮 */}
          {showScrollTop && showResult && (
            <View
              className="fixed bottom-20 right-4 w-12 h-12 rounded-full bg-[#f0d68a] flex items-center justify-center shadow-lg z-50"
              onClick={scrollToTop}
            >
              <Text className="block text-[#1a1530] font-bold text-lg">↑</Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* 隐私协议弹窗 */}
      {showPrivacyModal && (
        <View
          className="fixed inset-0 flex items-center justify-center z-[1000]"
          style={{ backgroundColor: 'rgba(0,0,0,0.75)' }}
        >
          <View className="bg-white rounded-2xl mx-6 w-full max-w-sm overflow-hidden">
            {/* 弹窗头部 */}
            <View className="bg-gradient-to-r from-[#7c3aed] to-[#a855f7] px-6 py-4">
              <Text className="block text-white text-xl font-bold text-center">
                服务协议与隐私保护
              </Text>
              <Text className="block text-white/80 text-xs text-center mt-1">
                请您在使用服务前仔细阅读以下协议
              </Text>
            </View>

            {/* 弹窗内容 */}
            <View className="px-6 py-5">
              <Text className="block text-gray-600 text-sm leading-relaxed mb-4">
                欢迎使用「数字性格密码解读」小程序。为保护您的个人信息安全，我们制定了以下协议，请您仔细阅读并确认同意：
              </Text>

              <View className="space-y-3 mb-4">
                <View
                  className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3"
                  onClick={() => Taro.navigateTo({ url: '/pages/terms/index' })}
                >
                  <Text className="block text-sm text-gray-700">《服务条款》</Text>
                  <Text className="block text-xs text-purple-500">查看全文 &gt;</Text>
                </View>

                <View
                  className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3"
                  onClick={() => Taro.navigateTo({ url: '/pages/privacy/index' })}
                >
                  <Text className="block text-sm text-gray-700">《隐私协议》</Text>
                  <Text className="block text-xs text-purple-500">查看全文 &gt;</Text>
                </View>
              </View>

              <Text className="block text-xs text-gray-400 leading-relaxed mb-4">
                点击「同意」即表示您已阅读并同意上述协议的全部内容。如不同意，将无法使用本小程序。
              </Text>
            </View>

            {/* 操作按钮 */}
            <View className="px-6 pb-6 pt-1 flex gap-3">
              <Button
                variant="outline"
                className="flex-1 border-gray-300 text-gray-600 py-3 rounded-xl text-sm"
                onClick={() => {
                  setShowPrivacyModal(false)
                  const env = Taro.getEnv()
                  const isMiniApp = env === Taro.ENV_TYPE.WEAPP || env === Taro.ENV_TYPE.TT
                  if (isMiniApp) {
                    Taro.exitMiniProgram?.()
                  }
                }}
              >
                不同意
              </Button>
              <Button
                className="flex-1 bg-gradient-to-r from-[#7c3aed] to-[#a855f7] text-white font-bold py-3 rounded-xl text-sm"
                onClick={() => {
                  agreePrivacy()
                  setShowPrivacyModal(false)
                  setShowIntroModal(true)
                }}
              >
                同意
              </Button>
            </View>
          </View>
        </View>
      )}

      {/* 功能介绍弹窗 */}
      {showIntroModal && (
        <View
          className="fixed inset-0 flex items-center justify-center z-[999]"
          style={{ backgroundColor: 'rgba(0,0,0,0.7)' }}
        >
          <View
            className="bg-white rounded-2xl mx-6 w-full max-w-sm overflow-hidden"
            style={{ maxHeight: '80vh' }}
          >
            {/* 弹窗头部 */}
            <View className="bg-gradient-to-r from-[#7c3aed] to-[#a855f7] px-6 py-4">
              <Text className="block text-white text-xl font-bold text-center">
                数字性格密码
              </Text>
              <Text className="block text-white/80 text-sm text-center mt-1">
                探索数字背后的性格奥秘
              </Text>
            </View>

            {/* 弹窗内容 */}
            <ScrollView scrollY className="px-6 py-4" style={{ maxHeight: '50vh' }}>
              <Text className="block text-gray-700 text-sm leading-relaxed mb-4">
                数字性格密码是一种古老的性格分析工具，通过出生数字、手机号、姓名等信息，解读你的性格特征、天赋潜能和人生密码。
              </Text>

              <View className="space-y-3">
                <View className="flex items-start gap-3 bg-purple-50 rounded-xl p-3">
                  <Text className="block text-2xl">🎂</Text>
                  <View className="flex-1">
                    <Text className="block text-sm font-bold text-gray-800">生日解读</Text>
                    <Text className="block text-xs text-gray-600 mt-1">
                      输入出生日期，解析主性格、七魄、12组联合码、十神关系、血亲链等完整命盘
                    </Text>
                  </View>
                </View>

                <View className="flex items-start gap-3 bg-blue-50 rounded-xl p-3">
                  <Text className="block text-2xl">📱</Text>
                  <View className="flex-1">
                    <Text className="block text-sm font-bold text-gray-800">手机号后四位解读</Text>
                    <Text className="block text-xs text-gray-600 mt-1">
                      输入手机号后四位，逆序映射为ABCD，解读隐藏的性格密码和运势暗示
                    </Text>
                  </View>
                </View>

                <View className="flex items-start gap-3 bg-green-50 rounded-xl p-3">
                  <Text className="block text-2xl">✍️</Text>
                  <View className="flex-1">
                    <Text className="block text-sm font-bold text-gray-800">姓名解读</Text>
                    <Text className="block text-xs text-gray-600 mt-1">
                      输入姓名，通过部首拆字法分析名字蕴含的性格特质和人生能量
                    </Text>
                  </View>
                </View>

                <View className="flex items-start gap-3 bg-orange-50 rounded-xl p-3">
                  <Text className="block text-2xl">🎓</Text>
                  <View className="flex-1">
                    <Text className="block text-sm font-bold text-gray-800">孩子教育方案</Text>
                    <Text className="block text-xs text-gray-600 mt-1">
                      输入孩子出生日期，生成个性化教育规划，帮助家长因材施教
                    </Text>
                  </View>
                </View>
              </View>
            </ScrollView>

            {/* 关闭按钮 */}
            <View className="px-6 pb-6 pt-2">
              <Button
                className="w-full bg-gradient-to-r from-[#7c3aed] to-[#a855f7] text-white font-bold py-3 rounded-xl text-base"
                onClick={() => setShowIntroModal(false)}
              >
                我知道了
              </Button>
            </View>
          </View>
        </View>
      )}

      {/* 退出确认弹窗 */}
      {showExitConfirm && (
        <View
          className="fixed inset-0 flex items-center justify-center z-[999]"
          style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
        >
          <View className="bg-white rounded-2xl mx-8 w-full max-w-xs p-6">
            <Text className="block text-lg font-bold text-gray-800 text-center mb-2">
              确定要退出吗？
            </Text>
            <Text className="block text-sm text-gray-500 text-center mb-6">
              退出后需要重新打开小程序
            </Text>
            <View className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1 border-gray-300 text-gray-700 py-3 rounded-xl"
                onClick={() => setShowExitConfirm(false)}
              >
                手滑了
              </Button>
              <Button
                className="flex-1 bg-red-500 text-white py-3 rounded-xl"
                onClick={() => {
                  setShowExitConfirm(false)
                  const env = Taro.getEnv()
                  const isMiniApp = env === Taro.ENV_TYPE.WEAPP || env === Taro.ENV_TYPE.TT
                  if (isMiniApp) {
                    Taro.exitMiniProgram?.()
                  }
                }}
              >
                退出
              </Button>
            </View>
          </View>
        </View>
      )}
    </View>
  )
}
