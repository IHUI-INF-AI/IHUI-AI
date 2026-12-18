// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 代领任务编排（2026-12-01 立）。
 *
 * 这一层只做四件事，浏览器的事全交给 `jobs/free-token-claim-executor.mjs`：
 * 1. 按厂商找配方，找不到就明确回「这家还不会代领」——不猜、不硬凑；
 * 2. 同一个人同一条重复点，复用已有任务而不是再开一个窗口；
 * 3. 全局串行：本机只有一个浏览器 profile，两个任务同时跑只会互相踩锁；
 * 4. 判死：执行器被杀时没有任何回调，只能靠心跳停更把任务收尾，
 *    否则前端会对着一个永远转圈的进度条。
 */

import { spawn } from 'node:child_process'
import { mkdirSync, openSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { and, desc, eq, gt, inArray, sql } from 'drizzle-orm'

import { freeTokenClaimRuns, freeTokenOffers } from '@ihui/database'

import { db } from '../../db/index.js'
import { recordOfferClaim } from './claim-record.js'
import { matchRecipe, recipeByKey } from './claim-recipes.js'

/** 心跳超过这个时长没更新，就认定执行器已经死了。 */
const HEARTBEAT_TTL_MS = 120_000

/** 视为「还在跑」的状态。needs_login / needs_human 也算——人在扫码时进程还活着。 */
const ACTIVE_STATUSES = ['queued', 'running', 'needs_login', 'needs_human'] as const

const EXECUTOR_PATH = fileURLToPath(
  new URL('../../jobs/free-token-claim-executor.mjs', import.meta.url),
)
const API_ROOT = fileURLToPath(new URL('../../../', import.meta.url))

/** 浏览器 profile：固定目录，登录态一次扫码长期复用。放在用户主目录下，不污染项目。 */
function profileDir(): string {
  return process.env.IHUI_CLAIM_PROFILE_DIR?.trim() || join(homedir(), '.ihui-claim-profile')
}

/** 截图目录：失败时留下现场，配方改版时照着截图调选择器。 */
function shotDir(): string {
  return process.env.IHUI_CLAIM_SHOT_DIR?.trim() || join(homedir(), '.ihui-claim-profile', 'shots')
}

/** 执行器日志：写在 profile 旁边，别塞进项目目录。 */
function logPath(runId: string): string {
  const dir = join(homedir(), '.ihui-claim-profile', 'logs')
  mkdirSync(dir, { recursive: true })
  return join(dir, `${runId}.log`)
}

export type StartClaimResult =
  | {
      kind: 'started'
      runId: string
      recipeKey: string
      capability: string
      level: 'guided' | 'auto'
    }
  | { kind: 'unsupported'; message: string }
  | { kind: 'busy'; runId: string; message: string }

/**
 * 把心跳停更的任务收尾。
 *
 * 为什么必须做：用户强关浏览器、机器休眠、执行器被任务管理器结束——这三种情况
 * 执行器都没有机会写最终状态。前端每 2 秒轮询一次，看到 status 永远停在 running，
 * 只会以为「它还在跑」，实际早就没人跑了。
 */
export async function sweepStaleRuns(): Promise<number> {
  // 裸插值（sql 模板里的 ${}）只认字符串/数字/Buffer；Date 会让 postgres-js 抛
  // ERR_INVALID_ARG_TYPE，导致「发起代领」第一次调用就 500。drizzle 的 gt()/eq()
  // 走列映射会自动转，只有这里需要手动 ISO。
  const cutoff = new Date(Date.now() - HEARTBEAT_TTL_MS).toISOString()
  const swept = await db
    .update(freeTokenClaimRuns)
    .set({
      status: 'failed',
      error: '执行器已停止响应（窗口被关闭或进程被结束），这次代领没有完成',
      finishedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(
      and(
        inArray(freeTokenClaimRuns.status, [...ACTIVE_STATUSES]),
        sql`(${freeTokenClaimRuns.heartbeatAt} is null or ${freeTokenClaimRuns.heartbeatAt} < ${cutoff})`,
      ),
    )
    .returning({ id: freeTokenClaimRuns.id })
  return swept.length
}

/** 发起一次代领。 */
export async function startClaimRun(input: {
  userId: string
  offerId: string
}): Promise<StartClaimResult> {
  const [offer] = await db
    .select()
    .from(freeTokenOffers)
    .where(eq(freeTokenOffers.id, input.offerId))
    .limit(1)
  if (!offer) return { kind: 'unsupported', message: '条目不存在' }
  if (offer.status !== 'active') {
    return { kind: 'unsupported', message: '这个活动已经结束了，领不了' }
  }

  const recipe = matchRecipe(offer.provider, offer.title)
  if (!recipe) {
    return { kind: 'unsupported', message: '这家厂商还没登记代领配方，请点「去官方页领」自己领' }
  }

  await sweepStaleRuns()

  // 同一个人同一条，已有在跑的任务就直接接上，不再开第二个窗口
  const [ownActive] = await db
    .select()
    .from(freeTokenClaimRuns)
    .where(
      and(
        eq(freeTokenClaimRuns.userId, input.userId),
        eq(freeTokenClaimRuns.offerId, input.offerId),
        inArray(freeTokenClaimRuns.status, [...ACTIVE_STATUSES]),
      ),
    )
    .orderBy(desc(freeTokenClaimRuns.createdAt))
    .limit(1)
  if (ownActive) {
    return {
      kind: 'started',
      runId: ownActive.id,
      recipeKey: ownActive.recipeKey,
      capability: recipeByKey(ownActive.recipeKey)?.capability ?? recipe.capability,
      level: recipeByKey(ownActive.recipeKey)?.level ?? recipe.level,
    }
  }

  // 全局串行：本机只有一个浏览器 profile，两个执行器同时跑会撞 profile 锁
  const cutoff = new Date(Date.now() - HEARTBEAT_TTL_MS)
  const [foreignActive] = await db
    .select({ id: freeTokenClaimRuns.id })
    .from(freeTokenClaimRuns)
    .where(
      and(
        inArray(freeTokenClaimRuns.status, [...ACTIVE_STATUSES]),
        gt(freeTokenClaimRuns.heartbeatAt, cutoff),
      ),
    )
    .limit(1)
  if (foreignActive) {
    return {
      kind: 'busy',
      runId: foreignActive.id,
      message: '本机正有一条代领任务在跑（同一时间只能开一个浏览器窗口），等它结束再来',
    }
  }

  const [created] = await db
    .insert(freeTokenClaimRuns)
    .values({
      userId: input.userId,
      offerId: input.offerId,
      recipeKey: recipe.key,
      status: 'queued',
      stepTotal: recipe.steps.length,
      browserProfile: profileDir(),
      // 建任务即写心跳。不写的话 heartbeat_at 为 null，下一次 sweep() 的
      // 「is null 或已过期」会把这条刚创建、执行器还没接上的任务直接判死；
      // 同时 foreignActive 用 gt(heartbeat_at, cutoff) 也看不见它，
      // 全局串行形同虚设（两个执行器会去抢同一个 profile 锁）。
      heartbeatAt: new Date(),
      log: [{ at: new Date().toISOString(), step: 0, label: '任务已创建', ok: true, detail: '' }],
    })
    .returning({ id: freeTokenClaimRuns.id })
  if (!created) return { kind: 'unsupported', message: '任务创建失败，请稍后重试' }

  spawnExecutor(created.id, recipe)
  return {
    kind: 'started',
    runId: created.id,
    recipeKey: recipe.key,
    capability: recipe.capability,
    level: recipe.level,
  }
}

/** 拉起执行器。detached 是为了让 api 重启也不带走正在等人扫码的窗口。 */
function spawnExecutor(runId: string, recipe: ReturnType<typeof matchRecipe>): void {
  if (!recipe) return
  const payload = Buffer.from(
    JSON.stringify({
      runId,
      recipeKey: recipe.key,
      recipe,
      databaseUrl: process.env.DATABASE_URL ?? '',
      profileDir: profileDir(),
      shotDir: shotDir(),
    }),
    'utf8',
  ).toString('base64')

  const fd = openSync(logPath(runId), 'a')
  const child = spawn(process.execPath, ['--import', 'tsx', EXECUTOR_PATH, payload], {
    cwd: API_ROOT,
    detached: true,
    stdio: ['ignore', fd, fd],
    windowsHide: true,
    env: process.env,
  })
  child.unref()
}

/**
 * 人在「卡住了」面板点了「我已经处理好了」——给执行器一个立刻往下走的信号。
 *
 * 为什么不能只靠轮询页面：有些站的「实名认证」是常驻横幅，人做完字还在，
 * 执行器会一直等到 5 分钟超时，然后报一个「人工步骤没完成」的假失败。
 * 人不该跟机器猜谜：人确认了，就让它走。
 */
export async function requestClaimResume(
  runId: string,
  userId: string,
): Promise<'ok' | 'not_found' | 'not_waiting'> {
  const [row] = await db
    .select({
      id: freeTokenClaimRuns.id,
      userId: freeTokenClaimRuns.userId,
      status: freeTokenClaimRuns.status,
    })
    .from(freeTokenClaimRuns)
    .where(eq(freeTokenClaimRuns.id, runId))
    .limit(1)
  if (!row || row.userId !== userId) return 'not_found'
  if (!['needs_login', 'needs_human'].includes(row.status)) return 'not_waiting'

  const changed = { resumeRequestedAt: new Date() }
  await db
    .update(freeTokenClaimRuns)
    .set({ ...changed, updatedAt: new Date() })
    .where(eq(freeTokenClaimRuns.id, runId))
  return 'ok'
}

/** 查一条任务（顺带把死任务收尾）。 */
export async function getClaimRun(runId: string, userId: string) {
  await sweepStaleRuns()
  const [row] = await db
    .select()
    .from(freeTokenClaimRuns)
    .where(eq(freeTokenClaimRuns.id, runId))
    .limit(1)
  if (!row) return { kind: 'not_found' as const }
  if (row.userId !== userId) return { kind: 'forbidden' as const }

  // 成功即补记：用户可能领完就切走了、页面没了，这条「已领」不能丢。
  // 幂等——同一周期重复补记只返回现状，不会重复计数（见 claim-record）。
  let claim: { cardLevel: string; streakCount: number; amountCents: number } | null = null
  if (row.status === 'succeeded') {
    try {
      const recorded = await recordOfferClaim(row.userId, row.offerId)
      if (recorded.kind === 'ok') {
        claim = {
          cardLevel: recorded.cardLevel,
          streakCount: recorded.streakCount,
          amountCents: recorded.amountCents,
        }
      }
    } catch {
      // 补记失败不该让「查进度」变成一次 500：下次轮询还会再试一次。
    }
  }

  const recipe = recipeByKey(row.recipeKey)
  const logs = Array.isArray(row.log) ? (row.log as Array<Record<string, unknown>>).slice(-5) : []

  return {
    kind: 'ok' as const,
    run: {
      id: row.id,
      offerId: row.offerId,
      recipeKey: row.recipeKey,
      status: row.status,
      stepIndex: row.stepIndex,
      stepTotal: row.stepTotal,
      stepLabel: row.stepLabel,
      needsHumanReason: row.needsHumanReason,
      error: row.error,
      finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      resumeRequestedAt: row.resumeRequestedAt ? row.resumeRequestedAt.toISOString() : null,
      capability: recipe?.capability ?? null,
      successHint: recipe?.success.hint ?? null,
      loginHint: recipe?.loginWall.hint ?? null,
      logs,
      claim,
    },
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
