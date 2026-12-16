// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * DeveloperConsoleScreen — 开发者控制台（原生）。
 *
 * 对应 Web 七页：`/developer`（首页）、`/developer/logs`、`/developer/billing`、
 * `/developer/api-docs`、`/developer/webhooks`、`/developer/relay`、
 * `/developer/relay/keys`。端点与 Web 同源：
 *   · `/api/developer/logs?status=&keyword=`  调用日志（含状态码与耗时）
 *   · `/api/developer/billing`                账单与支付方式
 *   · `/api/developer/webhooks/subscriptions` Webhook 订阅（可新增/删除）
 *   · `/api/developer/relay/keys`             中转密钥台账
 *   · `/api/developer/relay/usage?groupBy=model` 用量汇总
 * API 文档是静态端点清单，直接内置（与 Web 同源同文，不打网络）。
 * 手机端提供各分节的查询、Webhook 增删与密钥台账查看，常用操作均在 App 内完成。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRoute, useNavigation } from '@react-navigation/native'
import type { RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { PageShell, getTokens } from '@ihui/rn-app'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Input, Refreshable, Tappable } from '@ihui/ui-native'
import { formatPriceCny } from '@ihui/shared/utils/format'
import { ChevronRight } from 'lucide-react-native'
import { useTheme } from '../context/ThemeContext'
import { appAlert } from '../components/BottomPops'
import { useDeepLinkSubPath } from '../lib/deep-link-path'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

export type DeveloperSection =
  | 'overview'
  | 'logs'
  | 'billing'
  | 'api-docs'
  | 'webhooks'
  | 'relay'
  | 'relay-subscriptions'
  | 'sandbox'
  | 'guides'
  | 'account'

export const SECTIONS: readonly { key: DeveloperSection; label: string }[] = [
  { key: 'overview', label: '概览' },
  { key: 'logs', label: '调用日志' },
  { key: 'billing', label: '账单' },
  { key: 'api-docs', label: 'API 文档' },
  { key: 'webhooks', label: 'Webhook' },
  { key: 'relay', label: '中转密钥' },
  { key: 'relay-subscriptions', label: '订阅方案' },
  { key: 'sandbox', label: '沙箱' },
  { key: 'guides', label: '指南' },
  { key: 'account', label: '账号' },
]

/**
 * 静态深链别名 → 分节。
 *
 * 别名表来自 `linking.screens.generated.ts` 的 `DeveloperConsole.alias`：静态别名只决定
 * "打开哪块屏幕"，不产生路由参数。`/developer/relay/subscriptions` 拆下来的子段是
 * `relay/subscriptions`（斜杠），而分节 key 是 `relay-subscriptions`（连字符），直接按 key
 * 比对永远落空 —— 2026-12-15 真机实测就停在概览。这里把别名显式映射回 key，缺一条就是一处死链。
 */
export const SECTION_ALIASES: Readonly<Record<string, DeveloperSection>> = {
  // `developer/ide` 是这块屏自己的主路径（进来就是控制台首页），没有更细的段可落。
  ide: 'overview',
  api: 'api-docs',
  'api-docs': 'api-docs',
  capabilities: 'guides',
  'error-codes': 'guides',
  pricing: 'guides',
  'relay/benefits': 'guides',
  versions: 'guides',
  'relay/keys': 'relay',
  'relay/usage': 'relay',
  'relay/subscriptions': 'relay-subscriptions',
}

interface GuideItem {
  key: string
  title: string
  desc: string
  route?: keyof RootStackParamList
}

/** 开发者静态说明页（与 Web /developer 下的意见书页同文，改动时两处同批） */
const GUIDES: readonly GuideItem[] = [
  {
    key: 'capabilities',
    title: '能力清单',
    desc: '对话补全、向量化、文生图与工具调用各自支持什么，哪些模型可按需切换。',
  },
  {
    key: 'error-codes',
    title: '错误码',
    desc: '429 限流、401 鉴权失败、402 额度不足、5xx 服务异常的判定与重试建议。',
  },
  {
    key: 'ide',
    title: 'IDE 接入',
    desc: 'VS Code / JetBrains 插件里填 Base URL 与 API Key 即可用本服务做补全。',
  },
  {
    key: 'pricing',
    title: '开发者价格',
    desc: '按 token 计费的口径与各档套餐差异，账单页可看到逐笔明细。',
    route: 'ModelsPricing',
  },
  { key: 'versions', title: '版本记录', desc: 'API 版本变更与兼容性说明。' },
  {
    key: 'relay-benefits',
    title: '中转线路权益',
    desc: '多线路中转的可用性、速率上限与额度共享方式。',
  },
  {
    key: 'sandbox',
    title: '沙箱环境',
    desc: '沙箱 Key 用于联调，可设自动运行与错误上报偏好。',
    route: 'DeveloperSettings',
  },
]

/** 开发者账号族入口：每条都指向原生屏，不在 App 内重复做表单 */
const ACCOUNT_ENTRIES: readonly GuideItem[] = [
  {
    key: 'settings',
    title: '开发者设置',
    desc: '资料、默认版本与沙箱偏好。',
    route: 'DeveloperSettings',
  },
  { key: 'limits', title: '配额与限流', desc: 'QPS、并发与日额度现状。', route: 'DeveloperLimits' },
  {
    key: 'notifications',
    title: '开发者通知',
    desc: '故障、额度、审核三类通知的接收设置。',
    route: 'DeveloperNotifications',
  },
  {
    key: 'conversations',
    title: '会话记录',
    desc: '按 Key 维度的调用会话回看。',
    route: 'DeveloperConversations',
  },
  { key: 'team', title: '团队成员', desc: '成员与角色，Key 归属分配。', route: 'Team' },
  {
    key: 'subscription',
    title: '开发者订阅',
    desc: '订阅制线路、到期时间与续费。',
    route: 'Subscriptions',
  },
  {
    key: 'enterprise',
    title: '企业资质',
    desc: '发票申请与对公结算信息。',
    route: 'VipEnterprise',
  },
]

/** 静态端点清单，与 Web /developer/api-docs 同源（改动时两处同批） */
const API_ENDPOINTS: readonly { method: string; path: string; desc: string }[] = [
  { method: 'GET', path: '/api/public/status/overview', desc: '服务总览状态' },
  { method: 'GET', path: '/api/public/status/models', desc: '各模型可用性' },
  { method: 'GET', path: '/api/public/status/incidents', desc: '故障事件时间线' },
  { method: 'POST', path: '/v1/chat/completions', desc: '对话补全（OpenAI 兼容）' },
  { method: 'POST', path: '/v1/embeddings', desc: '向量化' },
  { method: 'POST', path: '/v1/images/generations', desc: '文生图' },
]

interface LogRow {
  id?: string
  method?: string
  path?: string
  statusCode?: number
  duration?: number
  createdAt?: string
}

interface BillRow {
  id?: string
  invoiceNo?: string
  amount?: number
  period?: string
  status?: string
}

interface HookRow {
  id: string
  url?: string
  event?: string
  active?: boolean
}

interface RelayKeyRow {
  id: string
  name?: string
  status?: string
  rateLimit?: number
  tokenBalance?: number
  tokenUsedTotal?: number
  lastUsedAt?: string | null
}

interface UsageSummary {
  summary?: { totalCalls?: number; totalTokens?: number; totalCostCents?: number }
}

/** GET /api/developer/sandbox — 沙箱环境快照(密钥/订阅/Webhook 真实计数,只读) */
interface SandboxSnapshot {
  environment?: string
  generatedAt?: string
  keys?: { total?: number; active?: number; firstActiveKey?: string | null }
  developerSubscription?: { pricingId?: string; period?: string; endTime?: string } | null
  apiSubscription?: {
    planName?: string
    status?: string
    endAt?: string
    dailyTokenLimit?: number
    weeklyTokenLimit?: number
    monthlyTokenLimit?: number
  } | null
  webhookCount?: number
}

/** GET /api/developer/relay/subscriptions 里的方案卡(与 web 同源字段子集) */
interface RelayPlanRow {
  id: string
  name?: string
  description?: string | null
  price?: number
  originalPrice?: number
  validityDays?: number
  dailyTokenLimit?: number
  features?: string[]
}

/** GET /api/developer/relay/subscriptions — 当前订阅状态 + 可订阅方案 */
interface RelaySubsView {
  status?: {
    activePlan?: RelayPlanRow | null
    remainingTokens?: number
    subscription?: { endTime?: string; planName?: string } | null
  }
  plans?: RelayPlanRow[]
}

const STATUS_FILTERS = ['all', '2xx', '4xx', '5xx'] as const

/**
 * 2026-12-15：此前签名是 `({ section = 'overview' }: { section?: DeveloperSection })`，
 * 但 `component={}` 挂载时传入的是 React Navigation 的 route/navigation，没有顶层 section，
 * 等于永远落概览；公司能力库改接原生后必须真正读到 route.params.section。改法同 AdminConsoleScreen。
 */
export function DeveloperConsoleScreen() {
  const route =
    useRoute<
      RouteProp<Record<'DeveloperConsole', { section?: DeveloperSection }>, 'DeveloperConsole'>
    >()
  const section: DeveloperSection = route.params?.section ?? 'overview'
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const [active, setActive] = useState<DeveloperSection>(section)

  // 同 AdminConsoleScreen：深链 `ihui://developer/billing` 在 linking 里命中的是静态别名，
  // 不产生路由参数，光靠 route.params 拿不到段。这里补读原始 URL，params 优先；
  // 深链段不在 8 个 section 里（例如 /developer/error-codes 是指南里的条目）就保持默认。
  const deepLinkSection = useDeepLinkSubPath('developer')
  useEffect(() => {
    if (route.params?.section || !deepLinkSection) return
    const key = SECTION_ALIASES[deepLinkSection] ?? deepLinkSection
    const hit = SECTIONS.find((item) => item.key === key)
    if (hit) setActive(hit.key)
  }, [route.params?.section, deepLinkSection])
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>('all')
  const [keyword, setKeyword] = useState('')

  const [logs, setLogs] = useState<LogRow[]>([])
  const [bills, setBills] = useState<BillRow[]>([])
  const [hooks, setHooks] = useState<HookRow[]>([])
  const [keys, setKeys] = useState<RelayKeyRow[]>([])
  const [usage, setUsage] = useState<UsageSummary | null>(null)
  const [sandbox, setSandbox] = useState<SandboxSnapshot | null>(null)
  const [subs, setSubs] = useState<RelaySubsView | null>(null)
  const [newHookUrl, setNewHookUrl] = useState('')
  const [newKeyName, setNewKeyName] = useState('')
  const [issuedCredential, setIssuedCredential] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    setNotice(null)
    try {
      if (active === 'logs') {
        const qs = new URLSearchParams({ status: statusFilter, keyword: keyword.trim() })
        const res = await fetchApi<{ list?: LogRow[] }>(`/api/developer/logs?${qs.toString()}`)
        if (!res.success) throw new Error(res.error || '日志接口返回失败')
        setLogs(res.data?.list ?? [])
      } else if (active === 'billing') {
        const res = await fetchApi<{ bills?: BillRow[] }>('/api/developer/billing')
        if (!res.success) throw new Error(res.error || '账单接口返回失败')
        setBills(res.data?.bills ?? [])
      } else if (active === 'webhooks') {
        const res = await fetchApi<HookRow[]>('/api/developer/webhooks/subscriptions')
        if (!res.success) throw new Error(res.error || 'Webhook 接口返回失败')
        setHooks(Array.isArray(res.data) ? res.data : [])
      } else if (active === 'relay') {
        const [keysRes, usageRes] = await Promise.all([
          fetchApi<{ list?: RelayKeyRow[] }>('/api/developer/relay/keys'),
          fetchApi<UsageSummary>('/api/developer/relay/usage?groupBy=model'),
        ])
        if (!keysRes.success) throw new Error(keysRes.error || '密钥接口返回失败')
        setKeys(keysRes.data?.list ?? [])
        setUsage(usageRes.success ? (usageRes.data ?? null) : null)
      } else if (active === 'relay-subscriptions') {
        const res = await fetchApi<RelaySubsView>('/api/developer/relay/subscriptions')
        if (!res.success) throw new Error(res.error || '订阅接口返回失败')
        setSubs(res.data ?? null)
      } else if (active === 'sandbox') {
        const res = await fetchApi<SandboxSnapshot>('/api/developer/sandbox')
        if (!res.success) throw new Error(res.error || '沙箱接口返回失败')
        setSandbox(res.data ?? null)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [active, statusFilter, keyword])

  useEffect(() => {
    void load()
  }, [load])

  const relayPlans = subs?.plans ?? []

  const addHook = useCallback(async () => {
    const url = newHookUrl.trim()
    if (!url) {
      setError('先填 Webhook 接收地址')
      return
    }
    setError(null)
    try {
      const res = await fetchApi('/api/developer/webhooks/subscriptions', {
        method: 'POST',
        body: JSON.stringify({ url, events: ['*'] }),
      })
      if (!res.success) throw new Error(res.error || '新增失败')
      setNewHookUrl('')
      setNotice('已新增订阅')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '新增失败')
    }
  }, [newHookUrl, load])

  const removeHook = useCallback(
    async (id: string) => {
      setError(null)
      try {
        const res = await fetchApi(`/api/developer/webhooks/subscriptions/${id}`, {
          method: 'DELETE',
        })
        if (!res.success) throw new Error(res.error || '删除失败')
        setNotice('已删除订阅')
        await load()
      } catch (e) {
        setError(e instanceof Error ? e.message : '删除失败')
      }
    },
    [load],
  )

  const issueKey = useCallback(async () => {
    const name = newKeyName.trim()
    if (!name) {
      setError('先填密钥名称')
      return
    }
    setError(null)
    try {
      const res = await fetchApi<{
        credential?: string
        apiKey?: { key?: string }
        secret?: string
      }>('/api/developer/relay/keys', {
        method: 'POST',
        body: JSON.stringify({ name, permissions: ['chat:write', 'models:read'] }),
      })
      if (!res.success || !res.data) throw new Error(res.error || '创建密钥失败')
      const credential =
        res.data.credential ||
        [res.data.apiKey?.key, res.data.secret].filter(Boolean).join(' / ')
      setIssuedCredential(credential)
      setNewKeyName('')
      setNotice('已创建密钥，明文只显示这一次，请立即复制保存')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '创建密钥失败')
    }
  }, [newKeyName, load])

  const runKeyAction = useCallback(
    async (id: string, action: 'reset' | 'revoke' | 'restore' | 'delete') => {
      setError(null)
      try {
        let res
        if (action === 'reset') {
          res = await fetchApi<{
            credential?: string
            apiKey?: { key?: string }
            secret?: string
          }>(`/api/developer/relay/keys/${id}/reset`, { method: 'POST' })
          if (res.success && res.data) {
            const data = res.data as {
              credential?: string
              apiKey?: { key?: string }
              secret?: string
            }
            setIssuedCredential(
              data.credential || [data.apiKey?.key, data.secret].filter(Boolean).join(' / '),
            )
          }
        } else if (action === 'revoke') {
          res = await fetchApi(`/api/developer/relay/keys/${id}/revoke`, { method: 'POST' })
        } else if (action === 'restore') {
          res = await fetchApi(`/api/developer/relay/keys/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'active' }),
          })
        } else {
          res = await fetchApi(`/api/developer/relay/keys/${id}`, { method: 'DELETE' })
        }
        if (!res.success) throw new Error(res.error || '操作失败')
        setNotice(
          action === 'reset'
            ? '已轮换密钥，新明文只显示这一次，请立即复制保存'
            : action === 'revoke'
              ? '已吊销密钥'
              : action === 'restore'
                ? '已恢复启用密钥'
                : '已彻底删除密钥',
        )
        await load()
      } catch (e) {
        setError(e instanceof Error ? e.message : '操作失败')
      }
    },
    [load],
  )

  const confirmKeyAction = useCallback(
    (id: string, action: 'reset' | 'revoke' | 'delete') => {
      const copy = {
        reset: ['轮换密钥', '轮换后旧密钥立即失效，确定继续？', '轮换'],
        revoke: ['吊销密钥', '吊销后该密钥立即不可用，之后可恢复启用，确定继续？', '吊销'],
        delete: ['删除密钥', '彻底删除后不可恢复，确定继续？', '删除'],
      }[action] as [string, string, string]
      appAlert(copy[0], copy[1], [
        { text: '取消', style: 'cancel' },
        {
          text: copy[2],
          style: action === 'reset' ? 'default' : 'destructive',
          onPress: () => {
            void runKeyAction(id, action)
          },
        },
      ])
    },
    [runKeyAction],
  )

  // 描边宽度与颜色同源:宽度不进 StyleSheet 静态档,深浅色切换才不会掉回 RN 默认黑
  const card = { backgroundColor: tk.surface.card, borderColor: tk.stroke.default, borderWidth: 1 }
  const inputStyle = [
    styles.input,
    {
      backgroundColor: tk.surface.inputBg,
      borderColor: tk.stroke.field,
      borderWidth: 1,
      color: tk.text.primary,
    },
  ]
  const lineDivider = { borderTopWidth: 1, borderColor: tk.stroke.subtle }
  const caption = { color: tk.text.tertiary, fontSize: rnType.caption.size }
  const body = { color: tk.text.primary, fontSize: rnType.bodySm.size }

  return (
    <PageShell
      title="开发者控制台"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        refreshControl={<Refreshable refreshing={loading} onRefresh={() => void load()} />}
      >
        <View style={styles.chips}>
          {SECTIONS.map((item) => {
            const on = item.key === active
            return (
              <Tappable
                key={item.key}
                onPress={() => setActive(item.key)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: on ? tk.brand.cta : tk.surface.card,
                    borderColor: on ? tk.brand.cta : tk.stroke.default,
                    borderWidth: 1,
                  },
                ]}
              >
                <Text
                  style={{
                    color: on ? tk.brand.ctaForeground : tk.text.secondary,
                    fontSize: rnType.caption.size,
                    lineHeight: rnType.caption.lineHeight,
                  }}
                >
                  {item.label}
                </Text>
              </Tappable>
            )
          })}
        </View>

        {error ? (
          <View style={[styles.card, card, { borderColor: tk.danger.DEFAULT }]}>
            <Text style={{ ...body, color: tk.danger.deepText }}>{error}</Text>
          </View>
        ) : null}
        {notice ? (
          <View style={[styles.card, card]}>
            <Text style={{ ...body, color: tk.text.secondary }}>{notice}</Text>
          </View>
        ) : null}

        {active === 'overview' ? (
          <View style={[styles.card, card]}>
            <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>开发者能力入口</Text>
            <Text style={caption}>
              API Key 在「模型 → API 密钥」里生成；调用统计看「调用日志」，计费看「账单」，
              事件回调在「Webhook」，多线路密钥在「中转密钥」。
            </Text>
            <Text style={caption}>
              OpenAI 兼容：Base URL 为本站域名，鉴权头 Bearer &lt;API Key&gt;。
            </Text>
          </View>
        ) : null}

        {active === 'guides' ? (
          <View style={[styles.card, card]}>
            <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>开发者指南</Text>
            {GUIDES.map((g) => (
              <View key={g.key} style={styles.guideRow}>
                <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>{g.title}</Text>
                <Text style={caption}>{g.desc}</Text>
                {g.route ? (
                  <Tappable
                    onPress={() => navigation.navigate(g.route as never)}
                    style={styles.guideLink}
                  >
                    <Text style={{ color: tk.brand.DEFAULT, fontSize: rnType.caption.size }}>
                      打开 →
                    </Text>
                  </Tappable>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        {active === 'account' ? (
          <View style={[styles.card, card]}>
            <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>开发者账号</Text>
            <Text style={caption}>以下每项都进原生屏，App 内不重复做表单。</Text>
            {ACCOUNT_ENTRIES.map((a) => (
              <Tappable
                key={a.key}
                onPress={() => navigation.navigate(a.route as never)}
                style={styles.accountRow}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>{a.title}</Text>
                  <Text style={caption}>{a.desc}</Text>
                </View>
                <ChevronRight size={ICON_SIZES.sm} color={tk.text.tertiary} />
              </Tappable>
            ))}
          </View>
        ) : null}

        {active === 'logs' ? (
          <>
            <View style={styles.chips}>
              {STATUS_FILTERS.map((item) => {
                const on = item === statusFilter
                return (
                  <Tappable
                    key={item}
                    onPress={() => setStatusFilter(item)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: on ? tk.brand.cta : tk.surface.card,
                        borderColor: on ? tk.brand.cta : tk.stroke.default,
                        borderWidth: 1,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: on ? tk.brand.ctaForeground : tk.text.secondary,
                        fontSize: rnType.caption.size,
                        lineHeight: rnType.caption.lineHeight,
                      }}
                    >
                      {item === 'all' ? '全部' : item}
                    </Text>
                  </Tappable>
                )
              })}
            </View>
            <View style={styles.row}>
              <Input
                plain
                value={keyword}
                onChangeText={setKeyword}
                placeholder="按路径 / Key 名搜索"
                placeholderTextColor={tk.text.tertiary}
                returnKeyType="search"
                onSubmitEditing={() => void load()}
                style={[inputStyle, styles.flex1]}
              />
              <Tappable
                onPress={() => void load()}
                style={[
                  styles.searchBtn,
                  { backgroundColor: tk.brand.cta, borderColor: tk.brand.cta, borderWidth: 1 },
                ]}
              >
                <Text style={{ color: tk.brand.ctaForeground, fontSize: rnType.caption.size }}>
                  搜索
                </Text>
              </Tappable>
            </View>
            <View style={[styles.card, card]}>
              {logs.length === 0 && !loading ? (
                <Text style={caption}>没有匹配的调用记录。</Text>
              ) : null}
              {logs.slice(0, 60).map((log, i) => (
                <View key={log.id ?? i} style={[styles.line, lineDivider]}>
                  <Text style={body} numberOfLines={1}>
                    {log.method ?? '—'} {log.path ?? '—'}
                  </Text>
                  <Text style={caption}>
                    {log.statusCode ?? '—'} · {log.duration ?? '—'} ms ·{' '}
                    {(log.createdAt ?? '—').slice(0, 19).replace('T', ' ')}
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {active === 'billing' ? (
          <View style={[styles.card, card]}>
            {bills.length === 0 && !loading ? <Text style={caption}>还没有账单。</Text> : null}
            {bills.map((bill, i) => (
              <View key={bill.id ?? i} style={[styles.line, lineDivider]}>
                <Text style={body}>
                  ¥{bill.amount ?? 0} · {bill.period ?? '—'}
                </Text>
                <Text style={caption}>
                  {bill.invoiceNo ?? '—'} · {bill.status ?? '—'}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {active === 'api-docs' ? (
          <View style={[styles.card, card]}>
            {API_ENDPOINTS.map((endpoint) => (
              <View key={endpoint.path} style={[styles.line, lineDivider]}>
                <Text style={body} numberOfLines={1}>
                  {endpoint.method} {endpoint.path}
                </Text>
                <Text style={caption}>{endpoint.desc}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {active === 'webhooks' ? (
          <>
            <View style={styles.row}>
              <Input
                plain
                value={newHookUrl}
                onChangeText={setNewHookUrl}
                placeholder="https://你的服务/callback"
                placeholderTextColor={tk.text.tertiary}
                autoCapitalize="none"
                autoCorrect={false}
                style={[inputStyle, styles.flex1]}
              />
              <Tappable
                onPress={() => void addHook()}
                style={[
                  styles.searchBtn,
                  { backgroundColor: tk.brand.cta, borderColor: tk.brand.cta, borderWidth: 1 },
                ]}
              >
                <Text style={{ color: tk.brand.ctaForeground, fontSize: rnType.caption.size }}>
                  新增
                </Text>
              </Tappable>
            </View>
            <View style={[styles.card, card]}>
              {hooks.length === 0 && !loading ? <Text style={caption}>还没有订阅。</Text> : null}
              {hooks.map((hook) => (
                <View key={hook.id} style={[styles.line, lineDivider]}>
                  <Text style={body} numberOfLines={1}>
                    {hook.url ?? hook.id}
                  </Text>
                  <View style={styles.hookFoot}>
                    <Text style={caption}>
                      {hook.event ?? '*'} · {hook.active === false ? '停用' : '启用'}
                    </Text>
                    <Tappable
                      onPress={() => void removeHook(hook.id)}
                      style={[styles.tinyBtn, { borderColor: tk.danger.DEFAULT, borderWidth: 1 }]}
                    >
                      <Text style={{ color: tk.danger.deepText, fontSize: rnType.caption.size }}>
                        删除
                      </Text>
                    </Tappable>
                  </View>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {active === 'relay' ? (
          <>
            <View style={[styles.card, card]}>
              <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>用量汇总</Text>
              <Text style={caption}>
                调用 {usage?.summary?.totalCalls ?? '—'} 次 · token{' '}
                {usage?.summary?.totalTokens ?? '—'} · 花费{' '}
                {usage?.summary?.totalCostCents !== undefined
                  ? formatPriceCny(usage.summary.totalCostCents)
                  : '—'}
              </Text>
            </View>
            <View style={styles.row}>
              <Input
                plain
                value={newKeyName}
                onChangeText={setNewKeyName}
                placeholder="新密钥名称"
                placeholderTextColor={tk.text.tertiary}
                style={[inputStyle, styles.flex1]}
              />
              <Tappable
                onPress={() => void issueKey()}
                style={[
                  styles.searchBtn,
                  { backgroundColor: tk.brand.cta, borderColor: tk.brand.cta, borderWidth: 1 },
                ]}
              >
                <Text style={{ color: tk.brand.ctaForeground, fontSize: rnType.caption.size }}>
                  创建密钥
                </Text>
              </Tappable>
            </View>
            {issuedCredential ? (
              <View style={[styles.card, card]}>
                <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>
                  新密钥明文（仅显示一次）
                </Text>
                <Text selectable style={body}>
                  {issuedCredential}
                </Text>
              </View>
            ) : null}
            <View style={[styles.card, card]}>
              {keys.length === 0 && !loading ? <Text style={caption}>还没有中转密钥。</Text> : null}
              {keys.map((key) => {
                const revoked = key.status === 'revoked'
                return (
                  <View key={key.id} style={[styles.line, lineDivider]}>
                    <Text style={body} numberOfLines={1}>
                      {key.name ?? key.id}
                    </Text>
                    <Text style={caption}>
                      {key.status ?? '—'} · 限速 {key.rateLimit ?? '—'}/分 · 余额{' '}
                      {key.tokenBalance ?? '—'} token
                    </Text>
                    <View style={styles.hookFoot}>
                      <Tappable
                        onPress={() => confirmKeyAction(key.id, 'reset')}
                        style={[styles.tinyBtn, { borderColor: tk.stroke.default, borderWidth: 1 }]}
                      >
                        <Text style={{ color: tk.text.secondary, fontSize: rnType.caption.size }}>
                          轮换
                        </Text>
                      </Tappable>
                      {revoked ? (
                        <Tappable
                          onPress={() => void runKeyAction(key.id, 'restore')}
                          style={[styles.tinyBtn, { borderColor: tk.stroke.default, borderWidth: 1 }]}
                        >
                          <Text style={{ color: tk.text.secondary, fontSize: rnType.caption.size }}>
                            恢复启用
                          </Text>
                        </Tappable>
                      ) : (
                        <Tappable
                          onPress={() => confirmKeyAction(key.id, 'revoke')}
                          style={[styles.tinyBtn, { borderColor: tk.danger.DEFAULT, borderWidth: 1 }]}
                        >
                          <Text
                            style={{ color: tk.danger.deepText, fontSize: rnType.caption.size }}
                          >
                            吊销
                          </Text>
                        </Tappable>
                      )}
                      <Tappable
                        onPress={() => confirmKeyAction(key.id, 'delete')}
                        style={[styles.tinyBtn, { borderColor: tk.danger.DEFAULT, borderWidth: 1 }]}
                      >
                        <Text style={{ color: tk.danger.deepText, fontSize: rnType.caption.size }}>
                          彻底删除
                        </Text>
                      </Tappable>
                    </View>
                  </View>
                )
              })}
            </View>
            <Text style={caption}>
              密钥明文只在创建或轮换时显示一次，请妥善保管；吊销后可恢复启用，彻底删除不可恢复。
            </Text>
          </>
        ) : null}

        {active === 'sandbox' ? (
          <>
            <View style={[styles.card, card]}>
              <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>沙箱环境快照</Text>
              <Text style={caption}>
                环境 {sandbox?.environment ?? '—'} · 生成于{' '}
                {sandbox?.generatedAt ? new Date(sandbox.generatedAt).toLocaleString('zh-CN') : '—'}
              </Text>
              <Text style={caption}>
                密钥 {sandbox?.keys?.active ?? 0} / {sandbox?.keys?.total ?? 0} 启用 · Webhook{' '}
                {sandbox?.webhookCount ?? 0} 条
              </Text>
            </View>
            <View style={[styles.card, card]}>
              <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>订阅实况</Text>
              <Text style={caption}>
                API 订阅：{sandbox?.apiSubscription?.planName ?? '未订阅'}
                {sandbox?.apiSubscription?.status ? ' · ' + sandbox.apiSubscription.status : ''}
                {sandbox?.apiSubscription?.endAt
                  ? ' · 到期 ' + new Date(sandbox.apiSubscription.endAt).toLocaleDateString('zh-CN')
                  : ''}
              </Text>
              <Text style={caption}>
                开发者订阅：
                {sandbox?.developerSubscription
                  ? (sandbox.developerSubscription.period ?? '—') +
                    ' · 到期 ' +
                    new Date(sandbox.developerSubscription.endTime ?? '').toLocaleDateString(
                      'zh-CN',
                    )
                  : '未订阅'}
              </Text>
              <Text style={caption}>
                限额 日 {sandbox?.apiSubscription?.dailyTokenLimit ?? '—'} · 周{' '}
                {sandbox?.apiSubscription?.weeklyTokenLimit ?? '—'} · 月{' '}
                {sandbox?.apiSubscription?.monthlyTokenLimit ?? '—'}
              </Text>
            </View>
            <Text style={caption}>沙箱展示后端真实状态；密钥与 Webhook 可在对应分节直接管理。</Text>
          </>
        ) : null}

        {active === 'relay-subscriptions' ? (
          <>
            <View style={[styles.card, card]}>
              <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>我的订阅</Text>
              <Text style={caption}>
                {subs?.status?.activePlan?.name
                  ? subs.status.activePlan.name +
                    ' · 剩余 ' +
                    (subs.status.remainingTokens ?? 0) +
                    ' token'
                  : '当前没有生效中的中转订阅'}
              </Text>
              {subs?.status?.subscription?.endTime ? (
                <Text style={caption}>
                  到期 {new Date(subs.status.subscription.endTime).toLocaleDateString('zh-CN')}
                </Text>
              ) : null}
            </View>
            <View style={[styles.card, card]}>
              <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>可选方案</Text>
              {relayPlans.length === 0 && !loading ? (
                <Text style={caption}>暂时没有开放中的方案。</Text>
              ) : null}
              {relayPlans.map((plan) => (
                <View key={plan.id} style={[styles.line, lineDivider]}>
                  <Text style={body}>{plan.name ?? plan.id}</Text>
                  <Text style={caption}>
                    {plan.price !== undefined ? formatPriceCny(plan.price) : '—'}
                    {plan.originalPrice
                      ? '（原价 ' + formatPriceCny(plan.originalPrice) + '）'
                      : ''}
                    {' · '}
                    {plan.validityDays ? plan.validityDays + ' 天' : '不过期'}
                    {' · 日限额 '}
                    {plan.dailyTokenLimit === -1 ? '不限' : (plan.dailyTokenLimit ?? '—')}
                  </Text>
                  {plan.description ? <Text style={caption}>{plan.description}</Text> : null}
                </View>
              ))}
            </View>
            <Text style={caption}>
              订购与支付可在 App 的充值页或会员中心完成；这里提供状态查询与方案对比。
            </Text>
          </>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.sm,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['2xs'] },
  chip: {
    borderRadius: rnRadiusFor.chip,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
  },
  row: { flexDirection: 'row', gap: rnSpacing['2xs'] },
  flex1: { flex: 1 },
  searchBtn: {
    borderRadius: rnRadiusFor.control,
    justifyContent: 'center',
    paddingHorizontal: rnSpacing.md,
  },
  input: {
    borderRadius: rnRadiusFor.control,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  card: { borderRadius: rnRadiusFor.card, gap: rnSpacing.xs, padding: rnSpacing.md },
  line: { gap: rnSpacing['2xs'], paddingVertical: rnSpacing.xs },
  hookFoot: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  guideRow: { gap: rnSpacing['2xs'], paddingVertical: rnSpacing.xs },
  guideLink: { alignSelf: 'flex-start', paddingVertical: rnSpacing['2xs'] },
  accountRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  tinyBtn: {
    borderRadius: rnRadiusFor.control,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
