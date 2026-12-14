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
 * 手机端保留「查 + 增删 Webhook」两件最常用的事，其余编辑回桌面端。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { GlassPage, getTokens } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { Input, Tappable } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

export type DeveloperSection = 'overview' | 'logs' | 'billing' | 'api-docs' | 'webhooks' | 'relay'

const SECTIONS: readonly { key: DeveloperSection; label: string }[] = [
  { key: 'overview', label: '概览' },
  { key: 'logs', label: '调用日志' },
  { key: 'billing', label: '账单' },
  { key: 'api-docs', label: 'API 文档' },
  { key: 'webhooks', label: 'Webhook' },
  { key: 'relay', label: '中转密钥' },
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

const STATUS_FILTERS = ['all', '2xx', '4xx', '5xx'] as const

export function DeveloperConsoleScreen({ section = 'overview' }: { section?: DeveloperSection }) {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const [active, setActive] = useState<DeveloperSection>(section)
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>('all')
  const [keyword, setKeyword] = useState('')

  const [logs, setLogs] = useState<LogRow[]>([])
  const [bills, setBills] = useState<BillRow[]>([])
  const [hooks, setHooks] = useState<HookRow[]>([])
  const [keys, setKeys] = useState<RelayKeyRow[]>([])
  const [usage, setUsage] = useState<UsageSummary | null>(null)
  const [newHookUrl, setNewHookUrl] = useState('')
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

  const card = { backgroundColor: tk.surface.card, borderColor: tk.stroke.default }
  const inputStyle = [
    styles.input,
    { backgroundColor: tk.surface.inputBg, borderColor: tk.stroke.field, color: tk.text.primary },
  ]
  const caption = { color: tk.text.tertiary, fontSize: rnType.caption.size }
  const body = { color: tk.text.primary, fontSize: rnType.bodySm.size }

  return (
    <GlassPage
      title="开发者控制台"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => void load()}
            tintColor={tk.text.secondary}
          />
        }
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
                  },
                ]}
              >
                <Text
                  style={{
                    color: on ? tk.brand.ctaForeground : tk.text.secondary,
                    fontSize: rnType.caption.size,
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
            <Text style={{ ...body, color: tk.danger.DEFAULT }}>{error}</Text>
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
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: on ? tk.brand.ctaForeground : tk.text.secondary,
                        fontSize: rnType.caption.size,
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
                  { backgroundColor: tk.brand.cta, borderColor: tk.brand.cta },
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
                <View key={log.id ?? i} style={[styles.line, { borderColor: tk.stroke.subtle }]}>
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
              <View key={bill.id ?? i} style={[styles.line, { borderColor: tk.stroke.subtle }]}>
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
              <View key={endpoint.path} style={[styles.line, { borderColor: tk.stroke.subtle }]}>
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
                  { backgroundColor: tk.brand.cta, borderColor: tk.brand.cta },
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
                <View key={hook.id} style={[styles.line, { borderColor: tk.stroke.subtle }]}>
                  <Text style={body} numberOfLines={1}>
                    {hook.url ?? hook.id}
                  </Text>
                  <View style={styles.hookFoot}>
                    <Text style={caption}>
                      {hook.event ?? '*'} · {hook.active === false ? '停用' : '启用'}
                    </Text>
                    <Tappable
                      onPress={() => void removeHook(hook.id)}
                      style={[styles.tinyBtn, { borderColor: tk.danger.DEFAULT }]}
                    >
                      <Text style={{ color: tk.danger.DEFAULT, fontSize: rnType.caption.size }}>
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
                  ? `¥${(usage.summary.totalCostCents / 100).toFixed(2)}`
                  : '—'}
              </Text>
            </View>
            <View style={[styles.card, card]}>
              {keys.length === 0 && !loading ? <Text style={caption}>还没有中转密钥。</Text> : null}
              {keys.map((key) => (
                <View key={key.id} style={[styles.line, { borderColor: tk.stroke.subtle }]}>
                  <Text style={body} numberOfLines={1}>
                    {key.name ?? key.id}
                  </Text>
                  <Text style={caption}>
                    {key.status ?? '—'} · 限速 {key.rateLimit ?? '—'}/分 · 余额{' '}
                    {key.tokenBalance ?? '—'} token
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        <Text style={caption}>密钥明文只在创建时显示一次；轮换与大额配置请在桌面端完成。</Text>
      </ScrollView>
    </GlassPage>
  )
}

const styles = StyleSheet.create({
  body: { gap: rnSpacing.sm, padding: rnSpacing.lg, paddingBottom: rnSpacing['4xl'] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['2xs'] },
  chip: {
    borderRadius: rnRadius.md,
    borderWidth: 1,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
  },
  row: { flexDirection: 'row', gap: rnSpacing['2xs'] },
  flex1: { flex: 1 },
  searchBtn: {
    borderRadius: rnRadius.md,
    borderWidth: 1,
    justifyContent: 'center',
    paddingHorizontal: rnSpacing.md,
  },
  input: {
    borderRadius: rnRadius.md,
    borderWidth: 1,
    fontSize: rnType.bodySm.size,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  card: { borderRadius: rnRadius.lg, borderWidth: 1, gap: rnSpacing.xs, padding: rnSpacing.md },
  line: { borderTopWidth: 1, gap: rnSpacing['2xs'], paddingVertical: rnSpacing.xs },
  hookFoot: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  tinyBtn: {
    borderRadius: rnRadius.md,
    borderWidth: 1,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
