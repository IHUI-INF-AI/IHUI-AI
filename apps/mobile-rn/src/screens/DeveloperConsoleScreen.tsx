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
 *   · `/api/developer/relay/keys`             网关密钥台账
 *   · `/api/developer/relay/usage?groupBy=model` 用量汇总
 * API 文档是静态端点清单，直接内置（与 Web 同源同文，不打网络）。
 * 手机端提供各分节的查询、Webhook 增删与密钥台账查看，常用操作均在 App 内完成。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRoute, useNavigation } from '@react-navigation/native'
import type { RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { CategoryMenu, PageShell, SearchInput, getTokens, ErrorToast } from '@ihui/rn-app'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Button, Input, Refreshable, Tappable, cardSurface } from '@ihui/ui-native'
import { formatPriceCny } from '@ihui/shared/utils/format'
import { ChevronRight } from 'lucide-react-native'
import { useTheme } from '../context/ThemeContext'
import { appAlert } from '../components/BottomPops'
import { useDeepLinkSubPath } from '../lib/deep-link-path'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

export type DeveloperSection =
  | 'overview'
  | 'logs'
  | 'billing'
  | 'api-docs'
  | 'webhooks'
  | 'relay'
  | 'sandbox'
  | 'guides'
  | 'account'

export const SECTIONS: readonly { key: DeveloperSection; label: string }[] = [
  { key: 'overview', label: '概览' },
  { key: 'logs', label: '调用日志' },
  { key: 'billing', label: '账单' },
  { key: 'api-docs', label: 'API 文档' },
  { key: 'webhooks', label: 'Webhook' },
  { key: 'relay', label: '网关密钥' },
  { key: 'sandbox', label: '沙箱' },
  { key: 'guides', label: '指南' },
  { key: 'account', label: '账号' },
]

/**
 * 静态深链别名 → 分节。
 *
 * 别名表来自 `linking.screens.generated.ts` 的 `DeveloperConsole.alias`：静态别名只决定
 * "打开哪块屏幕"，不产生路由参数；未在这张表登记的深链段保持默认概览。
 * 2026-12-19：API 订阅方案已并入统一购买屏 Purchase，开发者控制台不再保留重复分节。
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
    title: '网关线路权益',
    desc: '多线路网关的可用性、速率上限与额度共享方式。',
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
  mcp?: string[]
  mcpAll?: boolean
}

interface McpServerRow {
  name: string
  title?: string
}

interface UsageSummary {
  summary?: { totalCalls?: number; totalTokens?: number; totalCostCents?: number }
}

/** GET /api/developer/relay/magpie-gateway-keys — 本人网关 Key 与 MCP 白名单 */
interface GatewayMcpKey {
  id: string
  name: string
  keyMasked?: string
  enabled?: boolean
  mcp: string[]
  mcpAll?: boolean
}

interface GatewayMcpServer {
  name: string
  title?: string
}

interface GatewayMcpData {
  keys: GatewayMcpKey[]
  servers: GatewayMcpServer[]
}

/** GET /api/developer/relay/magpie/usage/requests — 本人网关请求明细 */
interface LedgerRow {
  id: string
  time?: string
  agent?: string
  provider?: string
  model?: string
  tokens?: number
  failed?: boolean
  status?: number | string | null
  via?: string
  origin?: string
}

interface LedgerPage {
  rows: LedgerRow[]
  total?: number
  has_more?: boolean
}

function parseMcpList(text: string): string[] {
  return Array.from(
    new Set(
      text
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  )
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
  const { t } = useI18n()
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
  const [mcpServers, setMcpServers] = useState<McpServerRow[]>([])
  const [mcpDrafts, setMcpDrafts] = useState<Record<string, string>>({})
  const [savingMcpId, setSavingMcpId] = useState<string | null>(null)
  const [usage, setUsage] = useState<UsageSummary | null>(null)
  const [mcpData, setMcpData] = useState<GatewayMcpData | null>(null)
  const [mcpDrafts, setMcpDrafts] = useState<Record<string, string>>({})
  const [mcpSavingId, setMcpSavingId] = useState<string | null>(null)
  const [ledger, setLedger] = useState<LedgerPage | null>(null)
  const [ledgerOpen, setLedgerOpen] = useState(false)
  const [ledgerLoading, setLedgerLoading] = useState(false)
  const [sandbox, setSandbox] = useState<SandboxSnapshot | null>(null)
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
<<<<<<< 9ef38e5282eb2a6fb7cdb2b79a4e741ece98ecce
        const [keysRes, usageRes] = await Promise.all([
          fetchApi<{ list?: RelayKeyRow[]; servers?: McpServerRow[] }>('/api/developer/relay/keys'),
=======
        const [keysRes, usageRes, mcpRes] = await Promise.all([
          fetchApi<{ list?: RelayKeyRow[] }>('/api/developer/relay/keys'),
>>>>>>> c25e63be62b2597f96bd882a754f3fd43c9132d5
          fetchApi<UsageSummary>('/api/developer/relay/usage?groupBy=model'),
          fetchApi<GatewayMcpData>('/api/developer/relay/magpie-gateway-keys'),
        ])
        if (!keysRes.success) throw new Error(keysRes.error || '密钥接口返回失败')
        setKeys(keysRes.data?.list ?? [])
        setMcpServers(keysRes.data?.servers ?? [])
        setUsage(usageRes.success ? (usageRes.data ?? null) : null)
        setMcpData(mcpRes.success ? (mcpRes.data ?? null) : null)
      } else if (active === 'sandbox') {
        const res = await fetchApi<SandboxSnapshot>('/api/developer/sandbox')
        if (!res.success) throw new Error(res.error || '沙箱接口返回失败')
        setSandbox(res.data ?? null)
      }
    } catch (e) {
      setError(toFriendlyOr(e, '加载失败'))
    } finally {
      setLoading(false)
    }
  }, [active, statusFilter, keyword])

  useEffect(() => {
    void load()
  }, [load])

  /** P14 批次 A1：网关 Key 的 MCP 白名单用户自助（只调 /api/developer 用户态接口）。 */
  const saveKeyMcp = useCallback(
    async (key: RelayKeyRow) => {
      const draft = (mcpDrafts[key.id] ?? (key.mcp ?? []).join(', ')).trim()
      const mcp = draft
        ? Array.from(
            new Set(
              draft
                .split(/[\s,]+/)
                .map((s) => s.trim())
                .filter(Boolean),
            ),
          )
        : null
      setSavingMcpId(key.id)
      setError(null)
      try {
        const res = await fetchApi<{
          key?: { id: string; mcp?: string[]; mcpAll?: boolean }
          servers?: McpServerRow[]
        }>(`/api/developer/relay/keys/${encodeURIComponent(key.id)}/mcp`, {
          method: 'POST',
          body: JSON.stringify({ mcp }),
        })
        if (!res.success) throw new Error(res.error || '保存 MCP 白名单失败')
        const updated = res.data?.key
        setKeys((prev) =>
          prev.map((k) =>
            k.id === key.id
              ? { ...k, mcp: updated?.mcp ?? [], mcpAll: updated?.mcpAll ?? true }
              : k,
          ),
        )
        setMcpServers(res.data?.servers ?? [])
        setMcpDrafts((prev) => {
          const next = { ...prev }
          delete next[key.id]
          return next
        })
        setNotice(mcp === null ? '已允许全部 MCP 服务' : 'MCP 白名单已保存')
      } catch (e) {
        setError(toFriendlyOr(e, '保存 MCP 白名单失败'))
      } finally {
        setSavingMcpId(null)
      }
    },
    [mcpDrafts],
  )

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
      setError(toFriendlyOr(e, '新增失败'))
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
        setError(toFriendlyOr(e, '删除失败'))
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
        res.data.credential || [res.data.apiKey?.key, res.data.secret].filter(Boolean).join(' / ')
      setIssuedCredential(credential)
      setNewKeyName('')
      setNotice('已创建密钥，明文只显示这一次，请立即复制保存')
      await load()
    } catch (e) {
      setError(toFriendlyOr(e, '创建密钥失败'))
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
        setError(toFriendlyOr(e, '操作失败'))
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

  const loadLedger = useCallback(async () => {
    setLedgerOpen(true)
    setLedgerLoading(true)
    setError(null)
    try {
      const res = await fetchApi<LedgerPage>(
        '/api/developer/relay/magpie/usage/requests?period=7d&limit=20',
      )
      if (!res.success) throw new Error(res.error || '请求明细接口返回失败')
      setLedger(res.data ?? null)
    } catch (e) {
      setError(toFriendlyOr(e, '加载请求明细失败'))
    } finally {
      setLedgerLoading(false)
    }
  }, [])

  const saveMcp = useCallback(
    async (key: GatewayMcpKey) => {
      const draft = (mcpDrafts[key.id] ?? key.mcp.join(', ')).trim()
      const list = parseMcpList(draft)
      setMcpSavingId(key.id)
      setError(null)
      try {
        const res = await fetchApi<{ key?: GatewayMcpKey }>(
          `/api/developer/relay/magpie-gateway-keys/${encodeURIComponent(key.id)}/mcp`,
          { method: 'POST', body: JSON.stringify({ mcp: list.length > 0 ? list : null }) },
        )
        if (!res.success) throw new Error(res.error || '保存 MCP 白名单失败')
        setNotice('已保存 MCP 白名单')
        setMcpDrafts((prev) => {
          const next = { ...prev }
          delete next[key.id]
          return next
        })
        await load()
      } catch (e) {
        setError(toFriendlyOr(e, '保存 MCP 白名单失败'))
      } finally {
        setMcpSavingId(null)
      }
    },
    [mcpDrafts, load],
  )

  const lineDivider = {}
  const caption = { color: tk.text.tertiary, fontSize: rnType.caption.size }
  const body = { color: tk.text.primary, fontSize: rnType.bodySm.size }

  return (
    <PageShell
      title="开发者控制台"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
      actions={
        active === 'logs' ? (
          <CategoryMenu
            items={STATUS_FILTERS.map((item) => ({
              id: item,
              label: item === 'all' ? '全部' : item,
            }))}
            selectedId={statusFilter}
            onSelect={(v) => setStatusFilter(v as (typeof STATUS_FILTERS)[number])}
            colorScheme={resolvedTheme}
            testID="developer-console-status-filter"
          />
        ) : undefined
      }
    >
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        refreshControl={<Refreshable refreshing={loading} onRefresh={() => void load()} />}
      >
        <View style={styles.sectionFilter}>
          <CategoryMenu
            items={SECTIONS.map((item) => ({ id: item.key, label: item.label }))}
            selectedId={active}
            onSelect={(v) => setActive(v as DeveloperSection)}
            colorScheme={resolvedTheme}
            testID="developer-console-sections"
          />
        </View>

        <ErrorToast message={error} />
        {notice ? (
          <View style={[styles.card, cardSurface(tk)]}>
            <Text style={{ ...body, color: tk.text.secondary }}>{notice}</Text>
          </View>
        ) : null}

        {active === 'overview' ? (
          <View style={[styles.card, cardSurface(tk)]}>
            <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>开发者能力入口</Text>
            <Text style={caption}>
              API Key 在「模型 → API 密钥」里生成；调用统计看「调用日志」，计费看「账单」，
              事件回调在「Webhook」，多线路密钥在「网关密钥」。
            </Text>
            <Text style={caption}>
              OpenAI 兼容：Base URL 为本站域名，鉴权头 Bearer &lt;API Key&gt;。
            </Text>
            <Button
              variant="ghost"
              size="mini"
              onPress={() => navigation.navigate('Purchase')}
              style={styles.guideLink}
            >
              <Text style={{ color: tk.brand.DEFAULT, fontSize: rnType.caption.size }}>
                购买 API 订阅与额度
              </Text>
            </Button>
          </View>
        ) : null}

        {active === 'guides' ? (
          <View style={[styles.card, cardSurface(tk)]}>
            <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>开发者指南</Text>
            {GUIDES.map((g) => (
              <View key={g.key} style={styles.guideRow}>
                <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>{g.title}</Text>
                <Text style={caption}>{g.desc}</Text>
                {g.route ? (
                  <Button
                    variant="ghost"
                    size="mini"
                    onPress={() => navigation.navigate(g.route as never)}
                    style={styles.guideLink}
                  >
                    <Text style={{ color: tk.brand.DEFAULT, fontSize: rnType.caption.size }}>
                      打开 →
                    </Text>
                  </Button>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        {active === 'account' ? (
          <View style={[styles.card, cardSurface(tk)]}>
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
            <View style={styles.row}>
              <SearchInput
                colorScheme={resolvedTheme}
                value={keyword}
                onChangeText={setKeyword}
                placeholder="按路径 / Key 名搜索"
                accessibilityLabel="按路径 / Key 名搜索"
                onSubmit={() => void load()}
                containerStyle={{ flex: 1 }}
              />
              <Button variant="default" size="sm" onPress={() => void load()}>
                搜索
              </Button>
            </View>
            <View style={[styles.card, cardSurface(tk)]}>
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
          <View style={[styles.card, cardSurface(tk)]}>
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
          <View style={[styles.card, cardSurface(tk)]}>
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
                value={newHookUrl}
                onChangeText={setNewHookUrl}
                placeholder="https://你的服务/callback"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.flex1}
              />
              <Button variant="default" size="sm" onPress={() => void addHook()}>
                新增
              </Button>
            </View>
            <View style={[styles.card, cardSurface(tk)]}>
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
                    <Button
                      variant="destructive-outline"
                      size="mini"
                      onPress={() => void removeHook(hook.id)}
                    >
                      {t('developer.relayKeys.delete')}
                    </Button>
                  </View>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {active === 'relay' ? (
          <>
            <View style={[styles.card, cardSurface(tk)]}>
              <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>用量汇总</Text>
              <Text style={caption}>
                调用 {usage?.summary?.totalCalls ?? '—'} 次 · token{' '}
                {usage?.summary?.totalTokens ?? '—'} · 花费{' '}
                {usage?.summary?.totalCostCents !== undefined
                  ? formatPriceCny(usage.summary.totalCostCents)
                  : '—'}
              </Text>
              <View style={styles.hookFoot}>
                <Text style={caption}>最近 7 天请求明细</Text>
                <Button
                  variant="outline"
                  size="mini"
                  disabled={ledgerLoading}
                  onPress={() => void loadLedger()}
                >
                  {ledgerLoading ? '加载中…' : ledgerOpen ? '刷新明细' : '查看明细'}
                </Button>
              </View>
              {ledgerOpen ? (
                (ledger?.rows?.length ?? 0) === 0 && !ledgerLoading ? (
                  <Text style={caption}>当前周期还没有请求记录。</Text>
                ) : (
                  (ledger?.rows ?? []).map((row) => (
                    <View key={row.id} style={[styles.line, lineDivider]}>
                      <Text style={body} numberOfLines={1}>
                        {row.model || '—'}
                        {row.failed ? ' · 失败' : ''}
                      </Text>
                      <Text style={caption}>
                        {(row.time ?? '—').slice(0, 19).replace('T', ' ')} ·{' '}
                        {row.agent || row.via || '—'} · {row.tokens ?? 0} token
                        {row.status !== undefined && row.status !== null ? ` · ${row.status}` : ''}
                      </Text>
                    </View>
                  ))
                )
              ) : null}
            </View>
            <View style={[styles.card, cardSurface(tk)]}>
              <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>
                网关 Key MCP 白名单
              </Text>
              <Text style={caption}>为每个网关 Key 限定可用的 MCP 服务器；留空表示不限制。</Text>
              {(mcpData?.keys?.length ?? 0) === 0 ? (
                <Text style={caption}>
                  {loading ? '加载中…' : '还没有可配置 MCP 白名单的网关 Key。'}
                </Text>
              ) : (
                (mcpData?.keys ?? []).map((key) => {
                  const draft = mcpDrafts[key.id] ?? key.mcp.join(', ')
                  const dirty = draft !== key.mcp.join(', ')
                  return (
                    <View key={key.id} style={[styles.line, lineDivider]}>
                      <Text style={body} numberOfLines={1}>
                        {key.name}
                        {key.keyMasked ? ` · ${key.keyMasked}` : ''}
                      </Text>
                      <Text style={caption}>
                        {key.mcpAll || key.mcp.length === 0
                          ? '当前不限制（全部可用）'
                          : `白名单：${key.mcp.join(', ')}`}
                      </Text>
                      <View style={styles.row}>
                        <Input
                          value={draft}
                          onChangeText={(v) => setMcpDrafts((prev) => ({ ...prev, [key.id]: v }))}
                          placeholder="服务器名，逗号分隔"
                          autoCapitalize="none"
                          autoCorrect={false}
                          style={styles.flex1}
                        />
                        <Button
                          variant="default"
                          size="mini"
                          disabled={!dirty || mcpSavingId === key.id}
                          onPress={() => void saveMcp(key)}
                        >
                          {mcpSavingId === key.id ? '保存中…' : '保存'}
                        </Button>
                      </View>
                      {(mcpData?.servers?.length ?? 0) > 0 ? (
                        <View style={styles.chipRow}>
                          {(mcpData?.servers ?? []).slice(0, 6).map((server) => (
                            <Button
                              key={server.name}
                              variant="outline"
                              size="mini"
                              onPress={() =>
                                setMcpDrafts((prev) => ({
                                  ...prev,
                                  [key.id]: Array.from(
                                    new Set([...parseMcpList(draft), server.name]),
                                  ).join(', '),
                                }))
                              }
                            >
                              + {server.title || server.name}
                            </Button>
                          ))}
                        </View>
                      ) : null}
                    </View>
                  )
                })
              )}
            </View>
            <View style={styles.row}>
              <Input
                value={newKeyName}
                onChangeText={setNewKeyName}
                placeholder="新密钥名称"
                style={styles.flex1}
              />
              <Button variant="default" size="sm" onPress={() => void issueKey()}>
                创建密钥
              </Button>
            </View>
            {issuedCredential ? (
              <View style={[styles.card, cardSurface(tk)]}>
                <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>
                  新密钥明文（仅显示一次）
                </Text>
                <Text selectable style={body}>
                  {issuedCredential}
                </Text>
              </View>
            ) : null}
            <View style={[styles.card, cardSurface(tk)]}>
              {keys.length === 0 && !loading ? <Text style={caption}>还没有网关密钥。</Text> : null}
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
                    <Text style={caption}>
                      MCP：
                      {key.mcpAll || !key.mcp?.length ? '全部允许' : key.mcp.join(', ')}
                    </Text>
                    <View style={styles.row}>
                      <Input
                        value={mcpDrafts[key.id] ?? (key.mcp ?? []).join(', ')}
                        onChangeText={(v) => setMcpDrafts((prev) => ({ ...prev, [key.id]: v }))}
                        placeholder="MCP 白名单（留空=全部，逗号分隔）"
                        style={styles.flex1}
                      />
                      <Button
                        variant="outline"
                        size="mini"
                        disabled={savingMcpId === key.id}
                        onPress={() => void saveKeyMcp(key)}
                      >
                        {savingMcpId === key.id ? '保存中' : '保存 MCP'}
                      </Button>
                    </View>
                    {mcpServers.length > 0 ? (
                      <Text style={caption}>
                        已配置 MCP：{mcpServers.map((s) => s.name).join('、')}
                      </Text>
                    ) : null}
                    <View style={styles.hookFoot}>
                      <Button
                        variant="outline"
                        size="mini"
                        onPress={() => confirmKeyAction(key.id, 'reset')}
                      >
                        轮换
                      </Button>
                      {revoked ? (
                        <Button
                          variant="outline"
                          size="mini"
                          onPress={() => void runKeyAction(key.id, 'restore')}
                        >
                          恢复启用
                        </Button>
                      ) : (
                        <Button
                          variant="destructive-outline"
                          size="mini"
                          onPress={() => confirmKeyAction(key.id, 'revoke')}
                        >
                          {t('developer.relayKeys.revoke')}
                        </Button>
                      )}
                      <Button
                        variant="destructive-outline"
                        size="mini"
                        onPress={() => confirmKeyAction(key.id, 'delete')}
                      >
                        彻底删除
                      </Button>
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
            <View style={[styles.card, cardSurface(tk)]}>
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
            <View style={[styles.card, cardSurface(tk)]}>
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
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacingFor.cardGap,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  sectionFilter: { flexDirection: 'row' },
  row: { flexDirection: 'row', gap: rnSpacing['2xs'] },
  flex1: { flex: 1 },
  input: {
    borderRadius: rnRadiusFor.control,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  card: { gap: rnSpacing.xs, padding: rnSpacing.md },
  line: { gap: rnSpacing['2xs'], paddingVertical: rnSpacing.xs },
  hookFoot: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rnSpacing['2xs'],
    marginTop: rnSpacing['2xs'],
  },
  guideRow: { gap: rnSpacing['2xs'], paddingVertical: rnSpacing.xs },
  guideLink: { alignSelf: 'flex-start', paddingVertical: rnSpacing['2xs'] },
  accountRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
