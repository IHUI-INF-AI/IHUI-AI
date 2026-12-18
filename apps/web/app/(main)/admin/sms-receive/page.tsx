// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 管理员短信接码页面(对接 d1jiema 平台,后端 /api/admin/sms-receive/* 代理)。
 *
 * 使用流程:填短信关键词(keyWord,如【毛竹】验证码短信填"毛竹")→ 取号 →
 * 自动 5s 轮询取码(3 分钟超时)→ 收码复制验证码 → 释放/拉黑号码。
 * 附:查余额、发送短信、查历史(平台限频 1 次/分钟,60s 冷却)。
 */
'use client'

import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from 'sonner'
import {
  MessageSquareMore,
  RefreshCw,
  Smartphone,
  Copy,
  Trash2,
  Ban,
  Send,
  History,
  Loader2,
  ScrollText,
  Search,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { Input } from '@ihui/ui-react'
import { Label } from '@ihui/ui-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@ihui/ui-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ihui/ui-react'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useConfirm } from '@/hooks/use-confirm'
import { useDeadlineCountdown } from '@/hooks/use-deadline-countdown'
import {
  POLL_INTERVAL_MS,
  POLL_TIMEOUT_MS,
  USED_COOLDOWN_SECONDS,
  CARD_TYPES,
  EMPTY_GET_PHONE_FORM,
  HOT_MIN_RECORDS,
  fetchBalance,
  fetchPhone,
  fetchMessage,
  releasePhone,
  blockPhone,
  sendSms,
  fetchUsed,
  fetchUsedUnion,
  fetchPhoneHistory,
  fetchRelatedMsgs,
  fetchRelatedMsgsWithUnion,
  countRecentRecords,
  lookupUsedHistory,
  copyText,
} from './helpers'
import type {
  GetPhoneForm,
  MessageData,
  PhoneHistoryItem,
  PhonePlatformStat,
  SendSmsForm,
  UsedUnionData,
  UsedRecord,
} from './types'

// waiting=手动模式已取号,等待用户点「查询验证码」(不自动轮询);polling=自动筛新号的 5s 轮询
type Phase = 'idle' | 'waiting' | 'polling' | 'received' | 'timeout'

/** 自动筛新号轮次上限:防止全是已注册号时无限烧钱(每个验证码约 0.45 元) */
const MAX_AUTO_ROUNDS = 20

function cardTypeKey(value: string): 'cardAll' | 'cardReal' | 'cardVirtual' {
  if (value === CARD_TYPES[0]) return 'cardAll'
  if (value === CARD_TYPES[1]) return 'cardReal'
  return 'cardVirtual'
}

export default function SmsReceivePage() {
  const t = useTranslations('smsReceive')
  const locale = useLocale()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  // ── 余额 ──
  const [balance, setBalance] = React.useState<string | null>(null)
  const [balanceLoading, setBalanceLoading] = React.useState(false)
  const refreshBalance = React.useCallback(async () => {
    setBalanceLoading(true)
    try {
      setBalance(await fetchBalance())
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBalanceLoading(false)
    }
  }, [])
  React.useEffect(() => {
    void refreshBalance()
  }, [refreshBalance])

  // ── 取号表单 + 持有号码 ──
  const [form, setForm] = React.useState<GetPhoneForm>(EMPTY_GET_PHONE_FORM)
  const [getting, setGetting] = React.useState(false)
  // 手动查询验证码进行中(点「查询验证码」按钮时置位)
  const [querying, setQuerying] = React.useState(false)
  const [phone, setPhone] = React.useState<string | null>(null)
  const [keyWord, setKeyWord] = React.useState('')
  const [phase, setPhase] = React.useState<Phase>('idle')
  const [sms, setSms] = React.useState<MessageData | null>(null)

  // ── 自动筛新号:收码判定已注册(登录码)→自动拉黑换号继续筛,直到新号(注册码)停下 ──
  const [autoMode, setAutoMode] = React.useState(false)
  const [autoRound, setAutoRound] = React.useState(0)
  const [autoBlocked, setAutoBlocked] = React.useState(0)
  // pollSeed:自动换号后强制重启轮询 effect(phase 仍为 polling 时 setPhase 同值不会重跑)
  const [pollSeed, setPollSeed] = React.useState(0)

  // ── 弱化工具区折叠(发送短信+平台历史,默认收起) ──
  const [toolsOpen, setToolsOpen] = React.useState(false)

  // ── 发送短信 ──
  const [sendForm, setSendForm] = React.useState<SendSmsForm>({ toPhone: '', content: '' })
  const [sending, setSending] = React.useState(false)

  // ── 历史记录 ──
  const [usedItems, setUsedItems] = React.useState<UsedRecord[]>([])
  const [usedLoading, setUsedLoading] = React.useState(false)
  // 快照累积流水(2026-10-09 攻破 24h+100 条):纯本地库读,无平台限频
  const [usedUnion, setUsedUnion] = React.useState<UsedUnionData | null>(null)
  const [usedUnionError, setUsedUnionError] = React.useState<string | null>(null)
  const [usedUnionReload, setUsedUnionReload] = React.useState(0)
  const [cooldownDeadline, setCooldownDeadline] = React.useState<number | null>(null)
  const cooldown = useDeadlineCountdown(cooldownDeadline)

  // ── 号码台账(本地 sms_receive_history:这号接过什么码/是否注册过,不受平台 24h/100 条限制) ──
  const [phoneHistory, setPhoneHistory] = React.useState<PhoneHistoryItem[]>([])
  const [historyLoading, setHistoryLoading] = React.useState(false)
  // 本机累计使用次数(台账全量条数,不受最近 20 条截断)
  const [phoneHistoryTotal, setPhoneHistoryTotal] = React.useState(0)
  // 平台 × 用途全量计数(2026-10-09 机主要求:分平台显示登录/注册具体数)
  const [platformStats, setPlatformStats] = React.useState<PhonePlatformStat[]>([])
  // ── 平台接码热度(relatedMsgs 全局维度:该号被所有买家收码的次数) ──
  // totalUnion=本地快照累积并集(2026-10-09,可>12;null=快照失败降级旧口径)
  const [relatedStats, setRelatedStats] = React.useState<{
    total: number
    recent: number
    totalUnion: number | null
  } | null>(null)
  const refreshPhoneHistory = React.useCallback(async (p: string) => {
    setHistoryLoading(true)
    try {
      const { items, total, platformStats: stats } = await fetchPhoneHistory(p)
      setPhoneHistory(items)
      setPhoneHistoryTotal(total)
      setPlatformStats(stats)
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setHistoryLoading(false)
    }
  }, [])
  const refreshRelatedStats = React.useCallback(async (p: string) => {
    try {
      const d = await fetchRelatedMsgsWithUnion(p)
      setRelatedStats({
        total: d.items.length,
        recent: countRecentRecords(d.items),
        totalUnion: d.totalUnion ?? null,
      })
    } catch {
      // Hide heat stats on failure (fail-open).
      setRelatedStats(null)
    }
  }, [])

  // 平台用途分布行(2026-10-09 机主要求):trae/腾讯科技 恒显示,台账里出现过的其他平台追加在后
  const platformBreakdown = React.useMemo(() => {
    const acc = new Map<string, { login: number; register: number; other: number }>()
    for (const s of platformStats) {
      const rawKey = s.platform?.trim() || ''
      const key = rawKey === '\u817e\u8baf\u79d1\u6280' ? 'Tencent' : rawKey || '__other__'
      const e = acc.get(key) ?? { login: 0, register: 0, other: 0 }
      if (s.usageKind === 'login') e.login += s.count
      else if (s.usageKind === 'register') e.register += s.count
      else e.other += s.count
      acc.set(key, e)
    }
    const rows: Array<{ platform: string; login: number; register: number; other: number }> = []
    for (const p of ['trae', 'Tencent']) {
      const v = acc.get(p) ?? { login: 0, register: 0, other: 0 }
      rows.push({ platform: p, ...v })
    }
    for (const [k, v] of acc) {
      if (k !== 'trae' && k !== 'Tencent') rows.push({ platform: k, ...v })
    }
    return rows
  }, [platformStats])

  const pollTimer = React.useRef<ReturnType<typeof setInterval> | null>(null)
  const deadline = React.useRef(0)
  const pendingKey = React.useRef<{ phone: string; keyWord: string } | null>(null)
  // 自动筛新号 ref:轮询 tick 闭包内读取,不触发重渲染
  const autoModeRef = React.useRef(false)
  const autoRoundRef = React.useRef(0)
  const autoFormRef = React.useRef<GetPhoneForm>(EMPTY_GET_PHONE_FORM)
  // 防并发双推进:超时兜底与收码换号竞态时只允许一次 advanceAutoRound 在飞
  const autoAdvancingRef = React.useRef(false)

  const stopPolling = React.useCallback(() => {
    if (pollTimer.current) {
      clearInterval(pollTimer.current)
      pollTimer.current = null
    }
  }, [])

  // 自动筛新号零成本预筛(本地台账 + 平台流水 + 全局使用次数,全部免费):
  // ①本地台账有「登录码」记录 = 确认注册过 → 直接拉黑换下一个(防号池复用二次扣费);
  // ②本账号 24h 流水(GET /used,原文未打码)命中该号 = 近期已被本机消费过 → 不是新号,拉黑;
  // ③平台全局时间线该号被接码总数 ≥HOT_MIN_RECORDS = 被使用多次 → 不是新号,拉黑换下一个
  //   (2026-10-08 机主拍板:多次被用直接拉黑,不再「释放跳过」——释放会回池被反复取到)
  // 任何查询失败都视为无命中,不阻断流程(fail-open)
  const acquireAutoPhone = React.useCallback(async (): Promise<string> => {
    for (;;) {
      const p = await fetchPhone({ ...autoFormRef.current, phone: '' })
      const hist = (await fetchPhoneHistory(p).catch(() => ({ items: [], total: 0 }))).items
      const localLogin = hist.some((h) => h.usageKind === 'login')
      const usedHits = localLogin ? [] : await lookupUsedHistory(p).catch(() => [])
      const related =
        localLogin || usedHits.length > 0 ? [] : await fetchRelatedMsgs(p).catch(() => [])
      const totalUsed = related.length
      if (localLogin) {
        try {
          await blockPhone(p)
          setAutoBlocked((n) => n + 1)
          toast.info(t('autoLocalBlocked', { phone: p }))
        } catch {
          // 拉黑失败也不阻断换号
        }
      } else if (usedHits.length > 0) {
        try {
          await blockPhone(p)
          setAutoBlocked((n) => n + 1)
          const kinds = [...new Set(usedHits.map((u) => u.usageKind))]
          toast.info(t('autoUsedBlocked', { phone: p, kinds: kinds.join('/') }))
        } catch {
          // 拉黑失败也不阻断换号
        }
      } else if (totalUsed < HOT_MIN_RECORDS) {
        return p
      } else {
        try {
          await blockPhone(p)
          setAutoBlocked((n) => n + 1)
          toast.info(
            t('autoHotBlocked', { phone: p, count: totalUsed, min: HOT_MIN_RECORDS }),
          )
        } catch {
          // 拉黑失败也不阻断换号
        }
      }
      autoRoundRef.current += 1
      setAutoRound(autoRoundRef.current)
      if (autoRoundRef.current >= MAX_AUTO_ROUNDS) {
        throw new Error(
          t('autoRoundLimitFiltered', { max: MAX_AUTO_ROUNDS }),
        )
      }
    }
  }, [])

  // 自动筛新号推进:prev 号处置(已注册→拉黑 / 超时→释放) → 取下一个号 → 重启轮询。
  // 超时也换号:机主节奏慢于 3 分钟窗口时轮询停住会导致短信来了没人收,自动模式必须连续筛选
  const advanceAutoRound = React.useCallback(
    async (
      prevPhone: string,
      opts: { dispose: 'block' | 'release'; stopPhase: Phase; stopReason: string },
    ) => {
      // 防并发双触发:超时兜底与收码换号竞态时只允许一次推进(第二次调用直接忽略)
      if (autoAdvancingRef.current) return
      autoAdvancingRef.current = true
      try {
        if (autoRoundRef.current >= MAX_AUTO_ROUNDS) {
          setPhase(opts.stopPhase)
          toast.error(t('autoStopped', { reason: opts.stopReason, max: MAX_AUTO_ROUNDS }))
          return
        }
        if (opts.dispose === 'block') {
          try {
            await blockPhone(prevPhone)
            setAutoBlocked((n) => n + 1)
            toast.info(t('autoBlockedLogin', { phone: prevPhone }))
          } catch (e) {
            toast.error(t('blockFailedContinue', { error: (e as Error).message }))
          }
        } else {
          try {
            await releasePhone(prevPhone)
            toast.info(t('releaseTimeoutContinue', { phone: prevPhone }))
          } catch {
            // 释放失败不阻断换号(平台备注:失败跳过即可)
          }
        }
        try {
          const f = autoFormRef.current
          const p = await acquireAutoPhone()
          autoRoundRef.current += 1
          setAutoRound(autoRoundRef.current)
          setPhone(p)
          // 换号后刷新台账卡片:否则仍展示上一轮号码的接码记录(收码前不会自刷)
          void refreshPhoneHistory(p)
          void refreshRelatedStats(p)
          pendingKey.current = { phone: p, keyWord: f.keyWord.trim() }
          setSms(null)
          deadline.current = Date.now() + POLL_TIMEOUT_MS
          setPhase('polling')
          setPollSeed((s) => s + 1)
          toast.success(t('swappedPhone', { phone: p, round: autoRoundRef.current }))
        } catch (e) {
          setPhase(opts.stopPhase)
          toast.error(t('swapFailed', { error: (e as Error).message }))
        }
      } finally {
        autoAdvancingRef.current = false
      }
    },
    [refreshPhoneHistory, refreshRelatedStats, acquireAutoPhone],
  )

  // 轮询取码:5s 间隔,3 分钟超时自动停(防忘停空烧计费);收到短信立即停
  React.useEffect(() => {
    if (phase !== 'polling') return
    const tick = async () => {
      const target = pendingKey.current
      if (!target) return
      // 超时前置检查:必须放在 fetch 之前 —— 请求持续失败时 catch 会吞错,
      // 超时判断若在 await 之后则永不可达(僵尸轮询,自动换号失效根因)
      if (Date.now() > deadline.current) {
        stopPolling()
        if (autoModeRef.current) {
          void advanceAutoRound(target.phone, {
            dispose: 'release',
            stopPhase: 'timeout',
            stopReason: t('autoStopNoSms', { max: MAX_AUTO_ROUNDS }),
          })
        } else {
          setPhase('timeout')
          toast.error(t('waitTimeout', { minutes: POLL_TIMEOUT_MS / 60000 }))
        }
        return
      }
      try {
        const d = await fetchMessage(target.phone, target.keyWord)
        // 防串轮:等待期间已换号/重取号,本轮滞留结果作废
        if (pendingKey.current !== target) return
        if (d.status === 'received') {
          stopPolling()
          setSms(d)
          void refreshPhoneHistory(target.phone)
          // 用途分流:注册=新号(收口) / 登录=已注册过(自动模式下拉黑换号继续筛) / 其他=人工判断
          if (d.usageKind === 'register') {
            setPhase('received')
            toast.success(d.code ? t('newPhoneCode', { code: d.code }) : t('newPhoneReceived'))
            return
          }
          if (d.usageKind === 'login' && autoModeRef.current) {
            void advanceAutoRound(target.phone, {
              dispose: 'block',
              stopPhase: 'received',
              stopReason: t('autoStopNoNewPhone', { max: MAX_AUTO_ROUNDS }),
            })
            return
          }
          setPhase('received')
          if (d.usageKind === 'login') toast.info(t('loginCodeReceived'))
          else toast.info(t('otherSmsReceived'))
          return
        }
      } catch {
        // 单次失败不中断轮询,由下一 tick 的超时前置检查兜底
      }
    }
    void tick()
    pollTimer.current = setInterval(() => void tick(), POLL_INTERVAL_MS)
    return stopPolling
  }, [phase, pollSeed, stopPolling, refreshPhoneHistory, advanceAutoRound])

  // 历史记录 60s 冷却倒计时:按墙钟截止戳派生(useDeadlineCountdown),不再自建 interval

  React.useEffect(() => stopPolling, [stopPolling])

  async function handleGetPhone(e: React.FormEvent) {
    e.preventDefault()
    if (!form.keyWord.trim()) {
      toast.error(t('keywordRequired'))
      return
    }
    setGetting(true)
    try {
      // 自动筛新号模式下忽略指定号码(自动换号也随机,避免指定号死循环)
      const f = autoMode ? { ...form, phone: '' } : form
      autoModeRef.current = autoMode
      autoFormRef.current = f
      autoRoundRef.current = 1
      setAutoRound(1)
      // 拉黑计数在筛选开始时清零(会话内累计)——不能放在 await 之后,否则会把
      // acquireAutoPhone 过程中累积的计数在落号瞬间抹掉(2026-10-08 E2E 实证 bug)
      setAutoBlocked(0)
      // 自动模式走零成本预筛取号:本地台账命中已注册直接拉黑重取,轮次在其上累加
      const p = autoMode ? await acquireAutoPhone() : await fetchPhone(f)
      setPhone(p)
      setKeyWord(form.keyWord.trim())
      pendingKey.current = { phone: p, keyWord: form.keyWord.trim() }
      setSms(null)
      if (autoMode) {
        // 自动筛新号:轮询是机制必需(收码→判定注册/登录→自动拉黑换号)
        deadline.current = Date.now() + POLL_TIMEOUT_MS
        setPhase('polling')
        setPollSeed((s) => s + 1)
      } else {
        // 手动模式:不自动轮询(省频率计费),由用户发完短信后点「查询验证码」
        setPhase('waiting')
      }
      toast.success(
        autoMode
          ? t('gotPhoneAuto', { phone: p, round: autoRoundRef.current })
          : t('gotPhoneManual', { phone: p }),
      )
      void refreshPhoneHistory(p)
      void refreshRelatedStats(p)
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setGetting(false)
    }
  }

  /** 手动查询验证码:点一次查一次(pending 可再点),不自动轮询 */
  async function handleQueryOnce() {
    if (!phone) return
    setQuerying(true)
    try {
      const d = await fetchMessage(phone, keyWord)
      setSms(d)
      if (d.status === 'received') {
        setPhase('received')
      } else {
        setPhase('waiting') // Not received yet; user may query again.
      }
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setQuerying(false)
    }
  }

  async function handleRelease() {
    if (!phone) return
    if (!(await confirm({ title: t('confirmRelease', { phone }) }))) return
    stopPolling()
    autoModeRef.current = false
    try {
      await releasePhone(phone)
      setPhase('idle')
      toast.success(t('released'))
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  async function handleBlock() {
    if (!phone) return
    if (!(await confirm({ title: t('confirmBlock', { phone }) }))) return
    stopPolling()
    autoModeRef.current = false
    try {
      await blockPhone(phone)
      setPhase('idle')
      toast.success(t('blocked'))
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault()
    if (!phone) {
      toast.error(t('phoneRequiredForSend'))
      return
    }
    if (!sendForm.toPhone.trim() || !sendForm.content.trim()) {
      toast.error(t('sendFieldsRequired'))
      return
    }
    setSending(true)
    try {
      await sendSms(phone, sendForm.toPhone.trim(), sendForm.content.trim())
      toast.success(t('sendSuccess'))
      setSendForm({ toPhone: '', content: '' })
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setSending(false)
    }
  }

  async function handleFetchUsed() {
    setUsedLoading(true)
    try {
      setUsedItems(await fetchUsed())
      setUsedUnion(await fetchUsedUnion())
      setUsedUnionError(null)
      setCooldownDeadline(Date.now() + USED_COOLDOWN_SECONDS * 1000)
    } catch (e) {
      setUsedUnionError((e as Error).message)
      toast.error((e as Error).message)
    } finally {
      setUsedLoading(false)
    }
  }

  // 快照累积流水(2026-10-09 攻破 24h+100 条):工具卡展开时加载一次,查询历史后刷新
  React.useEffect(() => {
    if (!toolsOpen) return
    let cancelled = false
    fetchUsedUnion()
      .then((d) => {
        if (!cancelled) {
          setUsedUnion(d)
          setUsedUnionError(null)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setUsedUnionError(err instanceof Error ? err.message : t('loadFailed'))
        }
      })
    return () => {
      cancelled = true
    }
  }, [toolsOpen, usedUnionReload])

  return (
    <AdminPageContainer>
      <div className="flex items-center justify-between">
        <AdminPageTitle className="flex items-center gap-2">
          <MessageSquareMore className="h-6 w-6 text-primary" />
          {t('title')}
        </AdminPageTitle>
        <div className="flex items-center gap-2 text-body text-muted-foreground">
          {t('balanceLabel')}
          {balanceLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : balance !== null ? (
            <span className="font-mono font-semibold text-foreground">{balance}</span>
          ) : (
            '—'
          )}
          <Button variant="outline" size="sm" onClick={() => void refreshBalance()}>
            <RefreshCw className="h-4 w-4" />
            {t('refresh')}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* 取号 + 取码 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="h-4 w-4" />
              {t('mainCardTitle')}
            </CardTitle>
            <CardDescription>
              {t('mainCardDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleGetPhone} className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="keyWord">{t('keywordLabel')}</Label>
                <Input
                  id="keyWord"
                  value={form.keyWord}
                  onChange={(e) => setForm({ ...form, keyWord: e.target.value })}
                  placeholder={t('keywordPlaceholder')}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>{t('cardTypeLabel')}</Label>
                  <Select
                    value={form.cardType}
                    onValueChange={(v) =>
                      setForm({ ...form, cardType: v as GetPhoneForm['cardType'] })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CARD_TYPES.map((cardType) => (
                        <SelectItem key={cardType} value={cardType}>
                          {t(cardTypeKey(cardType))}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="province">{t('provinceLabel')}</Label>
                  <Input
                    id="province"
                    value={form.province}
                    onChange={(e) => setForm({ ...form, province: e.target.value })}
                    placeholder={t('provincePlaceholder')}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="specPhone">{t('specPhoneLabel')}</Label>
                <Input
                  id="specPhone"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder={autoMode ? t('specPhoneAutoPlaceholder') : t('specPhonePlaceholder')}
                  disabled={autoMode}
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-body">
                <input
                  type="checkbox"
                  checked={autoMode}
                  onChange={(e) => {
                    setAutoMode(e.target.checked)
                    autoModeRef.current = e.target.checked
                    if (e.target.checked) setForm((f) => ({ ...f, phone: '' }))
                  }}
                  className="h-4 w-4"
                  disabled={phase === 'polling' || phase === 'waiting'}
                />
                {t('autoModeLabel', { max: MAX_AUTO_ROUNDS })}
              </label>
              <Button type="submit" className="w-full" disabled={getting || phase === 'polling'}>
                {getting && <Loader2 className="h-4 w-4 animate-spin" />}
                {t('getPhone')}
              </Button>
            </form>

            {phone && (
              <div className="space-y-3 rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <span className="text-body text-muted-foreground">{t('currentPhone')}</span>
                  <span className="font-mono text-lg font-bold">{phone}</span>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      if (await copyText(phone)) toast.success(t('phoneCopied'))
                    }}
                  >
                    <Copy className="h-4 w-4" />
                    {t('copyPhone')}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => void handleRelease()}>
                    <Trash2 className="h-4 w-4" />
                    {t('release')}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => void handleBlock()}>
                    <Ban className="h-4 w-4" />
                    {t('block')}
                  </Button>
                </div>

                {phase === 'polling' && (
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-body text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t('waitingSms', { keyword: keyWord, seconds: POLL_INTERVAL_MS / 1000 })}
                    </div>
                    {autoRound > 0 && (
                      <div className="rounded-md bg-sky-500/10 p-2 text-body text-sky-600">
                        {t('autoProgressPrefix', { round: autoRound, blocked: autoBlocked })}
                        <span className="font-mono font-bold">{phone}</span>
                        {t('autoProgressSuffix', { keyword: keyWord })}
                      </div>
                    )}
                  </div>
                )}
                {phase === 'waiting' && (
                  <div className="space-y-2">
                    <div className="text-body text-muted-foreground">
                      {t('manualGotPrefix')}
                      <span className="font-mono font-bold">{phone}</span>
                      {t('manualGotSuffix', { keyword: keyWord })}
                    </div>
                    {sms?.status === 'pending' && (
                      <div className="rounded-md bg-amber-500/15 p-2 text-body text-amber-600">
                        {t('smsNotYet')}
                      </div>
                    )}
                    <Button size="sm" disabled={querying} onClick={() => void handleQueryOnce()}>
                      {querying ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Search className="h-4 w-4" />
                      )}
                      {t('queryCode')}
                    </Button>
                  </div>
                )}
                {phase === 'timeout' && (
                  <div className="text-body text-destructive">
                    {autoRound > 0
                      ? t('autoStoppedNoSmsUi', { round: autoRound })
                      : t('timeoutUi')}
                  </div>
                )}
                {phase === 'received' && sms?.status === 'received' && (
                  <div className="space-y-2">
                    {sms.usageKind === 'login' && (
                      <div className="rounded-md bg-amber-500/15 p-2 text-body text-amber-600">
                        {t('loginCodeNotice', { platform: sms.platform ? `【${sms.platform}】` : t('thisPlatform') })}
                      </div>
                    )}
                    {sms.usageKind === 'register' && (
                      <div className="rounded-md bg-emerald-500/15 p-2 text-body text-emerald-600">
                        {t('registerCodeNotice', { platform: sms.platform ? `:${sms.platform}` : '' })}
                      </div>
                    )}
                    {sms.code && (
                      <div className="flex items-center justify-between rounded-md bg-primary/10 p-3">
                        <span className="font-mono text-display font-bold tracking-widest text-primary">
                          {sms.code}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={async () => {
                            if (await copyText(sms.code ?? '')) toast.success(t('codeCopied'))
                          }}
                        >
                          <Copy className="h-4 w-4" />
                          {t('copyCode')}
                        </Button>
                      </div>
                    )}
                    <p className="rounded-md bg-muted p-3 text-body break-all">{sms.raw}</p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 号码接码台账(本地留痕,收码即记) — 与取号并列为两大主区 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ScrollText className="h-4 w-4" />
              {t('ledgerTitle')}
            </CardTitle>
            <CardDescription>
              {t('ledgerDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {phone && relatedStats && (
              <div className="space-y-1.5 rounded-md p-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-md bg-muted/60 px-1 py-2">
                    <div
                      className={`text-lg font-bold leading-tight ${(relatedStats.totalUnion ?? relatedStats.total) === 0 ? 'text-emerald-600' : 'text-amber-600'}`}
                    >
                      {(relatedStats.totalUnion ?? relatedStats.total) === 0
                        ? t('neverReceived')
                        : t('timesCount', { count: relatedStats.totalUnion ?? relatedStats.total })}
                    </div>
                    <div className="text-label text-muted-foreground">{t('globalTotalLabel')}</div>
                  </div>
                  <div className="rounded-md bg-muted/60 px-1 py-2">
                    <div className="text-lg font-bold leading-tight text-amber-600">
                      {t('timesCount', { count: relatedStats.recent })}
                    </div>
                    <div className="text-label text-muted-foreground">{t('recentHeatLabel')}</div>
                  </div>
                  <div className="rounded-md bg-muted/60 px-1 py-2">
                    <div className="text-lg font-bold leading-tight text-primary">
                      {t('timesCount', { count: phoneHistoryTotal })}
                    </div>
                    <div className="text-label text-muted-foreground">{t('localTotalLabel')}</div>
                  </div>
                </div>
                <p className="text-label text-muted-foreground">
                  {(relatedStats.totalUnion ?? relatedStats.total) === 0
                    ? t('zeroGlobalNote')
                    : t('cumulativeNote')}
                </p>
              </div>
            )}
            {/* 平台用途分布(2026-10-09 机主要求:trae/腾讯科技 分平台显示登录/注册具体数,本机台账全量口径) */}
            {phone && (
              <div className="space-y-1.5 rounded-md p-3">
                <div className="text-label font-semibold text-muted-foreground">
                  {t('platformDistribution')}
                </div>
                <div className="flex flex-wrap gap-2">
                  {platformBreakdown.map((row) => {
                    const allZero = row.login === 0 && row.register === 0 && row.other === 0
                    return (
                      <div
                        key={row.platform}
                        className={`rounded-md px-2 py-1.5 text-body ${allZero ? 'bg-muted/60 text-muted-foreground' : 'bg-primary/10'}`}
                      >
                        <span className="font-semibold">【{row.platform === '__other__' ? t('usageOther') : row.platform}】</span>
                        {t('usageLogin')} <span className="font-mono font-bold">{row.login}</span> · {t('usageRegister')}{' '}
                        <span className="font-mono font-bold">{row.register}</span>
                        {row.other > 0 && (
                          <>
                            {' '}
                            · {t('usageOther')} <span className="font-mono">{row.other}</span>
                          </>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
            {!phone ? (
              <p className="text-body text-muted-foreground">{t('historyPlaceholder')}</p>
            ) : phoneHistory.length === 0 ? (
              <p className="text-body text-muted-foreground">
                {historyLoading
                  ? t('querying')
                  : t('historyEmpty')}
              </p>
            ) : (
              <div className="max-h-64 space-y-2 overflow-auto">
                {phoneHistory.map((h) => (
                  <div key={h.id} className="rounded-md p-2 text-body">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-label text-muted-foreground">
                        {new Date(h.receivedAt).toLocaleString(locale, { hour12: false })}
                      </span>
                      {h.platform && (
                        <span className="text-label font-semibold">【{h.platform}】</span>
                      )}
                      <UsageTag kind={h.usageKind} />
                      {h.smsCode && (
                        <span className="font-mono font-bold text-primary">{h.smsCode}</span>
                      )}
                      {h.keyword && (
                        <span className="text-label text-muted-foreground">{t('keywordPrefix', { keyword: h.keyword })}</span>
                      )}
                    </div>
                    <p className="mt-1 truncate text-label text-muted-foreground" title={h.smsRaw}>
                      {h.smsRaw}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 弱化工具区:发送短信 + 平台历史(低频辅助功能,默认收起) */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <button
              type="button"
              onClick={() => setToolsOpen((o) => !o)}
              aria-expanded={toolsOpen}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <div className="space-y-1.5">
                <CardTitle className="flex items-center gap-2">
                  <MessageSquareMore className="h-4 w-4" />
                  {t('moreToolsTitle')}
                </CardTitle>
                <CardDescription>{t('moreToolsDesc')}</CardDescription>
              </div>
              {toolsOpen ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
              )}
            </button>
          </CardHeader>
          {toolsOpen && (
            <CardContent className="grid gap-4 md:grid-cols-2">
              <section className="space-y-3">
                <h3 className="flex items-center gap-2 section-title-sm">
                  <Send className="h-4 w-4" />
                  {t('sendSmsTitle')}
                </h3>
                <p className="text-label text-muted-foreground">
                  {t('sendSmsDesc')}
                </p>
                <form onSubmit={handleSend} className="space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor="toPhone">{t('toPhoneLabel')}</Label>
                    <Input
                      id="toPhone"
                      value={sendForm.toPhone}
                      onChange={(e) => setSendForm({ ...sendForm, toPhone: e.target.value })}
                      placeholder="1069xxxxxxxx"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="content">{t('contentLabel')}</Label>
                    <Input
                      id="content"
                      value={sendForm.content}
                      onChange={(e) => setSendForm({ ...sendForm, content: e.target.value })}
                      placeholder={t('contentPlaceholder')}
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="outline"
                    className="w-full"
                    disabled={sending || !phone}
                  >
                    {sending && <Loader2 className="h-4 w-4 animate-spin" />}
                    {t('send')}
                  </Button>
                </form>
              </section>
              <section className="space-y-3">
                <h3 className="flex items-center gap-2 section-title-sm">
                  <History className="h-4 w-4" />
                  {t('platformHistoryTitle')}
                  {usedUnion && (
                    <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-label font-semibold text-primary">
                      {t('localAccumulated', { total: usedUnion.total })}
                    </span>
                  )}
                </h3>
                <div className="space-y-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleFetchUsed()}
                    disabled={usedLoading || cooldown > 0}
                  >
                    {usedLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4" />
                    )}
                    {cooldown > 0 ? t('cooldown', { seconds: cooldown }) : t('queryHistory')}
                  </Button>
                  {usedUnionError && (
                    <ErrorState
                      dense
                      message={t('localAccumulatedFailed')}
                      hint={usedUnionError}
                      onRetry={() => setUsedUnionReload((value) => value + 1)}
                    />
                  )}
                  {usedItems.length > 0 && (
                    <div className="max-h-48 space-y-1 overflow-auto">
                      {usedItems.map((u, i) => (
                        <div key={`${u.phone}-${i}`} className="rounded-md bg-muted p-2 text-label">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-semibold">{u.phone}</span>
                            <span className="text-muted-foreground">{t('feeLabel', { fee: u.fee })}</span>
                            {u.platform && <span className="font-semibold">【{u.platform}】</span>}
                            <UsageTag kind={u.usageKind} />
                          </div>
                          <p className="mt-1 truncate text-muted-foreground" title={u.text}>
                            {u.text}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                  {usedUnion && usedUnion.items.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-label text-muted-foreground">
                        {t('accumulatedDesc', { recent: usedUnion.items.length, total: usedUnion.total })}
                      </p>
                      <div className="max-h-48 space-y-1 overflow-auto">
                        {usedUnion.items.map((u) => (
                          <div
                            key={u.id}
                            className="rounded-md border border-stroke-selected bg-primary/5 p-2 text-label"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-semibold">{u.phone}</span>
                              <span className="text-muted-foreground">{t('feeLabel', { fee: u.fee })}</span>
                              {u.platform && (
                                <span className="font-semibold">【{u.platform}】</span>
                              )}
                              <UsageTag kind={u.usageKind} />
                              <span className="text-muted-foreground">
                                {new Date(u.firstSeenAt).toLocaleString(locale, { hour12: false })}
                              </span>
                            </div>
                            <p className="mt-1 truncate text-muted-foreground" title={u.text}>
                              {u.text}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </CardContent>
          )}
        </Card>
      </div>

      <p className="text-label text-muted-foreground">
        {t('apiFooter')}
      </p>

      <ConfirmDialogRenderer />
    </AdminPageContainer>
  )
}

/** 台账用途小标签:注册=新号首次接码 / 登录=该号已注册过该平台 */
function UsageTag({ kind }: { kind: PhoneHistoryItem['usageKind'] }) {
  const t = useTranslations('smsReceive')
  if (kind === 'register')
    return (
      <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-label text-emerald-600">
        {t('usageRegister')}
      </span>
    )
  if (kind === 'login')
    return (
      <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-label text-amber-600">
        {t('usageLoginRegistered')}
      </span>
    )
  return (
    <span className="rounded-md bg-muted px-1.5 py-0.5 text-label text-muted-foreground">{t('usageOther')}</span>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
