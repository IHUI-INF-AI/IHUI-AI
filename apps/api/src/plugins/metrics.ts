// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyInstance, FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import fp from 'fastify-plugin'
import { parsePath } from '../utils/http-normalize.js'
import { isPrivateIp } from '../services/ip-reputation.js'

/**
 * 请求指标收集插件。
 * 收集:请求计数、响应时间直方图、状态码分布。
 * 同时收集基础设施指标：活跃连接、DB 连接池状态、SQL 查询。
 * 暴露 /metrics 端点(Prometheus 文本格式)。
 */

// SQL 查询耗时桶（秒）：1ms ~ 30s
const SQL_DURATION_SECONDS_BUCKETS = [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 5, 10, 30] as const

/**
 * HTTP 响应时间桶的上界(毫秒)。`+Inf` 由 count 补齐,不列在这里。
 * 顺序必须与记录侧的分支顺序同形(见 `cumulativeResponseTimeBuckets` 的 BAND_ORDER),
 * 否则桶会算错累计值。
 */
export const RESPONSE_TIME_BUCKET_BOUNDS_MS = [10, 50, 100, 500, 1000, 5000] as const

/** 记录侧的分档名(互斥计数,不是累计)。 */
const RESPONSE_TIME_BAND_ORDER = [
  '<10ms',
  '<50ms',
  '<100ms',
  '<500ms',
  '<1s',
  '<5s',
  '>=5s',
] as const

/**
 * 把记录侧的**互斥分档**换算成 Prometheus 直方图要求的**累计 le 计数**。
 *
 * 为什么要这个出口:此前 /metrics 直接打印 `http_response_time_bucket{le="<10ms"}` 这种
 * **字符串 le**,而且值是互斥计数。两者都不是 Prometheus 直方图合法的形态 ——
 * `le` 必须是数字、`_bucket` 必须是"≤le 的累计数"。后果不是"少一个指标",而是
 * `histogram_quantile()` 对该序列**恒返回空 series**:面板/告警写了 p95 也拿不到数,
 * 而读报告的人看到的是"没有数据",不是"这道能力坏了"(2026-09-28 实测:`histogram_quantile(0.95,
 * sum by (le) (rate(http_response_time_bucket[30m])))` 空,而进程内确实统计着 531 笔请求)。
 * 同仓另一侧 `ihui_ai_latency_seconds_bucket`、`bullmq_duration_seconds_bucket` 都是合法直方图,
 * 所以本文件是这一族里唯一的例外。
 *
 * 判序:第 i 个 le 的累计值 = 前 i 档之和;`+Inf` = 总计数(**不用**各档相加,
 * 因为 sum/count 由钩子独立维护,取 count 才不会因两边不同步而给出"累计 > 总数")。
 */
/**
 * G-57(2026-12-13):SSE/事件流响应不是“慢响应”,不能计入 HTTP 响应时间直方图。
 * 实测 /api/ai/chat/stream 的 reply.elapsedTime 是整条流寿命(18–23s),会把真实 1.3s 的
 * 慢请求经 1–5s 桶插值放大成 P95≈3.9s,触发 ApiSlowResponse 假警。
 * 只排除响应时间统计;请求量/状态码/路由仍照常统计。
 */
export function isStreamingResponseContentType(
  value: string | number | string[] | undefined,
): boolean {
  const raw = Array.isArray(value) ? value.join(';') : String(value ?? '')
  return raw.toLowerCase().includes('text/event-stream')
}

export function cumulativeResponseTimeBuckets(
  bands: Record<string, number>,
  count: number,
): Array<{ le: string; cumulative: number }> {
  const out: Array<{ le: string; cumulative: number }> = []
  let acc = 0
  for (let i = 0; i < RESPONSE_TIME_BUCKET_BOUNDS_MS.length; i++) {
    const band = bands[RESPONSE_TIME_BAND_ORDER[i]!] ?? 0
    acc += band
    out.push({ le: String(RESPONSE_TIME_BUCKET_BOUNDS_MS[i]), cumulative: acc })
  }
  // `+Inf` 取 count 与累计的较大者:两侧由同一钩子维护,理论上相等;若某一侧因重启/漂移短一点,
  // 也要保证序列单调,否则 histogram_quantile 会把整个直方图判坏。
  out.push({ le: '+Inf', cumulative: Math.max(count, acc) })
  return out
}

// 2026-07-22 P0 Round 3 鲁棒性加固:Map 大小限制 + 定期清理
// 防止 dynamic route params / table|operation 组合爆炸导致内存泄漏
const MAP_MAX_SIZE = 2000 // 每个 Map 最多 2000 个 key,超过时清理最旧的 10%

/**
 * 限制 Map 大小:超过 maxSize 时删除最早插入的 10% key(LRU 近似)。
 * Map 在 JS 中保持插入顺序,keys().next() 返回最早插入的 key。
 */
function ensureMapBounded<K, V>(map: Map<K, V>): void {
  if (map.size <= MAP_MAX_SIZE) return
  const deleteCount = Math.floor(MAP_MAX_SIZE * 0.1)
  let i = 0
  for (const key of map.keys()) {
    map.delete(key)
    if (++i >= deleteCount) break
  }
}

/** SQL 指标数据（直方图 + 计数器） */
export interface SqlMetrics {
  durationBuckets: Map<string, number> // key: table|operation|le
  durationSum: Map<string, number> // key: table|operation
  durationCount: Map<string, number> // key: table|operation
  queriesTotal: Map<string, number> // key: table|operation
}

const metricsPluginInner: FastifyPluginAsync = async (server: FastifyInstance) => {
  const metrics = {
    requestsTotal: 0,
    requestsByMethod: new Map<string, number>(),
    requestsByRoute: new Map<string, number>(),
    requestsByStatus: new Map<number, number>(),
    responseTimeSum: 0,
    responseTimeCount: 0,
    responseTimeBuckets: {
      '<10ms': 0,
      '<50ms': 0,
      '<100ms': 0,
      '<500ms': 0,
      '<1s': 0,
      '<5s': 0,
      '>=5s': 0,
    },
    uptime: process.uptime(),
    startTime: Date.now(),
    // 新增：连接指标（Gauge）
    activeConnections: 0,
    websocketConnections: 0,
    // 新增：WS 消息与断开指标（Counter，按方向 + 端点）
    wsMessagesReceivedTotal: 0,
    wsMessagesSentTotal: 0,
    wsDisconnectsTotal: 0,
    // 新增：广播丢帧指标（Counter）。与 wsDisconnectsTotal 成对递增但问的是另一件事：
    // 本计数器只数"帧没送到人、并把那条陈旧连接摘掉"，不含客户端正常关连接。
    wsBroadcastDroppedFramesTotal: 0,
    // 新增：DB 连接池指标
    // F-324:usage 三态初值必须是 null(显式不可用),不能是 0 —— 采样不可得时
    // 报 0 会造成"池打满仍 in_use=0"的假绿。db_pool_metrics_available 标明可用性;
    // 不可用时 /metrics **不输出**这三条 usage 序列(不写 NaN,避免污染消费端聚合)。
    dbPoolMetricsAvailable: false,
    dbPoolInUse: null as number | null,
    dbPoolSize: 0,
    dbPoolCheckedout: null as number | null,
    dbPoolOverflow: null as number | null,
    dbPoolConnectionsTotal: 0, // Counter
    dbPoolCheckoutTimeoutsTotal: 0, // Counter
    // 新增：SQL 指标
    sql: {
      durationBuckets: new Map<string, number>(),
      durationSum: new Map<string, number>(),
      durationCount: new Map<string, number>(),
      queriesTotal: new Map<string, number>(),
    } as SqlMetrics,
  }

  // 请求开始时记录
  server.addHook('onRequest', async () => {
    metrics.requestsTotal++
    metrics.activeConnections++
  })

  // 响应结束时记录
  server.addHook('onResponse', async (request: FastifyRequest, reply: FastifyReply) => {
    // 活跃连接数递减（onResponse 在请求结束时触发，包括错误场景）
    metrics.activeConnections--

    // 响应时间只统计非流式响应:SSE 的 elapsedTime 是整条连接寿命,不是首字节延迟。
    // 不能让一条 20s 的 AI 流把一个 1.3s 的正常请求放大成 P95 3.9s 的假告警。
    if (!isStreamingResponseContentType(reply.getHeader('content-type'))) {
      const elapsed = reply.elapsedTime // 毫秒
      metrics.responseTimeSum += elapsed
      metrics.responseTimeCount++

      // 响应时间桶
      if (elapsed < 10) metrics.responseTimeBuckets['<10ms']++
      else if (elapsed < 50) metrics.responseTimeBuckets['<50ms']++
      else if (elapsed < 100) metrics.responseTimeBuckets['<100ms']++
      else if (elapsed < 500) metrics.responseTimeBuckets['<500ms']++
      else if (elapsed < 1000) metrics.responseTimeBuckets['<1s']++
      else if (elapsed < 5000) metrics.responseTimeBuckets['<5s']++
      else metrics.responseTimeBuckets['>=5s']++
    }

    // 方法统计（归一化大写，与 audit.ts 一致）
    const method = request.method.toUpperCase()
    metrics.requestsByMethod.set(method, (metrics.requestsByMethod.get(method) ?? 0) + 1)

    // 路由统计（剥离 querystring 防止 metric 基数爆炸）
    const rawRoute = request.routeOptions?.url ?? request.url
    const route = parsePath(rawRoute)
    metrics.requestsByRoute.set(route, (metrics.requestsByRoute.get(route) ?? 0) + 1)
    // 2026-07-22 P0 Round 3:dynamic route params 可能导致 key 爆炸,加大小保护
    ensureMapBounded(metrics.requestsByRoute)

    // 状态码统计
    const status = reply.statusCode
    metrics.requestsByStatus.set(status, (metrics.requestsByStatus.get(status) ?? 0) + 1)
  })

  // ===== 新增：基础设施指标装饰器 =====

  // 设置活跃 WebSocket 连接数（由 ws-* 插件在连接建立/断开时调用）
  server.decorate('setWebsocketConnections', (count: number) => {
    metrics.websocketConnections = count
  })

  // 设置 DB 连接池 Gauge 指标（postgres.js 连接池状态采样，由于 Drizzle 封装，由外部定时采样调用）
  server.decorate(
    'setDbPoolMetrics',
    (opts: {
      available?: boolean
      inUse?: number
      size?: number
      checkedOut?: number
      overflow?: number
    }) => {
      if (opts.available !== undefined) metrics.dbPoolMetricsAvailable = opts.available
      if (opts.size !== undefined) metrics.dbPoolSize = opts.size
      if (opts.available === false) {
        // 显式不可用:usage 三项置 null,禁止沿用/伪造数值;/metrics 侧不输出这三条序列。
        metrics.dbPoolInUse = null
        metrics.dbPoolCheckedout = null
        metrics.dbPoolOverflow = null
        return
      }
      if (opts.inUse !== undefined) metrics.dbPoolInUse = opts.inUse
      if (opts.checkedOut !== undefined) metrics.dbPoolCheckedout = opts.checkedOut
      if (opts.overflow !== undefined) metrics.dbPoolOverflow = opts.overflow
    },
  )

  // 记录新建 DB 连接（Counter 递增）
  server.decorate('recordDbPoolConnection', () => {
    metrics.dbPoolConnectionsTotal++
  })

  // 记录 DB 连接池 checkout 超时（Counter 递增）
  server.decorate('recordDbPoolCheckoutTimeout', () => {
    metrics.dbPoolCheckoutTimeoutsTotal++
  })

  // 记录 SQL 查询耗时（Histogram + Counter，按 table/operation 维度）
  server.decorate('recordSqlQuery', (table: string, operation: string, durationSeconds: number) => {
    const key = `${table}|${operation}`
    // Counter
    metrics.sql.queriesTotal.set(key, (metrics.sql.queriesTotal.get(key) ?? 0) + 1)
    // Histogram
    metrics.sql.durationCount.set(key, (metrics.sql.durationCount.get(key) ?? 0) + 1)
    metrics.sql.durationSum.set(key, (metrics.sql.durationSum.get(key) ?? 0) + durationSeconds)
    for (const le of SQL_DURATION_SECONDS_BUCKETS) {
      if (durationSeconds <= le) {
        const bucketKey = `${key}|le=${le}`
        metrics.sql.durationBuckets.set(
          bucketKey,
          (metrics.sql.durationBuckets.get(bucketKey) ?? 0) + 1,
        )
      }
    }
    const infKey = `${key}|le=+Inf`
    metrics.sql.durationBuckets.set(infKey, (metrics.sql.durationBuckets.get(infKey) ?? 0) + 1)
    // 2026-07-22 P0 Round 3:Map 大小保护,防止 table|operation 组合爆炸
    ensureMapBounded(metrics.sql.queriesTotal)
    ensureMapBounded(metrics.sql.durationCount)
    ensureMapBounded(metrics.sql.durationSum)
    ensureMapBounded(metrics.sql.durationBuckets)
  })

  // /metrics 端点(Prometheus 格式)
  // 2026-10-27 加固:原 PUBLIC_PREFIXES 含 /api/metrics ⇒ 全网可达,泄露内部拓扑
  // (请求量画像/SQL 耗时桶)。改为仅回环/内网可读 —— 本机 Prometheus(8815→8802)不受影响,
  // 公网 403。isPrivateIp 覆盖 RFC1918/回环/链路本地。
  server.get('/metrics', async (request, reply) => {
    if (!isPrivateIp(request.ip)) {
      return reply.status(403).send({ code: 403, message: 'Forbidden' })
    }
    const lines: string[] = []

    // 请求总数
    lines.push('# HELP http_requests_total Total HTTP requests')
    lines.push('# TYPE http_requests_total counter')
    lines.push(`http_requests_total ${metrics.requestsTotal}`)

    // 按方法
    lines.push('# HELP http_requests_by_method HTTP requests by method')
    lines.push('# TYPE http_requests_by_method counter')
    for (const [method, count] of metrics.requestsByMethod) {
      lines.push(`http_requests_by_method{method="${method}"} ${count}`)
    }

    // 按状态码
    lines.push('# HELP http_requests_by_status HTTP requests by status code')
    lines.push('# TYPE http_requests_by_status counter')
    for (const [status, count] of metrics.requestsByStatus) {
      lines.push(`http_requests_by_status{status="${status}"} ${count}`)
    }

    // 响应时间 —— **一个合法的 histogram family**,不再另出 summary:
    // 同一个 family 里 `# TYPE` 只能声明一次,`_sum`/`_count` 也只能各出现一次,
    // 否则 Prometheus 解析该 scrape 直接报错(scrape 失败比"少一个分位数"严重得多)。
    // `_avg` 作为独立 gauge 保留 —— 已有查询在用它的名字,删它是无收益的破坏。
    const avgTime =
      metrics.responseTimeCount > 0 ? metrics.responseTimeSum / metrics.responseTimeCount : 0
    lines.push('# HELP http_response_time_ms Response time in milliseconds (histogram)')
    lines.push('# TYPE http_response_time_ms histogram')
    for (const b of cumulativeResponseTimeBuckets(
      metrics.responseTimeBuckets,
      metrics.responseTimeCount,
    )) {
      lines.push(`http_response_time_ms_bucket{le="${b.le}"} ${b.cumulative}`)
    }
    lines.push(`http_response_time_ms_sum ${metrics.responseTimeSum.toFixed(2)}`)
    lines.push(`http_response_time_ms_count ${metrics.responseTimeCount}`)
    lines.push('# HELP http_response_time_ms_avg Mean response time in milliseconds')
    lines.push('# TYPE http_response_time_ms_avg gauge')
    lines.push(`http_response_time_ms_avg ${avgTime.toFixed(2)}`)

    // 运行时间
    lines.push('# HELP process_uptime_seconds Process uptime in seconds')
    lines.push('# TYPE process_uptime_seconds gauge')
    lines.push(`process_uptime_seconds ${process.uptime().toFixed(2)}`)

    // ===== 新增：连接指标 =====
    lines.push('# HELP active_connections Active HTTP connections')
    lines.push('# TYPE active_connections gauge')
    lines.push(`active_connections ${metrics.activeConnections}`)

    lines.push('# HELP websocket_connections Active WebSocket connections')
    lines.push('# TYPE websocket_connections gauge')
    lines.push(`websocket_connections ${metrics.websocketConnections}`)

    lines.push('# HELP ws_messages_received_total Total WebSocket messages received from clients')
    lines.push('# TYPE ws_messages_received_total counter')
    lines.push(`ws_messages_received_total ${metrics.wsMessagesReceivedTotal}`)

    lines.push('# HELP ws_messages_sent_total Total WebSocket messages sent to clients')
    lines.push('# TYPE ws_messages_sent_total counter')
    lines.push(`ws_messages_sent_total ${metrics.wsMessagesSentTotal}`)

    lines.push('# HELP ws_disconnects_total Total WebSocket disconnects')
    lines.push('# TYPE ws_disconnects_total counter')
    lines.push(`ws_disconnects_total ${metrics.wsDisconnectsTotal}`)

    lines.push(
      '# HELP ws_broadcast_dropped_frames_total Frames that could not be delivered because the socket was already dead; each increment also removes that connection',
    )
    lines.push('# TYPE ws_broadcast_dropped_frames_total counter')
    lines.push(`ws_broadcast_dropped_frames_total ${metrics.wsBroadcastDroppedFramesTotal}`)

    // ===== 新增：DB 连接池指标 =====
    lines.push('# HELP db_pool_metrics_available Whether live pool usage is samplable (0=unavailable, usage gauges omitted)')
    lines.push('# TYPE db_pool_metrics_available gauge')
    lines.push(`db_pool_metrics_available ${metrics.dbPoolMetricsAvailable ? 1 : 0}`)

    // F-324:不可采样时不输出 usage 序列(而非 NaN)。NaN 会经
    // `100 * db_pool_in_use / clamp_min(db_pool_size,1)` 这类面板表达式传播成 NaN,
    // 也会让多实例 avg 聚合被单点污染;缺失序列由 available=0 表达"采样坏了"。
    lines.push('# HELP db_pool_size DB connection pool total size')
    lines.push('# TYPE db_pool_size gauge')
    lines.push(`db_pool_size ${metrics.dbPoolSize}`)

    if (metrics.dbPoolMetricsAvailable) {
      lines.push('# HELP db_pool_in_use DB connections currently in use')
      lines.push('# TYPE db_pool_in_use gauge')
      lines.push(`db_pool_in_use ${metrics.dbPoolInUse}`)

      lines.push('# HELP db_pool_checkedout DB connections checked out from pool')
      lines.push('# TYPE db_pool_checkedout gauge')
      lines.push(`db_pool_checkedout ${metrics.dbPoolCheckedout}`)

      lines.push('# HELP db_pool_overflow DB connection pool overflow count')
      lines.push('# TYPE db_pool_overflow gauge')
      lines.push(`db_pool_overflow ${metrics.dbPoolOverflow}`)
    }

    lines.push('# HELP db_pool_connections_total Total DB pool connections created')
    lines.push('# TYPE db_pool_connections_total counter')
    lines.push(`db_pool_connections_total ${metrics.dbPoolConnectionsTotal}`)

    lines.push('# HELP db_pool_checkout_timeouts_total Total DB pool checkout timeouts')
    lines.push('# TYPE db_pool_checkout_timeouts_total counter')
    lines.push(`db_pool_checkout_timeouts_total ${metrics.dbPoolCheckoutTimeoutsTotal}`)

    // ===== 新增：SQL 指标 =====
    lines.push('# HELP sql_query_duration_seconds SQL query duration in seconds')
    lines.push('# TYPE sql_query_duration_seconds histogram')
    for (const [k, v] of metrics.sql.durationBuckets) {
      const [base, le] = k.split('|le=')
      const [table, operation] = (base ?? '').split('|')
      lines.push(
        `sql_query_duration_seconds_bucket{table="${table}",operation="${operation}",le="${le}"} ${v}`,
      )
    }
    for (const [k, v] of metrics.sql.durationSum) {
      const [table, operation] = k.split('|')
      lines.push(
        `sql_query_duration_seconds_sum{table="${table}",operation="${operation}"} ${v.toFixed(6)}`,
      )
    }
    for (const [k, v] of metrics.sql.durationCount) {
      const [table, operation] = k.split('|')
      lines.push(`sql_query_duration_seconds_count{table="${table}",operation="${operation}"} ${v}`)
    }

    lines.push('# HELP sql_queries_total Total SQL queries by table and operation')
    lines.push('# TYPE sql_queries_total counter')
    for (const [k, v] of metrics.sql.queriesTotal) {
      const [table, operation] = k.split('|')
      lines.push(`sql_queries_total{table="${table}",operation="${operation}"} ${v}`)
    }

    // 修复 async handler 双 send:此前 `reply.type().send(...)` 返回 reply 对象,
    // 导致 handler resolve 后 wrap-thenable 再次调用 reply.send(reply)(此时 sent 仍为 false,
    // 因 onSend 链为异步),同一 reply 并发跑两遍 onSend 链 → 二次 writeHead 抛
    // ERR_HTTP_HEADERS_SENT「Reply was already sent」。改为直接 return 字符串 payload,
    // 由 Fastify 内部 send 一次,既简洁又无并发风险。
    reply.type('text/plain')
    return lines.join('\n')
  })

  // 暴露 metrics 对象供健康检查使用
  server.decorate('metrics', metrics)
}

export const metricsPlugin = fp(metricsPluginInner, {
  name: 'metrics-plugin',
  fastify: '5.x',
})

// 类型声明
declare module 'fastify' {
  interface FastifyInstance {
    metrics: {
      requestsTotal: number
      requestsByMethod: Map<string, number>
      requestsByRoute: Map<string, number>
      requestsByStatus: Map<number, number>
      responseTimeSum: number
      responseTimeCount: number
      responseTimeBuckets: Record<string, number>
      uptime: number
      startTime: number
      // 新增：连接指标
      activeConnections: number
      websocketConnections: number
      // 新增：WS 消息/断开 Counter
      wsMessagesReceivedTotal: number
      wsMessagesSentTotal: number
      wsDisconnectsTotal: number
      /** 广播丢帧 Counter：与 wsDisconnectsTotal 成对递增，只数"帧没送到人"那一件事。 */
      wsBroadcastDroppedFramesTotal: number
      // 新增：DB 连接池指标
      dbPoolMetricsAvailable: boolean
      dbPoolInUse: number | null
      dbPoolSize: number
      dbPoolCheckedout: number | null
      dbPoolOverflow: number | null
      dbPoolConnectionsTotal: number
      dbPoolCheckoutTimeoutsTotal: number
      // 新增：SQL 指标
      sql: SqlMetrics
    }
    /** 设置当前活跃 WebSocket 连接数（Gauge）。 */
    setWebsocketConnections: (count: number) => void
    /** 设置 DB 连接池 Gauge 指标（postgres.js pool 状态采样，由于 Drizzle 封装由外部定时调用）。 */
    setDbPoolMetrics: (opts: {
      /** false 时 usage 三项置 null,/metrics 不输出这三条序列,并暴露 db_pool_metrics_available 0 */
      available?: boolean
      inUse?: number
      size?: number
      checkedOut?: number
      overflow?: number
    }) => void
    /** 记录新建 DB 连接（Counter 递增）。 */
    recordDbPoolConnection: () => void
    /** 记录 DB 连接池 checkout 超时（Counter 递增）。 */
    recordDbPoolCheckoutTimeout: () => void
    /** 记录 SQL 查询耗时（Histogram + Counter，按 table/operation 维度）。 */
    recordSqlQuery: (table: string, operation: string, durationSeconds: number) => void
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
