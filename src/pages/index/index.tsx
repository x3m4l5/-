import { useState, useRef, useCallback, useEffect } from 'react'
import { View, Text, ScrollView, Button as TaroButton } from '@tarojs/components'
import Taro, { useDidShow, useShareAppMessage, useRouter, eventCenter } from '@tarojs/taro'
// @ts-ignore
declare const wx: any
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { saveRecord, getAllRecords, updateRecordById } from '@/utils/history'
import { getPaidKnowledge } from '@/utils/paid-knowledge'
import { saveHistory as saveHistoryToCloud } from '@/utils/cloud'
import { isPrivacyAgreed, agreePrivacy } from '@/utils/privacy'
import { Network } from '@/network'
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
import { getChildInterpretation } from '@/utils/numerology-data-children'
import { CHAR_STROKES } from '@/utils/char-strokes'
import DigitalDisk from '@/components/DigitalDisk'
import { eduKnowledge } from '@/utils/edu-knowledge'
import { Clock, ArrowLeft, Share } from 'lucide-react-taro'

type GridMode = 'grid' | 'birthday' | 'phone' | 'name' | 'education'
type InputType = 'birthday' | 'phone' | 'name' | 'education'

// 底部3列免费功能
const FREE_FEATURES = [
  { mode: 'birthday' as GridMode, emoji: '📅', label: '数理盘', desc: '输入阳历生日\n解读性格底色', color: '#FF8C6B' },
  { mode: 'phone' as GridMode, emoji: '📱', label: '手机号后四位', desc: '手机号里的\n隐藏特质', color: '#5B9BD5' },
  { mode: 'name' as GridMode, emoji: '✏️', label: '姓名解读', desc: '姓名背后的\n隐藏信息', color: '#9B7ED8' },
]

export default function Index() {
  const router = useRouter()
  
  // 首次进入提示双击功能
  useEffect(() => {
    const hasShownTip = Taro.getStorageSync('double_tap_tip_shown')
    if (!hasShownTip) {
      setTimeout(() => {
        Taro.showToast({
          title: '双击首页可快速返回顶部',
          icon: 'none',
          duration: 2000
        })
        Taro.setStorageSync('double_tap_tip_shown', '1')
      }, 1000)
    }
  }, [])
  
  // 每次页面显示时同步身份状态 + 刷新会员权益
  useDidShow(() => {
    const isTestMember = Taro.getStorageSync('isTestMember') === '1'
    // ① 会员态：无条件同步（测试会员直接定真/假；非测试会员先置假，再靠 refreshBenefits 恢复真实会员）
    setIsMember(isTestMember)
    setQuota(isTestMember ? 999 : 0)
    // ② 内部视图：无条件从本地开关同步（开即真、退即假）
    setIsInternal(Taro.getStorageSync('isInternal') || false)
    // ③ 非测试会员时向后端核对真实会员（退出测试态后恢复真实付费会员）
    if (!isTestMember) {
      refreshBenefits()
    }
    // 监听测试会员激活 / 内部视图状态变化
    const onTestMemberActivated = () => {
      setQuota(999)
      setIsMember(true)
    }
    const onInternalStatusChanged = () => {
      setIsInternal(Taro.getStorageSync('isInternal') || false)
    }
    eventCenter.on('testMemberActivated', onTestMemberActivated)
    eventCenter.on('internalStatusChanged', onInternalStatusChanged)
  })
  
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

  // 分享功能 - 必须在页面顶层调用
  useShareAppMessage(() => {
    let sharePath = '/pages/index/index'
    let shareTitle = '文影数理盘 - 数字密码解读'
    
    if (showResult && result) {
      const params: string[] = ['shared=1']
      if (inputType === 'birthday' && year && month && day) {
        params.push(`type=birthday&year=${year}&month=${month}&day=${day}&gender=${gender}`)
        shareTitle = `我的生日数理解读 - ${year}年${month}月${day}日`
      } else if (inputType === 'phone' && phoneDigit) {
        params.push(`type=phone&digits=${phoneDigit}&gender=${phoneGender}`)
        shareTitle = `我的手机号后四位解读 - ${phoneDigit}`
      } else if (inputType === 'name' && nameInput) {
        params.push(`type=name&name=${encodeURIComponent(nameInput)}&gender=${nameGender}`)
        shareTitle = `我的姓名数理解读 - ${nameInput}`
      }
      sharePath = `/pages/index/index?${params.join('&')}`
    }
    
    return {
      title: shareTitle,
      path: sharePath,
    }
  })

  // 处理分享进入 - 从分享链接还原结果
  useEffect(() => {
    const params = router.params
    if (params.shared === '1' && params.type) {
      const type = params.type
      const g = params.gender || '男'
      
      setTimeout(() => {
        if (type === 'birthday' && params.year && params.month && params.day) {
          setYear(params.year)
          setMonth(params.month)
          setDay(params.day)
          setGender(g)
          const y = parseInt(params.year)
          const m = parseInt(params.month)
          const d = parseInt(params.day)
          if (y && m && d) {
            const r = calculateLifeCode(y, m, d, g)
            setResult(r)
            setInputType('birthday')
            setShowResult(true)
          }
        } else if (type === 'phone' && params.digits) {
          setPhoneDigit(params.digits)
          setPhoneGender(g)
          const r = calculatePhoneNumber(params.digits, g)
          setResult(r)
          setInputType('phone')
          setShowResult(true)
        } else if (type === 'name' && params.name) {
          setNameInput(params.name)
          setNameGender(g)
          const r = calculateName(params.name, g)
          setResult(r)
          setInputType('name')
          setShowResult(true)
        }
      }, 300)
    }
  }, [router.params])

  // 计算结果
  const [result, setResult] = useState<any>(null)
  const [inputType, setInputType] = useState<InputType>('birthday')
  const [showResult, setShowResult] = useState(false)

  // 权益状态
  const [quota, setQuota] = useState(0)
  const [isMember, setIsMember] = useState(false)
  const [isInternal, setIsInternal] = useState(() => Taro.getStorageSync('isInternal') || false) // 内部模式（通过关于页隐藏入口触发）
  const [paidFullText, setPaidFullText] = useState('') // 内部视图/会员：付费完整解读全文（后端接口返回，生产 H5 本地 safe 包无 fullText）
  const [eduUnlocked, setEduUnlocked] = useState(false) // 教育方案是否已解锁

  // 内部视图/会员：异步拉取付费完整解读全文（生产 H5 本地 safe 包只有 preview 无 fullText）
  useEffect(() => {
    let cancelled = false
    if ((isInternal || isMember) && result) {
      const efg = `${result.E}${result.F}${result.G}`
      Network.containerRequest({
        url: '/api/interpretation/consume',
        method: 'POST',
        data: { code: efg, internalToken: Taro.getStorageSync('internalToken') || undefined, isInternal: !!Taro.getStorageSync('isInternal') }
      }).then((res: any) => {
        if (!cancelled && res?.data?.code === 200) {
          setPaidFullText(res.data.data?.fullText || '')
        }
      }).catch(() => { /* ignore */ })
    } else {
      setPaidFullText('')
    }
    return () => { cancelled = true }
  }, [isInternal, isMember, result])

  // 宫格导航
  const [gridMode, setGridMode] = useState<GridMode>('grid')

  // 功能介绍弹窗
  const [showIntroModal, setShowIntroModal] = useState(false)
  // 教育方案介绍弹窗
  const [showEduIntroModal, setShowEduIntroModal] = useState(false)
  // 退出确认弹窗
  const [showExitConfirm, setShowExitConfirm] = useState(false)
  // 隐私协议弹窗
  const [showPrivacyModal, setShowPrivacyModal] = useState(false)

  // "不再提示" 辅助函数
  const getToday = () => new Date().toISOString().slice(0, 10)
  const shouldShow = (key: string) => {
    try {
      const val = Taro.getStorageSync(key)
      if (val === 'forever') return false
      if (val === getToday()) return false
    } catch (_e) { /* ignore */ }
    return true
  }
  const dismissIntro = (key: string, noToday: boolean, noForever: boolean) => {
    try {
      if (noForever) Taro.setStorageSync(key, 'forever')
      else if (noToday) Taro.setStorageSync(key, getToday())
      else Taro.removeStorageSync(key)
    } catch (_e) { /* ignore */ }
  }

  // 介绍弹窗勾选状态
  const [introNoToday, setIntroNoToday] = useState(false)
  const [introNoForever, setIntroNoForever] = useState(false)
  const [eduIntroNoToday, setEduIntroNoToday] = useState(false)
  const [eduIntroNoForever, setEduIntroNoForever] = useState(false)

  // 监听测试会员状态变化
  // 刷新会员权益（实时同步余额/会员状态）
  const refreshBenefits = async () => {
    const token = Taro.getStorageSync('authToken')
    if (!token) return
    try {
      const res = await Network.containerRequest({
        url: '/api/payment/benefits/status',
        method: 'GET',
      })
      console.log('[Benefits]', res.data)
      if (res.data?.data) {
        const { quota = 0, is_member = false } = res.data.data
        setQuota(quota)
        setIsMember(is_member)
      }
    } catch (e) {
      console.error('[Benefits] failed', e)
    }
  }

  useEffect(() => {
    const checkTestMember = () => {
      const isTestMember = Taro.getStorageSync('isTestMember') === '1'
      if (isTestMember) {
        setQuota(999)
        setIsMember(true)
      }
    }
    // 首次检查
    checkTestMember()
    // 监听 storage 变化（H5）
    const timer = setInterval(() => {
      const wasTestMember = Taro.getStorageSync('isTestMember') === '1'
      if (wasTestMember) {
        checkTestMember()
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [])


  // 消耗解锁（教育方案）
  const handleConsumeEdu = async () => {
    // 先检查权益
    let quota = 0
    let isMember = false

    // ========== 测试会员优先检查 ==========
    const isTestMember = Taro.getStorageSync('isTestMember') === '1'
    if (isTestMember) {
      quota = 999
      isMember = true
    } else {
    // ========== 测试会员检查结束 ==========

    try {
      const res = await Network.containerRequest({
        url: '/api/payment/benefits/status',
        method: 'GET',
      })
      const resData = res?.data as any
      if (resData?.code === 200 && resData?.data) {
        quota = resData.data.singleQuota || 0
        isMember = resData.data.isActive || false
      }
    } catch (e) {
      console.error('查询权益失败', e)
    }
    }
    if (BUILD_MINI_PAY && !isMember && quota <= 0) {
      Taro.showModal({
        title: '余额不足',
        content: '当前无解读次数，是否购买？',
        confirmText: '去购买',
        success: (r) => {
          if (r.confirm) {
            Taro.navigateTo({ url: '/pages/payment/index' })
          }
        },
      })
      return false
    }
    
    // 构造生日参数
    const birthday = `${eduYear}-${eduMonth}-${eduDay}`
    
    // 消耗
    const consumeRes = await Network.containerRequest({
      url: '/api/interpretation/consume',
      method: 'POST',
      data: { birthday },
    })
    const consumeData = consumeRes?.data as any
    if (consumeData?.code === 200 && consumeData.data?.fullText) {
      setEduUnlocked(true)
      setQuota(consumeData.data.quota || 0)
      // 保存付费全文到本地，供历史记录使用
      Taro.setStorageSync('lastEduFullText', consumeData.data.fullText)
      // 更新历史记录：标记已解锁并保存 fullText
      const records = getAllRecords()
      const eduRecord = records.find(r => r.feature_type === 'education')
      if (eduRecord) {
        updateRecordById(eduRecord.id, { 
          isPaid: true, 
          fullText: consumeData.data.fullText,
          accessType: 'consumed'
        })
      }
      return true
    } else {
      Taro.showToast({ title: consumeData?.msg || '消耗失败', icon: 'none' })
      return false
    }
  }

  // 双击首页Tab返回首页
  const lastTabTapRef = useRef(0)
  const [showBackHint, setShowBackHint] = useState(false)
  const backHintTimerRef = useRef<any>(null)

  Taro.useTabItemTap((item) => {
    // 只在首页Tab（第一个tab）触发
    if (String(item.index) !== '0') return
    const now = Date.now()
    if (now - lastTabTapRef.current < 800) {
      // 双击 → 返回首页主宫格
      setShowBackHint(false)
      lastTabTapRef.current = 0
      setShowResult(false)
      setResult(null)
      setGridMode('grid')
      if (backHintTimerRef.current) clearTimeout(backHintTimerRef.current)
    } else {
      // 单击 → 提示"再按一次返回首页"
      lastTabTapRef.current = now
      setShowBackHint(true)
      if (backHintTimerRef.current) clearTimeout(backHintTimerRef.current)
      backHintTimerRef.current = setTimeout(() => {
        setShowBackHint(false)
        lastTabTapRef.current = 0
      }, 2000)
    }
  })

  // 回到顶部
  const scrollRef = useRef<any>(null)
  const codeRefs = useRef<(any | null)[]>([])
  const [showScrollTop, setShowScrollTop] = useState(false)

  // 进度条
  const [progress, setProgress] = useState(0)
  const [isCalculating, setIsCalculating] = useState(false)
  const progressTimerRef = useRef<any>(null)

  // 状态栏高度
  const [statusBarHeight, setStatusBarHeight] = useState(20)

  // 每次打开小程序检查隐私协议（接入微信官方隐私授权接口）
  useDidShow(() => {
    const checkPrivacy = () => {
      if (!isPrivacyAgreed()) {
        setShowPrivacyModal(true)
      } else {
        setShowPrivacyModal(false)
        if (shouldShow('app_intro_dismissed')) {
          setShowIntroModal(true)
        }
      }
    }

    // 微信官方隐私接口：检查是否需要授权
    if (typeof wx !== 'undefined' && wx.getPrivacySetting) {
      wx.getPrivacySetting({
        success: (res: { needAuthorization: boolean }) => {
          if (res.needAuthorization || !isPrivacyAgreed()) {
            setShowPrivacyModal(true)
          } else {
            setShowPrivacyModal(false)
            if (shouldShow('app_intro_dismissed')) {
              setShowIntroModal(true)
            }
          }
        },
        fail: () => {
          // 兜底：按本地记录判断
          checkPrivacy()
        }
      })
    } else {
      // 非微信环境或接口不存在，按本地记录判断
      checkPrivacy()
    }
  })

  // 获取状态栏高度
  useEffect(() => {
    try {
      const sysInfo = Taro.getSystemInfoSync()
      setStatusBarHeight(sysInfo.statusBarHeight || 20)
    } catch (_e) { /* ignore */ }
  }, [])

  // 微信小程序端：使用 enableAlertBeforeUnload 拦截退出
  useEffect(() => {
    const env = Taro.getEnv()
    const isMiniApp = env === Taro.ENV_TYPE.WEAPP || env === Taro.ENV_TYPE.TT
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

  // 保存历史（本地 + 云端）
  const saveHistory = useCallback((type: string, input: string, resultData: any, isPaid = false, memberTag?: 'member' | 'consumed' | 'free', fullText?: string) => {
    console.log('[Index] saveHistory called, type:', type, 'input:', input)
    const summaryParts: string[] = []
    if (type === 'education') {
      summaryParts.push('已生成专属成长方案解读')
    } else if (resultData?.codes) {
      summaryParts.push('已生成多维特质解读')
    }
    const summary = summaryParts.join(' | ') || '已解读'

    // 保存到本地存储
    const saved = saveRecord({
      feature_type: type as 'birthday' | 'phone' | 'name' | 'education',
      input_data: input,
      result_summary: summary,
      result: resultData,
      isPaid,
      accessType: memberTag,
      fullText,
    })
    console.log('[Index] saveRecord result:', saved)

    // 仅付费记录同步到云端（免费记录仅本地存储）
    if (isPaid) {
      saveHistoryToCloud({
        feature_type: type as 'birthday' | 'phone' | 'name' | 'education',
        input_data: input,
        result_summary: summary,
        is_paid: isPaid,
      }).catch(err => {
        console.warn('[History] 云端保存失败:', err)
      })
    }
  }, [])

  // 滚动处理
  const handleScroll = useCallback((e: any) => {
    setShowScrollTop(e.detail.scrollTop > 300)
  }, [])

  const scrollToTop = useCallback(() => {
    scrollRef.current?.scrollTo?.({ top: 0, duration: 300 })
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
      saveHistory('birthday', `${y}年${m}月${d}日`, r, false, (isMember || Taro.getStorageSync('isTestMember')) ? 'member' : 'free')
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
      saveHistory('phone', phoneDigit, r, false, (isMember || Taro.getStorageSync('isTestMember')) ? 'member' : 'free')
    }, 800)
  }, [phoneDigit, phoneGender, startProgress, finishProgress, saveHistory])

  // 姓名解读
  const handleNameCalculate = useCallback(() => {
    const trimmed = nameInput.trim()
    if (trimmed.length < 1) { Taro.showToast({ title: '请输入姓名', icon: 'none' }); return }
    const lastTwo = trimmed.slice(-2)
    for (const ch of lastTwo) {
      if (!CHAR_STROKES[ch]) { Taro.showToast({ title: `暂不支持「${ch}」字解读`, icon: 'none' }); return }
    }
    startProgress()
    setTimeout(() => {
      const r = calculateName(trimmed, nameGender)
      if (!r) { Taro.showToast({ title: '计算失败，请检查输入', icon: 'none' }); setIsCalculating(false); return }
      setResult(r)
      setInputType('name')
      setShowResult(true)
      finishProgress()
      saveHistory('name', trimmed, r, false, (isMember || Taro.getStorageSync('isTestMember')) ? 'member' : 'free')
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
      // 会员/测试会员时获取 fullText
      const efg = r ? `${r.E}${r.F}${r.G}` : ''
      const lastFullText = (isMember || Taro.getStorageSync('isTestMember')) 
        ? getPaidKnowledge(efg)?.fullText || '' 
        : ''
      saveHistory('education', `${y}年${m}月${d}日 ${eduGender}`, r, (isMember || Taro.getStorageSync('isTestMember')), (isMember || Taro.getStorageSync('isTestMember')) ? 'member' : 'free', lastFullText)
    }, 800)
  }, [eduYear, eduMonth, eduDay, eduGender, startProgress, finishProgress, saveHistory])

  // 返回：结果页→输入页，输入页→主宫格
  const goBack = useCallback(() => {
    if (showResult) {
      // 结果页→输入页
      setShowResult(false)
    } else if (inputType) {
      // 输入页→主宫格
      setInputType(null as any)
      setGridMode('grid')
    } else if (gridMode !== 'grid') {
      // 任何非主宫格状态→主宫格
      setGridMode('grid')
    }
  }, [showResult, gridMode, inputType])

  // 血亲称谓辅助
  const getBloodLabel = (shiShen: string, g: string): string => {
    const names = getBloodNameByShiShen(shiShen, g)
    return names.length > 0 ? names.join('/') : shiShen
  }

  // 计算A/B/C/D基础联合码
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

  // 自定义导航栏
  const navBarHeight = 44

  function renderNavBar(title: string, showBack: boolean, showShare: boolean = false) {
    return (
      <View
        className='flex items-center justify-center relative'
        style={{
          height: `${navBarHeight + statusBarHeight}px`,
          backgroundColor: '#F8F6F0',
        }}
      >
        <View
          className='absolute left-0 flex items-center justify-center active:opacity-60'
          style={{ top: `${statusBarHeight}px`, height: `${navBarHeight}px`, width: '44px' }}
          onClick={showBack ? goBack : undefined}
        >
          {showBack && <ArrowLeft size={20} color='#1A1A1A' />}
        </View>
        <View
          className='absolute flex items-center justify-center'
          style={{ top: `${statusBarHeight}px`, height: `${navBarHeight}px`, left: '44px', right: '44px' }}
        >
          <Text className='block text-lg font-bold text-[#1A1A1A] text-center truncate'>{title}</Text>
        </View>
        <View
          className='absolute right-0 flex items-center justify-center active:opacity-60'
          style={{ top: `${statusBarHeight}px`, height: `${navBarHeight}px`, width: '44px' }}
        >
          {showShare ? (
            <TaroButton openType='share' className='bg-transparent border-0 p-0 m-0' style={{ padding: 0, margin: 0 }}>
              <Share size={20} color='#8B7355' />
            </TaroButton>
          ) : (
            <View onClick={() => Taro.switchTab({ url: '/pages/history/index' })}>
              <Clock size={20} color='#1A1A1A' />
            </View>
          )}
        </View>
      </View>
    )
  }

  // 宫格导航（首页）
  function renderGrid() {
    return (
      <View>
        {renderNavBar('文影数理盘', false)}
        <ScrollView scrollY className='h-full' ref={scrollRef} onScroll={handleScroll}>
          <View className='px-5 pb-8' style={{ backgroundColor: '#F8F6F0' }}>
            {/* Slogan区域 */}
            <View className='pt-5 pb-6'>
              <Text className='block text-xl font-bold text-[#1A1A1A] text-center leading-snug'>
                以文载道，以影观心
              </Text>
              <Text className='block text-sm text-[#999999] text-center mt-2'>
                输入你的信息，解锁专属数理盘解读
              </Text>
            </View>

            {/* 主推大卡片 - 文影专属成长方案 */}
            <View
              className='flex flex-row items-center p-4 rounded-2xl mb-3 active:opacity-80'
              style={{ backgroundColor: '#6BC78F', transition: 'transform 0.2s' }}
              onClick={() => {
                if (shouldShow('edu_intro_dismissed')) {
                  setShowEduIntroModal(true)
                }
                setGridMode('education')
              }}
            >
              <View className='flex items-center justify-center w-16 h-16 rounded-full bg-white bg-opacity-30 mr-4'>
                <Text className='text-3xl'>📚</Text>
              </View>
              <View className='flex-1'>
                <Text className='block text-xl font-bold text-white mb-1'>文影专属成长方案</Text>
                <Text className='block text-sm text-white text-opacity-90'>因材施教，发现孩子天赋</Text>
                <Text className='block text-xs text-white text-opacity-70 mt-1'>会员专享 · 查看专属解读方案</Text>
              </View>
              <View className='flex items-center'>
                <Text className='text-white text-opacity-80'>→</Text>
              </View>
            </View>

            {/* 3列免费功能宫格 */}
            <View className='flex justify-between gap-2'>
              {FREE_FEATURES.map((item) => (
                <View
                  key={item.mode}
                  className='flex-1 flex flex-col items-center active:opacity-80'
                  style={{ transition: 'transform 0.2s' }}
                  onClick={() => {
                    setGridMode(item.mode)
                  }}
                >
                  {/* 图标色块 */}
                  <View
                    className='flex items-center justify-center mb-2'
                    style={{
                      width: '56px',
                      height: '56px',
                      borderRadius: '12px',
                      backgroundColor: item.color,
                    }}
                  >
                    <Text className='block text-2xl'>{item.emoji}</Text>
                  </View>
                  {/* 功能名称 */}
                  <Text className='block text-sm font-bold text-[#1A1A1A] text-center'>
                    {item.label}
                  </Text>
                  {/* 副标题 - 仅文影专属成长方案显示 */}
                  {item.mode === 'education' && item.desc && (
                    <Text className='block text-center text-[#999999]' style={{ fontSize: '10px', lineHeight: '14px', marginTop: '2px' }}>
                      {item.desc}
                    </Text>
                  )}
                </View>
              ))}
            </View>

            {/* 底部提示 */}
            <View className='mt-8'>
              <Text className='block text-center text-[#BBBBBBB]' style={{ fontSize: '12px' }}>
                历史记录保存在本地
              </Text>
            </View>
          </View>
        </ScrollView>
      </View>
    )
  }

  // 进度条
  function renderProgress() {
    if (!isCalculating) return null
    return (
      <View className='mb-4'>
        <View className='w-full bg-[#F5F5F5] rounded-full h-2'>
          <View
            className='h-2 rounded-full transition-all'
            style={{ width: `${progress}%`, backgroundColor: '#8B7355' }}
          />
        </View>
      </View>
    )
  }

  // 通用输入页容器
  function renderInputPage(title: string, content: React.ReactNode) {
    return (
      <View style={{ backgroundColor: '#F8F6F0' }}>
        {renderNavBar(title, true)}
        <ScrollView scrollY ref={scrollRef} onScroll={handleScroll} style={{ height: 'calc(100vh - 44px)' }}>
          <View className='px-5 py-5'>
            {/* 表单卡片 */}
            <Card
              className='shadow-sm mb-4'
              style={{ borderRadius: '16px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}
            >
              <CardContent className='p-5'>
                {content}
                {renderProgress()}
              </CardContent>
            </Card>
          </View>
        </ScrollView>
      </View>
    )
  }

  // 性别选择组件
  function renderGenderSelect(value: string, onChange: (g: string) => void, label?: string) {
    return (
      <View className='mb-5'>
        {label && <Text className='block text-sm text-[#666666] mb-2'>{label}</Text>}
        <View className='flex gap-3'>
          {['男', '女'].map((g) => (
            <View
              key={g}
              className='flex-1 py-3 rounded-3xl text-center text-sm font-medium transition-colors'
              style={{
                backgroundColor: value === g ? '#8B7355' : '#F5F5F5',
                color: value === g ? '#FFFFFF' : '#666666',
              }}
              onClick={() => onChange(g)}
            >
              <Text className='block' style={{ color: value === g ? '#FFFFFF' : '#666666' }}>{g}</Text>
            </View>
          ))}
        </View>
      </View>
    )
  }

  // 通用输入框容器
  function renderInputWrapper(children: React.ReactNode) {
    return (
      <View className='rounded-3xl px-4 py-3 mb-4' style={{ backgroundColor: '#F5F5F5' }}>
        {children}
      </View>
    )
  }

  // 通用提交按钮
  function renderSubmitButton(text: string, onClick: () => void) {
    return (
      <Button
        className='w-full text-white font-bold py-3 text-base'
        style={{
          backgroundColor: '#8B7355',
          borderRadius: '24px',
          boxShadow: '0 4px 12px rgba(232,168,124,0.3)',
        }}
        onClick={onClick}
        disabled={isCalculating}
      >
        <Text className='block font-bold text-white'>{text}</Text>
      </Button>
    )
  }

  // 生日输入区
  function renderBirthdayInput() {
    return renderInputPage('数理盘', (
      <View>
        <Text className='block text-sm text-[#666666] mb-2'>出生年份</Text>
        {renderInputWrapper(
          <Input
            className='w-full bg-transparent text-center text-lg text-[#1A1A1A]'
            type='number'
            placeholder=''
            value={year}
            onInput={(e) => setYear(e.detail.value)}
            maxlength={4}
          />
        )}
        <View className='flex gap-3 mb-4'>
          <View className='flex-1'>
            <Text className='block text-sm text-[#666666] mb-2'>出生月份</Text>
            {renderInputWrapper(
              <Input
                className='w-full bg-transparent text-center text-lg text-[#1A1A1A]'
                type='number'
                placeholder=''
                value={month}
                onInput={(e) => setMonth(e.detail.value)}
                maxlength={2}
              />
            )}
          </View>
          <View className='flex-1'>
            <Text className='block text-sm text-[#666666] mb-2'>出生日期</Text>
            {renderInputWrapper(
              <Input
                className='w-full bg-transparent text-center text-lg text-[#1A1A1A]'
                type='number'
                placeholder=''
                value={day}
                onInput={(e) => setDay(e.detail.value)}
                maxlength={2}
              />
            )}
          </View>
        </View>
        {renderGenderSelect(gender, setGender, '性别')}
        {renderSubmitButton('开始解读', handleCalculate)}
      </View>
    ))
  }

  // 手机号输入区
  function renderPhoneInput() {
    return renderInputPage('手机号后四位', (
      <View>
        <Text className='block text-sm text-[#666666] mb-2'>手机后四位</Text>
        {renderInputWrapper(
          <Input
            className='w-full bg-transparent text-center text-lg tracking-widest text-[#1A1A1A]'
            type='number'
            placeholder=''
            value={phoneDigit}
            onInput={(e) => setPhoneDigit(e.detail.value)}
            maxlength={4}
          />
        )}
        {renderGenderSelect(phoneGender, setPhoneGender, '性别')}
        {renderSubmitButton('开始解读', handlePhoneCalculate)}
      </View>
    ))
  }

  // 姓名输入区
  function renderNameInput() {
    return renderInputPage('姓名解读', (
      <View>
        <Text className='block text-sm text-[#666666] mb-2'>中文姓名</Text>
        {renderInputWrapper(
          <Input
            className='w-full bg-transparent text-center text-lg text-[#1A1A1A]'
            placeholder=''
            value={nameInput}
            onInput={(e) => setNameInput(e.detail.value)}
          />
        )}
        {renderGenderSelect(nameGender, setNameGender, '性别')}
        {renderSubmitButton('开始解读', handleNameCalculate)}
      </View>
    ))
  }

  // 教育方案输入区
  function renderEducationInput() {
    return renderInputPage('文影专属成长方案', (
      <View>
        <Text className='block text-sm text-[#666666] mb-2'>孩子出生年份</Text>
        {renderInputWrapper(
          <Input
            className='w-full bg-transparent text-center text-lg text-[#1A1A1A]'
            type='number'
            placeholder=''
            value={eduYear}
            onInput={(e) => setEduYear(e.detail.value)}
            maxlength={4}
          />
        )}
        <View className='flex gap-3 mb-4'>
          <View className='flex-1'>
            <Text className='block text-sm text-[#666666] mb-2'>出生月份</Text>
            {renderInputWrapper(
              <Input
                className='w-full bg-transparent text-center text-lg text-[#1A1A1A]'
                type='number'
                placeholder=''
                value={eduMonth}
                onInput={(e) => setEduMonth(e.detail.value)}
                maxlength={2}
              />
            )}
          </View>
          <View className='flex-1'>
            <Text className='block text-sm text-[#666666] mb-2'>出生日期</Text>
            {renderInputWrapper(
              <Input
                className='w-full bg-transparent text-center text-lg text-[#1A1A1A]'
                type='number'
                placeholder=''
                value={eduDay}
                onInput={(e) => setEduDay(e.detail.value)}
                maxlength={2}
              />
            )}
          </View>
        </View>
        {renderGenderSelect(eduGender, setEduGender, '性别（仅展示，不影响计算）')}
        {renderSubmitButton('生成解读', handleEduCalculate)}
      </View>
    ))
  }

  // 结果页通用卡片
  function renderResultCard(title: string, children: React.ReactNode) {
    return (
      <Card
        className='shadow-sm mb-4'
        style={{ borderRadius: '16px', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}
      >
        <CardContent className='p-5'>
          <Text className='block text-lg font-bold text-[#8B7355] mb-3'>{title}</Text>
          {children}
        </CardContent>
      </Card>
    )
  }

  // 教育方案结果
  function renderEducationResult() {
    if (!result) return null
    const { E, F, G } = result
    const efgCode = `${E}${F}${G}`
    const eduInterpretation = eduKnowledge[efgCode] || null
    // 获取付费知识库内容（会员时显示完整解读）
    const paidKnowledge = getPaidKnowledge(efgCode)
    const paidKnowledgeText = paidKnowledge?.fullText || ''

    return (
      <View style={{ backgroundColor: '#F8F6F0' }}>
        {renderNavBar('文影专属成长方案', true)}
        <ScrollView scrollY ref={scrollRef} onScroll={handleScroll} style={{ height: 'calc(100vh - 44px)' }}>
          <View className='px-5 py-5'>
            {/* 基础信息 */}
            {renderResultCard('基础信息', (
              <View>
                <Text className='block text-sm text-[#666666]'>
                  {result.yearDisplay || `${eduYear}年${eduMonth}月${eduDay}日`}
                </Text>
                {/* 会员或内部人员后显示数字盘 */}
                {(isInternal || isMember) && result && (
                  <View className='mt-3'>
                    <DigitalDisk
                      a={result.A}
                      b={result.B}
                      c={result.C}
                      d={result.D}
                    />
                  </View>
                )}
                {/* 会员或内部人员后显示联合码数值 */}
                {(isInternal || isMember) && (
                  <Text className='block text-sm text-[#666666] mt-3'>
                    主性格联合码：{efgCode}
                  </Text>
                )}
                {/* 基础81组联合码解读 - 文影专属成长方案使用儿童成长版 */}
                {(() => {
                  const childInterpretation = getChildInterpretation(efgCode)
                  if (!childInterpretation) return null
                  return (
                    <View className='mt-3 pt-3 border-t border-[#E5E5E5]'>
                      <Text className='block text-sm font-bold text-[#1A1A1A] mb-2'>{childInterpretation.title}</Text>
                      <Text className='block text-sm text-[#666666] leading-relaxed'>
                        {childInterpretation.content}
                      </Text>
                      {childInterpretation.guidance && (
                        <View className='mt-2 pt-2 border-t border-dashed border-[#E5E5E5]'>
                          <Text className='block text-sm text-[#666666] leading-relaxed'>
                            {childInterpretation.guidance}
                          </Text>
                        </View>
                      )}
                    </View>
                  )
                })()}
              </View>
            ))}

            {/* 教育方案专属内容 - 免费解读始终显示 */}
            {eduInterpretation && renderResultCard('成长方案解读', (
              <View>
                {eduInterpretation.personality && (
                  <View className='mb-3'>
                    <Text className='block text-sm font-bold text-[#1A1A1A] mb-1'>性格特质</Text>
                    <Text className='block text-sm text-[#666666] leading-relaxed'>{eduInterpretation.personality}</Text>
                  </View>
                )}
                {eduInterpretation.talents && (
                  <View className='mb-3'>
                    <Text className='block text-sm font-bold text-[#1A1A1A] mb-1'>天赋优势</Text>
                    <Text className='block text-sm text-[#666666] leading-relaxed'>{eduInterpretation.talents}</Text>
                  </View>
                )}
                {eduInterpretation.growth && (
                  <View className='mb-3'>
                    <Text className='block text-sm font-bold text-[#1A1A1A] mb-1'>成长短板</Text>
                    <Text className='block text-sm text-[#666666] leading-relaxed'>{eduInterpretation.growth}</Text>
                  </View>
                )}
                {eduInterpretation.education && (
                  <View className='mb-3'>
                    <Text className='block text-sm font-bold text-[#1A1A1A] mb-1'>科学教育建议</Text>
                    <Text className='block text-sm text-[#666666] leading-relaxed'>{eduInterpretation.education}</Text>
                  </View>
                )}
                {eduInterpretation.career && (
                  <View className='mb-3'>
                    <Text className='block text-sm font-bold text-[#1A1A1A] mb-1'>优势培养方向</Text>
                    <Text className='block text-sm text-[#666666] leading-relaxed'>{eduInterpretation.career}</Text>
                  </View>
                )}
              </View>
            ))}

            {/* 付费解锁区域 - 完整方案解读（仅非会员且未解锁时显示） */}
            {BUILD_MINI_PAY && !isInternal && !eduUnlocked && !isMember && quota <= 0 && (
              <View className='rounded-2xl p-6 mb-4' style={{ backgroundColor: '#FFF8E7', border: '1px solid #E8D5B5' }}>
                <Text className='block text-center text-lg font-bold text-[#8B7355] mb-2'>解锁完整成长方案</Text>
                <Text className='block text-center text-sm text-[#666666] mb-4'>
                  查看专属教育方案（事业发展/成长课题/月度计划）
                </Text>
                
                {/* 单次付费 */}
                <View
                  className='w-full py-3 rounded-xl text-center mb-2'
                  style={{ backgroundColor: '#8B7355' }}
                  onClick={handleConsumeEdu}
                >
                  <Text className='block text-white font-bold text-base'>用1次解读解锁（¥38）</Text>
                </View>
                <Text className='block text-center text-xs text-[#999999] mb-4'>
                  当前剩余：{quota} 次
                </Text>

                {/* 包月包年 */}
                <View className='flex gap-2 mb-2'>
                  <View
                    className='flex-1 py-2 rounded-lg text-center'
                    style={{ backgroundColor: '#D4A574', border: '1px solid #8B7355' }}
                    onClick={() => Taro.navigateTo({ url: `/pages/payment/index?type=monthly&price=98` })}
                  >
                    <Text className='block text-white font-bold text-sm'>包月 ¥98</Text>
                    <Text className='block text-white text-xs'>30天不限次</Text>
                  </View>
                  <View
                    className='flex-1 py-2 rounded-lg text-center'
                    style={{ backgroundColor: '#D4A574', border: '1px solid #8B7355' }}
                    onClick={() => Taro.navigateTo({ url: `/pages/payment/index?type=yearly&price=398` })}
                  >
                    <Text className='block text-white font-bold text-sm'>包年 ¥398</Text>
                    <Text className='block text-white text-xs'>365天不限次</Text>
                  </View>
                </View>
                <Text className='block text-center text-xs text-[#999999]'>
                  会员期间可无限次解读所有方案
                </Text>
              </View>
            )}

            {/* 完整方案解读 - 会员或已解锁时显示（内部模式也应显示付费内容） */}
            {/* 会员或内部人员显示完整解读 */}
            {(isInternal || isMember || eduUnlocked) && (
              <View>
                {/* 显示主性格联合码 */}
                <Text className='block text-center text-sm text-[#8B7355] mb-4'>
                  主性格联合码：{efgCode}
                </Text>
                {(paidFullText || paidKnowledgeText) ? renderResultCard('付费完整解读', (
                  <Text className='block text-sm text-[#666666] leading-relaxed whitespace-pre-wrap'>
                    {paidFullText || paidKnowledgeText}
                  </Text>
                )) : eduInterpretation?.monthlyPlan && eduInterpretation.monthlyPlan.length > 0 && renderResultCard('月度落地计划', (
                  <View>
                    {eduInterpretation.monthlyPlan.map((plan, idx) => (
                      <View key={idx} className='mb-2'>
                        <Text className='block text-sm text-[#666666] leading-relaxed'>
                          {idx + 1}. {plan}
                        </Text>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            )}

            {showScrollTop && (
              <View
                className='fixed bottom-20 right-4 w-12 h-12 rounded-full flex items-center justify-center shadow-lg z-50'
                style={{ backgroundColor: '#8B7355' }}
                onClick={scrollToTop}
              >
                <Text className='block text-white font-bold text-lg'>↑</Text>
              </View>
            )}
          </View>
        </ScrollView>
      </View>
    )
  }

  // 完整结果页（生日/手机号/姓名共用）
  function renderResult() {
    if (!result) return null
    if (inputType === 'education') return renderEducationResult()

    const { A, B, C, D, E, F, G, H, I, J, K, L, M, N, O, P, codes, baseCodes } = result
    const dayMaster = G
    const isBirthday = inputType === 'birthday'

    const positionLabels = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11']
    const titleMap: Record<string, string> = {
      birthday: '数理盘',
      phone: '手机号后四位',
      name: '姓名解读',
    }

    return (
      <View style={{ backgroundColor: '#F8F6F0' }}>
        {renderNavBar(titleMap[inputType] || '解读结果', true, true)}
        <ScrollView scrollY ref={scrollRef} onScroll={handleScroll} style={{ height: 'calc(100vh - 44px)' }}>
          <View className='px-5 py-5'>
            {/* 数理盘 - 内部或会员显示，消耗不显示 */}
            {(isInternal || isMember) && (
              <DigitalDisk
                a={A} b={B} c={C} d={D}
                inputLabels={isBirthday ? { a: '日期', b: '月份', c: '世纪', d: '年代' } : undefined}
                onCodeClick={(code) => {
                  const idx = codes.indexOf(code)
                  if (idx >= 0 && codeRefs.current[idx]) {
                    codeRefs.current[idx]?.scrollIntoView({ top: 0, duration: 300 })
                  }
                }}
              />
            )}

            {/* 12组联合码 - 始终显示，但不显示码数字 */}
            {renderResultCard('多维特质拆解', (
              <View>
                {codes.map((code: string, idx: number) => {
                  const isSpecial = isBirthday && isSpecialUnionCode(code)
                  const kbLabel = isBirthday ? (isSpecial ? '19组' : '81组') : '81组'
                  const interpretation = getUnionCodeInterpretation(code, positionLabels[idx])
                  const digit3 = parseInt(code[2])
                  const shiShen = getShiShen(dayMaster, digit3)
                  const bloodLabel = getBloodLabel(shiShen, gender)
                  return (
                    <View key={idx} ref={(el) => { codeRefs.current[idx] = el }} className='mb-4 pb-4 border-b last:border-b-0 last:mb-0 last:pb-0' style={{ borderColor: '#F5F5F5' }}>
                      <View className='flex items-center gap-2 mb-2 flex-wrap'>
                        <Badge className='text-xs' style={{ backgroundColor: '#F5F5F5', color: '#999999' }}>
                          <Text className='text-xs' style={{ color: '#999999' }}>{kbLabel}</Text>
                        </Badge>
                        {/* 十神和血亲标签仅内部模式显示 */}
                        {isInternal && shiShen && (
                          <Badge className='text-xs' style={{ backgroundColor: '#F0EBF5', color: '#9B7ED8' }}>
                            <Text className='text-xs' style={{ color: '#9B7ED8' }}>{shiShen}</Text>
                          </Badge>
                        )}
                        {isInternal && bloodLabel && (
                          <Badge className='text-xs' style={{ backgroundColor: '#E8F5EE', color: '#6BC78F' }}>
                            <Text className='text-xs' style={{ color: '#6BC78F' }}>→ {bloodLabel}</Text>
                          </Badge>
                        )}
                      </View>
                      <Text className='block text-sm text-[#666666] leading-relaxed'>{interpretation}</Text>
                    </View>
                  )
                })}
              </View>
            ))}

            {/* 基础数字位血亲定位 - 仅内部模式显示 */}
            {isInternal && renderResultCard('基础数字位定位', (
              <View>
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
                      <View key={pos} className='mb-4 pb-4 border-b last:border-b-0 last:mb-0 last:pb-0' style={{ borderColor: '#F5F5F5' }}>
                        <View className='flex items-center gap-2 mb-2 flex-wrap'>
                          <Text className='block text-base font-bold text-[#8B7355]'>{pos}位</Text>
                          <Badge className='text-xs' style={{ backgroundColor: '#F5F5F5', color: '#999999' }}>
                            <Text className='text-xs' style={{ color: '#999999' }}>{kbLabel}</Text>
                          </Badge>
                          <Badge className='text-xs' style={{ backgroundColor: '#F0EBF5', color: '#9B7ED8' }}>
                            <Text className='text-xs' style={{ color: '#9B7ED8' }}>{shiShen}</Text>
                          </Badge>
                          {bloodLabel && (
                            <Badge className='text-xs' style={{ backgroundColor: '#E8F5EE', color: '#6BC78F' }}>
                              <Text className='text-xs' style={{ color: '#6BC78F' }}>→ {bloodLabel}</Text>
                            </Badge>
                          )}
                        </View>
                        <Text className='block text-sm text-[#666666] leading-relaxed'>{interpretation}</Text>
                      </View>
                    )
                  })
                })()}
              </View>
            ))}

            {/* 十神关系分析 - 仅内部模式显示 */}
            {isInternal && renderResultCard('十神关系分析', (
              <View>
                {(() => {
                  const positions: [string, number][] = [
                    ['A', A], ['B', B], ['C', C], ['D', D],
                    ['E', E], ['F', F], ['H', H], ['I', I], ['J', J],
                    ['K', K], ['L', L], ['M', M], ['N', N], ['O', O], ['P', P],
                  ]
                  return positions.map(([pos, num]) => {
                    const shiShen = getShiShen(dayMaster, num)
                    const bloodLabel = getBloodLabel(shiShen, gender)
                    return (
                      <View key={pos} className='mb-3 pb-3 border-b last:border-b-0 last:mb-0 last:pb-0' style={{ borderColor: '#F5F5F5' }}>
                        <View className='flex items-center gap-2 flex-wrap'>
                          <Text className='block text-sm font-bold text-[#8B7355]'>位置{pos}={num}</Text>
                          <Text className='block text-sm text-[#9B7ED8]'>→ {shiShen}</Text>
                          {bloodLabel && <Text className='block text-sm text-[#6BC78F]'>→ {bloodLabel}</Text>}
                        </View>
                      </View>
                    )
                  })
                })()}
              </View>
            ))}

            {/* 血亲链推演 - 仅内部模式显示 */}
            {isInternal && renderResultCard('血亲链推演', (
              <View>
                {(() => {
                  const fatherNum = (() => {
                    for (let i = 0; i <= 9; i++) { if (getShiShen(dayMaster, i) === '偏财') return i }
                    return null
                  })()
                  const motherNum = (() => {
                    for (let i = 0; i <= 9; i++) { if (getShiShen(dayMaster, i) === '正印') return i }
                    return null
                  })()
                  const getShiShenFrom = (dm: number, target: number) => getShiShen(dm, target)

                  const fatherChain: { relative: string; number: number; shiShen: string }[] = []
                  if (fatherNum !== null) {
                    fatherChain.push({ relative: '爸爸', number: fatherNum, shiShen: getShiShen(dayMaster, fatherNum) })
                    for (let i = 0; i <= 9; i++) {
                      if (getShiShenFrom(fatherNum, i) === '偏财') { fatherChain.push({ relative: '爷爷', number: i, shiShen: getShiShen(dayMaster, i) }); break }
                    }
                    for (let i = 0; i <= 9; i++) {
                      if (getShiShenFrom(fatherNum, i) === '正印') { fatherChain.push({ relative: '奶奶', number: i, shiShen: getShiShen(dayMaster, i) }); break }
                    }
                    for (let i = 0; i <= 9; i++) {
                      if (i !== fatherNum && getShiShenFrom(fatherNum, i) === '比肩') { fatherChain.push({ relative: '叔叔/伯伯', number: i, shiShen: getShiShen(dayMaster, i) }); break }
                    }
                    for (let i = 0; i <= 9; i++) {
                      if (i !== fatherNum && getShiShenFrom(fatherNum, i) === '劫财') { fatherChain.push({ relative: '姑姑', number: i, shiShen: getShiShen(dayMaster, i) }); break }
                    }
                  }

                  const motherChain: { relative: string; number: number; shiShen: string }[] = []
                  if (motherNum !== null) {
                    motherChain.push({ relative: '妈妈', number: motherNum, shiShen: getShiShen(dayMaster, motherNum) })
                    for (let i = 0; i <= 9; i++) {
                      if (getShiShenFrom(motherNum, i) === '正印') { motherChain.push({ relative: '外婆', number: i, shiShen: getShiShen(dayMaster, i) }); break }
                    }
                    for (let i = 0; i <= 9; i++) {
                      if (getShiShenFrom(motherNum, i) === '偏财') { motherChain.push({ relative: '外公', number: i, shiShen: getShiShen(dayMaster, i) }); break }
                    }
                    for (let i = 0; i <= 9; i++) {
                      if (i !== motherNum && getShiShenFrom(motherNum, i) === '劫财') { motherChain.push({ relative: '舅舅', number: i, shiShen: getShiShen(dayMaster, i) }); break }
                    }
                    for (let i = 0; i <= 9; i++) {
                      if (i !== motherNum && getShiShenFrom(motherNum, i) === '比肩') { motherChain.push({ relative: '姨妈', number: i, shiShen: getShiShen(dayMaster, i) }); break }
                    }
                  }

                  return (
                    <View>
                      <View className='mb-4'>
                        <Text className='block text-sm font-semibold text-[#9B7ED8] mb-2'>父系链</Text>
                        <View className='flex flex-wrap gap-2'>
                          {fatherChain.map((item, idx) => (
                            <Badge key={idx} className='text-xs py-1 px-2' style={{ backgroundColor: '#F5F5F5', color: '#666666' }}>
                              <Text className='text-xs' style={{ color: '#666666' }}>{item.relative}: {item.number}({item.shiShen})</Text>
                            </Badge>
                          ))}
                          {fatherChain.length === 0 && <Text className='block text-xs text-[#999999]'>无法推算</Text>}
                        </View>
                      </View>
                      <View>
                        <Text className='block text-sm font-semibold text-[#9B7ED8] mb-2'>母系链</Text>
                        <View className='flex flex-wrap gap-2'>
                          {motherChain.map((item, idx) => (
                            <Badge key={idx} className='text-xs py-1 px-2' style={{ backgroundColor: '#F5F5F5', color: '#666666' }}>
                              <Text className='text-xs' style={{ color: '#666666' }}>{item.relative}: {item.number}({item.shiShen})</Text>
                            </Badge>
                          ))}
                          {motherChain.length === 0 && <Text className='block text-xs text-[#999999]'>无法推算</Text>}
                        </View>
                      </View>
                    </View>
                  )
                })()}
              </View>
            ))}

            {/* 回到顶部按钮 */}
            {showScrollTop && (
              <View
                className='fixed bottom-20 right-4 w-12 h-12 rounded-full flex items-center justify-center shadow-lg z-50'
                style={{ backgroundColor: '#8B7355' }}
                onClick={scrollToTop}
              >
                <Text className='block text-white font-bold text-lg'>↑</Text>
              </View>
            )}
          </View>
        </ScrollView>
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
    <View className='h-full relative'>
      {showResult ? renderResult() : renderInput()}

      {/* 双击首页Tab提示气泡 */}
      {showBackHint && (
        <View style={{ position: 'fixed', left: '50%', bottom: 70, transform: 'translateX(-50%)', zIndex: 9999 }}>
          <View className='bg-black/80 rounded-lg px-4 py-2'>
            <Text className='text-white text-xs'>再按一次返回首页</Text>
          </View>
        </View>
      )}

      {/* 隐私协议弹窗 */}
      {showPrivacyModal && (
        <View
          className='fixed inset-0 flex items-center justify-center z-[1000]'
          style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
        >
          <View className='bg-white mx-6 w-full max-w-sm overflow-hidden' style={{ borderRadius: '16px' }}>
            <View className='px-6 py-5'>
              <Text className='block text-lg font-bold text-[#1A1A1A] text-center mb-1'>
                服务协议与隐私保护
              </Text>
              <Text className='block text-xs text-[#999999] text-center mb-4'>
                请您在使用服务前仔细阅读以下协议
              </Text>
              <Text className='block text-sm text-[#666666] leading-relaxed mb-4'>
                欢迎使用「文影数理盘」。为保护您的个人信息安全，我们制定了以下协议，请您仔细阅读并确认同意：
              </Text>

              <View className='mb-4'>
                <View
                  className='flex items-center justify-between rounded-2xl px-4 py-3 mb-2'
                  style={{ backgroundColor: '#F8F6F0' }}
                  onClick={() => Taro.navigateTo({ url: '/pages/terms/index' })}
                >
                  <Text className='block text-sm text-[#1A1A1A]'>《服务条款》</Text>
                  <Text className='block text-xs text-[#8B7355]'>查看全文 &gt;</Text>
                </View>
                <View
                  className='flex items-center justify-between rounded-2xl px-4 py-3'
                  style={{ backgroundColor: '#F8F6F0' }}
                  onClick={() => Taro.navigateTo({ url: '/pages/privacy/index' })}
                >
                  <Text className='block text-sm text-[#1A1A1A]'>《隐私协议》</Text>
                  <Text className='block text-xs text-[#8B7355]'>查看全文 &gt;</Text>
                </View>
              </View>

              <Text className='block text-xs text-[#999999] leading-relaxed mb-4'>
                点击「同意」即表示您已阅读并同意上述协议的全部内容。如不同意，将无法使用本小程序。
              </Text>
            </View>

            <View className='px-6 pb-6 pt-1 flex gap-3'>
              <Button
                variant='outline'
                className='flex-1 border-[#C4A882] text-[#666666] rounded-3xl'
                onClick={() => {
                  // 只关闭弹窗，保持隐私状态，让用户必须同意才能继续使用
                  setShowPrivacyModal(false)
                }}
              >
                不同意
              </Button>
              <TaroButton
                className='flex-1 text-white font-bold rounded-3xl'
                style={{ backgroundColor: '#8B7355' }}
                openType='agreePrivacyAuthorization'
                onAgreePrivacyAuthorization={() => {
                  agreePrivacy()
                  setShowPrivacyModal(false)
                  setShowIntroModal(true)
                }}
                onClick={() => {
                  // H5 兼容：onAgreePrivacyAuthorization 在 H5 不生效，用 onClick兜底
                  agreePrivacy()
                  setShowPrivacyModal(false)
                  setShowIntroModal(true)
                }}
              >
                同意
              </TaroButton>
            </View>
          </View>
        </View>
      )}

      {/* 功能介绍弹窗 */}
      {showIntroModal && (
        <View
          className='fixed inset-0 flex items-center justify-center z-[999]'
          style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
        >
          <View
            className='bg-white mx-6 w-full max-w-sm overflow-hidden'
            style={{ borderRadius: '16px', maxHeight: '80vh' }}
          >
            <View className='px-6 py-5'>
              <Text className='block text-lg font-bold text-[#1A1A1A] text-center mb-1'>
                文影数理盘
              </Text>
              <Text className='block text-xs text-[#999999] text-center mb-4'>
                以文载道，以影观心
              </Text>

              <ScrollView scrollY style={{ maxHeight: '50vh' }}>
                <Text className='block text-sm text-[#666666] leading-relaxed mb-4'>
文影数理盘以中国传统数理学为基础，结合现代数字分析技术，通过生日、手机号、姓名三大维度解读性格特质与天赋优势。

{'\n\n'}• 输入生日，解读先天性格底色与命运走向
{'\n\n'}• 输入手机号后四位，洞悉日常行为模式
{'\n\n'}• 输入姓名，揭示姓名蕴含的隐藏信息
{'\n\n'}• 文颖专属成长方案，基于成长型数理解读因材施教

{'\n\n'}适用场景：自我探索、亲子教育、职业规划、人际沟通

{'\n\n'}免责声明：本解读仅供参考娱乐，不构成任何人生决策依据。
                </Text>
              </ScrollView>
            </View>

            <View className='px-6 pb-3'>
              <View className='flex items-center gap-2 mb-2' onClick={() => { setIntroNoToday(!introNoToday); if (!introNoToday) setIntroNoForever(false) }}>
                <View className='flex items-center justify-center' style={{ width: '18px', height: '18px', borderRadius: '4px', border: introNoToday ? 'none' : '1.5px solid #C4A882', backgroundColor: introNoToday ? '#8B7355' : 'transparent' }}>
                  {introNoToday && <Text className='block text-white text-xs'>✓</Text>}
                </View>
                <Text className='block text-xs text-[#666666]'>当天不再提示</Text>
              </View>
              <View className='flex items-center gap-2 mb-3' onClick={() => { setIntroNoForever(!introNoForever); if (!introNoForever) setIntroNoToday(false) }}>
                <View className='flex items-center justify-center' style={{ width: '18px', height: '18px', borderRadius: '4px', border: introNoForever ? 'none' : '1.5px solid #C4A882', backgroundColor: introNoForever ? '#8B7355' : 'transparent' }}>
                  {introNoForever && <Text className='block text-white text-xs'>✓</Text>}
                </View>
                <Text className='block text-xs text-[#666666]'>以后不再提示</Text>
              </View>
            </View>

            <View className='px-6 pb-6 pt-1'>
              <Button
                className='w-full text-white font-bold py-3 rounded-3xl text-base'
                style={{ backgroundColor: '#8B7355' }}
                onClick={() => {
                  dismissIntro('app_intro_dismissed', introNoToday, introNoForever)
                  setShowIntroModal(false)
                  setIntroNoToday(false)
                  setIntroNoForever(false)
                }}
              >
                我知道了
              </Button>
            </View>
          </View>
        </View>
      )}

      {/* 教育方案介绍弹窗 */}
      {showEduIntroModal && (
        <View
          className='fixed inset-0 flex items-center justify-center z-[999]'
          style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
        >
          <View
            className='bg-white mx-6 w-full max-w-sm overflow-hidden'
            style={{ borderRadius: '16px', maxHeight: '80vh' }}
          >
            <View className='px-6 py-5'>
              <Text className='block text-lg font-bold text-[#1A1A1A] text-center mb-1'>
                文影专属成长方案
              </Text>
              <Text className='block text-xs text-[#999999] text-center mb-4'>
                因材施教，读懂孩子本身
              </Text>

              <ScrollView scrollY style={{ maxHeight: '50vh' }}>
                <Text className='block text-sm text-[#666666] leading-relaxed mb-2'>
                  教育的核心，始于读懂孩子本身。每个孩子的天性独一无二，照搬大众化养育模式，极易错失培养时机、造成亲子隔阂。本文影专属成长方案依托专属体系完成深度拆解，围绕五大核心维度定制全套个性化教育方案。
                </Text>
                <Text className='block text-sm text-[#666666] leading-relaxed mb-1'>
                  一、剖析整体性格特点，摸清内在处事模式与情绪特质；
                </Text>
                <Text className='block text-sm text-[#666666] leading-relaxed mb-1'>
                  二、锁定核心天赋优势，明确孩子与生俱来的擅长领域；
                </Text>
                <Text className='block text-sm text-[#666666] leading-relaxed mb-1'>
                  三、制定专属学习规划与落地培养方式，适配自身特质高效提升；
                </Text>
                <Text className='block text-sm text-[#666666] leading-relaxed mb-1'>
                  四、提前铺垫长期事业发展方向，做好成长长线布局；
                </Text>
                <Text className='block text-sm text-[#666666] leading-relaxed mb-1'>
                  五、梳理阶段性成长课题，提前规避性格短板与成长隐患。
                </Text>
                <Text className='block text-sm text-[#666666] leading-relaxed mb-4'>
                  全程顺应天性因材施教，告别盲目焦虑式育儿，让家庭教育有据可依、方向清晰，最大化释放孩子潜能，打造贴合个人特质的完整成长路径。
                </Text>
              </ScrollView>
            </View>

            <View className='px-6 pb-3'>
              <View className='flex items-center gap-2 mb-2' onClick={() => { setEduIntroNoToday(!eduIntroNoToday); if (!eduIntroNoToday) setEduIntroNoForever(false) }}>
                <View className='flex items-center justify-center' style={{ width: '18px', height: '18px', borderRadius: '4px', border: eduIntroNoToday ? 'none' : '1.5px solid #C4A882', backgroundColor: eduIntroNoToday ? '#8B7355' : 'transparent' }}>
                  {eduIntroNoToday && <Text className='block text-white text-xs'>✓</Text>}
                </View>
                <Text className='block text-xs text-[#666666]'>当天不再提示</Text>
              </View>
              <View className='flex items-center gap-2 mb-3' onClick={() => { setEduIntroNoForever(!eduIntroNoForever); if (!eduIntroNoForever) setEduIntroNoToday(false) }}>
                <View className='flex items-center justify-center' style={{ width: '18px', height: '18px', borderRadius: '4px', border: eduIntroNoForever ? 'none' : '1.5px solid #C4A882', backgroundColor: eduIntroNoForever ? '#8B7355' : 'transparent' }}>
                  {eduIntroNoForever && <Text className='block text-white text-xs'>✓</Text>}
                </View>
                <Text className='block text-xs text-[#666666]'>以后不再提示</Text>
              </View>
            </View>

            <View className='px-6 pb-6 pt-1'>
              <Button
                className='w-full text-white font-bold py-3 rounded-3xl text-base'
                style={{ backgroundColor: '#6BC78F' }}
                onClick={() => {
                  dismissIntro('edu_intro_dismissed', eduIntroNoToday, eduIntroNoForever)
                  setShowEduIntroModal(false)
                  setEduIntroNoToday(false)
                  setEduIntroNoForever(false)
                }}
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
          className='fixed inset-0 flex items-center justify-center z-[999]'
          style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
        >
          <View className='bg-white mx-8 w-full max-w-xs p-6' style={{ borderRadius: '16px' }}>
            <Text className='block text-lg font-bold text-[#1A1A1A] text-center mb-2'>
              确定要退出吗？
            </Text>
            <Text className='block text-sm text-[#999999] text-center mb-6'>
              退出后需要重新打开小程序
            </Text>
            <View className='flex gap-3'>
              <Button
                variant='outline'
                className='flex-1 border-[#C4A882] text-[#666666] rounded-3xl'
                onClick={() => setShowExitConfirm(false)}
              >
                手滑了
              </Button>
              <Button
                className='flex-1 text-white rounded-3xl'
                style={{ backgroundColor: '#ef4444' }}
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
