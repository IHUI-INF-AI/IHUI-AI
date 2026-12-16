// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AdminConsoleScreen — 管理后台（原生）。
 *
 * 对应 Web 五页：`/admin`（驾驶舱）、`/admin/users`、`/admin/hr-attendance`、
 * `/admin/hr-data`、`/admin/hr-lifecycle`。全部后台页均已原生化：通用页按 ADMIN_PAGES
 * 表驱动读侧列表，审批 / 处置页进入专用原生面板，29 个原桌面专属页由 AdminExtraPage
 * 路由到各自原生组件；每段端点均与 Web 同源。*/
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation, useRoute } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import type { RouteProp } from '@react-navigation/native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { PageShell, getTokens } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnSpacing, rnType, rnRadiusFor, rnSpacingFor } from '@ihui/design-tokens'
import { Input, Refreshable, Tappable } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'
import { useDeepLinkSubPath } from '../lib/deep-link-path'
import type { RootStackParamList } from '../navigation/RootNavigator'
import {
  AdminActionDetail,
  actionDetailFromPath,
  actionKindOfPage,
  actionListEndpointOf,
  type AdminActionKind,
} from '../components/AdminActionDetail'
import { AdminApprovalCenter } from '../components/AdminApprovalCenter'
import { actionRowIdOf, actionRowKeysOf } from '../components/admin-approval-config'
import { AdminExtraPage, isExtraAdminPage } from '../components/admin-extra-pages'
import { ADMIN_DESKTOP_ONLY, ADMIN_PAGES } from './admin-pages.generated'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** 段键与 Web 路由一一对应（台账按 web 路由逐条登记，屏按段切换） */
export type AdminSection =
  | 'overview'
  | 'users'
  | 'attendance'
  | 'hr-data'
  | 'lifecycle'
  | 'statistics'
  /** 移动端运营看板：Web `/mobile-dashboard` 同一端点 /api/admin/mobile-stats */
  | 'mobile'
  | 'finance'
  | 'approval'
  | 'ops'
  | 'theme'
  /** 全部后台页目录：App 内可达入口（点条目切到 page 段） */
  | 'directory'
  /** 按 Web 路由承载：由 ADMIN_PAGES 表决定取数端点（读侧通用段） */
  | 'page'

const SECTIONS: readonly { key: AdminSection; label: string }[] = [
  { key: 'overview', label: '驾驶舱' },
  { key: 'users', label: '用户' },
  { key: 'attendance', label: '考勤' },
  { key: 'hr-data', label: 'HR 数据' },
  { key: 'lifecycle', label: '人事周期' },
  { key: 'statistics', label: '统计' },
  { key: 'mobile', label: '移动端' },
  { key: 'finance', label: '财务' },
  { key: 'approval', label: '审批' },
  { key: 'ops', label: '系统' },
  { key: 'theme', label: '主题' },
  { key: 'directory', label: '全部页面' },
]

type Row = Record<string, unknown>

/** 后端这族接口形状不统一（数组 / {rows} / {list}），与 Web 的 rowsOf 同口径 */
function asRows(value: unknown): Row[] {
  if (Array.isArray(value)) return value as Row[]
  const box = value as { rows?: Row[]; list?: Row[]; items?: Row[] } | null
  return box?.rows ?? box?.list ?? box?.items ?? []
}

function text(row: Row, keys: readonly string[]): string {
  for (const key of keys) {
    const value = row[key]
    if (value === null || value === undefined || value === '') continue
    return String(value)
  }
  return '—'
}

function num(value: unknown): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

interface DetailedTotals {
  users?: number
  projects?: number
  files?: number
  orders?: number
  usersChange?: number
}

interface DetailedStats {
  totals?: DetailedTotals
  orderStats?: {
    totalAmount?: number
    totalCount?: number
    paidCount?: number
    pendingCount?: number
  }
}

/** `/api/admin/mobile-stats` 返回形状（README 与 apps/api/src/routes/admin/mobile-stats.ts 一致） */
interface MobileStats {
  dau?: number
  newUsers?: number
  sessions?: number
  crashRate?: number | null
  dauTrend?: { date: string; dau: number }[]
  deviceDistribution?: { name: string; percent: number }[]
  topPages?: { path: string; visits: number }[]
}

/** AdminConsole 的路由参数（RootNavigator 注册同形：{ section?, route? }） */
export interface AdminConsoleParams {
  section?: AdminSection
  /** Web 后台深页路由（`admin/edu/course` 形态）；命中 ADMIN_PAGES 时以读侧通用段承载 */
  route?: string
}

/**
 * 管理后台（原生屏）。
 *
 * 2026-12-15 修：本屏由 `RootStack.Screen component={...}` 挂载，props 里的 `route`
 * 是 React Navigation 的路由对象（不是字符串）。旧签名把它当 `route?: string` 直接
 * `.replace(...)`，一挂载就抛 `undefined is not a function`，整屏白屏 ——
 * 因为此前入口一律走系统浏览器，这条路径从未被真正跑过。现改为从路由对象里取 params。
 */
/**
 * 后端网段策略拒绝（`apps/api/src/plugins/network-segment.ts`）：管理接口只许内网/桌面端取数，
 * 公网一律回 403 英文串 `External network access not allowed for this route`。
 * 手机端在公网跑，看到英文等于看不懂 —— 这里翻成中文说清「为什么」与「怎么办」。
 */
const NETWORK_SEGMENT_DENIED = 'External network access not allowed for this route'

function friendlyErrorOf(message: string): string {
  if (message.includes(NETWORK_SEGMENT_DENIED)) {
    return '后端拒绝在公网取管理数据（安全策略：管理接口只允许内网或桌面端访问）。当前手机端连着公网，因此只能浏览目录与页面结构；要读真实数据请用桌面端，或让手机连内网后重试。'
  }
  return message
}

export type AdminErrorRemedy = 'security-center' | 'network' | 'none'

/**
 * 后台错误分三型给出路（2026-12-16 真机复测补）：
 * - security-center：管理员未绑 TOTP（`apps/api/src/plugins/require-permission.ts` 默认 enforce 档 403）
 *   → 正文已说明原因，再给「去安全中心绑定」按钮，绑完回本页下拉刷新即可，不再停在只有红字的死胡同；
 * - network：公网被网段策略拒绝 → 正文已翻成中文解释，不再叠一句「权限不足」误导；
 * - none：其余错误保留通用说明。
 */
export function adminErrorRemedyOf(message: string): AdminErrorRemedy {
  if (message.includes('TOTP')) return 'security-center'
  if (message.includes(NETWORK_SEGMENT_DENIED)) return 'network'
  return 'none'
}

/**
 * 把真实路由归一化到 `ADMIN_PAGES` 的键形态。
 *
 * 生成表的键取的是 Next 的动态段字面量（`theme/edit/[id]`），而深链与 params 带的是真实值
 * （`theme/edit/3`）。不归一化就查不到 → 明明适配过的页掉进「手机端未适配」降级卡（2026-12-15
 * 真机复现）。从末段往前逐级尝试：整段能命中就用原值，命中不了把末段换成 `[id]` 再试。
 */
export function resolveAdminPageKey(raw: string): string {
  // 裸 `admin` 与 `/admin` 都是驾驶舱（ADMIN_PAGES 里驾驶舱用的是空键）。
  let key = raw.trim().replace(/^\/+/, '').replace(/\/+$/, '')
  if (key === 'admin') {
    key = ''
  } else if (key.startsWith('admin/')) {
    key = key.slice('admin/'.length)
  }
  if (!key || ADMIN_PAGES[key]) return key
  const actual = key.split('/').filter(Boolean)
  for (const candidate of Object.keys(ADMIN_PAGES)) {
    if (!candidate.includes('[')) continue
    const pattern = candidate.split('/')
    if (pattern.length !== actual.length) continue
    let matched = true
    for (let i = 0; i < pattern.length; i += 1) {
      const p = pattern[i] ?? ''
      const a = actual[i] ?? ''
      if (!p.startsWith('[') && p !== a) {
        matched = false
        break
      }
    }
    if (matched) return candidate
  }
  const cut = key.lastIndexOf('/')
  if (cut < 0) return key
  const guess = `${key.slice(0, cut)}/[id]`
  return ADMIN_PAGES[guess] ? guess : key
}

export function AdminConsoleScreen() {
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<RouteProp<Record<'AdminConsole', AdminConsoleParams>, 'AdminConsole'>>()
  const section: AdminSection = route.params?.section ?? 'overview'
  const webRoute = route.params?.route
  const { resolvedTheme } = useTheme()
  const { user } = useAuth()
  const userId = user?.id ? String(user.id) : undefined
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  // 深链 `ihui://admin/live` 在 linking 里命中的是静态别名，不产生路由参数，光靠
  // route.params 拿不到具体页。这里补读原始 URL：深链比 params 更完整（`admin/theme/edit/3`
  // 拆下来是整段 `theme/edit/3`，而 params 只剩 `3`），所以深链优先、params 兜底。
  const deepLinkAdminPath = useDeepLinkSubPath('admin')
  const initialRawRoute = deepLinkAdminPath ?? webRoute ?? ''
  const initialKey = resolveAdminPageKey(initialRawRoute)
  const [pageKey, setPageKey] = useState(initialKey)
  const [pageRawRoute, setPageRawRoute] = useState(initialRawRoute)
  const pageDef = pageKey ? ADMIN_PAGES[pageKey] : undefined
  /** 改判原生的 admin 审批 / 处置页：列表点一行进入原生面板，列表行随详情一并带入 */
  const [detail, setDetail] = useState<{
    kind: AdminActionKind
    id: string
    row?: Row
  } | null>(() => actionDetailFromPath(initialKey, deepLinkAdminPath ?? webRoute ?? ''))

  const [active, setActive] = useState<AdminSection>(
    // 带 web 路由进来就落 page 段：命中 ADMIN_PAGES 走读端点，未命中显示「该页手机端未适配」明确出路。
    // 旧写法在未命中时回落 overview，用户点的是「直播管理」却看到驾驶舱 = 悄悄错页。
    initialKey ? 'page' : section,
  )

  useEffect(() => {
    const raw = deepLinkAdminPath ?? webRoute
    if (!raw) return
    const resolved = resolveAdminPageKey(raw)
    if (!resolved) return
    setPageKey(resolved)
    setPageRawRoute(raw)
    setDetail(actionDetailFromPath(resolved, raw))
    setActive('page')
  }, [webRoute, deepLinkAdminPath])
  const [keyword, setKeyword] = useState('')
  const [stats, setStats] = useState<DetailedStats | null>(null)
  const [mobileStats, setMobileStats] = useState<MobileStats | null>(null)
  const [ops, setOps] = useState<{ key: string; label: string; value: string }[]>([])
  const [rows, setRows] = useState<Row[]>([])
  const [total, setTotal] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const today = useMemo(() => new Date().toISOString().slice(0, 10), [])

  const pathOf = useCallback(
    (key: AdminSection) => {
      if (key === 'users') {
        const qs = new URLSearchParams({ page: '1', pageSize: '30' })
        if (keyword.trim()) qs.set('search', keyword.trim())
        return `/api/admin/users?${qs.toString()}`
      }
      if (key === 'attendance') return `/api/hr-daily?date=${today}`
      if (key === 'hr-data') return '/api/hr-import'
      if (key === 'statistics') return '/api/admin/statistics'
      if (key === 'mobile') return '/api/admin/mobile-stats'
      if (key === 'finance') return '/api/fin-accounting'
      if (key === 'approval') return actionListEndpointOf('hr-approval', userId) ?? ''
      if (key === 'ops')
        return `/api/admin/logs?${new URLSearchParams({ page: '1', pageSize: '20' }).toString()}`
      if (key === 'theme') return '/api/admin/themes'
      if (key === 'page') {
        const def = pageDef
        if (!def) return '/api/admin/stats/detailed'
        // 导航壳页没有自己的读端点（static）：不发请求，由目录承载
        if (def.static) return ''
        // 审批 / 处置页走 Web 列表页同一端点（生成表记的是 stats / 无参入口，列表需带分页）
        const listEndpoint = actionListEndpointOf(pageKey, userId)
        if (listEndpoint) return listEndpoint
        // 通用承载段不猜后端 query 契约：一律原样取，搜索在本地对这页已取回的列表做过滤
        return def.endpoint
      }
      return '/api/hr-attendance/employees'
    },
    [keyword, pageKey, today, pageDef, userId],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      if (active === 'directory') {
        // 目录段是纯本地表，不发请求
        setRows([])
        setTotal(Object.keys(ADMIN_PAGES).length)
        setLoading(false)
        return
      }
      if (active === 'approval') {
        // 审批中心是自管队列：入口与内嵌队列各取各的端点，不走通用列表请求
        setRows([])
        setTotal(null)
        setLoading(false)
        return
      }
      if (active === 'page' && isExtraAdminPage(pageKey)) {
        // 29 个原桌面专属页各有专用原生组件与独立取数，不走通用列表请求
        setRows([])
        setTotal(null)
        setLoading(false)
        return
      }
      if (active === 'overview') {
        const res = await fetchApi<DetailedStats>('/api/admin/stats/detailed')
        if (!res.success) throw new Error(res.error || '统计接口返回失败')
        setStats(res.data ?? null)
        setRows([])
        setTotal(null)
      } else if (active === 'page' && pageDef?.static) {
        // 导航壳页（如教务中心）：本身没有读端点，直接把目录当内容
        setRows([])
        setTotal(null)
      } else if (active === 'mobile') {
        // 移动端看板是聚合对象（不是列表）：直接吃 data，不走 asRows 的列表口径
        const res = await fetchApi<MobileStats>('/api/admin/mobile-stats')
        if (!res.success) throw new Error(res.error || '移动端统计接口返回失败')
        setMobileStats(res.data ?? null)
        setRows([])
        setTotal(null)
      } else {
        const res = await fetchApi<unknown>(pathOf(active))
        if (!res.success) throw new Error(res.error || '接口返回失败')
        const list = asRows(res.data)
        setRows(list)
        const box = res.data as { total?: number } | null
        setTotal(typeof box?.total === 'number' ? box.total : list.length)
        if (active === 'ops') {
          // 系统段把四件运维事实并排看：日志统计、标签数、工作流数、元学习状态
          const grab = async (path: string) => {
            try {
              const r = await fetchApi<unknown>(path)
              return r.success ? r.data : null
            } catch {
              return null
            }
          }
          const [logStats, tags, flows, meta] = await Promise.all([
            grab('/api/admin/logs/stats?days=7'),
            grab('/api/tags'),
            grab('/api/workflows?page=1&pageSize=1'),
            grab('/api/admin/meta-learner/status'),
          ])
          const nOf = (v: unknown, keys: readonly string[]): string => {
            if (v === null || v === undefined) return '取不到'
            if (Array.isArray(v)) return `${v.length} 条`
            const box2 = v as Record<string, unknown>
            for (const k of keys) {
              const val = box2[k]
              if (typeof val === 'number') return String(val)
              if (Array.isArray(val)) return `${val.length}`
            }
            return '—'
          }
          const metaState = (() => {
            const b = meta as Record<string, unknown> | null
            if (!b) return '取不到'
            const s = b.status ?? b.state ?? b.enabled
            return s === undefined || s === null ? '—' : String(s)
          })()
          setOps([
            {
              key: 'logs7d',
              label: '近 7 天日志',
              value: nOf(logStats, ['total', 'count', 'list']),
            },
            { key: 'tags', label: '标签', value: nOf(tags, ['total', 'list']) },
            { key: 'flows', label: '工作流', value: nOf(flows, ['total', 'list']) },
            { key: 'meta', label: '元学习状态', value: metaState },
          ])
        } else {
          setOps([])
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [active, pathOf, pageDef?.static, pageKey])

  useEffect(() => {
    void load()
  }, [load])

  // 描边宽度与颜色同源于一个对象(不拆到 StyleSheet 静态档,否则深色下只拿到了亮色或落 RN 默认黑)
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
  const rowDivider = { borderTopWidth: 1, borderColor: tk.stroke.subtle }

  const extraPage = active === 'page' && isExtraAdminPage(pageKey)
  const pageActionKind = active === 'page' ? actionKindOfPage(pageKey) : null
  const pageRowKeys = pageActionKind ? actionRowKeysOf(pageActionKind) : null

  const primaryKeys: readonly string[] =
    active === 'page' && pageRowKeys
      ? pageRowKeys.primary
      : active === 'attendance'
        ? ['employeeName', 'employeeId', 'name']
        : active === 'hr-data'
          ? ['fileName', 'periodMonth', 'id']
          : active === 'lifecycle'
            ? ['name', 'employeeName', 'employeeId']
            : active === 'statistics'
              ? ['label', 'name', 'metric', 'id']
              : active === 'finance'
                ? ['title', 'voucherNo', 'period', 'name', 'id']
                : active === 'approval'
                  ? ['title', 'name', 'flowName', 'id']
                  : active === 'ops'
                    ? ['path', 'action', 'message', 'id']
                    : active === 'theme'
                      ? ['name', 'title', 'key', 'id']
                      : active === 'page'
                        ? ['name', 'title', 'label', 'nickname', 'code', 'id']
                        : ['nickname', 'email', 'phone', 'id']

  const secondaryKeys: readonly string[] =
    active === 'page' && pageRowKeys
      ? pageRowKeys.secondary
      : active === 'attendance'
        ? ['status', 'checkInTime', 'checkOutTime']
        : active === 'hr-data'
          ? ['status', 'totalRows', 'matchedRows']
          : active === 'lifecycle'
            ? ['status', 'departmentName', 'deptName', 'position']
            : active === 'statistics'
              ? ['value', 'change', 'unit']
              : active === 'finance'
                ? ['amount', 'status', 'date', 'createdAt']
                : active === 'approval'
                  ? ['status', 'currentStep', 'applicant', 'createdAt']
                  : active === 'ops'
                    ? ['method', 'statusCode', 'createdAt']
                    : active === 'theme'
                      ? ['mode', 'status', 'updatedAt']
                      : active === 'page'
                        ? ['status', 'type', 'category', 'email', 'phone', 'createdAt']
                        : ['phone', 'email', 'roleId', 'status']

  return (
    <PageShell
      title="管理后台"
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
                onPress={() => {
                  setDetail(null)
                  setActive(item.key)
                }}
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

        {active === 'directory' ? (
          <View style={[styles.card, card]}>
            <Text style={{ color: tk.text.primary, fontSize: rnType.body.size }}>
              全部后台页（{Object.keys(ADMIN_PAGES).length}）
            </Text>
            <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
              全部后台页面均已提供原生界面：点一条即打开对应原生页面，不再保留桌面专属入口。
            </Text>
            {Object.entries(ADMIN_PAGES)
              .filter(([key, def]) => {
                const kw = keyword.trim()
                return !kw || def.label.includes(kw) || key.includes(kw)
              })
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([key, def]) => (
                <Tappable
                  key={key}
                  onPress={() => {
                    setDetail(null)
                    setPageKey(key)
                    setPageRawRoute(key)
                    setKeyword('')
                    setActive('page')
                  }}
                  style={styles.dirRow}
                >
                  <Text
                    numberOfLines={1}
                    style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}
                  >
                    {def.label}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}
                  >
                    {key}
                  </Text>
                </Tappable>
              ))}
            <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
              全部后台页均可原生打开；以下不再有桌面专属工作台。
            </Text>
            {ADMIN_DESKTOP_ONLY.length > 0 ? (
              <>
                <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                  另有 {ADMIN_DESKTOP_ONLY.length}{' '}
                  个桌面专属工作台（详情页、画布编辑器、图表工作台、批量写操作）读侧没有 GET
                  端点，App 在父级列表里看数据，处置仍在桌面端。
                </Text>
                {ADMIN_DESKTOP_ONLY.map((key) => (
                  <View key={key} style={styles.dirRow}>
                    <Text
                      numberOfLines={1}
                      style={{
                        color: tk.text.secondary,
                        fontSize: rnType.bodySm.size,
                        lineHeight: rnType.bodySm.lineHeight,
                        flex: 1,
                      }}
                    >
                      {key}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}
                    >
                      桌面专属
                    </Text>
                  </View>
                ))}
              </>
            ) : null}
          </View>
        ) : null}

        {active === 'approval' ? (
          <AdminApprovalCenter
            userId={userId}
            colorScheme={resolvedTheme}
            onOpenPage={(key) => {
              setDetail(null)
              setPageKey(key)
              setPageRawRoute(key)
              setKeyword('')
              setActive('page')
            }}
          />
        ) : null}

        {active === 'page' && extraPage ? (
          <AdminExtraPage
            pageKey={pageKey}
            rawRoute={pageRawRoute}
            colorScheme={resolvedTheme}
            onOpenPage={(key) => {
              setDetail(null)
              setPageKey(key)
              setPageRawRoute(key)
              setKeyword('')
              setActive('page')
            }}
          />
        ) : active === 'page' && detail ? (
          <AdminActionDetail
            kind={detail.kind}
            id={detail.id}
            initialRow={detail.row}
            userId={userId}
            colorScheme={resolvedTheme}
            onBack={() => setDetail(null)}
            onChanged={() => void load()}
          />
        ) : active === 'page' ? (
          <View style={[styles.card, card]}>
            <Text style={{ color: tk.text.primary, fontSize: rnType.body.size }}>
              {pageDef ? pageDef.label : webRoute ? `未适配：${webRoute}` : '未登记的页面'}
            </Text>
            <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
              {!pageDef
                ? '该后台页在手机端没有原生读端点：管理数据只对桌面端 / 内网开放，公网一律 403。请到桌面端处理这一页。'
                : pageDef.static
                  ? '该页是导航壳，没有自己的数据；请在下面目录里选具体模块看数。'
                  : `数据源 ${actionListEndpointOf(pageKey) ?? pageDef.endpoint}`}
            </Text>
            {!pageDef ? (
              /* 出路必须是原生可达的：顺手给一张回目录的票，别把人留在空页上。
                 这里刻意不上浏览器兜底 —— AdminConsole 一旦出现 web 地址，
                 gen-apps-native 的防退化锁就失效了，管理台会慢慢漂回网页。 */
              <Tappable
                onPress={() => {
                  setDetail(null)
                  setActive('directory')
                }}
                style={styles.dirRow}
              >
                <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>
                  回全部页面
                </Text>
                <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                  换一个手机端能看的模块
                </Text>
              </Tappable>
            ) : null}
            {pageDef?.static ? (
              <View>
                {Object.entries(ADMIN_PAGES)
                  .filter(([k]) => !pageDef || k.startsWith(`${pageKey}/`))
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([k, d]) => (
                    <Tappable
                      key={k}
                      onPress={() => {
                        setDetail(null)
                        setPageKey(k)
                        setPageRawRoute(k)
                        setActive('page')
                      }}
                      style={styles.dirRow}
                    >
                      <Text
                        numberOfLines={1}
                        style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}
                      >
                        {d.label}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}
                      >
                        {k}
                      </Text>
                    </Tappable>
                  ))}
              </View>
            ) : null}
          </View>
        ) : null}

        {active === 'directory' ||
        active === 'users' ||
        (active === 'page' && !detail && !extraPage) ? (
          <View style={styles.searchRow}>
            <Input
              plain
              value={keyword}
              onChangeText={setKeyword}
              placeholder="按名称 / 状态搜"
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
        ) : null}

        {error ? (
          <View style={[styles.card, card, { borderColor: tk.danger.DEFAULT }]}>
            <Text style={{ color: tk.danger.deepText, fontSize: rnType.bodySm.size }}>
              {friendlyErrorOf(error)}
            </Text>
            {adminErrorRemedyOf(error) === 'security-center' ? (
              <>
                <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                  未绑定 TOTP 前管理数据接口一律拒绝；绑定后回到本页下拉刷新即可看到数据。
                </Text>
                <Tappable
                  onPress={() => navigation.navigate('SecurityCenter')}
                  style={[
                    styles.errorAction,
                    { backgroundColor: tk.brand.cta, borderColor: tk.brand.cta, borderWidth: 1 },
                  ]}
                >
                  <Text style={{ color: tk.brand.ctaForeground, fontSize: rnType.bodySm.size }}>
                    去安全中心绑定 TOTP
                  </Text>
                </Tappable>
              </>
            ) : adminErrorRemedyOf(error) === 'none' ? (
              <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                管理接口需要管理员账号；权限不足会被后端拒绝。
              </Text>
            ) : null}
          </View>
        ) : null}

        {active === 'ops' && ops.length > 0 ? (
          <View style={styles.grid}>
            {ops.map((item) => (
              <View key={item.key} style={[styles.statCard, card]}>
                <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                  {item.label}
                </Text>
                <Text
                  style={{
                    color: tk.text.primary,
                    fontSize: rnType.title.size,
                    lineHeight: rnType.title.lineHeight,
                    fontWeight: FONT_WEIGHTS.semibold,
                  }}
                >
                  {item.value}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {active === 'mobile' ? (
          <>
            <View style={styles.grid}>
              {[
                { label: '近 24h 活跃', value: num(mobileStats?.dau) },
                { label: '今日新增', value: num(mobileStats?.newUsers) },
                { label: '今日会话', value: num(mobileStats?.sessions) },
                {
                  label: '近 7 日崩溃率',
                  value:
                    mobileStats?.crashRate === null || mobileStats?.crashRate === undefined
                      ? '暂无数据'
                      : `${num(mobileStats.crashRate).toFixed(2)}%`,
                },
              ].map((item) => (
                <View key={item.label} style={[styles.statCard, card]}>
                  <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                    {item.label}
                  </Text>
                  <Text
                    style={{
                      color: tk.text.primary,
                      fontSize: rnType.title.size,
                      lineHeight: rnType.title.lineHeight,
                      fontWeight: FONT_WEIGHTS.semibold,
                    }}
                  >
                    {item.value}
                  </Text>
                </View>
              ))}
            </View>

            <View style={[styles.card, card]}>
              <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>
                近 7 日活跃趋势
              </Text>
              {(mobileStats?.dauTrend ?? []).length === 0 ? (
                <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                  近 7 日没有活跃记录。
                </Text>
              ) : (
                (mobileStats?.dauTrend ?? []).map((point) => (
                  <View key={point.date} style={[styles.row, rowDivider]}>
                    <Text style={{ color: tk.text.secondary, fontSize: rnType.caption.size }}>
                      {point.date}
                    </Text>
                    <Text
                      style={{
                        color: tk.text.primary,
                        fontSize: rnType.bodySm.size,
                        lineHeight: rnType.bodySm.lineHeight,
                        fontWeight: FONT_WEIGHTS.semibold,
                      }}
                    >
                      {num(point.dau)}
                    </Text>
                  </View>
                ))
              )}
            </View>

            <View style={[styles.card, card]}>
              <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>设备分布</Text>
              {(mobileStats?.deviceDistribution ?? []).length === 0 ? (
                <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                  近 24h 没有设备上报。
                </Text>
              ) : (
                (mobileStats?.deviceDistribution ?? []).map((item) => (
                  <View key={item.name} style={[styles.row, rowDivider]}>
                    <Text style={{ color: tk.text.secondary, fontSize: rnType.caption.size }}>
                      {item.name}
                    </Text>
                    <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>
                      {num(item.percent).toFixed(1)}%
                    </Text>
                  </View>
                ))
              )}
            </View>

            <View style={[styles.card, card]}>
              <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>
                热门页面 Top 5
              </Text>
              {(mobileStats?.topPages ?? []).length === 0 ? (
                <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                  近 24h 没有页面访问记录。
                </Text>
              ) : (
                (mobileStats?.topPages ?? []).map((item) => (
                  <View key={item.path} style={[styles.row, rowDivider]}>
                    <Text
                      numberOfLines={1}
                      style={{ color: tk.text.secondary, fontSize: rnType.caption.size }}
                    >
                      {item.path}
                    </Text>
                    <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>
                      {num(item.visits)} 次
                    </Text>
                  </View>
                ))
              )}
            </View>
          </>
        ) : null}

        {active === 'overview' ? (
          <View style={styles.grid}>
            {[
              { label: '用户', value: num(stats?.totals?.users) },
              { label: '项目', value: num(stats?.totals?.projects) },
              { label: '文件', value: num(stats?.totals?.files) },
              { label: '订单', value: num(stats?.totals?.orders) },
              { label: '成交金额（元）', value: num(stats?.orderStats?.totalAmount) },
              { label: '已付订单', value: num(stats?.orderStats?.paidCount) },
            ].map((item) => (
              <View key={item.label} style={[styles.statCard, card]}>
                <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                  {item.label}
                </Text>
                <Text
                  style={{
                    color: tk.text.primary,
                    fontSize: rnType.title.size,
                    lineHeight: rnType.title.lineHeight,
                    fontWeight: FONT_WEIGHTS.semibold,
                  }}
                >
                  {item.value.toLocaleString('zh-CN')}
                </Text>
              </View>
            ))}
          </View>
        ) : active === 'mobile' || active === 'approval' || extraPage ? null : (
          <View style={[styles.card, card]}>
            <View style={styles.cardHead}>
              <Text
                style={{
                  color: tk.text.primary,
                  fontSize: rnType.bodySm.size,
                  lineHeight: rnType.bodySm.lineHeight,
                  fontWeight: FONT_WEIGHTS.semibold,
                }}
              >
                {active === 'page'
                  ? (pageDef?.label ?? '页面')
                  : SECTIONS.find((s) => s.key === active)?.label}
              </Text>
              <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                {total === null ? (loading ? '加载中…' : '') : `共 ${total} 条`}
              </Text>
            </View>
            {rows.length === 0 && !loading && !error ? (
              <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                这一段没有数据。
              </Text>
            ) : null}
            {rows
              .filter((row) => {
                // page 段是通用承载，服务端 query 契约未知 ⇒ 关键词只在本地过滤已取回的列表
                if (active !== 'page') return true
                const kw = keyword.trim().toLowerCase()
                if (!kw) return true
                const hay = `${text(row, primaryKeys)} ${text(row, secondaryKeys)}`.toLowerCase()
                return hay.includes(kw)
              })
              .slice(0, 60)
              .map((row, index) => {
                const rowId = pageActionKind
                  ? actionRowIdOf(pageActionKind, row)
                  : text(row, ['id'])
                const actionable = active === 'page' && pageActionKind && rowId !== '—'
                const body = (
                  <>
                    <Text
                      style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}
                      numberOfLines={1}
                    >
                      {text(row, primaryKeys)}
                    </Text>
                    <Text
                      style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}
                      numberOfLines={1}
                    >
                      {text(row, secondaryKeys)}
                    </Text>
                  </>
                )
                if (actionable && pageActionKind) {
                  return (
                    <Tappable
                      key={`${rowId}-${index}`}
                      onPress={() => setDetail({ kind: pageActionKind, id: rowId, row })}
                      style={[styles.row, styles.actionRow, rowDivider]}
                    >
                      <View style={styles.flex1}>{body}</View>
                      <Text style={{ color: tk.brand.cta, fontSize: rnType.caption.size }}>
                        点开处置
                      </Text>
                    </Tappable>
                  )
                }
                return (
                  <View key={`${rowId}-${index}`} style={[styles.row, rowDivider]}>
                    {body}
                  </View>
                )
              })}
          </View>
        )}

        <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
          全部后台页面均已提供原生界面：审批 /
          处置与配置写操作在原生面板完成，其余页面提供原生读侧与搜索，不再跳转桌面端。
        </Text>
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
  searchRow: { flexDirection: 'row', gap: rnSpacing['2xs'] },
  flex1: { flex: 1 },
  searchBtn: {
    borderRadius: rnRadiusFor.control,
    justifyContent: 'center',
    paddingHorizontal: rnSpacing.md,
  },
  errorAction: {
    alignSelf: 'flex-start',
    borderRadius: rnRadiusFor.control,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.xs,
  },
  input: {
    borderRadius: rnRadiusFor.control,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['2xs'] },
  statCard: {
    borderRadius: rnRadiusFor.card,
    gap: rnSpacing['2xs'],
    minWidth: 104,
    padding: rnSpacing.md,
  },
  card: {
    borderRadius: rnRadiusFor.card,
    gap: rnSpacing.xs,
    padding: rnSpacing.md,
  },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between' },
  dirRow: { gap: rnSpacing['2xs'], paddingVertical: rnSpacing.xs },
  row: { gap: rnSpacing['2xs'], paddingVertical: rnSpacing.xs },
  actionRow: { alignItems: 'center', flexDirection: 'row', gap: rnSpacing.xs },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
