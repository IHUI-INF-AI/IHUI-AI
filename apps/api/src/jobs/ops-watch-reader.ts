// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生产值守「进程内定时读方」(G-916430③,机主拍板 2026-10-07:
 * 「mail 欠投递读方并入 API 进程内定时读方,不新增服务拓扑」)。
 *
 * 立因(2026-09-29 现读):
 *  ① 各生产者寄不出信时落的 `.ihui-agent/state/*UNDELIVERED*.json`(§5e「失败必须响」)此前
 *     除提交链守门(check-ops-patrol P8)外**没有任何运行时消费者** —— 门只在有人提交时跑,
 *     "有一件事从来没人知道"这件事本身在两次提交之间依然没人知道;
 *  ② :80 图片 CDN 不在任何一班值守眼里(端口清单只查 8801/8802/8803/8810/8811),
 *     进程死了只能等下次重启被发现。nssm 服务 IHUI-IMAGE-CDN 已接管常驻(run-cdn.bat
 *     头注 STATUS 2026-09-29),但"活着"仍需有人看 —— 本读方就是那一眼。
 *
 * 语义(与 check-ops-patrol P8 同一套三态,但按运行时纪律收窄):
 *  - 有标记 / CDN 无应答 ⇒ finding,经 pushAlert 到人(全渠道并行,哪条活着走哪条) + logger.error;
 *  - 目录读不到 / JSON 坏 ⇒ finding(undetermined 口径,逐条点名),**不得**顺带洗成"没有问题";
 *  - 无标记 + CDN 应答 ⇒ 静默(只在 debug 留一行),不制造周期性噪声。
 *
 * 去重(机主明令「重复告警本身就是缺陷」,与 git-guardian notifyGuardRed 同族):
 *  - 标记类:按 finding.key + 内容指纹记上次发送时刻,冷却期内同指纹不重发;标记消失即清键,
 *    再次出现立即重报。**身份只到"哪一个标记文件"这一层**(§5e-3/守门 224):同一文件里 reason/at
 *    每轮被生产者重写,属正文不属身份 —— 旧那句"内容变化视为新故障"会把每轮抖动放大成一封邮件。
 *  - CDN 类(**历史噪声根因,2026-10-15 根治**):**连续失败计数 + 闩锁**——单次要因 CDN 自身重启 /
 *    API 被部署环重启造成的瞬断或探测抖动不再触发邮件;只有连续 N 次(默认 3,即 30 分钟)探测失败才发
 *    一封,发出后在该次宕机 episode 内保持静默,直至 CDN 恢复(探测成功)才重置闩锁、允许下次真实宕机再报。
 *
 * 持久化(根因修复):去重状态落盘到 OPS_WATCH_DEDUP_FILE(默认 D:\DevEnv\state\ops-watch-dedup.json),
 * 原子写 + 内存镜像。API 被部署环重启后状态不丢——这是历史噪声放大器(原实现用内存 Map,随进程死亡而
 * 清零,重启后同一次瞬断又被当成"新故障"重报)的治本。Redis 不可用时自动退回纯内存(本会话内仍去重)。
 *
 * 调度:cron 每 10 分钟一次(Asia/Shanghai)。由 index.ts 接线,ENABLE_OPS_WATCH_READER=false 禁用。
 * 停机:stopOpsWatchReaderScheduler 进 shutdown syncStopPhase 清单。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { errorCodeOf as nodeErrorCode } from '@ihui/shared/utils/error-code'
import cron, { type ScheduledTask } from 'node-cron'
import {
  closeSync,
  existsSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { logger } from '../utils/logger.js'
import { pushAlert } from '../services/alert-notification-service.js'
import { stopScheduledTaskWithLog } from './scheduled-task-control'

const HERE = dirname(fileURLToPath(import.meta.url))
/** 仓根:apps/api/src/jobs → 上四级。生产与开发同一 checkout,不依赖 cwd(§5b)。 */
const REPO_ROOT = resolve(HERE, '..', '..', '..', '..')

/** 告警冷却:同 key+同指纹在窗口内只发一次(重复告警是缺陷,机主明令)。 */
export const ALERT_COOLDOWN_MS = 60 * 60 * 1000

/** CDN 连续探测失败达到该次数才发一封 critical(默认 3 = 30 分钟持续宕机)。 */
const DEFAULT_CDN_FAIL_THRESHOLD = 3

/**
 * CDN 探测窗口(2027-01-01):与 cron 的 10 分钟周期对齐。蓝绿两个 API 实例共享同一份去重
 * 文件时,同一窗口只许一个实例做 CDN 探测并计数 —— 否则两色各 +1,「连续 3 次=30 分钟」
 * 被压成 10~20 分钟就发信,且内存镜像整份回写还会互相覆盖计数。
 */
export const CDN_PROBE_WINDOW_MS = 10 * 60 * 1000

/** 票据保留窗口数:288 个 10 分钟窗口 = 48 小时,更早的 `.claim` 票据顺手清掉。 */
const CDN_WINDOW_CLAIM_KEEP = 288

/** 标记文件名形态:与 check-ops-patrol P8 同一条正则(两族生产者都盖住)。 */
const UNDELIVERED_RE = /UNDELIVERED.*\.json$/i

/**
 * 不是「一枚告警的未送达标记」而是**欠账清偿台账**的文件(2026-11-30 立)。
 * 台账长期存在是设计:它记录的是已经注销的历史欠账,不是当前有一封告警没送到。
 * 原先把 `undelivered-debt-settlements.json` 也当标记,于是每 10 分钟一轮、冷却 1 小时
 * 就重新告警一次「有告警从未到人:undelivered-debt-settlements.json」——一条永远
 * 不会消失的元告警,两天刷了 24 封。台账不参与「未送达」扫描。
 */
const UNDELIVERED_LEDGER_FILES = new Set(['undelivered-debt-settlements.json'])

export interface WatchFinding {
  /** 去重键:标记文件按文件名+内容指纹,CDN 按端点。 */
  key: string
  title: string
  detail: string
  /**
   * 稳定身份种子(§5e-1)。`detail` 是给人看的正文,里面有时刻、原因原文、"连续 N 次"这类
   * 每轮都动的量 —— 让它进指纹等于每轮换一次身份,冷却窗结构上命中不了(2026-10-18 实测:
   * 未送达标记每次重写都带新的 `at`,于是同一格反复重报)。给了 identity 就以它为准,
   * `detail` 只进正文。
   */
  identity?: string
  severity: 'warning' | 'critical'
}

// ───────────── 去重存储:文件持久化 + 内存镜像 ─────────────
// 根因修复:原实现用模块级 Map,API 进程被部署环重启即清零 → 同一次瞬断被当成"新故障"反复重报。
// 落盘后状态跨重启存活;Redis 不可用 / 目录不存在时自动退回纯内存(本会话内仍去重),不阻断值守。
interface DedupRecord {
  /** 上次实际推送时刻(ms)。 */
  at: number
  /** 上次推送时的内容指纹。 */
  fp: string
  /** CDN 连续失败计数(标记类恒 0)。 */
  failures: number
  /** CDN 本 outage episode 是否已告警(闩锁),恢复后重置。 */
  alerted: boolean
}

export class OpsWatchDedupStore {
  private mem = new Map<string, DedupRecord>()
  private loaded = false
  private readonly file: string

  constructor(file?: string) {
    // 索引访问在 noUncheckedIndexedAccess 下是 string|undefined;状态目录恒非空,给一个同值兜底
    const [stateDir = resolve(REPO_ROOT, '..', 'state')] = defaultStateDirs()
    this.file = file ?? join(stateDir, 'ops-watch-dedup.json')
  }

  private ensureLoaded(): void {
    if (this.loaded) return
    let raw: string
    try {
      raw = readFileSync(this.file, 'utf8')
    } catch (e) {
      const code = nodeErrorCode(e)
      if (code === 'ENOENT' || code === 'ENOTDIR') {
        this.loaded = true
        return
      }
      logger.warn('[ops-watch] 去重文件读取失败,拒绝按空记录覆盖', {
        file: this.file,
        err: errorMessage(e),
      })
      throw new Error(`去重记录读不到,不能按空记录覆盖 (${code ?? 'unknown'})`)
    }
    let obj: unknown
    try {
      obj = JSON.parse(raw.replace(/^\uFEFF/, '')) as unknown
    } catch (e) {
      logger.warn('[ops-watch] 去重文件读取失败,拒绝按空记录覆盖', {
        file: this.file,
        err: errorMessage(e),
      })
      throw new Error('去重记录读不到,不能按空记录覆盖 (parse)')
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      throw new Error('去重记录读不到,不能按空记录覆盖 (parse)')
    }
    for (const [k, v] of Object.entries(obj as Record<string, DedupRecord>)) this.mem.set(k, v)
    this.loaded = true
  }

  private persist(): void {
    try {
      const dir = dirname(this.file)
      if (!existsSync(dir)) return // 状态目录不存在 ⇒ 退回纯内存,不强行创建
      const tmp = `${this.file}.${process.pid}.tmp`
      writeFileSync(tmp, JSON.stringify(Object.fromEntries(this.mem)), 'utf8')
      renameSync(tmp, this.file) // 同目录原子替换,避免半写损坏
    } catch (e) {
      logger.warn('[ops-watch] 去重文件写入失败(本轮仅内存态)', {
        file: this.file,
        err: errorMessage(e),
      })
    }
  }

  get(key: string): DedupRecord | undefined {
    this.ensureLoaded()
    return this.mem.get(key)
  }

  set(key: string, rec: DedupRecord): void {
    this.ensureLoaded()
    this.mem.set(key, rec)
    this.persist()
  }

  delete(key: string): void {
    this.ensureLoaded()
    if (this.mem.delete(key)) this.persist()
  }

  keys(): string[] {
    this.ensureLoaded()
    return [...this.mem.keys()]
  }

  clear(): void {
    this.ensureLoaded()
    this.mem.clear()
    this.persist()
  }

  /**
   * 重新从落盘文件读一份(2027-01-01)。蓝绿两个 API 实例共享同一个去重文件,而各自内存镜像
   * 只在首次加载时读盘 —— 每次 tick 开头 reload,避免整份回写把另一色刚写入的计数覆盖掉。
   */
  reload(): void {
    this.loaded = false
    this.mem.clear()
    this.ensureLoaded()
  }

  /**
   * 抢占某个 CDN 探测窗口的票据(2027-01-01)。用 `open(..., 'wx')` 原子创建票据文件实现
   * 跨进程互斥:true = 本实例是这 10 分钟窗口的唯一探测者;false = 另一实例已抢到,本实例
   * 本轮跳过 CDN 维(不探测、不计数、不推送,也不清理 cdn: 去重键)。
   */
  claimProbeWindow(bucket: number): boolean {
    this.ensureLoaded()
    const claim = `${this.file}.cdn-window-${bucket}.claim`
    try {
      const fd = openSync(claim, 'wx')
      closeSync(fd)
    } catch (e) {
      const code = nodeErrorCode(e)
      if (code === 'EEXIST') return false
      // 状态目录不存在/权限不足 ⇒ 退回单实例语义(照旧探测),不因票据设施让值守失明
      return true
    }
    // 尽力清理过期票据(失败不影响本轮)
    try {
      const dir = dirname(this.file)
      const prefix = `${basename(this.file)}.cdn-window-`
      const suffix = '.claim'
      for (const name of readdirSync(dir)) {
        if (!name.startsWith(prefix) || !name.endsWith(suffix)) continue
        const b = Number(name.slice(prefix.length, -suffix.length))
        if (Number.isFinite(b) && bucket - b > CDN_WINDOW_CLAIM_KEEP) {
          unlinkSync(join(dir, name))
        }
      }
    } catch {
      /* 清理是尽力而为 */
    }
    return true
  }
}

let _store: OpsWatchDedupStore | null = null
function getDedupStore(): OpsWatchDedupStore {
  if (!_store) _store = new OpsWatchDedupStore(process.env.OPS_WATCH_DEDUP_FILE)
  return _store
}

function readCdnFailThreshold(): number {
  const n = Number(process.env.OPS_WATCH_CDN_FAIL_THRESHOLD)
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : DEFAULT_CDN_FAIL_THRESHOLD
}

/** 与 check-ops-patrol 同款两形取值:pg-backup 族 `producer/alertId/title`,守护族 `name/fp/why`。 */
function pick(o: unknown, keys: string[]): string | null {
  for (const k of keys) {
    const v = (o as Record<string, unknown> | null)?.[k]
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v)
  }
  return null
}

const cap = (v: string | null, n = 90): string =>
  v === null ? '(未记)' : v.replace(/[\r\n]+/g, ' ').slice(0, n)

function unreadDirFinding(dir: string, why: string): WatchFinding {
  return {
    key: `undelivered-dir:${dir}`,
    title: '未送达标记目录读不到',
    identity: 'undelivered-dir-unreadable',
    detail: `${dir}: ${why}(未判定,不读成"无未送达")`,
    severity: 'warning',
  }
}

/**
 * 扫一个目录下的 UNDELIVERED 标记。目录不存在 ⇒ 空(开发机/非本机安静);
 * JSON 坏 ⇒ undetermined 口径 finding(不静默、不洗成通过)。
 */
export function scanUndeliveredDir(dir: string, stat: typeof statSync = statSync): WatchFinding[] {
  try {
    if (!stat(dir).isDirectory()) return [unreadDirFinding(dir, '不是目录')]
  } catch (e) {
    const code = nodeErrorCode(e)
    if (code === 'ENOENT' || code === 'ENOTDIR') return []
    return [unreadDirFinding(dir, code ?? 'unknown')]
  }
  let files: string[]
  try {
    files = readdirSync(dir).filter(
      (n) => UNDELIVERED_RE.test(n) && !UNDELIVERED_LEDGER_FILES.has(n.toLowerCase()),
    )
  } catch (e) {
    return [
      {
        key: `undelivered-dir:${dir}`,
        title: '未送达标记目录读不到',
        identity: 'undelivered-dir-unreadable',
        detail: `${dir}: ${(e as NodeJS.ErrnoException)?.code ?? (e as Error)?.message ?? '未知错误'}(未判定,不读成"无未送达")`,
        severity: 'warning',
      },
    ]
  }
  const out: WatchFinding[] = []
  for (const f of files) {
    const p = join(dir, f)
    let parsed: unknown = null
    try {
      // UTF-8 BOM 是编码签名,不是坏 JSON:Windows PowerShell 5.1 的 Set-Content -Encoding utf8
      // 会写 BOM,读方不剥就在首字符报 Unexpected token(2026-12-25 实测把一份正常的备份
      // 未送达标记载成"JSON 坏",整夜重复告警)。剥掉再解析,与 deploy/win 各读方的口径一致。
      parsed = JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
    } catch (e) {
      out.push({
        key: `undelivered-broken:${p}`,
        title: '未送达标记 JSON 坏',
        identity: 'undelivered-marker-broken',
        detail: `${f}: ${(e as Error)?.message?.slice(0, 120) ?? '解析失败'}(未判定,不读成"无未送达")`,
        severity: 'warning',
      })
      continue
    }
    const producer = pick(parsed, ['producer', 'name', 'source'])
    const title = pick(parsed, ['title', 'alertId', 'fp'])
    const reason = pick(parsed, ['reason', 'why'])
    const at = pick(parsed, ['at', 'ts'])
    out.push({
      key: `undelivered:${f}:${title ?? ''}`,
      title: `有告警从未到人:${f}`,
      // 身份只到"哪一个标记文件从未到人"这一层;时刻与原因原文只进正文 —— 生产者每次投递失败
      // 都会重写标记里的 `at`,把它并进指纹等于每轮一个新身份, :362 那道冷却就永远命中不了。
      identity: `undelivered:${f}`,
      detail:
        `生产者=${cap(producer)} 身份/标题=${cap(title)} 未送达时刻=${cap(at)} 原因=${cap(reason)}(原因截断,永不外传正文;` +
        '标记被下一次成功投递自动清除)',
      severity: 'critical',
    })
  }
  return out
}

/**
 * CDN 活性+内容探测(2027-01-01 升级):必须拿到 2xx、Content-Type 为 image/* 且响应体 ≥ minBytes(默认 512B 真图)才算活着。
 * 旧口径"任何 HTTP 应答(含 404)都算活着"会把源站静态载荷全丢(remote-images 全 404)误判成健康;
 * 空图/占位图(96B)/错误 JSON/HTML 错误页也不该算活着。连接失败/超时/非 2xx/非图片/响应过小都算失败,
 * 默认 2 次尝试(间隔 800ms),每次尝试各受 timeoutMs 约束。
 *
 * 2027-01-01 深度加固:达到 minBytes 即取消读取并释放连接,不再 arrayBuffer() 把整包响应读进内存
 * (探针 URL 若被配到大文件/被误路由到大资源,也不会给 API 进程制造内存尖峰)。
 */
export const CDN_PROBE_MIN_BYTES = 512
async function bodyHasAtLeastBytes(res: Response, minBytes: number): Promise<boolean> {
  const body = res.body as ReadableStream<Uint8Array> | null | undefined
  if (body && typeof body.getReader === 'function') {
    const reader = body.getReader()
    let total = 0
    try {
      while (total < minBytes) {
        const { done, value } = await reader.read()
        if (done) break
        if (value) total += value.byteLength
      }
    } finally {
      try {
        await reader.cancel()
      } catch {
        /* 流已关闭/取消失败都不影响判据 */
      }
    }
    return total >= minBytes
  }
  const buf = await res.arrayBuffer()
  return buf.byteLength >= minBytes
}

export async function probeCdnLiveness(
  url: string,
  timeoutMs = 5_000,
  fetchImpl: typeof fetch = fetch,
  opts: { retries?: number; retryGapMs?: number; minBytes?: number } = {},
): Promise<boolean> {
  const retries = opts.retries ?? 2
  const retryGapMs = opts.retryGapMs ?? 800
  const minBytes = opts.minBytes ?? CDN_PROBE_MIN_BYTES
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const res = await fetchImpl(url, { method: 'GET', signal: AbortSignal.timeout(timeoutMs) })
      if (!res.ok) {
        try { await res.body?.cancel() } catch { /* 忽略清理失败 */ }
        throw new Error(`HTTP ${res.status}`)
      }
      // 200 也可能是反代/错误页(HTML)冒充图片:必须 Content-Type 是 image/* 才认,防止"200 HTML"骗过探针。
      const contentType = String(res.headers.get('content-type') || '').toLowerCase()
      if (!contentType.startsWith('image/')) {
        try { await res.body?.cancel() } catch { /* 忽略清理失败 */ }
        throw new Error(`非图片 Content-Type: ${contentType || '(empty)'}`)
      }
      if (!(await bodyHasAtLeastBytes(res, minBytes))) throw new Error(`响应体过小(<${minBytes}B)`)
      return true
    } catch {
      if (attempt < retries - 1) await new Promise((r) => setTimeout(r, retryGapMs))
    }
  }
  return false
}

export interface OpsWatchDeps {
  /** 仓根(测试可指到临时目录)。 */
  repoRoot?: string
  /** alertbridge / ihui-monitor 的状态目录(其 UNDEL 标记与 STATE_FILE 同目录)。 */
  stateDirs?: string[]
  /** :80 CDN 探测端点。 */
  cdnUrl?: string
  /** 注入时钟(冷却判定)。 */
  now?: () => number
  /** 注入告警出口(测试断言用;缺省走 pushAlert 全渠道)。 */
  push?: (f: WatchFinding) => Promise<void> | void
  /** 注入 CDN 探测(测试断言用)。 */
  probe?: (url: string) => Promise<boolean>
  /** 注入去重存储(测试隔离用;缺省走落盘单例)。 */
  dedupStore?: OpsWatchDedupStore
  /** 注入 CDN 连续失败阈值(测试用)。 */
  cdnFailThreshold?: number
}

/** 仅供测试:清去重状态(含落盘文件),并丢弃单例让下一轮按当前环境变量重新定位文件。生产代码禁调。 */
export function _resetDedupForTests(): void {
  getDedupStore().clear()
  _store = null
}

/** 内容指纹:同一 key 下**身份**变了 = 新故障,立即重报(不等冷却)。身份缺省时退到正文,但那是
 * 会抖的量 —— 各 finding 都应显式给 `identity`(§5e-1:实时读数进正文,不进身份)。 */
function fingerprint(f: WatchFinding): string {
  return `${f.title}|${f.identity ?? f.detail}`
}

async function defaultPush(f: WatchFinding): Promise<void> {
  await pushAlert({
    title: f.title,
    message: f.detail,
    severity: f.severity,
    source: 'ops-watch-reader',
  })
}

/**
 * 状态目录缺省:与仓库同级的 `<DevEnvRoot>/state`(本机 = C:\DevEnv\state)。
 * 旧缺省 D:\DevEnv\state 是换盘前的死路径:目录不存在 ⇒ persist() 直接 return,去重只剩内存,
 * 每次 API 重启/蓝绿切换下次扫描就把同一笔欠账重发一遍(2026-12-26 实测刷屏的放大器之一)。
 */
function defaultStateDirs(): string[] {
  const envDir = process.env.OPS_WATCH_STATE_DIR
  if (envDir) return [envDir]
  const devEnvRoot = process.env.IHUI_DEVENV_ROOT?.trim()
  return [devEnvRoot ? join(devEnvRoot, 'state') : resolve(REPO_ROOT, '..', 'state')]
}

/**
 * 跑一轮读方。返回本轮 findings(含被冷却/闩锁拦下的),供测试与手动调用。
 * 单个 finding 的 push 失败不外抛 —— 值守读方自己不能把自己跑死。
 */
export async function runOpsWatchTick(deps: OpsWatchDeps = {}): Promise<WatchFinding[]> {
  const repoRoot = deps.repoRoot ?? REPO_ROOT
  const stateDirs = deps.stateDirs ?? defaultStateDirs()
  const cdnUrl = deps.cdnUrl ?? process.env.OPS_CDN_PROBE_URL ?? 'http://127.0.0.1/remote-images/model.png'
  const now = deps.now ?? Date.now
  const push = deps.push ?? defaultPush
  const probe = deps.probe ?? ((u: string) => probeCdnLiveness(u))
  const store = deps.dedupStore ?? getDedupStore()
  const failThreshold = deps.cdnFailThreshold ?? readCdnFailThreshold()
  // 蓝绿共享同一去重文件:先重读最新落盘态,再抢本 10 分钟窗口的 CDN 探测票据(2027-01-01)
  store.reload()
  const cdnWindowBucket = Math.floor(now() / CDN_PROBE_WINDOW_MS)
  const cdnOwned = store.claimProbeWindow(cdnWindowBucket)

  const findings: WatchFinding[] = [
    ...scanUndeliveredDir(join(repoRoot, '.ihui-agent', 'state')),
    ...stateDirs.flatMap((d) => scanUndeliveredDir(d)),
  ]

  // ── CDN 活性:连续失败计数 + 闩锁(根因修复点)──
  const cdnKey = `cdn:${cdnUrl}`
  if (cdnOwned) {
    const cdnUp = await probe(cdnUrl)
    if (cdnUp) {
      const rec = store.get(cdnKey)
      if (rec && (rec.failures > 0 || rec.alerted)) {
        // 恢复 ⇒ 重置计数与闩锁,下一次真实宕机重新计次(不会因历史 episode 而永久静默)
        store.set(cdnKey, { at: rec.at, fp: rec.fp, failures: 0, alerted: false })
        logger.info('[ops-watch] CDN 探测恢复:连续失败计数清零,告警闩已重置')
      }
    } else {
      const rec = store.get(cdnKey) ?? { at: 0, fp: '', failures: 0, alerted: false }
      rec.failures += 1
      if (rec.failures < failThreshold) {
        store.set(cdnKey, rec)
        logger.warn(
          `[ops-watch] CDN 探测失败(连续第 ${rec.failures}/${failThreshold} 次);未达阈值,静默不告警(可能是 CDN/API 重启或瞬断)`,
        )
      } else {
        store.set(cdnKey, rec) // 达阈值,是否推送交由下方循环按 alerted 闩判定
      }
      findings.push({
        key: cdnKey,
        title: '图片 CDN 无应答',
        identity: 'cdn-probe-fail',
        detail: `${cdnUrl} 连续 ${rec.failures} 次探测失败/超时(:80 不在传统值守端口清单内,由本读方兜住;进程载体=nssm 服务 IHUI-IMAGE-CDN)`,
        severity: 'critical',
      })
    }
  }

  // ── 推送判定 ──
  const t = now()
  for (const f of findings) {
    const fp = fingerprint(f)
    if (f.key.startsWith('cdn:')) {
      // CDN:仅当达到阈值且该 outage episode 尚未告警时发一封;发出后本 episode 静默
      const rec = store.get(f.key)
      if (!rec || rec.failures < failThreshold || rec.alerted) continue
      try {
        await push(f)
        store.set(f.key, { at: t, fp, failures: rec.failures, alerted: true })
        logger.error(
          `[ops-watch] ${f.title} (连续 ${rec.failures} 次失败,已告警;宕机期间不再重复发送)`,
          {
            key: f.key,
          },
        )
      } catch (e) {
        logger.error('[ops-watch] 告警投递失败(下一轮重试)', {
          key: f.key,
          err: errorMessage(e),
        })
      }
      continue
    }
    // 标记类:冷却去重(内容变 = 新故障立即重报)。
    // 2026-11-30 二次收口:「有告警从未到人」是**同一笔未送达欠账**时只发一次。
    // 它过去按 1h 冷却每轮重寄,credential-health 连续失败时 9 封、debt 台账 13 封,
    // 收件人拿不到任何新动作 = 假报警。标记被成功投递清除后 key 会被 442 行清掉,
    // 下一次再出现才会重新报 —— 不是静默,是同一笔债不再复读。
    const prev = store.get(f.key)
    // undelivered: / undelivered-broken: / undelivered-dir: 同属"未送达"这一笔债:清除前只发一次。
    // 过去只认 `undelivered:` 前缀,坏标记前缀 `undelivered-broken:` 落到 1h 冷却档 ⇒ 同一枚
    // 解析不出的标记每小时重寄、整夜复读(2026-12-25 实测 70+ 封)。统一按 onceUntilCleared 收口。
    const onceUntilCleared = f.key.startsWith('undelivered')
    if (prev && prev.fp === fp && (onceUntilCleared || t - prev.at < ALERT_COOLDOWN_MS)) continue
    try {
      await push(f)
      store.set(f.key, { at: t, fp, failures: 0, alerted: false })
      logger.error(`[ops-watch] ${f.title}`, { key: f.key, detail: f.detail })
    } catch (e) {
      logger.error('[ops-watch] 告警投递失败(下一轮重试)', {
        key: f.key,
        err: errorMessage(e),
      })
    }
  }

  // 已消失的 finding 清键:标记被成功投递清除后再次出现 = 新故障,必须立即重报。
  const live = new Set(findings.map((f) => f.key))
  for (const k of store.keys()) {
    // 本窗口票据在另一实例手里:那是它正在维护的 CDN 计数,绝不能当"已消失"清掉
    if (!cdnOwned && k === cdnKey) continue
    if (!live.has(k)) store.delete(k)
  }

  if (findings.length === 0) logger.debug('[ops-watch] 本轮无发现(标记 0 枚 + CDN 应答)')
  return findings
}

// ===== 调度器 =====

let scheduledTask: ScheduledTask | null = null

export function startOpsWatchReaderScheduler(): void {
  if (scheduledTask) return
  scheduledTask = cron.schedule(
    '*/10 * * * *',
    async () => {
      try {
        await runOpsWatchTick()
      } catch (e) {
        // 读方自身异常只记日志 —— 值守读方炸了不该带走 API 进程。
        logger.error('[ops-watch] tick 异常', { err: errorMessage(e) })
      }
    },
    { timezone: 'Asia/Shanghai' },
  )
  logger.info('[ops-watch] scheduler started (cron: "*/10 * * * *" Asia/Shanghai)')
}

export function stopOpsWatchReaderScheduler(): void {
  scheduledTask = stopScheduledTaskWithLog(scheduledTask, () =>
    logger.info('[ops-watch] scheduler stopped'),
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
