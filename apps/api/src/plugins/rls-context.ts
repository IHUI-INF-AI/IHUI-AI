// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 请求上下文中间件(原「RLS 上下文」)—— O4 修正后的形态。
 *
 * 修掉的三个既有缺陷(均已核实,不是猜测):
 *  1. **时机错**:旧版在 `onRequest` 读 `request.userId`,而鉴权发生在 `preHandler`
 *     → 变量恒为空,等于什么都没设。现改为用 `onRoute` 把钩子**追加到路由自身
 *     preHandler 数组末尾**(auth → capability → 本钩子 → handler),顺序由 Fastify
 *     组合规则保证,不再依赖"谁先注册"。
 *  2. **覆盖面错**:旧版只对 `url.startsWith('/api/')` 生效,对外开放的 `/v1/*`
 *     连上下文都不设。现 `/api/*` 与 `/v1/*` 同等生效。
 *  3. **认知错**:旧版注释自述"当前以 postgres 超级用户连接,RLS 默认不生效",
 *     但只把它当免责声明。现把它变成**显式断言**:scoped 能力(read-owned /
 *     write-owned)一旦确认连接角色是超级用户(或无法证实非超级用户)→ 直接 503
 *     DATA_ISOLATION_UNAVAILABLE + 告警(fail-closed,见 scoped-guard.assertNonSuperuserForScopedMode)。
 *     多租户 RLS 早被 packages/database/drizzle/0214_cleanup_legacy_tenant_rls.sql
 *     判定为"功能性死代码"并删列删策略,所以**当前真正在挡数据的是应用层数据闸**
 *     (utils/scoped-guard.ts),这里设的会话变量只有在切换到非超级用户角色 +
 *     重建策略后才会参与拦截。
 *
 * 写入的会话变量(单次 set_config 往返,不逐条发 SQL):
 *   app.user_id / app.api_key_id            —— 新契约(O4)
 *   app.current_user_id / app.current_user_role —— 旧名,保留以兼容历史策略函数
 *
 * **请求结束必须复位(F-02,2026-11-05)**:上面四个名字都用 `set_config(..., false)`
 * 写,作用域是**整条物理连接**而不是本次请求;连接池复用下,请求 A 结束后这条连接
 * 会被请求 B 借走 —— 若不复位,B 的查询会带着 A 的 `app.user_id`,而历史策略里
 * `app.current_user_role = '1'` 那一支是**放宽**方向(残值把表开放给下一个人)。
 * 因此本插件在 `onResponse` / `onError` / `onRequestAbort` 三条出口上把四个变量
 * 清成空串(同一个 set_config 语句、同一往返形态);未写过非空主体的请求不触发,
 * 不给未鉴权流量加往返。`withRlsContext` 的 finally 也走同一个出口。
 *
 * 为什么不用事务级 `set_config(..., true)`(即 `SET LOCAL`):请求生命周期**不在**
 * 一个事务里(handler 各自用 `db` / `dbRead`,流式路由还会长时间持响应),事务外的
 * `SET LOCAL` 是一条**无效**语句(只发 warning 不生效)—— `tenant-db-isolation.ts`
 * 就踩过这个坑。要做到事务级语义,得把整条请求链路塞进一个事务并按请求路由连接,
 * 那是连接池语义改造,不在本次修复范围。
 *
 * **F-221(2026-11-14)**:上面的 set/clear 原先各自 `db.execute()` 从池里随机借连接 ——
 * 复位可能落在另一条 backend 上,真正持值的那条带着主体回到池里被下一个请求继承。
 * 现在已鉴权请求先用 `db.$client.reserve()` 固定一条连接,set 与 clear 都在该句柄上
 * (clear 后 `release()` 归还),请求结束不会再有任何连接带残值。租约连接只承载上下文,
 * handler 的业务查询仍走 `db`/`dbRead` 池(见下一条边界)。
 *
 * **2026-12-18 池饿死根治**:上一段的 `db.$client.reserve()` 已改为**独立租约池**
 * (`getContextLeaseClient()`,不碰主查询池)+ **持有上限**(`LEASE_MAX_HOLD_MS`,
 * 到期自动复位归还)+ 借不到时不写上下文(不再回落主池排队)。旧形态下每个已鉴权请求
 * 从主池(上限 10)租走一条连接直到响应结束,10 个并发的长请求(LLM 往返 60s+)就能
 * 把主池占光,其它查询排队 60–130s、/v1 全 503 —— 实测 2026-12-18 03:05–03:20。
 * 现在租约只占租约池,且最长 10s 必归还;主查询池永远只跑查询。
 *
 * 本修复的**边界(如实登记)**:它闭合的是「池化连接串行复用 + 复位打错连接」——
 * A 结束后同一条连接上 B 拿到的是 B、role 残值被清掉(有真库同池用例与租约句柄用例)。
 * 仍未闭合:handler 查询不经租约连接,所以"上下文能被 RLS 策略读到"这件事仍取决于
 * 将来的每请求连接路由或每事务 SET LOCAL;当前 RLS 策略已被迁移删除,应用层数据闸
 * (utils/scoped-guard.ts)才是真正在挡数据的那一层。另:上下文只写在主池(`db`),
 * 读副本池未覆盖(见迁移头注 1b)。
 *
 * 零回归:仍只对 `/api/*` 前缀做与旧版等价的 set/clear 行为(`/v1/*` 是本次按需求
 * 新增覆盖);未鉴权请求走 clear 分支,与旧版一致。断言仅在 capability+apiKey
 * 双条件成立时才可能抛错,存量人用链路不受影响。
 */
import type { FastifyPluginAsync, FastifyRequest, RouteOptions } from 'fastify'
import fp from 'fastify-plugin'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { buildPoolOptions, resolvePositiveIntEnv } from '@ihui/database'
import { config } from '../config/index.js'
import { db } from '../db/index.js'
import {
  assertNonSuperuserForScopedMode,
  dbModeForPrincipal,
  isDataScopeEnforced,
} from '../utils/scoped-guard.js'

/** 需要设上下文的对外前缀:`/api/*`(人 + 内部)+ `/v1/*`(OpenAI 兼容对外协议面)。 */
const SCOPED_URL_PREFIXES = ['/api/', '/v1/'] as const

/**
 * 健康探活前缀豁免(F-221 根治,2026-11-17):`/api/health*` 是纯存活探针,
 * handler 只读 uptime / redis ping,不访问任何受数据闸保护的查询 —— 它没有主体,
 * 却因命中 `/api/` 前缀被注入 rls-context,白白占用一条 `reserve()` 独占连接。
 * 池被泄漏占满时,探针请求会在 `reserve()` 上无界排队 ⇒ 蓝绿 router 探活 hang、
 * 公网 /api/health 000,而裸 /health(非 scoped 前缀)始终正常。
 * 探针与数据面插件链解耦:豁免后它零 reserve、零 set_config,不受连接泄漏牵连。
 */
const HEALTH_PROBE_PATHS = ['/api/health'] as const

/**
 * 匿名/公开只读面豁免(2026-11-29 压测修复)。
 *
 * 公开分享页与应用资产下载只做「短码/签名 → 已发布快照」读取,不经过任何
 * scoped 能力,也不读受数据闸保护的表;但它们命中 `/api/` 前缀,旧逻辑会为
 * 每个请求 `reserve()` 一条独占连接并持有到响应结束。200 并发时 40 条池被租约
 * 占满,handler 再要连接只能排队,实测 p50 14s、356 个请求超时。
 *
 * 这里按精确前缀豁免:仍然保留鉴权与租户校验(路由自身 preHandler),只是不再
 * 占用上下文租约。新增公开读写端点时不要往这里加,写请求仍需完整上下文。
 */
const PUBLIC_READ_BYPASS_PREFIXES = [
  '/api/public/gen-apps/',
  '/api/public/gen-app-assets/',
  // 2026-12-10 池泄漏止血:VIP 面(档位/漏斗埋点/续费提醒/企业线索)是最高频的
  // 读面(定价页与详情页每次渲染都打),却全部不读 scoped 数据闸保护的表。
  // 之前每个请求都 reserve() 一条独占连接,一旦某条出口没归还,池被逐步占满
  // ⇒ reserve 队列无限排队 ⇒ 所有带主体的 /api/* 挂起(线上 502)。
  // 按前缀豁免后这些请求零 reserve、零 set_config,不再参与租约池。
  '/api/vip/',
] as const

export function isScopedContextUrl(url: string | undefined): boolean {
  const path = (url ?? '').split('?')[0] ?? ''
  if (HEALTH_PROBE_PATHS.some((probe) => path === probe || path.startsWith(`${probe}/`))) {
    return false
  }
  if (PUBLIC_READ_BYPASS_PREFIXES.some((prefix) => path.startsWith(prefix))) {
    return false
  }
  return SCOPED_URL_PREFIXES.some((prefix) => path.startsWith(prefix))
}

/** 组装一次 set_config 的四个值(空串 = 显式清空,零信任)。 */
function contextValuesOf(request: FastifyRequest): {
  userId: string
  roleId: string
  apiKeyId: string
} {
  const principal = request.principal
  if (principal) {
    return {
      userId: principal.subjectId,
      roleId: String(principal.roleId),
      apiKeyId: principal.apiKeyId ?? '',
    }
  }
  // 兜底:未走 principal 链路(例如内部脚本直接复用钩子)时读原始字段,行为与旧版一致
  return {
    userId: request.userId ?? '',
    roleId: String(request.jwtPayload?.roleId ?? 0),
    apiKeyId: request.apiKey?.id ?? '',
  }
}

/** 会话上下文语句的出口类型:默认主池;测试/脚本可注入只演一条连接的执行器。 */
type ContextExecutor = Pick<typeof db, 'execute'>

/**
 * 请求级物理连接租约(F-221)。
 *
 * `reserve()` 从 `db` 同一个池里取一条**独占连接**,`executor` 是绑定在该句柄上的
 * drizzle 出口 —— set 与 clear 都只走它,复位因此不会再落到池里另一条 backend 上。
 * `release()` 必须与 set 成对出现(正常出口 / 抛错出口 / 客户端断开三条路径)。
 */
interface ContextLease {
  reserved: Awaited<ReturnType<postgres.Sql['reserve']>>
  executor: ContextExecutor
  /**
   * 幂等关闭出口:复位该连接上的上下文并归还连接。正常出口(onResponse)、
   * 异常出口(onError/onRequestAbort)、**持有上限定时器**(2026-12-18)都走它,
   * 并发触发也只真正执行一次。
   */
  close: () => Promise<void>
}

/**
 * 上下文租约独立小池(2026-12-18 池饿死根治,生产实测 03:05–03:20)。
 *
 * 旧实现从主池 `db.$client.reserve()` 借独占连接并持有到响应结束:并发 10 个以上的
 * 长请求(流式聊天/LLM 往返 60s+)就能把主池 10 条连接全部占成"租约",其它请求的
 * 查询只能在池外排队(实测慢 SQL 60–130s、reserve deadline exceeded、/v1 全 503)。
 *
 * 现在拆成两道硬闸:
 *  ① **独立池**:租约池只承载 set_config / 复位两条语句,永远不碰主查询池;
 *  ② **持有上限**:租约最长持有 LEASE_MAX_HOLD_MS,到期自动复位并归还连接 ——
 *     长请求不再能把连接占死;借不到租约的请求**不再回主池排队**,直接跳过上下文
 *     写入(当前 RLS 策略在超级用户连接下本就不生效,应用层数据闸才是真正在挡的那层)。
 */
const DEFAULT_CONTEXT_LEASE_POOL_MAX = 32
const LEASE_MAX_HOLD_MS = 10_000
/** 租约池借不到的告警节流(一次/10s),防止高峰把日志刷爆。 */
const LEASE_UNAVAILABLE_LOG_INTERVAL_MS = 10_000
let lastLeaseUnavailableLogAt = 0

/**
 * 租约池上限:默认 32(2026-12-18 扩容 16 → 32,PG max_connections 已升 500),
 * 可用 `CONTEXT_LEASE_POOL_MAX` 覆盖(非法/非正值回落默认,见 resolvePositiveIntEnv)。
 */
export function resolveContextLeasePoolMax(): number {
  return resolvePositiveIntEnv('CONTEXT_LEASE_POOL_MAX', DEFAULT_CONTEXT_LEASE_POOL_MAX)
}

let contextLeaseClient: postgres.Sql | null = null
function getContextLeaseClient(): postgres.Sql {
  if (!contextLeaseClient) {
    // 池选项统一走 buildPoolOptions(连接/空闲/生命周期/语句超时四道护栏同一出口)
    contextLeaseClient = postgres(
      config.DATABASE_URL,
      buildPoolOptions({ max: resolveContextLeasePoolMax() }),
    )
  }
  return contextLeaseClient
}

/** 每个请求最多持有一条租约;WeakMap 不持有 request,无泄漏。 */
const requestLeases = new WeakMap<FastifyRequest, ContextLease>()

/**
 * `reserve()` 独占连接的最长等待(F-221 根治,2026-11-17)。
 *
 * postgres.js 的 `reserve()` 在池耗尽时**无界排队**:F-221 的连接一旦因出口漏触发
 * 未归还,后续每个带主体的 /api/* 请求都会卡在 preHandler 的 `reserve()` 上 ——
 * 线上症状是"进程活着、裸 /health 200、但所有 /api/* 挂起"。
 * 超时即 fail-open 降级到池上 set_config:当前 RLS 策略已迁移删除,应用层数据闸
 * (utils/scoped-guard.ts)才是真正在挡数据的层,降级只是回到 F-221 之前的语义,
 * 比永久 hang 好;applyRequestContext 的 catch 已 console.error 留痕,可观测。
 */
const RESERVE_DEADLINE_MS = 1000

/**
 * 给 `reserve()` 加有界等待,并保证**迟到归还**。
 *
 * 关键坑:`Promise.race` 超时后那个仍在排队的 reserve promise 并未被取消 —— 若直接
 * 丢弃,它最终拿到的连接永远没人 `release()`,降级反而制造新泄漏。这里在超时分支
 * 挂 `.then(late => late.release())`,迟到连接一到手立即归还,把"无界等待"变成
 * "有界等待 + 迟到不泄漏"。形态复用 open-idempotency 的 withinDeadline,但补上它
 * 没有的迟到归还(redis 命令无独占资源,reserve 有,必须区别对待)。
 *
 * 导出为纯函数以便单测用 mock client 覆盖:正常返回 / 超时拒绝 / 迟到归还 /
 * reserve 快速失败四条路径。
 */
export async function reserveWithDeadline<T>(
  client: { reserve: () => Promise<T> },
  deadlineMs = RESERVE_DEADLINE_MS,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const reservePromise = client.reserve()
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('reserve connection deadline exceeded')), deadlineMs)
  })
  try {
    return await Promise.race([reservePromise, deadline])
  } catch (error) {
    // 迟到归还:reserve 最终拿到连接时立即 release,降级不得加剧泄漏
    void reservePromise
      .then((late) => {
        const handle = late as { release?: unknown }
        if (typeof handle?.release === 'function') {
          ;(handle.release as () => void)()
        }
      })
      .catch(() => undefined)
    throw error
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

/**
 * 组装一份带**持有上限**的上下文租约(导出供单测驱动假时钟)。
 *
 * 到期(LEASE_MAX_HOLD_MS)自动走 close():先复位该连接上的四个会话变量再归还连接。
 * 正常短请求在响应结束时就会 close(),定时器被取消;只有跨不过 10s 的长请求才由
 * 定时器兜底 —— 连接与主体都被清干净后回池,不再出现"连接 idle 却被请求占着"。
 */
export function createContextLease(
  reserved: Awaited<ReturnType<postgres.Sql['reserve']>>,
  executor: ContextExecutor,
  holdMs = LEASE_MAX_HOLD_MS,
): ContextLease {
  let closing: Promise<void> | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  const close = (): Promise<void> => {
    if (closing) return closing
    if (timer !== undefined) {
      clearTimeout(timer)
      timer = undefined
    }
    closing = (async () => {
      try {
        await releaseRequestContext(executor)
      } catch (error) {
        console.error('[request-context] clear context failed:', (error as Error).message)
      } finally {
        try {
          reserved.release()
        } catch {
          // 归还失败不改写
        }
      }
    })()
    return closing
  }
  if (holdMs > 0) {
    timer = setTimeout(() => void close(), holdMs)
    timer.unref?.()
  }
  return { reserved, executor, close }
}

/** 固定一条连接:拿到句柄就返回,失败由调用方决定是否降级(不在这里吞错)。 */
async function acquireContextLease(): Promise<ContextLease> {
  // 2026-12-10 池泄漏止血(生产实测):reserve() 的独占连接一旦某条出口没归还,
  // 池会被逐步占满 ⇒ 后续所有 db 查询排队 ⇒ 全站 /api/* 挂起(8843 实测 15s 超时,
  // /api/health 仍 200)。开关只在生产 env 打开。
  if (process.env.IHUI_DISABLE_CONTEXT_LEASE === '1') {
    throw new Error('context lease disabled by IHUI_DISABLE_CONTEXT_LEASE')
  }
  // 2026-12-18:租约改从**独立租约池**借,不再从主查询池 db.$client 借(理由见常量块)。
  const client = getContextLeaseClient()
  if (typeof client.reserve !== 'function') {
    throw new Error('租约池客户端不支持 reserve(),无法固定上下文连接')
  }
  const reserved = await reserveWithDeadline(client)
  try {
    // drizzle 0.45 的 postgres-js driver 构造时读 client.options.parsers;
    // 而 postgres.js 的 reserve() 句柄不带 options(实测自有键只有
    // types/typed/unsafe/notify/array/json/file/release),直接 drizzle(reserved) 必抛
    // "Cannot read properties of undefined (reading 'parsers')"。
    // 这里补回租约池 client 的同一套 options(含 parsers 与类型解码),连接语义不变。
    const handle = reserved as unknown as { options?: unknown }
    if (handle.options === undefined) {
      const clientOptions = (client as unknown as { options?: unknown }).options
      if (clientOptions !== undefined) handle.options = clientOptions
    }
    return createContextLease(reserved, drizzle(reserved) as unknown as ContextExecutor)
  } catch (error) {
    // 构造失败必须归还这条独占连接,否则每条请求泄漏一条。
    try {
      ;(reserved as unknown as { release: () => void }).release()
    } catch {
      // 归还失败不改写原错误
    }
    throw error
  }
}

/**
 * 写入四个会话变量(默认主池)。
 *
 * 导出是为了让真库测试能用「max=1 的独立池」直接验证同连接语义(不必绕 Fastify),
 * 业务代码请走 `applyRequestContext` / `withRlsContext`,不要直接调本函数。
 */
export async function applyRequestContextValues(
  values: {
    userId: string
    roleId: string
    apiKeyId: string
  },
  executor: ContextExecutor = db,
): Promise<void> {
  try {
    await executor.execute(
      sql`SELECT set_config('app.user_id', ${values.userId}, false),
                 set_config('app.api_key_id', ${values.apiKeyId}, false),
                 set_config('app.current_user_id', ${values.userId}, false),
                 set_config('app.current_user_role', ${values.roleId}, false)`,
    )
  } catch (error) {
    // 上下文写入失败不影响主链路(与旧版一致),但必须留痕:此时数据库层没有任何隔离
    console.error('[request-context] set context failed:', (error as Error).message)
  }
}

/**
 * 请求结束复位(F-02):把四个会话变量逐项清成空串。
 *
 * 与写入用**同一条** set_config 语句形态 —— 清空也是"一次往返、四个变量",不是四次
 * set_config(避免把复位做成比写入更贵、被人顺手删掉的东西)。空串是零信任值:
 * `''` 不等于任何 uuid / 角色号,策略的归属谓词整段为 false ⇒ fail-closed。
 *
 * 导出给 `withRlsContext` 与测试复用;插件在 onResponse/onError/onRequestAbort 上调用。
 */
export async function releaseRequestContext(executor: ContextExecutor = db): Promise<void> {
  await applyRequestContextValues({ userId: '', roleId: '', apiKeyId: '' }, executor)
}

/** 本请求写过非空主体 ⇒ 出口必须复位。WeakSet 不持有 request,无泄漏。 */
const requestsWithContext = new WeakSet<FastifyRequest>()

/** 幂等复位:同一个 request 可能同时命中 onError 与 onResponse,只清一次。 */
async function releaseOnce(request: FastifyRequest): Promise<void> {
  if (!requestsWithContext.has(request)) return
  // 先摘标记再发语句:即使这条复位语句本身失败,也不会在同一请求上重复打库
  requestsWithContext.delete(request)
  const lease = requestLeases.get(request)
  requestLeases.delete(request)
  // 2026-12-18:只有拿到租约才写过上下文,没有租约说明本请求从未写过,直接退出
  // (旧实现这里会回落主池再发一次清零语句 —— 池满时那条语句会跟着无限排队)
  if (!lease) return
  // 复位必须打回写入时那条连接;若长请求已到持有上限(定时器已复位并归还),
  // close() 返回同一个已完成 promise,不会重复归还
  await lease.close()
}

/**
 * 每请求一次:① 写会话变量;② 对 scoped 机器能力执行"非超级用户"断言。
 * 抛出的 DataScopeViolationError(403)由全局 errorHandler 渲染。
 */
export async function applyRequestContext(request: FastifyRequest): Promise<void> {
  if (!isScopedContextUrl(request.url)) return
  const values = contextValuesOf(request)
  const hasSubject = values.userId !== '' || values.apiKeyId !== '' || values.roleId !== '0'

  if (!hasSubject) {
    // 未鉴权:写的是显式空值,本身就是干净状态 —— 不占用请求级连接
    await applyRequestContextValues(values)
  } else {
    // F-221:写入与出口复位落在同一条物理连接上,否则复位清的是池里另一条 backend,
    // 真正持值的那条会带着 A 的 user/role 回到池里被下一个请求继承。
    let lease: ContextLease | null = null
    try {
      lease = await acquireContextLease()
    } catch (error) {
      // 2026-12-18(池饿死根治):租约池也借不到 ⇒ **不写上下文、不回主池排队**。
      // 旧实现在这里 fallback 到主池 set_config —— 主池恰好被占满时,这条降级语句
      // 跟着无限排队,把"请求挂死"放大成全站 503。当前 RLS 在超级用户连接下本就不
      // 生效,应用层数据闸才是真正挡数据的那层,跳过上下文写入是安全降级。
      // 告警节流:10s 内只打一条,附原因。
      const now = Date.now()
      if (now - lastLeaseUnavailableLogAt >= LEASE_UNAVAILABLE_LOG_INTERVAL_MS) {
        lastLeaseUnavailableLogAt = now
        console.error('[request-context] reserve connection failed:', (error as Error).message)
      }
    }
    if (lease) {
      await applyRequestContextValues(values, lease.executor)
      requestLeases.set(request, lease)
      requestsWithContext.add(request)
    }
  }

  const principal = request.principal
  if (!isDataScopeEnforced(principal)) return
  // 探测结果进程内缓存(10 分钟),不会给每个请求增加一次往返
  await assertNonSuperuserForScopedMode(dbModeForPrincipal(principal))
}

const requestContextPlugin: FastifyPluginAsync = async (server) => {
  // F-02:三条出口都复位 —— 正常收尾(onResponse)、handler 抛错(onError)、
  // 客户端提前断开(onRequestAbort,不保证还会走 onResponse)。
  // 钩子挂在实例上(不是逐路由),靠 requestsWithContext 判"本次请求到底写没写过主体",
  // 所以 404 / 未鉴权 / 非 scoped 前缀的流量零额外往返。
  server.addHook('onResponse', async (request: FastifyRequest) => {
    await releaseOnce(request)
  })
  server.addHook('onError', async (request: FastifyRequest) => {
    await releaseOnce(request)
  })
  // Fastify 5 的 onRequestAbort 在客户端断开时触发,此时响应已经没了;
  // 仍要 await 复位语句:连接归还前必须归零是安全动作,不是尽力而为的日志。
  server.addHook('onRequestAbort', async (request: FastifyRequest) => {
    await releaseOnce(request)
  })

  // onRoute:把钩子追加到该路由 preHandler 链**末尾** ⇒ 严格晚于鉴权与能力闸
  server.addHook('onRoute', (routeOptions: RouteOptions) => {
    if (!isScopedContextUrl(routeOptions.url)) return
    const existing = routeOptions.preHandler
    const guard = async (request: FastifyRequest): Promise<void> => {
      await applyRequestContext(request)
    }
    if (existing === undefined) {
      routeOptions.preHandler = [guard]
    } else if (Array.isArray(existing)) {
      routeOptions.preHandler = [...existing, guard]
    } else {
      routeOptions.preHandler = [existing, guard]
    }
  })
}

export default fp(requestContextPlugin, {
  name: 'rls-context-plugin',
  fastify: '5.x',
})

/**
 * 单元测试/脚本辅助:在指定上下文变量内执行 fn(结束即清空)。
 * F-221:set/clear 独占同一条 `reserve()` 连接,清空后立即归还 —— 池里不会留下带主体的连接。
 * fn 内的查询仍走调用方自己的 `db`(不经这条租约连接),要让 RLS 策略真正看到上下文,
 * 仍须把查询也固定到该连接(事务 + SET LOCAL 或每请求连接路由)。
 */
export async function withRlsContext<T>(
  userId: string,
  roleId: number,
  fn: () => Promise<T>,
  apiKeyId = '',
): Promise<T> {
  // F-221:与请求路径同一口径 —— set/clear 固定在同一条连接上(租约池 + 持有上限)
  let lease: ContextLease | null = null
  try {
    lease = await acquireContextLease()
  } catch (error) {
    console.error('[request-context] reserve connection failed:', (error as Error).message)
  }
  // 2026-12-18:借不到租约就不写上下文(不占主池、不排队),直接执行调用方逻辑
  if (!lease) return fn()
  try {
    await applyRequestContextValues({ userId, roleId: String(roleId), apiKeyId }, lease.executor)
    return await fn()
  } finally {
    await lease.close()
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
