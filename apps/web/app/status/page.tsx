// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { localizedMeta } from '@/lib/localized-meta'
import { PUBLIC_PAGE_META } from '@/lib/public-page-meta'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { Activity, AlertTriangle, Clock, Server, ShieldAlert, type LucideIcon } from 'lucide-react'
import { Card, CardContent } from '@ihui/ui-react'
import { getTranslations } from 'next-intl/server'
import { cn } from '@/lib/utils'
import { resolveVendorDisplayName } from '@/components/chat/fallback-models'
// 2026-10-21 公网提速：模型列表改客户端组件（见该文件头注释），服务端只下发紧凑数组，
// 76 张卡片的 JSX 与 lucide iconNode 不再逐条序列化进 RSC payload（原 1.97 MB → ~150 KB）。
import { ModelsSection } from '@/components/status/models-section'

export const revalidate = 60
// 2026-12-03:状态页改为按请求渲染,不参与构建期静态生成。
// 实测:本页 revalidate=60 ⇒ next build 会强制预渲染一次,而它要打三个后端接口;
// 机器负载高时单页渲染被 Next 判超 60s(连试 3 次全超时),整次构建作废、线上不敢切换。
// 状态页本就是"看当下"的页面,ISR 缓存没有价值;改成动态渲染后构建不再依赖后端可用性。
export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  return localizedMeta(PUBLIC_PAGE_META.status)
}

// ===== 类型定义 =====
type ServiceStatus = 'operational' | 'degraded' | 'outage'
type IncidentSeverity = 'minor' | 'major' | 'critical'

interface Overview {
  platform: string
  /** 与 apps/api 同契约:服务端取不到自己的发布版本时如实给 null,页面不渲染那一格 */
  version: string | null
  uptime: number
  timestamp: string
  services: Record<string, ServiceStatus>
}
interface ModelStatus {
  modelId: string
  displayName: string | null
  providerCode: string
  status: ServiceStatus
  p95LatencyMs: number
  errorRate: number
  lastIncidentAt: string | null
}
interface Incident {
  id: string
  providerCode: string
  modelId: string | null
  startedAt: string
  resolvedAt: string | null
  severity: IncidentSeverity
  description: string
}

export interface IncidentsPayload {
  incidents: Incident[]
  /**
   * 后端显式区分「确实没有事件」(false)与「查询失败所以列表为空」(true)。
   * 缺席/非布尔一律按 false 读 —— 老缓存或旧版响应不得把页面判崩。
   */
  degraded: boolean
}

type StatusResult =
  | { ok: true; overview: Overview; models: ModelStatus[]; incidents: IncidentsPayload }
  | { ok: false; error: string }

// ===== 类型守卫 =====
const SERVICE_STATUSES = ['operational', 'degraded', 'outage'] as const
const SEVERITIES = ['minor', 'major', 'critical'] as const

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null
}
function isServiceStatus(v: unknown): v is ServiceStatus {
  return typeof v === 'string' && (SERVICE_STATUSES as readonly string[]).includes(v)
}
function isSeverity(v: unknown): v is IncidentSeverity {
  return typeof v === 'string' && (SEVERITIES as readonly string[]).includes(v)
}

function parseOverview(d: unknown): Overview | null {
  if (!isRecord(d)) return null
  const services = d.services
  if (!isRecord(services)) return null
  const validated: Record<string, ServiceStatus> = {}
  for (const [k, v] of Object.entries(services)) {
    if (!isServiceStatus(v)) return null
    validated[k] = v
  }
  if (
    typeof d.platform !== 'string' ||
    !(typeof d.version === 'string' || d.version === null) ||
    typeof d.uptime !== 'number' ||
    typeof d.timestamp !== 'string'
  )
    return null
  return {
    platform: d.platform,
    version: d.version,
    uptime: d.uptime,
    timestamp: d.timestamp,
    services: validated,
  }
}

function parseModels(d: unknown): ModelStatus[] | null {
  if (!isRecord(d) || !Array.isArray(d.models)) return null
  const out: ModelStatus[] = []
  for (const m of d.models) {
    if (!isRecord(m)) return null
    if (
      typeof m.modelId !== 'string' ||
      typeof m.providerCode !== 'string' ||
      !isServiceStatus(m.status) ||
      typeof m.p95LatencyMs !== 'number' ||
      typeof m.errorRate !== 'number'
    )
      return null
    if (m.displayName !== null && typeof m.displayName !== 'string') return null
    if (m.lastIncidentAt !== null && typeof m.lastIncidentAt !== 'string') return null
    out.push({
      modelId: m.modelId,
      displayName: m.displayName,
      providerCode: m.providerCode,
      status: m.status,
      p95LatencyMs: m.p95LatencyMs,
      errorRate: m.errorRate,
      lastIncidentAt: m.lastIncidentAt,
    })
  }
  return out
}

/** 导出给回归测试:降级字段的容错读取是本端不崩的关键(旧版响应/缓存里没有 degraded)。 */
export function parseIncidents(d: unknown): IncidentsPayload | null {
  if (!isRecord(d) || !Array.isArray(d.incidents)) return null
  // degraded 是后端新增的降级标记:只认真正的 true,其余(缺失/非布尔)读成 false。
  const degraded = d.degraded === true
  const out: Incident[] = []
  for (const i of d.incidents) {
    if (!isRecord(i)) return null
    if (
      typeof i.id !== 'string' ||
      typeof i.providerCode !== 'string' ||
      typeof i.startedAt !== 'string' ||
      typeof i.description !== 'string' ||
      !isSeverity(i.severity)
    )
      return null
    if (i.modelId !== null && typeof i.modelId !== 'string') return null
    if (i.resolvedAt !== null && typeof i.resolvedAt !== 'string') return null
    out.push({
      id: i.id,
      providerCode: i.providerCode,
      modelId: i.modelId,
      startedAt: i.startedAt,
      resolvedAt: i.resolvedAt,
      severity: i.severity,
      description: i.description,
    })
  }
  return { incidents: out, degraded }
}

// ===== 数据获取 =====
async function fetchJson<T>(url: string, parse: (d: unknown) => T | null): Promise<T | null> {
  // 2026-09-09 0-5-f 豁免确认:RSC 服务端数据获取(无浏览器鉴权上下文),
  // 依赖 Next.js next:{revalidate:60} 数据缓存语义;fetchApi 为客户端传输层设计。
  // 2026-12-03:补 5s 硬超时。本页 revalidate=60,构建期会强制预渲染一次,
  // 而下面三个 fetch 原先无超时 —— 后端一慢就把 next build 拖过 60s 上限直接判死
  // (实测 /status 连试 3 次全超时、整次构建作废)。超时走 getStatus 的 catch 降级为
  // 「状态获取失败」卡片,不写缓存,下个请求自动重试。
  const res = await fetch(url, {
    next: { revalidate: 60 },
    signal: AbortSignal.timeout(5000),
  })
  if (!res.ok) return null
  const raw: unknown = await res.json()
  if (!isRecord(raw) || raw.code !== 0) return null
  return parse(raw.data)
}

async function getStatus(): Promise<StatusResult> {
  try {
    const base = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8801'
    const [overview, models, incidents] = await Promise.all([
      fetchJson(`${base}/api/public/status/overview`, parseOverview),
      fetchJson(`${base}/api/public/status/models`, parseModels),
      fetchJson(`${base}/api/public/status/incidents`, parseIncidents),
    ])
    if (!overview || !models || !incidents) return { ok: false, error: '状态获取失败,请稍后重试' }
    return { ok: true, overview, models, incidents }
  } catch {
    return { ok: false, error: '状态获取失败,请稍后重试' }
  }
}

// ===== 格式化 =====
function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const parts: string[] = []
  if (d > 0) parts.push(`${d}天`)
  if (h > 0 || d > 0) parts.push(`${h}小时`)
  parts.push(`${m}分钟`)
  return parts.join(' ')
}

const dtf = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : dtf.format(d)
}

// 2026-10-21:formatPercent / formatLatency 随模型列表一并迁入
// @/components/status/models-section.tsx（客户端组件），本文件不再使用，故移除。

// ===== 组件 =====
function StatusBadge({ status }: { status: ServiceStatus }) {
  const styles: Record<ServiceStatus, string> = {
    operational: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    degraded: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    outage: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
  }
  const labels: Record<ServiceStatus, string> = {
    operational: '正常运行',
    degraded: '性能降级',
    outage: '服务中断',
  }
  return (
    <span className={cn('rounded-md px-2 py-0.5 text-label font-medium', styles[status])}>
      {labels[status]}
    </span>
  )
}

function SeverityBadge({ severity }: { severity: IncidentSeverity }) {
  const styles: Record<IncidentSeverity, string> = {
    minor: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
    major: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    critical: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
  }
  const labels: Record<IncidentSeverity, string> = {
    minor: '轻微',
    major: '严重',
    critical: '严重故障',
  }
  return (
    <span className={cn('rounded-md px-2 py-0.5 text-label font-medium', styles[severity])}>
      {labels[severity]}
    </span>
  )
}

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon
  title: string
  children: ReactNode
}) {
  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-primary" />
          <p className="text-body font-semibold">{title}</p>
        </div>
        {children}
      </CardContent>
    </Card>
  )
}

const SERVICE_LABELS: Record<string, string> = {
  api: 'API 服务',
  database: '数据库',
  redis: '缓存',
}

/**
 * 事件查询降级提示(与「30 天无事件」互斥)。
 *
 * 后端在查询失败时回 HTTP 200 + `degraded: true`(为了不改状态页整体可用性),
 * 若这里仍按空列表渲染"无事件记录",就是把「没判成」写成「判过了」—— 用户看到的
 * 是"一切正常",而故障列表根本没取到。降级必须可见。
 * 观感沿用本文件 degraded 徽章同一档(bg-amber-500/10 + amber-600/dark:amber-400),
 * 图标用 lucide,不用 title 属性提示、不用分割线。
 */
export function IncidentsUnavailableNotice({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-md bg-amber-500/10 px-3 py-2">
      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
      <span className="text-body text-amber-600 dark:text-amber-400">{label}</span>
    </div>
  )
}

/**
 * 状态页首屏 SSR 的模型条数上限。
 * 1162 个模型全渲染会让 HTML 达 ~740 KB;取 30 条后 HTML 降到十几 KB,
 * 同时保证首屏与 SEO 仍能见到最有信息量的一批(异常优先)。
 */
const SSR_MODEL_LIMIT = 30

/** 异常优先:中断 > 降级 > 正常。同档内按名称稳定排序,避免每次 revalidate 抖动。 */
const STATUS_RANK: Record<ServiceStatus, number> = {
  outage: 0,
  degraded: 1,
  operational: 2,
}

function overallStatus(
  services: Record<string, ServiceStatus>,
  models: ModelStatus[],
): ServiceStatus {
  const all = [...Object.values(services), ...models.map((m) => m.status)]
  if (all.some((s) => s === 'outage')) return 'outage'
  if (all.some((s) => s === 'degraded')) return 'degraded'
  return 'operational'
}

export default async function StatusPage() {
  const copy = await getTranslations('statusPage')
  const tChat = await getTranslations('chat')
  const result = await getStatus()

  if (!result.ok) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-4">
        <Card>
          <CardContent className="min-[640px]:p-3 flex flex-col items-center gap-2 p-3 text-center">
            <AlertTriangle className="h-8 w-8 text-rose-500" />
            <p className="text-body font-medium">{result.error}</p>
            <p className="text-label text-muted-foreground">页面将每 60 秒自动刷新重试</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const {
    overview,
    models,
    incidents: { incidents, degraded: incidentsDegraded },
  } = result
  const overall = overallStatus(overview.services, models)
  // 服务端只 SSR 前 SSR_MODEL_LIMIT 条(异常优先),其余交给 ModelsSection 按需拉取。
  // 依据:2026-10-21 实测模型 API 返回 1162 个(213 KB),全部渲染进 HTML 使 /status 达
  // 1.05 MB,而回源通道仅 ~600 B/s ⇒ 约 30 分钟,公网事实上打不开。
  // 整体状态 overall 仍用**全量** models 算(上面那行),与渲染条数无关,截断不影响判定。
  const modelsForRender = [...models]
    .sort(
      (a, b) =>
        STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
        (a.displayName ?? a.modelId).localeCompare(b.displayName ?? b.modelId),
    )
    .slice(0, SSR_MODEL_LIMIT)

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-4">
      <div>
        <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
          <Activity className="h-5 w-5 text-primary" />
          系统状态
        </h1>
        <p className="mt-0.5 text-body text-muted-foreground">
          {overview.platform}
          {overview.version ? ` · v${overview.version}` : ''} · 每 60 秒自动刷新
        </p>
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 flex flex-wrap items-center justify-between gap-3 p-3">
          <div className="flex items-center gap-2">
            <StatusBadge status={overall} />
            <span className="text-body font-medium">
              {overall === 'operational'
                ? '所有系统运行正常'
                : overall === 'degraded'
                  ? '部分服务性能降级'
                  : '部分服务中断'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-label text-muted-foreground">
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              运行 {formatUptime(overview.uptime)}
            </span>
            <span className="flex items-center gap-1">
              <Server className="h-3.5 w-3.5" />
              {formatDateTime(overview.timestamp)}
            </span>
          </div>
        </CardContent>
      </Card>

      <Section icon={Server} title="核心服务">
        <div className="space-y-2">
          {Object.entries(overview.services).map(([key, status]) => (
            <div key={key} className="flex items-center justify-between">
              <span className="text-body">{SERVICE_LABELS[key] ?? key}</span>
              <StatusBadge status={status} />
            </div>
          ))}
        </div>
      </Section>

      <ModelsSection models={modelsForRender} total={models.length} />

      <Section icon={ShieldAlert} title="最近事件(30 天)">
        {incidentsDegraded ? (
          <IncidentsUnavailableNotice label={copy('incidentsUnavailable')} />
        ) : incidents.length === 0 ? (
          <p className="py-4 text-center text-body text-muted-foreground">最近 30 天无事件记录</p>
        ) : (
          <div className="space-y-3">
            {incidents.map((i, index) => (
              // key 不得回填后端 id:公开状态接口的 id 含内部接入后缀(如 workbuddy_relay),
              // 会被 React 原样序列化进 RSC 载荷。展示名 + 起始时刻已足够稳定且零内部 code。
              <div
                key={`${resolveVendorDisplayName(i.providerCode, tChat)}-${i.startedAt}-${index}`}
                className="space-y-1"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={i.severity} />
                  <span className="text-body font-medium">
                    {resolveVendorDisplayName(i.providerCode, tChat)}
                  </span>
                  <span className="text-label text-muted-foreground">{i.modelId ?? '—'}</span>
                </div>
                <p className="text-label text-muted-foreground">{i.description}</p>
                <p className="text-label text-muted-foreground">
                  开始 {formatDateTime(i.startedAt)}
                  {i.resolvedAt ? ` · 解决 ${formatDateTime(i.resolvedAt)}` : ' · 进行中'}
                </p>
              </div>
            ))}
          </div>
        )}
      </Section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
