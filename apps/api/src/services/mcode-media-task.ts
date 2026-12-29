// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * mcode 视频任务执行器(2026-12-03 立)。
 *
 * 为什么必须异步:mcode 的 legacy 视频通路实测 **95~131 秒**才出片。同步挂在 HTTP
 * 请求上,前端默认 60 秒就断,断了之后上游还在跑、积分已扣、成片却没人接 ——
 * 钱花了东西没了。所以提交即返回本地 taskId,后台跑完落盘,调用方轮询取。
 *
 * 复用 `video_generation_tasks` 表(不新造第二张任务表,单一真相源):
 *   taskId   = `mcode_` + 20 位 hex(26 字符,表列宽 36)
 *   status   = accepted → running → succeeded | failed
 *   result   = JSON { videos:[{url,bytes,ext}], upstreamUrls, model, seconds }
 *
 * 重启恢复:进程起来时把 `mcode_` 前缀且状态在 accepted/running 的行重新排一遍。
 * 上游任务本身也可能已过期,所以恢复是「尽力」语义 —— 失败的如实标 failed,
 * 不假装成功(§0.3 没判绝不写成判过)。
 */
import { randomBytes } from 'node:crypto'
import { and, eq, inArray, like } from 'drizzle-orm'
import { videoGenerationTasks } from '@ihui/database'
import { db } from '../db/index.js'
import { logger } from '../utils/logger.js'
import { persistRemoteMedia } from '../utils/media-persist.js'
import {
  mcodeBatchTextToVideo,
  mcodeGetCredits,
  MCODE_VIDEO_MODEL_LEGACY,
  type McodeCallAuth,
} from './upstream-adapters/minimax-mcode-media.js'
import { isPaidChannelRequestAllowed } from './ai-paid-channel-policy.js'

const MCODE_TASK_PREFIX = 'mcode_'

export interface McodeVideoRequestInput {
  prompt: string
  model?: string
  durationSeconds?: number
  resolution?: string
  ratio?: string
}

interface McodeTaskResult {
  videos: Array<{ url: string; bytes: number; ext: string }>
  upstreamUrls: string[]
  model: string
  seconds: number
  /** 转存失败时如实记下:上游地址仍可能短期可用,但不是永久链接 */
  persisted: boolean
  /**
   * 任务前后 agent 积分快照与差值(2026-12-03 加)。
   * 为什么要记:视频走 H2.3 实测三次都不见扣减,光靠肉眼对账永远说不清到底扣不扣。
   * 取不到就落 null —— 不拿 0 冒充「没扣」。
   */
  credits?: { before: number | null; after: number | null; spent: number | null }
}

/** 读一次 agent 积分(失败返回 null,绝不阻断出片) */
async function readCreditsNumber(auth: McodeCallAuth): Promise<number | null> {
  try {
    const r = await mcodeGetCredits(auth)
    if (!r.ok) return null
    const n = Number(r.data.totalRemaining)
    return Number.isFinite(n) ? n : null
  } catch {
    return null
  }
}

/** 本地任务号:前缀 + 20 位 hex,总长 26,落在表列宽 36 内 */
function createMcodeTaskId(): string {
  return MCODE_TASK_PREFIX + randomBytes(10).toString('hex')
}

/** 同时最多跑几条:上游单条 100 秒级且积分贵,进程内串行更稳 */
const MAX_CONCURRENT = 2
let running = 0
const waiting: Array<() => void> = []
const inflight = new Set<string>()

async function acquire(): Promise<void> {
  if (running < MAX_CONCURRENT) {
    running++
    return
  }
  await new Promise<void>(resolve => waiting.push(resolve))
  running++
}

function release(): void {
  running--
  const next = waiting.shift()
  if (next) next()
}

async function markStatus(
  taskId: string,
  status: string,
  patch: { message?: string | null; result?: string | null } = {},
): Promise<void> {
  await db
    .update(videoGenerationTasks)
    .set({
      status,
      ...(patch.message !== undefined ? { message: patch.message } : {}),
      ...(patch.result !== undefined ? { result: patch.result } : {}),
      updatedAt: new Date(),
    })
    .where(eq(videoGenerationTasks.taskId, taskId))
}

/**
 * 建任务行并入队执行。调用方拿到 taskId 即可返回,不必等出片。
 * 请求参数先写进 result 列(键 `_pending`),这样进程重启后还能照着原参数重跑;
 * 成功/失败时再覆盖为真正的结果。
 */
export async function enqueueMcodeVideoTask(input: {
  userId: string
  auth: McodeCallAuth
  req: McodeVideoRequestInput
  chatId?: string | null
}): Promise<string> {
  const taskId = createMcodeTaskId()
  await db.insert(videoGenerationTasks).values({
    taskId,
    userUuid: input.userId,
    chatId: input.chatId ?? null,
    status: 'accepted',
    message: null,
    result: JSON.stringify({ _pending: input.req }),
  })
  void runMcodeVideoTask(taskId, input.auth, input.req)
  return taskId
}

/** 真正干活的函数:执行 → 转存 → 落状态。异常一律转 failed,绝不吞成 succeeded */
async function runMcodeVideoTask(
  taskId: string,
  auth: McodeCallAuth,
  req: McodeVideoRequestInput,
): Promise<void> {
  if (inflight.has(taskId)) return
  inflight.add(taskId)
  await acquire()
  const startedAt = Date.now()
  try {
    await markStatus(taskId, 'running')
    const creditsBefore = await readCreditsNumber(auth)
    const r = await mcodeBatchTextToVideo(auth, req, { timeoutMs: 280_000 })
    if (!r.ok) {
      await markStatus(taskId, 'failed', { message: `上游未出片:${r.message}`.slice(0, 500) })
      return
    }
    const creditsAfter = await readCreditsNumber(auth)
    const upstreamUrls = r.data
      .map(v => v.sourceUrl || v.outputUrl || '')
      .filter((u): u is string => u !== '')
    if (upstreamUrls.length === 0) {
      await markStatus(taskId, 'failed', { message: '上游未返回可下载地址' })
      return
    }

    const videos: McodeTaskResult['videos'] = []
    for (const u of upstreamUrls) {
      const saved = await persistRemoteMedia(u, 'video')
      if (saved) videos.push({ url: saved.url, bytes: saved.bytes, ext: saved.ext })
    }

    const result: McodeTaskResult = {
      videos,
      upstreamUrls,
      model: req.model ?? 'MiniMax-Hailuo-2.3',
      seconds: Math.round((Date.now() - startedAt) / 1000),
      persisted: videos.length > 0,
      credits: {
        before: creditsBefore,
        after: creditsAfter,
        spent:
          creditsBefore !== null && creditsAfter !== null
            ? Math.round((creditsBefore - creditsAfter) * 1000) / 1000
            : null,
      },
    }
    if (videos.length === 0) {
      // 出片了但转存失败:如实标 failed 并把上游地址留在 message 里,不假装拿到永久链接
      await markStatus(taskId, 'failed', {
        message: `已出片但转存失败,上游地址(短期有效):${upstreamUrls[0]}`.slice(0, 500),
        result: JSON.stringify(result),
      })
      return
    }
    await markStatus(taskId, 'succeeded', { message: null, result: JSON.stringify(result) })
  } catch (err) {
    logger.error(`[mcode-media] 视频任务异常:${taskId}`, { error: err })
    await markStatus(taskId, 'failed', { message: `执行异常:${(err as Error).message}`.slice(0, 500) }).catch(() => {})
  } finally {
    inflight.delete(taskId)
    release()
  }
}

/**
 * 重启恢复:上次进程退出时还没跑完的 mcode 任务,照 `result._pending` 里存的
 * 原始参数重新排一遍。取不到参数/账号的如实标 failed,不假装还在跑。
 */
export async function resumePendingMcodeVideoTasks(
  pickAuth: () => Promise<McodeCallAuth | null>,
): Promise<{ scanned: number; resumed: number; dropped: number }> {
  const rows = await db
    .select({ taskId: videoGenerationTasks.taskId, result: videoGenerationTasks.result })
    .from(videoGenerationTasks)
    .where(
      and(
        like(videoGenerationTasks.taskId, `${MCODE_TASK_PREFIX}%`),
        inArray(videoGenerationTasks.status, ['accepted', 'running']),
      ),
    )
    .limit(50)
  let resumed = 0
  let dropped = 0
  for (const row of rows) {
    let req: McodeVideoRequestInput | null = null
    if (row.result) {
      try {
        const parsed = JSON.parse(row.result) as { _pending?: McodeVideoRequestInput }
        if (parsed && parsed._pending && typeof parsed._pending.prompt === 'string') {
          req = parsed._pending
        }
      } catch {
        req = null
      }
    }
    if (!req) {
      await markStatus(row.taskId, 'failed', { message: '重启恢复失败:原请求参数缺失,请重新提交' }).catch(() => {})
      dropped++
      continue
    }
    const model = req.model || MCODE_VIDEO_MODEL_LEGACY
    // 重启恢复同样受付费通道策略约束：一次性同意短票不随重启延续，未获管理员白名单授权则不再向付费上游提交。
    if (!(await isPaidChannelRequestAllowed({}, 'minimax', model))) {
      await markStatus(row.taskId, 'failed', {
        message: `平台付费模型「${model}」尚未获得管理员授权，已拦截`,
      }).catch(() => {})
      dropped++
      continue
    }
    const auth = await pickAuth()
    if (!auth) {
      await markStatus(row.taskId, 'failed', { message: '重启恢复失败:号池无可用 mcode 账号' }).catch(() => {})
      dropped++
      continue
    }
    void runMcodeVideoTask(row.taskId, auth, req)
    resumed++
  }
  return { scanned: rows.length, resumed, dropped }
}

/** 读一个任务(脱敏:只给状态与产物) */
export async function getMcodeTask(taskId: string): Promise<{
  taskId: string
  status: string
  message: string | null
  result: McodeTaskResult | null
  createdAt: Date
  updatedAt: Date
} | null> {
  const [row] = await db
    .select()
    .from(videoGenerationTasks)
    .where(eq(videoGenerationTasks.taskId, taskId))
    .limit(1)
  if (!row) return null
  let result: McodeTaskResult | null = null
  if (row.result) {
    try {
      result = JSON.parse(row.result) as McodeTaskResult
    } catch {
      result = null
    }
  }
  return {
    taskId: row.taskId,
    status: row.status,
    message: row.message,
    result,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠