// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 抖音开放 CLI 只读数据源。
 *
 * 定位:不是发布适配器,也不属于账号池。只服务"当前 IHUI 用户本人已绑定的抖音号",
 * 提供官方作品列表、官方高精度文本、官方收藏列表。
 *
 * 硬约束:
 * - 业务命令只放行 video list / video text / video parse / user favorites,写动词一律拒绝;
 * - auth status/login/logout 仅由路由显式调用,不做通用命令透传;
 * - 19 位作品 ID 超过 JS 安全整数,解析时保留原文本转字符串(否则查文本必报 28001007);
 * - 子进程 windowsHide,禁止弹控制台(AGENTS.md §16)。
 */
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, unlinkSync } from 'node:fs'
import path from 'node:path'

import { resolveDouyinAuthDir } from './douyin-cli-auth.js'

const READ_ONLY = new Set(['video.list', 'video.text', 'video.parse', 'user.favorites'])
const WRITE_MARKERS = [
  'publish',
  'comment',
  'reply',
  'like',
  'follow',
  'message',
  'dm',
  'create',
  'update',
  'delete',
] as const

const DEFAULT_TIMEOUT_MS = 30_000
const MAX_COUNT = 30
// 单账号令牌桶：20 次突发，0.5 次/秒补充。只约束业务读接口，不约束 auth 轮询，
// 否则前端每 2.5s 一次的扫码确认会先把桶打空。
const READ_QUOTA_CAPACITY = 20
const READ_QUOTA_REFILL_PER_SEC = 0.5
const QR_IMAGE_TTL_MS = 4 * 60 * 1000

export class DouyinCliError extends Error {
  readonly code: string
  readonly details: Record<string, unknown>

  constructor(code: string, message: string, details: Record<string, unknown> = {}) {
    super(message)
    this.name = 'DouyinCliError'
    this.code = code
    this.details = details
  }
}

export interface DouyinAuthStatus {
  loggedIn: boolean
  credentialStatus: string
  expiresAt: string | null
  openId: string | null
  missingScopes: string[]
}

export interface DouyinVideo {
  itemId: string
  title: string
  desc: string
  createTimeMs: number | null
  coverUrl: string | null
  digg: number
  comment: number
  share: number
  collect: number
  author: string | null
  shareUrl: string | null
}

export interface DouyinPage {
  items: DouyinVideo[]
  nextCursor: number | null
  hasMore: boolean
}

export interface DouyinLoginTicket {
  status: string
  alreadyLoggedIn: boolean
  qrImagePath: string | null
  expiresAt: string | null
  retryAfterSeconds: number
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function asNumber(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(num) ? num : 0
}

function asIntOrNull(value: unknown): number | null {
  const num = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(num) ? num : null
}

export function clampCount(value: unknown, fallback = 10): number {
  const num = asNumber(value)
  if (!Number.isFinite(num) || num <= 0) return fallback
  return Math.min(MAX_COUNT, Math.max(1, Math.trunc(num)))
}

export function assertReadOnlyCommand(name: string): void {
  const lowered = name.toLowerCase()
  if (WRITE_MARKERS.some((marker) => lowered.includes(marker))) {
    throw new DouyinCliError('E_WRITE_DISABLED', `写操作 ${name} 在只读阶段被禁用`)
  }
  if (!READ_ONLY.has(name)) {
    throw new DouyinCliError('E_COMMAND_NOT_ALLOWLISTED', `命令 ${name} 不在只读白名单内`)
  }
}

interface ReadQuotaState {
  tokens: number
  updatedAt: number
}

const readQuotaByUser = new Map<string, ReadQuotaState>()

/**
 * 按用户扣一次读额度。容量 20 足够覆盖 98 条作品的首屏 + 导出 + 一次快照；
 * 突发超过后返回 429，而不是排队拖住 API 事件循环。
 */
export function consumeReadQuota(userId: string, now = Date.now()): void {
  if (process.env.DOUYIN_CLI_RATE_LIMIT_DISABLED === '1') return
  const state = readQuotaByUser.get(userId) ?? {
    tokens: READ_QUOTA_CAPACITY,
    updatedAt: now,
  }
  const elapsedSeconds = Math.max(0, now - state.updatedAt) / 1000
  state.tokens = Math.min(
    READ_QUOTA_CAPACITY,
    state.tokens + elapsedSeconds * READ_QUOTA_REFILL_PER_SEC,
  )
  state.updatedAt = now
  if (state.tokens < 1) {
    readQuotaByUser.set(userId, state)
    const retryAfterSeconds = Math.max(1, Math.ceil((1 - state.tokens) / READ_QUOTA_REFILL_PER_SEC))
    throw new DouyinCliError('RATE_LIMITED', '抖音读取太频繁，请稍后再试', {
      retryAfterSeconds,
    })
  }
  state.tokens -= 1
  readQuotaByUser.set(userId, state)
}

export function resolveCliBin(): string {
  const explicit = process.env.DOUYIN_OPEN_CLI_BIN
  if (explicit && existsSync(explicit)) return explicit

  const localAppData = process.env.LOCALAPPDATA
  if (localAppData) {
    const installed = path.join(localAppData, 'douyin-open-cli', 'bin', 'douyin-open-cli.exe')
    if (existsSync(installed)) return installed
  }

  return 'douyin-open-cli'
}

type ReviverContext = { source?: string }

/**
 * 保留大整数的解析:作品 ID 是 19 位,超过 Number.MAX_SAFE_INTEGER,
 * 普通 JSON.parse 会静默截断,拿去查文本就变成"不是自己的视频"。
 */
function parseKeepingBigInts(text: string): unknown {
  const reviver = (_key: string, value: unknown, context?: ReviverContext): unknown => {
    // 只把「超出安全范围的整数」还原成原文；小数（3.14/0.5）也是非 safe integer，
    // 但它们必须保持 number，不能被误改成字符串（2026-12-05 修）。
    if (typeof value === 'number' && Number.isInteger(value) && !Number.isSafeInteger(value)) {
      return context?.source ?? String(value)
    }
    return value
  }
  return JSON.parse(text, reviver)
}

/** CLI 的 stdout 会在 JSON 后追加二维码与提示行,必须逐行找 JSON。 */
export function extractEnvelope(stdout: string): Record<string, unknown> {
  const text = stdout.trim()
  if (!text) throw new DouyinCliError('CLI_OUTPUT_EMPTY', 'CLI 无输出')

  try {
    const whole = asRecord(parseKeepingBigInts(text))
    if (Object.keys(whole).length > 0) return whole
  } catch {
    // 继续按行解析
  }

  for (const line of text.split(/\r?\n/)) {
    const candidate = line.trim()
    if (!candidate.startsWith('{')) continue
    try {
      const parsed = asRecord(parseKeepingBigInts(candidate))
      if (Object.keys(parsed).length > 0) return parsed
    } catch {
      // 不是完整 JSON,跳过
    }
  }
  throw new DouyinCliError('CLI_OUTPUT_UNPARSEABLE', 'CLI 输出不是可识别的 JSON', {
    tail: text.slice(-400),
  })
}

async function runCli(
  args: string[],
  timeoutMs = DEFAULT_TIMEOUT_MS,
  userId?: string,
  createAuthDir = false,
): Promise<Record<string, unknown>> {
  const bin = resolveCliBin()
  const env: NodeJS.ProcessEnv = { ...process.env }
  if (userId) {
    const authDir = resolveDouyinAuthDir(userId, createAuthDir)
    if (authDir) env.DOUYIN_OPEN_CLI_AUTH_DIR = authDir
  }
  return await new Promise((resolve, reject) => {
    const child = spawn(bin, args, { windowsHide: true, env })
    let stdout = ''
    let stderr = ''
    let settled = false

    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      child.kill()
      reject(new DouyinCliError('CLI_TIMEOUT', 'CLI 调用超时', { timeoutMs }))
    }, timeoutMs)

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8')
    })
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8')
    })
    child.on('error', (err: Error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      reject(new DouyinCliError('CLI_SPAWN_FAILED', `无法启动 CLI: ${err.message}`))
    })
    child.on('close', () => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try {
        const envelope = extractEnvelope(stdout)
        const failure = asRecord(envelope.error)
        if (envelope.ok === false || Object.keys(failure).length > 0) {
          reject(
            new DouyinCliError(
              asString(failure.code) || 'CLI_BUSINESS_ERROR',
              asString(failure.message) || '抖音接口返回失败',
              { logid: asString(failure.logid), data: envelope.data, stderr: stderr.slice(-300) },
            ),
          )
          return
        }
        resolve(envelope)
      } catch (err) {
        reject(err)
      }
    })
  })
}

/** 剥掉 {err_no,err_msg,log_id,data} 这层接口元信息;err_no 非 0 抛业务错。 */
function unwrapPayload(envelope: Record<string, unknown>): Record<string, unknown> {
  const outer = asRecord(envelope.data)
  const errNo = outer.err_no
  if (errNo !== undefined && asNumber(errNo) !== 0) {
    throw new DouyinCliError(
      'DOUYIN_API_ERROR',
      asString(outer.err_msg) || '抖音接口返回业务错误',
      {
        errNo: asNumber(errNo),
        logid: asString(outer.log_id),
      },
    )
  }
  return asRecord(outer.data)
}

function pickCover(cover: unknown): string | null {
  const record = asRecord(cover)
  const urls = record.UrlList
  if (Array.isArray(urls)) {
    const first = urls[0]
    if (typeof first === 'string' && first) return first
  }
  if (typeof urls === 'string' && urls) return urls
  const uri = record.Uri
  return typeof uri === 'string' && uri ? uri : null
}

export function normalizeItem(raw: unknown): DouyinVideo {
  const item = asRecord(raw)
  const info = Object.keys(asRecord(item.ItemInfo)).length > 0 ? asRecord(item.ItemInfo) : item
  const base = asRecord(info.BaseInfo)
  const stats = asRecord(info.StatisticsInfo)
  const videoInfo = asRecord(info.VideoInfo)
  const shareInfo = asRecord(info.ShareInfo)

  const authorMap = asRecord(item.RelatedUserInfo)
  const firstAuthor = asRecord(Object.values(authorMap)[0])
  const authorBase = asRecord(firstAuthor.BaseInfo)
  const nickname = asString(authorBase.Nickname)

  const itemId = base.Id
  const createTime = base.CreateTime
  const desc = asString(base.Desc)
  const title = asString(base.ItemTitle)
  const shareUrl = asString(shareInfo.Url)

  return {
    itemId: itemId === undefined || itemId === null ? '' : String(itemId),
    title: title || desc.split('\n')[0] || '',
    desc,
    createTimeMs: createTime === undefined ? null : asNumber(createTime) * 1000,
    coverUrl: pickCover(videoInfo.Cover),
    digg: asNumber(stats.DiggCountI64 ?? stats.DiggCount),
    comment: asNumber(stats.CommentCountI64 ?? stats.CommentCount),
    share: asNumber(stats.ShareCountI64 ?? stats.ShareCount),
    collect: asNumber(stats.CollectCount),
    author: nickname || null,
    shareUrl: shareUrl || null,
  }
}

function toPage(payload: Record<string, unknown>, listKey: 'AwemeList' | 'Items'): DouyinPage {
  const rawList = payload[listKey]
  const items = Array.isArray(rawList) ? rawList.map(normalizeItem) : []
  return {
    items,
    nextCursor: asIntOrNull(payload.Cursor),
    hasMore: Boolean(payload.HasMore),
  }
}

export async function getAuthStatus(userId: string): Promise<DouyinAuthStatus> {
  const envelope = await runCli(['auth', 'status'], 20_000, userId)
  const data = asRecord(envelope.data)
  const scopes = data.missing_scopes
  return {
    loggedIn: Boolean(data.logged_in),
    credentialStatus: asString(data.credential_status) || 'unknown',
    expiresAt: asString(data.expires_at) || null,
    openId: asString(data.open_id) || null,
    missingScopes: Array.isArray(scopes)
      ? scopes.filter((s): s is string => typeof s === 'string')
      : [],
  }
}

const lastQrImagePaths = new Map<string, string>()
const qrImageTimers = new Map<string, NodeJS.Timeout>()

/** 二维码只用于一次登录；换码/完成/退出时删掉旧 PNG，避免临时目录越积越多。 */
function discardQrImage(userId: string): void {
  const timer = qrImageTimers.get(userId)
  if (timer) clearTimeout(timer)
  qrImageTimers.delete(userId)
  const qrImagePath = lastQrImagePaths.get(userId)
  lastQrImagePaths.delete(userId)
  if (!qrImagePath) return
  try {
    if (existsSync(qrImagePath)) unlinkSync(qrImagePath)
  } catch {
    // 文件可能已被 CLI 自己清理或正被浏览器读取；删不掉不影响登录。
  }
}

/** 扫码 3 分钟未确认就过期；留 1 分钟余量后由服务端主动删文件，避免用户关页后残留。 */
function scheduleQrImageCleanup(userId: string, qrImagePath: string): void {
  const timer = setTimeout(() => {
    if (lastQrImagePaths.get(userId) === qrImagePath) discardQrImage(userId)
  }, QR_IMAGE_TTL_MS)
  timer.unref()
  qrImageTimers.set(userId, timer)
}

export async function beginLogin(userId: string): Promise<DouyinLoginTicket> {
  discardQrImage(userId)
  const envelope = await runCli(['auth', 'login', '--begin'], 60_000, userId, true)
  const data = asRecord(envelope.data)
  const status = asString(data.status) || 'unknown'
  const qrImagePath = asString(data.qr_image_path) || null
  if (qrImagePath) {
    lastQrImagePaths.set(userId, qrImagePath)
    scheduleQrImageCleanup(userId, qrImagePath)
  }
  return {
    status,
    alreadyLoggedIn: status === 'success',
    qrImagePath,
    expiresAt: asString(data.expires_at) || null,
    retryAfterSeconds: Math.max(1, asNumber(data.retry_after_seconds) || 2),
  }
}

/** 把 CLI 写盘的登录二维码读成字节交给前端,避免浏览器访问本机文件路径。 */
export function readLastQrImage(userId: string): Buffer | null {
  const qrImagePath = lastQrImagePaths.get(userId)
  if (!qrImagePath) return null
  const filePath = path.resolve(qrImagePath)
  if (!filePath.toLowerCase().endsWith('.png') || !existsSync(filePath)) return null
  return readFileSync(filePath)
}

export async function completeLogin(userId: string): Promise<{ done: boolean; pending: boolean }> {
  try {
    const envelope = await runCli(['auth', 'login', '--complete'], 60_000, userId, true)
    const data = asRecord(envelope.data)
    const status = asString(data.status).toLowerCase()
    if (status === 'pending') return { done: false, pending: true }
    discardQrImage(userId)
    return { done: true, pending: false }
  } catch (err) {
    if (err instanceof DouyinCliError) {
      const data = asRecord(err.details.data)
      const status = asString(data.status).toLowerCase()
      if (status === 'pending' || err.code.toLowerCase().includes('pending')) {
        return { done: false, pending: true }
      }
    }
    throw err
  }
}

export async function logout(userId: string): Promise<void> {
  // 仅由用户显式点击「退出登录」触发，不做自动排障动作。
  await runCli(['auth', 'logout'], 20_000, userId)
  discardQrImage(userId)
}

export async function listMyVideos(
  userId: string,
  count: unknown,
  cursorMs: unknown,
): Promise<DouyinPage> {
  assertReadOnlyCommand('video.list')
  consumeReadQuota(userId)
  // null/undefined 都要落到"当前时间"；直接 asIntOrNull 会把 null 变 0，CLI 判成 min-time >= max-time。
  const cursor = cursorMs === null || cursorMs === undefined ? null : asIntOrNull(cursorMs)
  const body = {
    Count: clampCount(count),
    MaxTime: cursor ?? Date.now(),
  }
  const envelope = await runCli(
    ['video', 'list', '--data', JSON.stringify(body)],
    undefined,
    userId,
  )
  return toPage(unwrapPayload(envelope), 'AwemeList')
}

export async function getVideoTranscript(userId: string, itemId: string): Promise<string> {
  assertReadOnlyCommand('video.text')
  const trimmed = itemId.trim()
  if (!trimmed) throw new DouyinCliError('E_INVALID_ARGUMENT', 'itemId 不能为空')
  consumeReadQuota(userId)
  const envelope = await runCli(
    ['video', 'text', '--data', JSON.stringify({ item_id: trimmed })],
    undefined,
    userId,
  )
  const payload = unwrapPayload(envelope)
  return asString(payload.high_quality_text)
}

export async function listMyFavorites(
  userId: string,
  count: unknown,
  cursorUs: unknown,
): Promise<DouyinPage> {
  assertReadOnlyCommand('user.favorites')
  consumeReadQuota(userId)
  const cursor = cursorUs === null || cursorUs === undefined ? null : asIntOrNull(cursorUs)
  const body = {
    Count: clampCount(count),
    MaxTime: cursor ?? Date.now() * 1000,
  }
  const envelope = await runCli(
    ['user', 'favorites', '--data', JSON.stringify(body)],
    undefined,
    userId,
  )
  return toPage(unwrapPayload(envelope), 'Items')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
