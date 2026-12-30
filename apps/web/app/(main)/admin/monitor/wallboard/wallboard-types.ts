// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export interface HostSnapshot {
  cpuPct: number | null
  memTotalBytes: number | null
  memFreeBytes: number | null
  memPct: number | null
  disks: Array<{ volume: string; sizeBytes: number; freeBytes: number; usedPct: number }>
  netRxBytesPerSec: number | null
  netTxBytesPerSec: number | null
  bootTimeEpochSec: number | null
}

interface ServicesSnapshot {
  windows: Array<{ name: string; state: string; retired: boolean }>
  targets: Array<{ job: string; instance: string; up: number }>
  windowsTotal: number
  windowsRunning: number
  windowsExpectedTotal: number
  targetsTotal: number
  targetsUp: number
}

export interface HttpSnapshot {
  qps: number | null
  errRate: number | null
  p95ApiMs: number | null
  p95AiMs: number | null
  statusRates: Array<{ klass: string; rate: number }>
  uptimeSeconds: Array<{ job: string; seconds: number }>
  wsConnections: number | null
  activeConnections: number | null
}

interface RedisSnapshot {
  clients: number | null
  memUsedBytes: number | null
  memMaxBytes: number | null
  keys: number | null
  hitRatio: number | null
  opsPerSec: number | null
  evicted: number | null
  uptimeSeconds: number | null
}

interface PgSnapshot {
  backends: number | null
  sizeBytes: number | null
  hitRatio: number | null
  commitPerSec: number | null
  tupReturnedPerSec: number | null
  tupFetchedPerSec: number | null
}

interface BridgeSnapshot {
  alertsReceived: number | null
  mailDelivered: number | null
  mailUndelivered: boolean | null
  dedupSuppressed: number | null
}

interface EdgeLegSnapshot {
  ok: boolean
  status: number | null
  totalMs: number | null
  ttfbMs: number | null
  bytes: number | null
  encoding: string | null
  edgeStatus: string | null
  edgeAgeSec: number | null
  landedViaEdgeOne: boolean
  reason: string | null
}

export interface EdgeSnapshot {
  at: string
  ageSec: number
  stats: {
    samples: number
    hitRatio: number | null
    lastMs: number | null
    p50Ms: number | null
    p95Ms: number | null
    worstMs: number | null
    landedViaEdgeOne: boolean | null
  }
  legs: Record<'edgeHomepage' | 'apexRedirect' | 'edgeStatic' | 'originViaCf', EdgeLegSnapshot>
  series: Array<[number, number, boolean]>
}

interface SignInSnapshot {
  todayUsers: number
  todayRewardPoints: number
  maxStreakDays: number
  unsignedActiveUsers: number
  last7d: Array<{ date: string; users: number }>
}

export interface BusinessSnapshot {
  usersTotal: number
  usersTodayNew: number
  usersActive: number
  ordersTodayPaid: number
  ordersTodayAmountCents: number
  ordersYesterdayPaid: number
  /** 今日已支付订单按充值渠道/币种分布（含链上 USDT/USDC 各链）；null = 查询失败，undefined = 老后端 */
  paymentMethodsToday?: Array<{
    channel: string
    label: string
    orders: number
    amountCents: number
  }> | null
  apiCallsToday: number
  apiErrRate: number
  apiAvgLatencyMs: number
  topEndpoints: Array<{ path: string; method: string; calls: number }>
  llmCallsToday: number
  llmTokensToday: number
  llmCostCentsToday: number
  llmErrRate: number
  llmP95LatencyMs: number
  llmTopModels: Array<{ model: string; calls: number }>
  /** 签到快照:后端取不到时为 null(渲染"—"),老版本后端无此字段(undefined 同样走"—") */
  signIn?: SignInSnapshot | null
  /** 近 14 日每日新增用户(上海日界,含今天);查询失败为 null */
  userGrowth?: Array<{ date: string; count: number }> | null
  /** 用户构成(全部即时计数,与 usersTotal 同一次查询) */
  usersVip?: number | null
  usersTrader?: number | null
  /** 邀请注册(累计)/ 近 7 日邀请注册 */
  usersInvited?: number | null
  usersInvited7d?: number | null
  /** 等级分布 [普通, 白银, 黄金, 钻石] */
  usersByLevel?: [number, number, number, number] | null
  /** 近 7 日签到去重用户数;null = 查询失败(不折成 0) */
  activeUsers7d?: number | null
}

export interface TrafficSnapshot {
  pv24h: number | null
  uv24h: number | null
  pv1h: number | null
  uv1h: number | null
  humanPv24h: number | null
  botPv24h: number | null
  families: Array<{ family: string; pv: number }>
  /** 这份快照距今多少秒(后端 5 秒缓存 + 5 秒轮询 ⇒ 常为 0..5);null = 整块取不到 */
  aggregationAgeSec: number | null
  truncated: boolean | null
  /** 近 24h 页面访问排行(visit_logs 口径);null = 页面热度腿取不到 */
  pageTop?: TrafficPageRow[] | null
  /** 近 24h 同口径总 PV(排行的占比分母);null = 同一条腿取不到 */
  pageTotalPv?: number | null
  /** 近 24h 各访问面(前台/后台/登录页);null = 同一条腿取不到 */
  scopeSplit?: Array<{ scope: string; pv: number; uv: number }> | null
  /** 近 24h 各端(web/rn/mp/ex);null = 同一条腿取不到 */
  platformSplit?: TrafficPlatformRow[] | null
  /** 近 5 分钟去重会话数(实时在线近似);null = 同一条腿取不到 */
  online5m?: number | null
  pv5m?: number | null
  /** 近 24h 逐小时 PV/UV(滚动窗口,24 个桶);null = 同一条腿取不到 */
  pageHourly?: Array<{ hour: string; pv: number; uv: number }> | null
  /** 近 24h 会话质量;null = 同一条腿取不到 */
  sessionQuality?: SessionQuality | null
  /** 近 24h 访问来源;null = 同一条腿取不到 */
  visitSource?: VisitSource | null
  /** 近 24h 相邻页对;null = 同一条腿取不到 */
  visitTransition?: VisitTransition | null
  /** 近 24h 各页平均停留;null = 同一条腿取不到 */
  pageDwell?: Array<{ url: string; avgDwellSec: number | null; samples: number }> | null
}

interface TrafficPageRow {
  url: string
  scope: string
  platform: string
  pv: number
  uv: number
}

interface TrafficPlatformRow {
  platform: string
  pv: number
  uv: number
  /** 近 90 日 PV —— 把"这端从没上报过"与"今天恰好没人用"分开 */
  pv90d: number
  lastSeenAt: string | null
}

interface SessionQuality {
  sessions: number
  singlePageSessions: number
  singlePageRate: number | null
  avgPvPerSession: number | null
  depth: Array<{ bucket: string; sessions: number }>
  entryPages: Array<{ url: string; sessions: number; singlePageSessions: number }>
  exitPages: Array<{ url: string; sessions: number; singlePageSessions: number }>
}

interface VisitSource {
  totalPv: number
  buckets: Array<{ kind: string; pv: number }>
  hosts: Array<{ host: string; kind: string; pv: number }>
  splitInternal: boolean
}

interface VisitTransition {
  totalMoves: number
  distinctPairs: number
  top: Array<{ fromUrl: string; toUrl: string; n: number }>
}

interface EngagementSnapshot {
  events: Array<{ event: string; n: number }>
  clickTop: Array<{ label: string; n: number }>
  avgPageTimeSec: number | null
  totalEvents: number
}

interface AudienceSnapshot {
  newUv: number
  returningUv: number
  activeUv: number
  returningRate: number | null
}

interface RelayPoolSnapshot {
  /** key 池:总行数 / 健康态可判定行数 / 可调度 / 异常(可调度与异常不互斥) */
  keyTotal: number | null
  keyClassified?: number | null
  keySchedulable: number | null
  keyAbnormal: number | null
  /** 异常 key 里仍能被选中的条数 */
  keyAbnormalSchedulable?: number | null
  /** 余额 < 5 元且非"无限"的可调度 key 条数 */
  keyBalanceLow?: number | null
  /** key 池脏健康态行数 */
  keyRowsUnclassified?: number | null
  /** 账号池:总行数 / 健康态可判定行数 / 可调度 / 不可调度 / 其中已过期 */
  accountsTotal: number | null
  accountClassified?: number | null
  accountsSchedulable: number | null
  accountsBlocked?: number | null
  accountsBlockedExpired?: number | null
  /** 账号池脏健康态行数 */
  accountRowsUnclassified?: number | null
  /** **可调度账号**里最短 token 临期(秒;负 = 已过期) */
  minTokenExpiresInSeconds: number | null
  /** 这份快照距今多少秒(后端 5 秒缓存 + 5 秒轮询 ⇒ 常为 0..5) */
  staleAgeSec: number | null
  /** 全池**最久**未刷新的账号距今(秒);null = 没有任何账号带刷新戳 */
  accountRefreshAgeSec?: number | null
  /** 全池**最近一次**刷新距今(秒) */
  accountLatestRefreshAgeSec?: number | null
  /** 空闲保活窗口(天;null = 该档被 env 关闭) */
  keepaliveIdleDays?: number | null
  /** 两张池合计的脏健康态行数(旧后端只有这一个字段) */
  rowsUnclassified?: number | null
  /** Key 健康四态计数(与「异常/可调度」同一把尺子折叠出来的分档) */
  keyHealth?: { unknown: number; healthy: number; degraded: number; down: number } | null
  /** Key 按供应商分布(可调度/异常口径与汇总字段同源) */
  keyByProvider?: Array<{
    provider: string
    total: number
    schedulable: number
    abnormal: number
  }> | null
  /** 账号池按供应商分布 */
  accountByProvider?: Array<{ provider: string; total: number; schedulable: number }> | null
  /** access token 将在 24 小时内过期的**可调度**账号条数(含已过期) */
  accountExpiring24h?: number | null
}

interface ActiveAlert {
  name: string
  severity: string
  state: string
  since: string
  summary: string | null
}

interface AlertItem {
  name: string
  source: string
  severity: string
  status: string
  message: string | null
  firedAt: string
  resolvedAt: string | null
}

interface AlertsSnapshot {
  promActive: ActiveAlert[] | null
  promActiveCount: number | null
  firingTotal: number
  firingNames: string[]
  recent: AlertItem[]
}

interface EventItem {
  type: string
  level: string
  message: string
  createdAt: string
}

export interface OverviewPayload {
  generatedAt: string
  prometheusUrl: string
  sources: { prometheus: string; alertmanager: string; database: string; edge: string }
  host: HostSnapshot | null
  services: ServicesSnapshot | null
  http: HttpSnapshot | null
  redis: RedisSnapshot | null
  pg: PgSnapshot | null
  bridge: BridgeSnapshot | null
  business: BusinessSnapshot | null
  alerts: AlertsSnapshot | null
  events: EventItem[] | null
  traffic?: TrafficSnapshot | null
  relayPool?: RelayPoolSnapshot | null
  /** 交互热度(analytics_events 聚合);null/undefined = 取不到,读数落「—」 */
  engagement?: EngagementSnapshot | null
  /** 访客构成(新访客/回访/回访率);null/undefined = 取不到,读数落「—」 */
  audience?: AudienceSnapshot | null
  edge: EdgeSnapshot | null
}

export interface TrendPayload {
  startEpochMs: number
  endEpochMs: number
  stepSeconds: number
  minutes: number
  qps: Array<[number, number]>
  errRate: Array<[number, number]>
  cpuPct: Array<[number, number]>
  memPct: Array<[number, number]>
  p95Ms: Array<[number, number]>
  hourlyCalls: Array<{ hour: string; calls: number }>
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
