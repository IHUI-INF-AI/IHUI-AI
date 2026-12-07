// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第三方 AI IDE 账号池巡检 BullMQ Worker(2026-10-22 立,对齐码道网关)。
 *
 * 消费 relay-account-pool-queue:
 * - repeat job `sweep`:每 5 分钟一轮(sweepAccountPool)——
 *   token 临期刷新 / unknown 健康定级 / down 账号恢复尝试;
 *   2026-11-10 C 档:sweep 前当场探测各平台客户端三态(probeKeepAliveClientStates,复用
 *   工具层探测器),结果作为参数传入 scheduler —— 永久保活号只有在「明确没在跑且心跳
 *   过 TTL」时才被池接管,量不到一律让位(顶掉机主客户端 = 不可逆掉线)。
 * - repeat job `trae-session-sync`:每 10 分钟一轮 —— 把本机 Trae 客户端会话回灌进
 *   号池(客户端为主策略的取数端;Trae 的 ExchangeToken 会轮换 refreshToken,池主动
 *   刷会把本机客户端顶下线,故 trae 号票未过期时池不刷,新票一律从客户端回灌)
 *
 * WorkBuddy 定时腿已于 2026-11-03 撤除:API 进程以 LocalSystem 身份运行,结构上读不到
 * 交互用户的 auth 文件,每 10 分钟必然失败一次,属纯噪声;上游续期本就由服务端负责
 * (renewalPolicyOf('workbuddy')='server',每 5 分钟 sweep 续票 + 空闲保活),保活不依赖客户端。
 * 脚本与 runWorkbuddySessionSync 出口保留为一次性手工工具,不再自动调度。
 *
 * 与 relay-health-check-worker 同模式:server.redisForQueue 连接 + onClose 优雅关闭。
 */
import type { FastifyInstance } from 'fastify'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { Queue, Worker } from 'bullmq'
import postgres from 'postgres'
import { dirname, resolve as resolvePath } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { sweepAccountPool } from '../services/relay-account-pool-scheduler.js'
import { syncRelayPoolModelDiscovery } from '../services/relay-pool-model-discovery-sync.js'
import { describeQueueIsolation, relayAccountPoolQueueName } from '../services/relay-queue-name.js'
import {
  decideUnjudgedLog,
  unjudgedReasonOf,
  type UnjudgedNoiseState,
} from '../services/relay-session-sync-noise.js'
import { registerAllRelayAdapters } from '../services/upstream-adapters/index.js'

/** 队列**基础名**;真实队列名由 relay-queue-name 按库身份解析(隔离库加后缀) */
export const RELAY_ACCOUNT_POOL_QUEUE_NAME = 'relay-account-pool-queue'

/** 每 5 分钟巡检一次(token 寿命按天计,5 分钟窗口足够提前量) */
const CRON_PATTERN = '*/5 * * * *'
/** 每 10 分钟把本机 Trae 客户端会话回灌进号池(客户端为主策略的取数端;判据在 ts 落库脚本里) */
const TRAE_SYNC_CRON_PATTERN = '*/10 * * * *'
/** 每 10 分钟把本机 Qoder 登录态回灌进号池(同族:refreshToken 轮换由客户端主导,池只跟随) */
const QODER_SYNC_CRON_PATTERN = '*/10 * * * *'
/**
 * 已撤除的 WorkBuddy 定时注册 id。
 *
 * BullMQ 的 job scheduler 存在 Redis 里,删掉注册代码不会自动消失 —— 遗留项仍会每 10 分钟
 * 投递一条 worker 已不再处理的作业。启动时显式 remove 一次(幂等:不存在时返回 false),
 * 让代码与 Redis 两侧的注册真正收敛。
 */
const RETIRED_WORKBUDDY_SCHEDULER_ID = 'workbuddy-session-sync-cron'
/** 每 10 分钟把本机 MiniMax Code(mcode)会话回灌进号池(mcode 轮换票面,池侧无刷新能力只能跟随) */
const MINIMAX_SYNC_CRON_PATTERN = '*/10 * * * *'
/** 每 10 分钟把本机 Loomy 登录态回灌进号池(Loomy 适配器无 refreshToken,池侧只能跟随) */
const LOOMY_SYNC_CRON_PATTERN = '*/10 * * * *'
/** 每 10 分钟把本机 ZCode 登录态回灌进号池(ZCode 适配器不实现 refreshToken,池侧只能跟随) */
const ZCODE_SYNC_CRON_PATTERN = '*/10 * * * *'
/** 每 10 分钟把本机小浣熊登录态回灌进号池(小浣熊适配器无 refreshToken,池侧只能跟随) */
const RACCOON_SYNC_CRON_PATTERN = '*/10 * * * *'
/** 每 10 分钟把本机豆包整包 cookies 回灌进号池(豆包无 refreshToken,票轮换只发生在桌面端) */
const DOUBAO_SYNC_CRON_PATTERN = '*/10 * * * *'
/**
 * 每 6 小时自动同步一次号池模型目录(model-discovery-sync)。
 *
 * 立因:上游悄悄上新/下架模型,此前只有「用户开面板现拉(10 分钟缓存)+ 管理员手动扫」
 * 两条被动路,都不覆盖无人值守时的目录漂移。本腿低频自动对账:新模型进发现表待审批,
 * 上游已下架的待审批行自动退役。6 小时 = 足够及时又不给上游加压(模型目录变化本就慢)。
 * env RELAY_MODEL_DISCOVERY_CRON 可覆盖(运维止血用,不设走默认)。
 */
const MODEL_DISCOVERY_CRON_PATTERN =
  process.env.RELAY_MODEL_DISCOVERY_CRON?.trim() || '17 */6 * * *'
/** 仓根(scripts/sync-*-client-session.mjs 的落点):workers→src→api→apps→root 共 4 级 */
const REPO_ROOT = resolvePath(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..')

/**
 * 同因「未判定」降噪状态(进程内;重启即清,首轮必 warn)。
 * qoder 腿在服务身份(LocalSystem)下结构上读不到交互用户的 APPDATA/DPAPI,
 * 每回灌轮原因一字不变 —— 不降噪就是每 10 分钟一条同文 warn。判据见
 * services/relay-session-sync-noise.ts(单一真相源),本处只持有状态。
 */
const unjudgedNoise = new Map<string, UnjudgedNoiseState>()
const UNJUDGED_WARN_WINDOW_MS = Number(
  process.env.RELAY_SYNC_UNJUDGED_WARN_WINDOW_MS || 6 * 60 * 60 * 1000,
)

interface ClientSyncOutcome {
  /** 归一化结果:0=成功,2=未判定(脚本约定),其它=失败 ⇒ 抛错交给 BullMQ 重试 */
  code: number
  applied: number
  skipped: number
  stderr: string
  /** 本轮涉及的账号 uid(取脚本 JSON 的 rows[].uid;失败轮脚本可能不回传) */
  accountIds: string[]
  /** 子进程真实退出码(超时/信号/派生失败时为 null) */
  exitCode: number | null
  /** 终止信号(F-496:非空即失败,不再当未判定) */
  signal: string | null
  timedOut: boolean
  /** 退出码 0 但 stdout 不是合法 JSON(F-496:按失败处理,不再静默归零) */
  parseFailed: boolean
  durationMs: number
}

/**
 * 子进程硬超时(毫秒)= 既有 540s 口径:外层窗口必须 ≥ 编排器两段内层之和
 * (捕获 240s + 落库 240s),加启动/心跳探测 60s,且刻意 < 600s 的每 10 分钟节拍,
 * 不让一轮跨拍叠罗汉。原值 180s 比两段之和还小,曾留下孤儿子进程。
 * 数值单源在 scripts/lib/sync-stage-timeouts.mjs;同值由
 * scripts/tests/sync-stage-timeouts.test.mjs 逐字钉住。
 */
const CLIENT_SYNC_TIMEOUT_MS = 540_000

/** spawn 结果(内部形态);超时由显式定时器标记,才能与「自己崩了」区分开 */
interface ChildRunResult {
  exitCode: number | null
  signal: string | null
  out: string
  err: string
  timedOut: boolean
  spawnError: string | null
  durationMs: number
}

/** 子进程跑回灌编排器;凭据只在父子进程管道里流动,输出面已由脚本脱敏 */
async function runClientSessionSync(scriptName: string): Promise<ClientSyncOutcome> {
  const script = resolvePath(REPO_ROOT, 'scripts', scriptName)
  const startedAt = Date.now()
  const result = await new Promise<ChildRunResult>((resolve) => {
    let settled = false
    const finish = (r: ChildRunResult): void => {
      if (!settled) {
        settled = true
        resolve(r)
      }
    }
    const child = spawn(process.execPath, [script, '--json'], {
      cwd: REPO_ROOT,
      windowsHide: true,
      // 显式 stdio(§12g);凭据走 stdin,stdout 只回 JSON 汇总。
      // 超时改由下方显式定时器负责:spawn 自带的 timeout 只留下 SIGTERM,
      // 分不清「超时被杀」与「自己崩了」,而 F-496 的判据需要这个区分。
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let out = ''
    let err = ''
    let timedOut = false
    child.stdout.on('data', (d: Buffer) => (out += d))
    child.stderr.on('data', (d: Buffer) => (err += d))
    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGTERM')
    }, CLIENT_SYNC_TIMEOUT_MS)
    child.on('error', (e) => {
      clearTimeout(timer)
      finish({
        exitCode: null,
        signal: null,
        out,
        err: err ? `${err}\n${e.message}` : e.message,
        timedOut,
        spawnError: e.message,
        durationMs: Date.now() - startedAt,
      })
    })
    // 用 close 而非 exit:等 stdio 全部关闭再解析,避免 stdout 尾段没读完被误判成解析失败
    child.on('close', (code, signal) => {
      clearTimeout(timer)
      finish({
        exitCode: code ?? null,
        signal: signal ?? null,
        out,
        err,
        timedOut,
        spawnError: null,
        durationMs: Date.now() - startedAt,
      })
    })
  })
  let summary: { applied?: number; skipped?: number; rows?: unknown[] } = {}
  let parsedOk = false
  try {
    const parsed: unknown = JSON.parse(result.out)
    if (parsed !== null && typeof parsed === 'object') {
      summary = parsed as typeof summary
      parsedOk = true
    }
  } catch {
    /* 输出不是合法 JSON:退出码 0 时按失败处理(F-496),不再静默归零 */
  }
  const accountIds = (Array.isArray(summary.rows) ? summary.rows : [])
    .map((row) =>
      row !== null && typeof row === 'object' && typeof (row as { uid?: unknown }).uid === 'string'
        ? (row as { uid: string }).uid
        : '',
    )
    .filter((uid) => uid !== '')
  // 归一化:派生失败/信号/超时恒为失败;否则退出码原样保留;
  // 退出码 0 但输出不可解析也算失败。
  const code =
    result.spawnError !== null || result.timedOut || result.signal !== null
      ? 1
      : result.exitCode === 0
        ? parsedOk
          ? 0
          : 1
        : (result.exitCode ?? 1)
  return {
    code,
    applied: summary.applied ?? 0,
    skipped: summary.skipped ?? 0,
    stderr: result.err.slice(0, 400),
    accountIds,
    exitCode: result.exitCode,
    signal: result.signal,
    timedOut: result.timedOut,
    parseFailed:
      !parsedOk &&
      result.exitCode === 0 &&
      result.spawnError === null &&
      !result.timedOut &&
      result.signal === null,
    durationMs: result.durationMs,
  }
}

/**
 * F-496:子进程非成功结果的显式失败信号。
 * 带结构化字段,worker 日志与 BullMQ failed 面可直接读,不必再解析字符串。
 */
class RelayClientSyncError extends Error {
  readonly code: number
  readonly exitCode: number | null
  readonly signal: string | null
  readonly timedOut: boolean
  readonly parseFailed: boolean
  readonly durationMs: number
  readonly accountIds: string[]

  constructor(platform: string, outcome: ClientSyncOutcome) {
    super(
      `${platform} 子进程失败: code=${outcome.code} ` +
        `exitCode=${outcome.exitCode ?? '-'} signal=${outcome.signal ?? '-'} ` +
        `timedOut=${outcome.timedOut} parseFailed=${outcome.parseFailed} ` +
        `耗时=${outcome.durationMs}ms`,
    )
    this.name = 'RelayClientSyncError'
    this.code = outcome.code
    this.exitCode = outcome.exitCode
    this.signal = outcome.signal
    this.timedOut = outcome.timedOut
    this.parseFailed = outcome.parseFailed
    this.durationMs = outcome.durationMs
    this.accountIds = outcome.accountIds
  }
}

/**
 * 任务中心手动触发的出口(2026-10-29 补回,同日补 workbuddy)。
 * 共用助手重构把这两个按名取用的出口摘掉了,而 relay-task-center.ts 仍按名 import
 * ⇒ 运行时 `runTraeSessionSync is not a function`,管理面「手动触发」直接 500
 * (测试 mock 了同名键,所以 mock 面一直是绿的)。
 */
export const runTraeSessionSync = (): Promise<ClientSyncOutcome> =>
  runClientSessionSync('sync-trae-client-session.mjs')
export const runQoderSessionSync = (): Promise<ClientSyncOutcome> =>
  runClientSessionSync('sync-qoder-client-session.mjs')
export const runWorkbuddySessionSync = (): Promise<ClientSyncOutcome> =>
  runClientSessionSync('sync-workbuddy-client-session.mjs')
export const runMinimaxSessionSync = (): Promise<ClientSyncOutcome> =>
  runClientSessionSync('sync-minimax-client-session.mjs')
export const runLoomySessionSync = (): Promise<ClientSyncOutcome> =>
  runClientSessionSync('sync-loomy-client-session.mjs')
export const runZcodeSessionSync = (): Promise<ClientSyncOutcome> =>
  runClientSessionSync('sync-zcode-client-session.mjs')
export const runRaccoonSessionSync = (): Promise<ClientSyncOutcome> =>
  runClientSessionSync('sync-raccoon-client-session.mjs')
export const runDoubaoSessionSync = (): Promise<ClientSyncOutcome> =>
  runClientSessionSync('sync-doubao-client-session.mjs')

/**
 * 接管前「当场再探测一次客户端」的调用方侧实现(2026-11-10 C 档)。
 *
 * 立因:scheduler 本体不许 spawn 进程探测(判据留服务层、副作用留调用方),而 api 常驻
 * 这头的调用方就是本 worker —— 原语义只看心跳 TTL,回灌腿(每 10 分钟)与接管轮(每 5 分钟)
 * 同 Worker concurrency:1 且**没有先后保证**,心跳一陈旧就顶掉机主正在用的 Qoder(不可逆)。
 *
 * 实现:派生一枚短命 node 子进程,import 两条回灌腿已导出的三态探测器
 * (probeClientActive / __test__.probeQoderClientActive,判据单源在工具层,本层零复算),
 * 收 JSON。任何失败/超时/解析不出 ⇒ 空表 ⇒ 逐平台按 null = 未判定 ⇒ scheduler 侧
 * keepAliveForeverVerdictOf 按「在跑」让位 —— 失效方向恒为「多让」,绝不因量不到而接管。
 * 探测的 provider = trae/qoder(工具层探测器只有这两族)+ minimax(2026-11-10 补接,
 * 探测器同在那条回灌腿里,原先漏接 ⇒ 该平台恒「未判定」⇒ 恒让位 ⇒ 永不续期);
 * 其余平台缺键 ⇒ null;`server` 续期档的平台由 scheduler 侧放行(见 keepAliveForeverVerdictOf),
 * `client-first` 档仍按「在跑」让位。
 */
const CLIENT_PROBE_TIMEOUT_MS = 30_000

export async function probeKeepAliveClientStates(): Promise<Record<string, boolean | null>> {
  const traeUrl = pathToFileURL(
    resolvePath(REPO_ROOT, 'scripts', 'sync-trae-client-session.mjs'),
  ).href
  const qoderUrl = pathToFileURL(
    resolvePath(REPO_ROOT, 'scripts', 'sync-qoder-client-session.mjs'),
  ).href
  const minimaxUrl = pathToFileURL(
    resolvePath(REPO_ROOT, 'scripts', 'sync-minimax-client-session.mjs'),
  ).href
  const src =
    'const out={};' +
    `import(${JSON.stringify(traeUrl)}).then((m)=>{out.trae=m.probeClientActive();})` +
    '.catch(()=>{out.trae=null;})' +
    `.then(()=>import(${JSON.stringify(qoderUrl)})).then((m)=>{out.qoder=m.__test__.probeQoderClientActive();})` +
    '.catch(()=>{out.qoder=null;})' +
    // minimax(2026-11-10 补):探测器在回灌腿里早就导出,原先没接 ⇒ 该平台恒「未判定」= 恒让位
    // = 永不续期(与薄壳 scripts/relay-account-keepalive.mjs 的 probe 表必须同形,两处同源)。
    `.then(()=>import(${JSON.stringify(minimaxUrl)})).then((m)=>{out.minimax=m.probeMinimaxClientActive();})` +
    '.catch(()=>{out.minimax=null;})' +
    '.then(()=>{process.stdout.write(JSON.stringify(out));});'
  return await new Promise<Record<string, boolean | null>>((resolveP) => {
    const child = spawn(process.execPath, ['-e', src], {
      cwd: REPO_ROOT,
      windowsHide: true,
      // §12g:派生进程必须显式 stdio;本探测不吃 stdin,要回读 stdout
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: CLIENT_PROBE_TIMEOUT_MS,
    })
    let out = ''
    child.stdout.on('data', (d: Buffer) => (out += d))
    child.on('error', () => resolveP({}))
    child.on('exit', (code) => {
      if (code !== 0) {
        resolveP({})
        return
      }
      try {
        const parsed = JSON.parse(out) as Record<string, unknown>
        const norm: Record<string, boolean | null> = {}
        for (const [k, v] of Object.entries(parsed)) {
          norm[k] = v === true ? true : v === false ? false : null
        }
        resolveP(norm)
      } catch {
        resolveP({})
      }
    })
  })
}

export function startRelayAccountPoolWorker(server: FastifyInstance): Worker {
  registerAllRelayAdapters()

  const connection = server.redisForQueue
  if (!connection) {
    server.log.warn('relay-account-pool-worker: Redis 不可用,Worker 未启动')
    return {} as Worker
  }

  server.addHook('onClose', async () => {
    poolShuttingDown = true
    if (standbyTimer) {
      clearInterval(standbyTimer)
      standbyTimer = null
    }
    clearPoolPrimaryHeartbeat()
    await stopActivePoolWorker()
    await releasePoolPrimary()
  })

  // 单主控闸(2026-12-07):号池换票是轮换制 —— 同一枚 refreshToken 被两个进程各用一次,
  // 后用的必被上游吊销(2026-12-04 六个号批量失效即多实例各跑各轮所致)。Redis 锁只能防
  // 同轮并发,防不住"多实例各跑各的轮次";这里用 PostgreSQL 会话级 advisory lock 做全集群
  // 唯一主控:拿到锁的实例才创建 Queue/Worker 与全部定时腿,其余实例打 standby 日志、零副作用。
  // 锁随连接断开自动释放(崩溃也无需人工清理),另设 60s 重试以便接替崩溃的主控。
  // 生产档必须显式 RELAY_POOL_WORKER_PRIMARY=true(run-api-prod.ps1 已设);测试端口、
  // 历史看门狗、任何未声明实例从此不可能悄悄刷号池。
  // 2026-12-08 蓝绿自愈:蓝/绿实例脚本未必都记得写这枚变量(实测 green 曾补写、blue 没有)。
  // 若进程带了 IHUI_API_COLOR + IHUI_API_BG_STATE,直接读当前 active 颜色:
  // 自己就是 active ⇒ 自动升级为主控;不是 active ⇒ 保持 standby。这样切蓝切绿都不再靠手工补 env。
  let declaredPrimary = process.env.RELAY_POOL_WORKER_PRIMARY === 'true'
  if (!declaredPrimary) {
    const color = (process.env.IHUI_API_COLOR || '').trim()
    const stateFile = (process.env.IHUI_API_BG_STATE || '').trim()
    if (color && stateFile) {
      try {
        const state = JSON.parse(readFileSync(stateFile, 'utf8')) as { active?: unknown }
        if (String(state.active || '').trim() === color) {
          process.env.RELAY_POOL_WORKER_PRIMARY = 'true'
          declaredPrimary = true
          server.log.info(
            `relay-account-pool-worker: 蓝绿状态 active=${color},本实例自动接管号池巡检`,
          )
        }
      } catch (e) {
        server.log.warn(
          `relay-account-pool-worker: 读取蓝绿状态失败(${stateFile}),按未声明处理: ${
            e instanceof Error ? e.message : String(e)
          }`,
        )
      }
    }
  }
  if (!declaredPrimary) {
    server.log.info(
      'relay-account-pool-worker: 未声明 RELAY_POOL_WORKER_PRIMARY=true,本实例不承担号池巡检(standby)',
    )
    return {} as Worker
  }

  void becomePrimaryOrStandby(server)

  return {} as Worker
}

// =============================================================================
// 主控闸实现(与上面的导出函数同文件同族,状态只在本模块)
// =============================================================================

/** PostgreSQL advisory lock 命名空间(4 字节类目 + 4 字节对象;固定值,换值等于换锁域) */
const POOL_PRIMARY_LOCK_CLASSID = 20261207
const POOL_PRIMARY_LOCK_OBJID = 1

let primarySql: ReturnType<typeof postgres> | null = null
let poolPrimaryHeld = false
/** 主控锁会话的后端 pid:换连接后 pid 变了,必须重新确认锁还在自己手里 */
let poolPrimaryBackendPid: number | null = null
let poolPrimaryHeartbeat: NodeJS.Timeout | null = null
let activePoolWorker: Worker | null = null
let activePoolQueue: Queue | null = null
let standbyTimer: NodeJS.Timeout | null = null
let poolShuttingDown = false

/** 主控锁健康探针间隔:远小于 60s 的 standby 接替节拍,丢锁后先自停,避免双主控。 */
const POOL_PRIMARY_HEARTBEAT_MS = 20_000

async function becomePrimaryOrStandby(server: FastifyInstance): Promise<void> {
  if (poolShuttingDown) return
  if (await tryBecomePoolPrimary(server)) {
    server.log.info('relay-account-pool-worker: 主控锁已取得,本实例承担号池巡检')
    startPoolWorkerInner(server)
    return
  }
  server.log.info('relay-account-pool-worker: 主控锁被其他实例持有,standby(60s 后重试接替)')
  if (standbyTimer) return
  standbyTimer = setInterval(() => {
    void (async () => {
      if (poolShuttingDown || activePoolWorker || poolPrimaryHeld) return
      if (await tryBecomePoolPrimary(server)) {
        if (standbyTimer) {
          clearInterval(standbyTimer)
          standbyTimer = null
        }
        server.log.info('relay-account-pool-worker: 主控锁接替成功,开始号池巡检')
        startPoolWorkerInner(server)
      }
    })()
  }, 60_000)
  standbyTimer.unref?.()
}

function clearPoolPrimaryHeartbeat(): void {
  if (poolPrimaryHeartbeat) {
    clearInterval(poolPrimaryHeartbeat)
    poolPrimaryHeartbeat = null
  }
}

function startPoolPrimaryHeartbeat(server: FastifyInstance): void {
  clearPoolPrimaryHeartbeat()
  poolPrimaryHeartbeat = setInterval(() => {
    void verifyPoolPrimary(server)
  }, POOL_PRIMARY_HEARTBEAT_MS)
  poolPrimaryHeartbeat.unref?.()
}

/**
 * 主控锁续存探针(2026-12-07 彻底版)。
 *
 * 会话级 advisory lock 随连接断开自动释放,但进程里的 poolPrimaryHeld 不会自己变 false。
 * 若只靠启动时拿一次锁,数据库抖动/连接重建后旧主控会继续跑、standby 又拿到新锁 ⇒
 * 两个 sweep 同时刷同一枚一次性 refreshToken。这里每 20s 用同一个连接再问一次:
 * - 同一 pid 且 ok=true ⇒ 锁仍在本会话(重复调用只是把锁计数 +1,连接结束统一释放);
 * - pid 变了且 ok=true ⇒ 旧连接已断、本连接重新拿到锁,仍是唯一主控;
 * - ok=false ⇒ 别的实例拿到了锁,本实例立即停巡检并转 standby。
 */
async function verifyPoolPrimary(server: FastifyInstance): Promise<void> {
  if (!poolPrimaryHeld || !primarySql || poolShuttingDown) return
  try {
    const rows = await primarySql`
      select pg_backend_pid()::int as pid,
             pg_try_advisory_lock(${POOL_PRIMARY_LOCK_CLASSID}, ${POOL_PRIMARY_LOCK_OBJID}) as ok
    `
    const pid = Number(rows[0]?.pid)
    if (rows[0]?.ok !== true) {
      await demotePoolPrimary(server, '主控锁已被别的实例取得')
      return
    }
    if (Number.isFinite(pid) && pid !== poolPrimaryBackendPid) {
      server.log.warn(
        { previousPid: poolPrimaryBackendPid, currentPid: pid },
        'relay-account-pool-worker: 主控锁连接已重建,已在新会话重新确认唯一主控',
      )
      poolPrimaryBackendPid = pid
    }
  } catch (e) {
    await demotePoolPrimary(
      server,
      `主控锁续存探针失败: ${e instanceof Error ? e.message.slice(0, 200) : String(e).slice(0, 200)}`,
    )
  }
}

async function demotePoolPrimary(server: FastifyInstance, reason: string): Promise<void> {
  if (!poolPrimaryHeld) return
  poolPrimaryHeld = false
  clearPoolPrimaryHeartbeat()
  server.log.warn({ reason }, 'relay-account-pool-worker: 主控身份失效,停止本实例巡检并转 standby')
  await stopActivePoolWorker()
  await releasePoolPrimary()
  if (!poolShuttingDown) void becomePrimaryOrStandby(server)
}

async function stopActivePoolWorker(): Promise<void> {
  const worker = activePoolWorker
  activePoolWorker = null
  if (worker) {
    try {
      await worker.close()
    } catch {
      /* ignore */
    }
  }
  const queue = activePoolQueue
  activePoolQueue = null
  if (queue) {
    try {
      await queue.close()
    } catch {
      /* ignore */
    }
  }
}

async function tryBecomePoolPrimary(server: FastifyInstance): Promise<boolean> {
  if (poolPrimaryHeld) return true
  const url = process.env.DATABASE_URL?.trim()
  if (!url) {
    server.log.warn('relay-account-pool-worker: 缺少 DATABASE_URL,主控闸无法判定,按 standby 处理')
    return false
  }
  if (!primarySql) {
    primarySql = postgres(url, {
      max: 1,
      idle_timeout: 0,
      connect_timeout: 15,
      onnotice: () => {},
    })
  }
  try {
    const rows = await primarySql`
      select pg_backend_pid()::int as pid,
             pg_try_advisory_lock(${POOL_PRIMARY_LOCK_CLASSID}, ${POOL_PRIMARY_LOCK_OBJID}) as ok
    `
    if (rows[0]?.ok === true) {
      poolPrimaryHeld = true
      poolPrimaryBackendPid = Number(rows[0]?.pid) || null
      startPoolPrimaryHeartbeat(server)
      return true
    }
    return false
  } catch (e) {
    server.log.warn(
      { err: e },
      'relay-account-pool-worker: 主控锁获取失败,按 standby 处理(不会降级为无锁运行)',
    )
    return false
  }
}

async function releasePoolPrimary(): Promise<void> {
  clearPoolPrimaryHeartbeat()
  if (primarySql && poolPrimaryHeld) {
    try {
      await primarySql`
        select pg_advisory_unlock(${POOL_PRIMARY_LOCK_CLASSID}, ${POOL_PRIMARY_LOCK_OBJID})
      `
    } catch {
      /* 连接已断时锁自然释放,无须补救 */
    }
  }
  poolPrimaryHeld = false
  poolPrimaryBackendPid = null
  if (primarySql) {
    try {
      await primarySql.end({ timeout: 3 })
    } catch {
      /* ignore */
    }
    primarySql = null
  }
}

function startPoolWorkerInner(server: FastifyInstance): void {
  if (activePoolWorker || poolShuttingDown) return
  activePoolWorker = startRelayAccountPoolWorkerInner(server)
}

function startRelayAccountPoolWorkerInner(server: FastifyInstance): Worker {
  const connection = server.redisForQueue!

  // 队列属于数据库:隔离库实例只能消费自己后缀的队列,否则会跨库抢作业
  // (2026-10-24~10-31 事故:隔离栈继承主库 REDIS_URL,抢走主库 sweep 并在缺列库上全轮失败)
  const queueName = relayAccountPoolQueueName()
  server.log.info(describeQueueIsolation(), 'relay-account-pool queue resolved')

  const queue = new Queue(queueName, { connection })
  activePoolQueue = queue
  // Fastify 的 addHook 只允许在 listen 之前调用。standby 60s 后接替时实例早已 listen,
  // 原实现此时 addHook('onReady') 会抛 FST_ERR_INSTANCE_ALREADY_LISTENING,主控永远起不来。
  // 所以先把调度逻辑收成一个函数:未 listen 走 onReady,已 listen 立即执行。
  const schedule = async (): Promise<void> => {
    try {
      await queue.upsertJobScheduler(
        'relay-account-pool-cron',
        { pattern: CRON_PATTERN },
        {
          name: 'sweep',
          data: {},
          opts: {
            removeOnComplete: 100,
            removeOnFail: 500,
          },
        },
      )
      await queue.upsertJobScheduler(
        'trae-session-sync-cron',
        { pattern: TRAE_SYNC_CRON_PATTERN },
        {
          name: 'trae-session-sync',
          data: {},
          opts: {
            removeOnComplete: 100,
            removeOnFail: 500,
          },
        },
      )
      await queue.upsertJobScheduler(
        'qoder-session-sync-cron',
        { pattern: QODER_SYNC_CRON_PATTERN },
        {
          name: 'qoder-session-sync',
          data: {},
          opts: {
            removeOnComplete: 100,
            removeOnFail: 500,
          },
        },
      )
      await queue.upsertJobScheduler(
        'minimax-session-sync-cron',
        { pattern: MINIMAX_SYNC_CRON_PATTERN },
        {
          name: 'minimax-session-sync',
          data: {},
          opts: {
            removeOnComplete: 100,
            removeOnFail: 500,
          },
        },
      )
      // 2026-11-12 接车:Loomy / ZCode / 小浣熊三条同型回灌腿(适配器均无 refreshToken,
      // 客户端为主策略的取数端;与 trae/qoder/minimax 同族)。
      await queue.upsertJobScheduler(
        'loomy-session-sync-cron',
        { pattern: LOOMY_SYNC_CRON_PATTERN },
        {
          name: 'loomy-session-sync',
          data: {},
          opts: { removeOnComplete: 100, removeOnFail: 500 },
        },
      )
      await queue.upsertJobScheduler(
        'zcode-session-sync-cron',
        { pattern: ZCODE_SYNC_CRON_PATTERN },
        {
          name: 'zcode-session-sync',
          data: {},
          opts: { removeOnComplete: 100, removeOnFail: 500 },
        },
      )
      await queue.upsertJobScheduler(
        'raccoon-session-sync-cron',
        { pattern: RACCOON_SYNC_CRON_PATTERN },
        {
          name: 'raccoon-session-sync',
          data: {},
          opts: { removeOnComplete: 100, removeOnFail: 500 },
        },
      )
      // 豆包(2026-11-26 补缺):桌面客户端滚动 cookies 是唯一票源,池侧 refreshToken 恒 null。
      // 没有这条回灌腿,永久保活和自动签到只会拿旧 cookies 空转。
      await queue.upsertJobScheduler(
        'doubao-session-sync-cron',
        { pattern: DOUBAO_SYNC_CRON_PATTERN },
        {
          name: 'doubao-session-sync',
          data: {},
          opts: { removeOnComplete: 100, removeOnFail: 500 },
        },
      )
      // 模型目录自动同步(2026-11-18):上游上新进发现表待审批,下架的待审批行自动退役
      await queue.upsertJobScheduler(
        'model-discovery-cron',
        { pattern: MODEL_DISCOVERY_CRON_PATTERN },
        {
          name: 'model-discovery-sync',
          data: {},
          opts: { removeOnComplete: 100, removeOnFail: 500 },
        },
      )
      // 启动即跑一次(2026-11-18):BullMQ upsertJobScheduler 不补错过的班次,且 model-discovery
      // 默认每 6 小时一班 —— 若只排 cron,api 重启后要干等到下一个整点班才首轮,存在空窗。
      // 这里在注册完 cron 后立即投递一个一次性 job 走同一处理器(name 同 'model-discovery-sync'),
      // 保证 api 一起来就对账一轮。永不抛:失败交 BullMQ 记 failed,不影响主启动链。
      await queue.add(
        'model-discovery-sync',
        { trigger: 'startup' },
        { removeOnComplete: 100, removeOnFail: 500 },
      )
      server.log.info('model-discovery-sync 启动首轮已投递(不等整点班)')
      // 同步补一条 console 输出:启动期 pino transport 未接稳时 server.log 可能不落盘,
      // 而 console.log 经 dev-stack 管道必然落到 dev-stack-api.log —— 便于人工核对首轮投递。
      console.info(
        '[model-discovery] 启动首轮已投递(不等整点班, cron=' + MODEL_DISCOVERY_CRON_PATTERN + ')',
      )
      // WorkBuddy 定时腿已撤除:显式移除可能的遗留注册(BullMQ 的 scheduler 存于 Redis,
      // 删代码不会自动清理),避免它继续每 10 分钟投递 worker 已不再处理的幽灵作业。
      try {
        const removed = await queue.removeJobScheduler(RETIRED_WORKBUDDY_SCHEDULER_ID)
        if (removed) {
          server.log.info(
            { schedulerId: RETIRED_WORKBUDDY_SCHEDULER_ID },
            'workbuddy-session-sync 遗留定时注册已移除',
          )
        }
      } catch (err) {
        server.log.warn(
          { err },
          '移除 workbuddy-session-sync 遗留定时注册失败(该腿已停用,不影响其它调度)',
        )
      }
      server.log.info({ pattern: CRON_PATTERN }, 'relay-account-pool sweep scheduled')
      server.log.info({ pattern: TRAE_SYNC_CRON_PATTERN }, 'trae-session-sync scheduled')
      server.log.info({ pattern: QODER_SYNC_CRON_PATTERN }, 'qoder-session-sync scheduled')
      server.log.info({ pattern: MINIMAX_SYNC_CRON_PATTERN }, 'minimax-session-sync scheduled')
      server.log.info({ pattern: LOOMY_SYNC_CRON_PATTERN }, 'loomy-session-sync scheduled')
      server.log.info({ pattern: ZCODE_SYNC_CRON_PATTERN }, 'zcode-session-sync scheduled')
      server.log.info({ pattern: RACCOON_SYNC_CRON_PATTERN }, 'raccoon-session-sync scheduled')
      server.log.info({ pattern: DOUBAO_SYNC_CRON_PATTERN }, 'doubao-session-sync scheduled')
      server.log.info({ pattern: MODEL_DISCOVERY_CRON_PATTERN }, 'model-discovery-sync scheduled')
    } catch (err) {
      server.log.error({ err }, 'failed to schedule relay-account-pool sweep')
    }
  }

  if (server.server.listening) {
    void schedule()
  } else {
    server.addHook('onReady', schedule)
  }

  const worker = new Worker(
    queueName,
    async (job) => {
      if (job.name === 'model-discovery-sync') {
        // 模型目录自动同步(2026-11-18):永不抛 —— syncRelayPoolModelDiscovery 内部把
        // 单平台异常折进 perProvider,只有整轮级别崩掉才冒到这层(交 BullMQ 记 failed 重试)。
        const result = await syncRelayPoolModelDiscovery()
        server.log.info(
          {
            providersScanned: result.providersScanned,
            providersOk: result.providersOk,
            providersSkipped: result.providersSkipped,
            modelsDiscovered: result.modelsDiscovered,
            modelsRetired: result.modelsRetired,
          },
          'model-discovery-sync done',
        )
        // 同步补 console 输出:保证「done」这条关键对账结果必然落盘可核对
        console.info(
          '[model-discovery] done providersScanned=' +
            result.providersScanned +
            ' providersOk=' +
            result.providersOk +
            ' providersSkipped=' +
            result.providersSkipped +
            ' modelsDiscovered=' +
            result.modelsDiscovered +
            ' modelsRetired=' +
            result.modelsRetired,
        )
        return result
      }
      if (
        job.name === 'trae-session-sync' ||
        job.name === 'qoder-session-sync' ||
        job.name === 'minimax-session-sync' ||
        job.name === 'loomy-session-sync' ||
        job.name === 'zcode-session-sync' ||
        job.name === 'raccoon-session-sync' ||
        job.name === 'doubao-session-sync'
      ) {
        // 脚本名单源在命名出口里,调度分支与手动触发口走同一条路
        const outcome = await (job.name === 'qoder-session-sync'
          ? runQoderSessionSync()
          : job.name === 'minimax-session-sync'
            ? runMinimaxSessionSync()
            : job.name === 'loomy-session-sync'
              ? runLoomySessionSync()
              : job.name === 'zcode-session-sync'
                ? runZcodeSessionSync()
                : job.name === 'raccoon-session-sync'
                  ? runRaccoonSessionSync()
                  : job.name === 'doubao-session-sync'
                    ? runDoubaoSessionSync()
                    : runTraeSessionSync())
        // 退出码 2 = 未判定(本机无对应客户端/解密失败/tsx 缺失):服务器部署形态
        // 的常态,记 warn 不记 failure(它不该进 BullMQ 失败重试风暴)
        if (outcome.code === 2) {
          const reason = unjudgedReasonOf(outcome.stderr)
          const decision = decideUnjudgedLog(
            unjudgedNoise.get(job.name),
            reason,
            Date.now(),
            UNJUDGED_WARN_WINDOW_MS,
          )
          unjudgedNoise.set(job.name, decision.state)
          if (decision.warn) {
            server.log.warn(
              {
                stderr: outcome.stderr,
                reason,
                // 被压下的轮数随下一次 warn 一并报出,避免"降噪"把持续性藏起来
                suppressedSinceLastWarn: decision.suppressed,
              },
              `${job.name} 未判定(未写库)`,
            )
          } else {
            server.log.debug(
              { reason, suppressed: decision.suppressed },
              `${job.name} 未判定(同因已记过,降噪)`,
            )
          }
        } else if (outcome.code !== 0) {
          // F-496:非 0 退出 / 被信号终止 / 超时 / 输出不可解析 ⇒ 必须抛错,
          // 否则 BullMQ 把这一轮记成 completed,账号池状态停在坏读数上且不会重试。
          // 账号 id 取脚本回传的 rows[].uid;失败轮脚本可能不回传,退化为平台名,保证字段恒在。
          server.log.error(
            {
              accountId: outcome.accountIds[0] ?? job.name,
              accountIds: outcome.accountIds,
              platform: job.name,
              code: outcome.code,
              exitCode: outcome.exitCode,
              signal: outcome.signal,
              timedOut: outcome.timedOut,
              parseFailed: outcome.parseFailed,
              durationMs: outcome.durationMs,
              stderr: outcome.stderr,
            },
            `${job.name} 子进程失败,交由 BullMQ 记 failed 并重试`,
          )
          throw new RelayClientSyncError(job.name, outcome)
        } else {
          server.log.info(
            { applied: outcome.applied, skipped: outcome.skipped },
            `${job.name} done`,
          )
        }
        return outcome
      }
      if (job.name !== 'sweep') {
        server.log.warn({ jobName: job.name }, 'relay-account-pool: unknown job')
        return null
      }
      // C 档(2026-11-10):接管前当场再探一次客户端 —— 探测结果由调用方(本 worker)传入,
      // scheduler 不自己 spawn。探测失败/取不到 ⇒ 平台按 null ⇒ 永久保活号本轮让位(多让)。
      const clientStates = await probeKeepAliveClientStates()
      const result = await sweepAccountPool((providerCode) => clientStates[providerCode] ?? null)
      // 日志取值面 = sweepAccountPool 的产出面(AccountPoolSweepResult 的键),不得多读:
      // 签到对账 / 断链待推重推当前不在 sweep 产出里(sweep 单轮只做临期刷新 + unknown 定级
      // + down 恢复),读它们只会得到 undefined。要恢复该族埋点,先让生产端真发键(见本票回报)。
      server.log.info(
        {
          skipped: result.skipped,
          refreshed: result.refreshed,
          refreshFailed: result.refreshFailed,
          refreshSkipped: result.refreshSkipped,
          healthChecked: result.healthChecked,
          healthRecovered: result.healthRecovered,
          // 永久保活让位计数(2026-11-10 C 档):逐枚原因在 scheduler 侧日志,这里是轮级读数
          foreverDeferred: result.foreverDeferred,
          // refresh 绝对寿命提前预警:最早到期 < 7 天时 warn 非空(与 logger.warn 同口径)
          refreshExpiresAt: result.refreshExpiresAt,
          refreshExpiryWarn: result.refreshExpiryWarn,
        },
        'relay-account-pool sweep done',
      )
      return result
    },
    { connection, concurrency: 1 },
  )

  worker.on('failed', (job, err) => {
    server.log.error({ jobId: job?.id, err: err.message }, 'relay-account-pool job failed')
  })

  server.log.info({ queue: queueName }, 'relay-account-pool worker started')

  return worker
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
