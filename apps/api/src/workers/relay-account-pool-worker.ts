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
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { userInfo } from 'node:os'
import { Queue, Worker } from 'bullmq'
import { dirname, resolve as resolvePath } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  accountPoolRefreshEnabled,
  listKeepAliveRtDeadAccounts,
  nextQoderRefreshLegState,
  nextWorkbuddyRefreshLegState,
  sweepAccountPool,
  type QoderRefreshLegState,
  type WorkbuddyRefreshLegState,
} from '../services/relay-account-pool-scheduler.js'
import { syncRelayPoolModelDiscovery } from '../services/relay-pool-model-discovery-sync.js'
import { describeQueueIsolation, relayAccountPoolQueueName } from '../services/relay-queue-name.js'
import {
  decideUnjudgedLog,
  unjudgedReasonOf,
  type UnjudgedNoiseState,
} from '../services/relay-session-sync-noise.js'
import { registerAllRelayAdapters } from '../services/upstream-adapters/index.js'

const RELAY_POOL_SWEEP_SCHEDULER_ID = 'relay-account-pool-cron'
/**
 * 号池巡检主控开关(2026-12-28 立,双活互撞止血)。
 *
 * 立因:本地开发机与生产机各跑一份 api,两份 sweep 每 5 分钟拿同一批「轮换型
 * refreshToken」去换票 ⇒ 先换的拿新票、后换的拿旧票吃 401,上游把整族 refresh token
 * 吊销(生产实读:12-28 09:10 两端同一轮同时 refreshFailed=3,workbuddy 三枚 rtDead;
 * 08:50 两端 trae 两枚同样)。refreshToken 一次性时,巡检只能单实例主控。
 *
 * 口径:env RELAY_ACCOUNT_POOL_SWEEP_ENABLED 设 '0'/'false'/'off'/'no'/'disabled' ⇒ 从机:
 * 不注册并移除残留的 sweep 调度(保留客户端会话回灌腿 —— 它只跟客户端读票,不消费 refreshToken);
 * 未设/其它值 ⇒ 默认主控(向后兼容旧部署)。
 */
export function sweepSchedulerEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return accountPoolRefreshEnabled(env)
}

/**
 * 客户端会话回灌腿主控开关(2026-12-28 立,服务账户读不到用户态会话)。
 *
 * 立因:本地 API 与生产 API 都以 SYSTEM / LocalSystem 运行,结构上读不到交互用户的
 * APPDATA/DPAPI 与客户端进程,7 条 session-sync 腿每 10 分钟必然未判定/失败(生产实测
 * trae 找不到会话信封、doubao DPAPI 解密失败、qoder/minimax/zcode 找不到目录)。
 * 这些腿改由本地登录用户态自有守护进程 scripts/pool-local-agent.mjs(每 10 分钟)执行并
 * 把结果写回本地库,再由同一守护进程复用 pool-sync 收敛到生产;服务进程里默认不再注册,避免双跑和噪音。
 *
 * 口径:env 显式 1/on/true/yes ⇒ 强制开启(兼容用户态 dev 进程);
 * 显式 0/off/false/no/disabled ⇒ 关闭;未设 ⇒ Windows SYSTEM/LocalSystem 自动关闭。
 */
export function clientSessionSyncSchedulerEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const raw = (env.RELAY_ACCOUNT_POOL_SESSION_SYNC_ENABLED ?? '').trim().toLowerCase()
  if (['0', 'false', 'off', 'no', 'disabled'].includes(raw)) return false
  if (['1', 'true', 'on', 'yes', 'enabled'].includes(raw)) return true
  if (process.platform === 'win32') {
    try {
      const username = userInfo().username.trim().toLowerCase()
      if (username === 'system' || username === 'local system' || username === 'localsystem') {
        return false
      }
    } catch {
      /* 取不到用户名时按默认开启(兼容旧行为) */
    }
  }
  return true
}

const SESSION_SYNC_SCHEDULER_IDS = [
  'trae-session-sync-cron',
  'qoder-session-sync-cron',
  'minimax-session-sync-cron',
  'loomy-session-sync-cron',
  'zcode-session-sync-cron',
  'raccoon-session-sync-cron',
  'doubao-session-sync-cron',
]

/** 队列**基础名**;真实队列名由 relay-queue-name 按库身份解析(隔离库加后缀) */
export const RELAY_ACCOUNT_POOL_QUEUE_NAME = 'relay-account-pool-queue'

/** 每 5 分钟巡检一次(token 寿命按天计,5 分钟窗口足够提前量) */
const CRON_PATTERN = '*/5 * * * *'
/** 每 10 分钟把本机 Trae 客户端会话回灌进号池(客户端为主策略的取数端;判据在 ts 落库脚本里) */
const TRAE_SYNC_CRON_PATTERN = '*/10 * * * *'
/** 每 10 分钟把本机 Qoder 登录态回灌进号池(2027-01-01 起仅可选回灌源:号池刷新器自己续期,不再让位客户端) */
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
 * 典型来源:服务身份(LocalSystem)结构上读不到交互用户的 APPDATA/DPAPI 的客户端回灌腿,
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

export interface KeepAliveClientStates {
  running: Record<string, boolean | null>
  /** 本机客户端当前登录账号 uid(2026-12-23 起,目前只有 trae 能取到;缺省 = null 未判定) */
  activeUid: Record<string, string | null>
}

export async function probeKeepAliveClientStates(): Promise<KeepAliveClientStates> {
  const empty: KeepAliveClientStates = { running: {}, activeUid: {} }
  const traeUrl = pathToFileURL(
    resolvePath(REPO_ROOT, 'scripts', 'sync-trae-client-session.mjs'),
  ).href
  const qoderUrl = pathToFileURL(
    resolvePath(REPO_ROOT, 'scripts', 'sync-qoder-client-session.mjs'),
  ).href
  const minimaxUrl = pathToFileURL(
    resolvePath(REPO_ROOT, 'scripts', 'sync-minimax-client-session.mjs'),
  ).href
  const workbuddyUrl = pathToFileURL(
    resolvePath(REPO_ROOT, 'scripts', 'sync-workbuddy-client-session.mjs'),
  ).href
  // 必须等 probeClientActiveUid 这个异步读号一起完成再输出(2026-12-23):否则 stdout 里缺
  // activeUid ⇒ 退回按平台让位 ⇒ 16 枚号又被 1 枚客户端连坐。
  const src =
    '(async()=>{' +
    'const out={running:{},activeUid:{}};' +
    `try{const m=await import(${JSON.stringify(traeUrl)});` +
    'out.running.trae=m.probeClientActive();' +
    'try{const u=await m.probeClientActiveUid?.();out.activeUid.trae=typeof u==="string"&&u?u:null;}catch{out.activeUid.trae=null;}' +
    '}catch{out.running.trae=null;}' +
    `try{const m=await import(${JSON.stringify(qoderUrl)});out.running.qoder=m.__test__.probeQoderClientActive();}catch{out.running.qoder=null;}` +
    // minimax(2026-11-10 补):探测器在回灌腿里早就导出,原先没接 ⇒ 该平台恒「未判定」= 恒让位
    // = 永不续期(与薄壳 scripts/relay-account-keepalive.mjs 的 probe 表必须同形,两处同源)。
    `try{const m=await import(${JSON.stringify(minimaxUrl)});out.running.minimax=m.probeMinimaxClientActive();}catch{out.running.minimax=null;}` +
    // workbuddy(2026-12-30 恢复):client-first + 按 activeUid 只让本机在登的那枚号,其余号照常池侧续期。
    `try{const m=await import(${JSON.stringify(workbuddyUrl)});out.running.workbuddy=m.probeWorkbuddyClientActive();` +
    'try{const u=await m.probeWorkbuddyClientActiveUid?.();out.activeUid.workbuddy=typeof u==="string"&&u?u:null;}catch{out.activeUid.workbuddy=null;}' +
    '}catch{out.running.workbuddy=null;}' +
    'process.stdout.write(JSON.stringify(out));})();'
  return await new Promise<KeepAliveClientStates>((resolveP) => {
    const child = spawn(process.execPath, ['-e', src], {
      cwd: REPO_ROOT,
      windowsHide: true,
      // §12g:派生进程必须显式 stdio;本探测不吃 stdin,要回读 stdout
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: CLIENT_PROBE_TIMEOUT_MS,
    })
    let out = ''
    child.stdout.on('data', (d: Buffer) => (out += d))
    child.on('error', () => resolveP(empty))
    child.on('exit', (code) => {
      if (code !== 0) {
        resolveP(empty)
        return
      }
      try {
        const parsed = JSON.parse(out) as {
          running?: Record<string, unknown>
          activeUid?: Record<string, unknown>
        }
        const running: Record<string, boolean | null> = {}
        for (const [k, v] of Object.entries(parsed.running ?? {})) {
          running[k] = v === true ? true : v === false ? false : null
        }
        const activeUid: Record<string, string | null> = {}
        for (const [k, v] of Object.entries(parsed.activeUid ?? {})) {
          activeUid[k] = typeof v === 'string' && v.trim() !== '' ? v.trim() : null
        }
        resolveP({ running, activeUid })
      } catch {
        resolveP(empty)
      }
    })
  })
}

/**
 * 永久保活号「续期被判死」首次喊人(2026-12-23 立)。
 *
 * 立因:5 个 Trae 号 12-13 被上游整批判死(20101 refresh token is invalid),手机号收不到
 * 短信 ⇒ 无法重登;调度层在 accessTokenAlive 分支刻意不摘号、不发信,只留 keepalive.rtDeadAt
 * 台账 ⇒ 号死了没人知道。事实来源 = scheduler.listKeepAliveRtDeadAccounts(rtDeadAt 只由调度层
 * 失败分支写),到人通道 = 既有告警邮件唯一出口 apps/api/scripts/notify-deploy-failure.ts
 * (§5e / 守门 81),本函数不新开任何发送出口。
 *
 * 防重复:喊过的号记在状态文件(<repo>/.ihui-agent/state/relay-keepalive-rt-dead-alerted.json),
 * 同一枚号判死期间只喊一次;号恢复(rtDeadAt 不再存在)即摘键,再死一次会重新喊。
 * 发送失败不记状态 ⇒ 下一轮 sweep(5 分钟)自动重试,不静默不丢。
 */
const KEEPALIVE_RT_DEAD_STATE = resolvePath(
  REPO_ROOT,
  '.ihui-agent',
  'state',
  'relay-keepalive-rt-dead-alerted.json',
)
const KEEPALIVE_RT_DEAD_MSG = resolvePath(
  REPO_ROOT,
  '.ihui-agent',
  'tmp',
  'relay-keepalive-rt-dead-alert.md',
)

/**
 * 号池 qoder 刷新腿状态件(2027-01-01 立,qoder 移出 client-first 的配套)。
 *
 * 立因:qoder 续期权改由号池刷新器自己承担(见 scheduler 的 renewalPolicyOf 注释),
 * 本机 Qoder 客户端降级为可选回灌源 —— `check-qoder-session-sync-task.mjs` 的 `leg_state`
 * 不能再判「本机客户端回灌腿」,改判「号池 qoder 刷新腿最近一次成功时间/结果」。
 * 本文件就是那条腿的机器读数:每轮 sweep 后由 worker 写出,只记标量(零凭据)。
 *
 * 判读口径:
 *  - at:最近一轮 sweep 写出时刻(判腿是否停摆);
 *  - refreshed/failed:本轮 qoder 号刷新成功/失败枚数(来自 sweep 产出面的分平台计数,
 *    与全局 refreshed/refreshFailed 同源 = refreshOneOutcome 三态,不另写第二份判据);
 *  - lastResult/lastSuccessAt/lastFailureAt/consecutiveFailedSweeps:只在本轮确有 qoder
 *    刷新尝试时推进(无候选的 idle 轮不覆盖上次结果,也不清零连续失败 —— 失败轮之后
 *    的 idle 不能把故障洗成「无结论」)。状态推演纯函数 nextQoderRefreshLegState 住 scheduler。
 * 文件读坏了按无历史重算(失效方向:本轮结果照记,历史基线丢失只影响「连续失败」计数)。
 */
export const QODER_REFRESH_LEG_STATE = resolvePath(
  REPO_ROOT,
  '.ihui-agent',
  'state',
  'relay-account-pool-qoder-refresh.json',
)

/**
 * workbuddy 刷新腿状态件(2027-01-02 立,同 qoder 口径):号池刷新器接管续期、本机客户端
 * 降级为可选回灌源(一键写回硬禁用)后,workbuddy 哨兵的 `leg_state` 不能再判「本机客户端
 * 回灌腿」(客户端不登录时永远未判定),改判「号池 workbuddy 刷新腿最近一次成功时间/结果」。
 * 判据复用同一份 nextProviderRefreshLegState(仅 providerCode/计数入参不同,零第二套判据)。
 */
export const WORKBUDDY_REFRESH_LEG_STATE = resolvePath(
  REPO_ROOT,
  '.ihui-agent',
  'state',
  'relay-account-pool-workbuddy-refresh.json',
)

function writeRefreshLegStateFile(
  file: string,
  next: QoderRefreshLegState | WorkbuddyRefreshLegState,
): void {
  mkdirSync(dirname(file), { recursive: true })
  // 2027-01-01:先写临时件再原子改名 —— 哨兵每轮现读这份文件,直接覆写时可能读到半截 JSON
  // 被当成「无结论」闪一下未判定;同卷 rename 是原子的。
  const tmpPath = `${file}.${process.pid}.tmp`
  try {
    writeFileSync(tmpPath, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
    renameSync(tmpPath, file)
  } catch {
    // Windows 上目标件被读取方短暂占用时改名可能失败 ⇒ 退回直接覆写,别让状态件断更。
    writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
  }
}

type RefreshLegCounts = {
  qoderRefreshed?: unknown
  qoderRefreshFailed?: unknown
  workbuddyRefreshed?: unknown
  workbuddyRefreshFailed?: unknown
}

function writeQoderRefreshLegState(
  result: RefreshLegCounts,
  nowMs: number = Date.now(),
): QoderRefreshLegState {
  let prev: unknown = null
  try {
    prev = JSON.parse(readFileSync(QODER_REFRESH_LEG_STATE, 'utf8'))
  } catch {
    /* 首轮或文件损坏:按无历史重算 */
  }
  const next = nextQoderRefreshLegState(prev, result, nowMs)
  writeRefreshLegStateFile(QODER_REFRESH_LEG_STATE, next)
  return next
}

function writeWorkbuddyRefreshLegState(
  result: RefreshLegCounts,
  nowMs: number = Date.now(),
): WorkbuddyRefreshLegState {
  let prev: unknown = null
  try {
    prev = JSON.parse(readFileSync(WORKBUDDY_REFRESH_LEG_STATE, 'utf8'))
  } catch {
    /* 首轮或文件损坏:按无历史重算 */
  }
  const next = nextWorkbuddyRefreshLegState(prev, result, nowMs)
  writeRefreshLegStateFile(WORKBUDDY_REFRESH_LEG_STATE, next)
  return next
}

/** tsx CLI 定位(与 scripts/lib/tsx-cli.mjs 同候选序;apps/api→仓根 禁止 import repo-tooling) */
function resolveTsxCliForAlert(): string | null {
  for (const p of [
    resolvePath(REPO_ROOT, 'apps', 'api', 'node_modules', 'tsx', 'dist', 'cli.mjs'),
    resolvePath(REPO_ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs'),
  ]) {
    if (existsSync(p)) return p
  }
  return null
}

async function alertNewKeepaliveRtDeaths(log: FastifyInstance['log']): Promise<void> {
  const rows = await listKeepAliveRtDeadAccounts()
  let alerted: Record<string, string> = {}
  try {
    const parsed = JSON.parse(readFileSync(KEEPALIVE_RT_DEAD_STATE, 'utf8')) as {
      alerted?: unknown
    }
    if (parsed && typeof parsed === 'object' && parsed.alerted && typeof parsed.alerted === 'object') {
      alerted = parsed.alerted as Record<string, string>
    }
  } catch {
    /* 首轮:状态文件还不存在 */
  }
  const keyOf = (r: { providerCode: string; uid: string }): string => `${r.providerCode}:${r.uid}`
  const alive = new Set(rows.map(keyOf))
  let pruned = false
  for (const k of Object.keys(alerted)) {
    if (!alive.has(k)) {
      delete alerted[k]
      pruned = true
    }
  }
  const fresh = rows.filter((r) => !(keyOf(r) in alerted))
  if (fresh.length === 0) {
    if (pruned) {
      mkdirSync(dirname(KEEPALIVE_RT_DEAD_STATE), { recursive: true })
      writeFileSync(KEEPALIVE_RT_DEAD_STATE, JSON.stringify({ alerted }, null, 2), 'utf8')
    }
    return
  }
  const tsxCli = resolveTsxCliForAlert()
  if (!tsxCli) {
    log.warn('[relay-account-pool] 永久保活续期失败告警跳过:tsx CLI 不在位(未判定,下轮再试)')
    return
  }
  const lines = [
    `以下 ${fresh.length} 枚登记了「永久保活」的号,续期(refresh token)已被上游判死,` +
      '当前只能靠未过期的访问票硬撑;手机号收不到短信 ⇒ 只能重新登录(扫码)换票:',
    '',
    ...fresh.map(
      (r) =>
        `- ${r.providerCode} / ${r.name || '未命名'} (uid ${r.uid})  判死时刻 ${r.rtDeadAt}` +
        (r.rtError ? `  原因 ${r.rtError.slice(0, 160)}` : ''),
    ),
    '',
    '处置:到号池管理端找到对应号重新登录;其余登记永久保活的号不受影响(续期窗口已收紧到 6 小时)。',
  ]
  mkdirSync(dirname(KEEPALIVE_RT_DEAD_MSG), { recursive: true })
  writeFileSync(KEEPALIVE_RT_DEAD_MSG, lines.join('\n'), 'utf8')
  const script = resolvePath(REPO_ROOT, 'apps', 'api', 'scripts', 'notify-deploy-failure.ts')
  const code = await new Promise<number | null>((resolve) => {
    const child = spawn(
      process.execPath,
      [
        tsxCli,
        script,
        '--title',
        `永久保活号续期失败 ${fresh.length} 个(需重新登录)`,
        '--severity',
        'warning',
        '--source',
        'relay-account-pool-worker',
        '--alert-id',
        'relay-keepalive-rt-dead',
        '--dedupe-hours',
        '4',
        '--message-file',
        KEEPALIVE_RT_DEAD_MSG,
      ],
      { cwd: REPO_ROOT, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
    )
    let err = ''
    child.stderr.on('data', (d: Buffer) => (err += d))
    const timer = setTimeout(() => child.kill('SIGTERM'), 60_000)
    child.on('error', (e) => {
      clearTimeout(timer)
      log.warn({ err: e.message }, '[relay-account-pool] 续期失败告警子进程派生失败(下轮重试)')
      resolve(null)
    })
    child.on('close', (c) => {
      clearTimeout(timer)
      if (c !== 0) {
        log.warn(
          { code: c, stderr: err.slice(-300) },
          '[relay-account-pool] 续期失败告警邮件未确认送达(下轮重试)',
        )
      }
      resolve(c)
    })
  })
  if (code !== 0) return
  const nowIso = new Date().toISOString()
  for (const r of fresh) alerted[keyOf(r)] = nowIso
  mkdirSync(dirname(KEEPALIVE_RT_DEAD_STATE), { recursive: true })
  writeFileSync(KEEPALIVE_RT_DEAD_STATE, JSON.stringify({ alerted }, null, 2), 'utf8')
  log.warn(
    { accounts: fresh.map((r) => `${r.providerCode}/${r.uid}`) },
    '[relay-account-pool] 永久保活号续期被判死,已发告警邮件(需重新登录)',
  )
}

export function startRelayAccountPoolWorker(server: FastifyInstance): Worker {
  registerAllRelayAdapters()
  const connection = server.redisForQueue
  if (!connection) {
    server.log.warn('relay-account-pool-worker: Redis 不可用,Worker 未启动')
    return {} as Worker
  }

  // 队列属于数据库:隔离库实例只能消费自己后缀的队列,否则会跨库抢作业
  // (2026-10-24~10-31 事故:隔离栈继承主库 REDIS_URL,抢走主库 sweep 并在缺列库上全轮失败)
  const queueName = relayAccountPoolQueueName()
  server.log.info(describeQueueIsolation(), 'relay-account-pool queue resolved')

  const queue = new Queue(queueName, { connection })
  server.addHook('onReady', async () => {
    const sweepEnabled = sweepSchedulerEnabled()
    const sessionSyncEnabled = clientSessionSyncSchedulerEnabled()
    try {
      if (sweepEnabled) {
        await queue.upsertJobScheduler(
          RELAY_POOL_SWEEP_SCHEDULER_ID,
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
      } else {
        // 从机模式:清掉本 Redis 里残留的 sweep 调度,避免旧注册继续投递换票作业
        await queue.removeJobScheduler(RELAY_POOL_SWEEP_SCHEDULER_ID).catch(() => {})
        server.log.warn(
          'relay-account-pool sweep 已按配置停用(RELAY_ACCOUNT_POOL_SWEEP_ENABLED=off,从机只跑客户端会话回灌腿)',
        )
      }
      if (sessionSyncEnabled) {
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
      // 客户端为主策略的取数端;与 trae/minimax 同族 —— qoder 2027-01-01 起已移出 client-first)。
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
      } else {
        // 服务账户(SYSTEM/LocalSystem)读不到交互用户 APPDATA/DPAPI:移除残留的客户端回灌
        // 调度,改由登录用户态自有守护进程 pool-local-agent 执行(结果经 pool-sync 收敛到生产)。
        for (const schedulerId of SESSION_SYNC_SCHEDULER_IDS) {
          await queue.removeJobScheduler(schedulerId).catch(() => {})
        }
        server.log.warn(
          'relay-account-pool 客户端会话回灌腿已按服务账户声明停用(改由用户态自有守护进程执行)',
        )
      }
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
      if (sweepEnabled) {
        server.log.info({ pattern: CRON_PATTERN }, 'relay-account-pool sweep scheduled')
      }
      if (sessionSyncEnabled) {
        server.log.info({ pattern: TRAE_SYNC_CRON_PATTERN }, 'trae-session-sync scheduled')
        server.log.info({ pattern: QODER_SYNC_CRON_PATTERN }, 'qoder-session-sync scheduled')
        server.log.info({ pattern: MINIMAX_SYNC_CRON_PATTERN }, 'minimax-session-sync scheduled')
        server.log.info({ pattern: LOOMY_SYNC_CRON_PATTERN }, 'loomy-session-sync scheduled')
        server.log.info({ pattern: ZCODE_SYNC_CRON_PATTERN }, 'zcode-session-sync scheduled')
        server.log.info({ pattern: RACCOON_SYNC_CRON_PATTERN }, 'raccoon-session-sync scheduled')
        server.log.info({ pattern: DOUBAO_SYNC_CRON_PATTERN }, 'doubao-session-sync scheduled')
      }
      server.log.info({ pattern: MODEL_DISCOVERY_CRON_PATTERN }, 'model-discovery-sync scheduled')
    } catch (err) {
      server.log.error({ err }, 'failed to schedule relay-account-pool sweep')
    }
  })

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
        // 服务账户(SYSTEM/LocalSystem)结构上读不到交互用户会话:残留/手工投递的作业一律跳过,
        // 不启动必失败的子进程;客户端回灌由用户态自有守护进程 pool-local-agent 负责。
        if (!clientSessionSyncSchedulerEnabled()) {
          server.log.debug(
            { jobName: job.name },
            'session-sync 作业在服务账户下跳过(改由用户态自有守护进程执行)',
          )
          return { skipped: true, reason: 'session-sync-disabled-in-service-account' }
        }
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
      if (!sweepSchedulerEnabled()) {
        // 从机兜底:残留/手工投递的 sweep 作业一律不换票(防双活互撞)
        server.log.info('relay-account-pool sweep 从机跳过(RELAY_ACCOUNT_POOL_SWEEP_ENABLED=off)')
        return { skipped: true, follower: true }
      }
      // C 档(2026-11-10):接管前当场再探一次客户端 —— 探测结果由调用方(本 worker)传入,
      // scheduler 不自己 spawn。探测失败/取不到 ⇒ 平台按 null ⇒ 永久保活号本轮让位(多让)。
      const clientStates = await probeKeepAliveClientStates()
      const result = await sweepAccountPool((providerCode) => ({
        running: clientStates.running[providerCode] ?? null,
        activeUid: clientStates.activeUid[providerCode] ?? null,
      }))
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
      // 号池 qoder / workbuddy 刷新腿状态件(2027-01-01 qoder、2027-01-02 workbuddy):
      // check-qoder-session-sync-task.mjs 的 leg_state 改判这条腿的最近成功时间/结果;
      // 写失败只留痕,绝不把巡检本身拖成 failed。
      try {
        writeQoderRefreshLegState(result)
      } catch (err) {
        server.log.warn({ err }, '[relay-account-pool] 写 qoder 刷新腿状态件失败(不阻断巡检)')
      }
      try {
        writeWorkbuddyRefreshLegState(result)
      } catch (err) {
        server.log.warn({ err }, '[relay-account-pool] 写 workbuddy 刷新腿状态件失败(不阻断巡检)')
      }
      // 永久保活号「续期被判死」首次喊人(2026-12-23):只读台账 + 既有邮件唯一出口,
      // 异常折进 warn 不阻断巡检(告警失败绝不能把巡检本身拖成 failed)。
      try {
        await alertNewKeepaliveRtDeaths(server.log)
      } catch (err) {
        server.log.warn({ err }, '[relay-account-pool] 永久保活续期失败告警检查异常(不阻断巡检)')
      }
      return result
    },
    { connection, concurrency: 1 },
  )

  worker.on('failed', (job, err) => {
    server.log.error({ jobId: job?.id, err: err.message }, 'relay-account-pool job failed')
  })

  server.addHook('onClose', async () => {
    try {
      await worker.close()
    } catch {
      /* ignore */
    }
    try {
      await queue.close()
    } catch {
      /* ignore */
    }
  })

  server.log.info({ queue: queueName }, 'relay-account-pool worker started')

  return worker
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
