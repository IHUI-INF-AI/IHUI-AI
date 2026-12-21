// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 个人微信秘书 · 平台侧绑定与摘要接收（2026-12-21 立）。
 *
 * 普通个人微信没有开放「全部群聊 + 转账」接口，因此平台用户在自己 Windows 电脑上
 * 运行只读小助手（deploy/wechat-personal-helper），读取本机微信 4.x 本地消息库，
 * 只把当天摘要（转账统计 + 群聊候选）上传到平台；平台按用户汇报设置时间通过
 * 微信总管私聊推送。绑定码只在本机与平台之间使用，平台只存 SHA-256 哈希。
 *
 * 存储复用 user_preferences(group='personal_wechat')：
 * - key='binding'：{ tokenHash, tokenPreview, createdAt, ownerName?, lastUploadAt?, lastUploadDate? }
 * - key='report:YYYY-MM-DD'：{ date, storedAt, ownerName?, data: { transfers, groups } }
 */

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { wechatHubAccounts } from '@ihui/database'
import type {
  PersonalWechatBindingResponse,
  PersonalWechatReportUploadResult,
  PersonalWechatSecretaryStatus,
} from '@ihui/types'
import { dbRead } from '../../db/index.js'
import {
  deleteUserPreference,
  findUserPreferences,
  upsertUserPreference,
  USER_PREFERENCE_GROUPS,
} from '../../db/user-preferences-queries.js'
import { AppError } from '../../errors/AppError.js'
import { logger } from '../../utils/logger.js'
import { parseOrThrow } from '../../utils/response.js'
import { readMasterReportingPrefs } from './master-reporting.js'

export const PERSONAL_WECHAT_GROUP = USER_PREFERENCE_GROUPS.personalWechat
export const BINDING_KEY = 'binding'
export const REPORT_KEY_PREFIX = 'report:'
export const REPORT_RETENTION_COUNT = 14
export const PERSONAL_WECHAT_TOKEN_PREFIX = 'ihui_pw_'
/** 平台发布的小助手最新版本号；连接器页据此提示升级，小助手据此自动更新 */
export const PERSONAL_WECHAT_HELPER_LATEST_VERSION = '1.2.0'
/** 小助手每 90 秒上报一次心跳；超过 3 分钟没有心跳视为离线 */
export const HELPER_ONLINE_WINDOW_MS = 3 * 60 * 1000
const MAX_REPORT_JSON_BYTES = 1_500_000
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export interface PersonalWechatBindingRecord {
  tokenHash: string
  tokenPreview: string
  createdAt: string
  ownerName?: string
  lastUploadAt?: string
  lastUploadDate?: string
  helperVersion?: string
  helperSeenAt?: string
  helperHost?: string
  lastKeepaliveAt?: string
  lastKeepaliveOk?: boolean
  lastKeepaliveError?: string
  lastError?: string
  lastErrorAt?: string
}

export interface PersonalWechatStoredReport {
  date: string
  storedAt: string
  ownerName?: string
  data: {
    date: string
    generatedAt?: number
    ownerName?: string
    transfers: Record<string, unknown>
    groups: Record<string, unknown>
  }
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}

/** 生成绑定码：ihui_pw_<userId>.<32字节随机串>；平台只落库哈希。 */
export function buildPersonalWechatToken(userId: string): {
  token: string
  tokenHash: string
  tokenPreview: string
} {
  if (!UUID_RE.test(userId)) {
    throw new AppError('用户身份不合法，无法生成绑定码', 400, 'PERSONAL_WECHAT_BAD_USER')
  }
  const secret = randomBytes(32).toString('base64url')
  const token = `${PERSONAL_WECHAT_TOKEN_PREFIX}${userId}.${secret}`
  const tokenHash = sha256Hex(token)
  const tokenPreview = `${PERSONAL_WECHAT_TOKEN_PREFIX}…${secret.slice(-6)}`
  return { token, tokenHash, tokenPreview }
}

export function parsePersonalWechatToken(token: unknown): { userId: string; token: string } | null {
  if (typeof token !== 'string') return null
  const raw = token.trim()
  if (!raw.startsWith(PERSONAL_WECHAT_TOKEN_PREFIX) || raw.length > 200) return null
  const rest = raw.slice(PERSONAL_WECHAT_TOKEN_PREFIX.length)
  const dot = rest.indexOf('.')
  if (dot <= 0 || dot === rest.length - 1) return null
  const userId = rest.slice(0, dot)
  const secret = rest.slice(dot + 1)
  if (!UUID_RE.test(userId) || secret.length < 16) return null
  return { userId, token: raw }
}

export function tokenMatchesHash(token: string, expectedHash: string): boolean {
  const actual = Buffer.from(sha256Hex(token), 'hex')
  let expected: Buffer
  try {
    expected = Buffer.from(expectedHash, 'hex')
  } catch {
    return false
  }
  if (actual.length !== expected.length) return false
  return timingSafeEqual(actual, expected)
}

export function normalizeDateLabel(value: unknown): string | null {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return null
  const [year, month, day] = value.split('-').map(Number)
  const parsed = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1))
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== (month ?? 1) - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null
  }
  return value
}

/** 东八区今天 YYYY-MM-DD。 */
export function cnTodayLabel(now: Date = new Date()): string {
  return new Date(now.getTime() + 8 * 3600 * 1000).toISOString().slice(0, 10)
}

function dateToUtcMs(label: string): number {
  return new Date(`${label}T00:00:00+08:00`).getTime()
}

/** 允许上传今天、过去 7 天（补传/重传），拒绝未来日期和过旧日期。 */
export function assertReportDateAllowed(label: string, now: Date = new Date()): void {
  const diffDays = Math.round((dateToUtcMs(cnTodayLabel(now)) - dateToUtcMs(label)) / 86400000)
  if (diffDays < 0) {
    throw new AppError('不能上传未来日期的个人微信摘要', 400, 'PERSONAL_WECHAT_FUTURE_DATE')
  }
  if (diffDays > 7) {
    throw new AppError('只能上传最近 7 天内的个人微信摘要', 400, 'PERSONAL_WECHAT_STALE_DATE')
  }
}

function parseJsonRecord(raw: string | null | undefined): Record<string, unknown> | null {
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {
    return null
  }
  return null
}

function asInt(value: unknown, min = 0, max = 1_000_000_000): number {
  const num = Number(value)
  if (!Number.isFinite(num)) return min
  return Math.max(min, Math.min(max, Math.trunc(num)))
}

function clipText(value: unknown, max: number): string {
  const text = String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ').trim()
  return text.length > max ? text.slice(0, max) : text
}

function clipAmount(value: unknown): string {
  const num = Number(value)
  if (Number.isFinite(num) && num >= 0) return num.toFixed(2)
  return clipText(value, 24)
}

function sanitizeTransferRow(row: unknown): Record<string, unknown> | null {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return null
  const source = row as Record<string, unknown>
  const statusRaw = String(source.status ?? '')
  const status = ['accepted', 'pending', 'expired'].includes(statusRaw) ? statusRaw : 'pending'
  return {
    counterparty: clipText(source.counterparty, 60),
    amount: clipAmount(source.amount),
    memo: clipText(source.memo, 120),
    time: asInt(source.time, 0, 4_000_000_000),
    status,
    acceptedAt: source.acceptedAt == null ? null : asInt(source.acceptedAt, 0, 4_000_000_000),
  }
}

function sanitizeTotals(raw: unknown): Record<string, unknown> {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  return {
    count: asInt(source.count),
    total: clipAmount(source.total),
    acceptedCount: asInt(source.acceptedCount),
    acceptedTotal: clipAmount(source.acceptedTotal),
    pendingCount: asInt(source.pendingCount),
    pendingTotal: clipAmount(source.pendingTotal),
    expiredCount: asInt(source.expiredCount),
  }
}

const CANDIDATE_KINDS = new Set(['text', 'link', 'card', 'image', 'voice', 'video', 'file'])

function sanitizeGroups(raw: unknown): Record<string, unknown> {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const rawItems = Array.isArray(source.items) ? source.items.slice(0, 300) : []
  const items: Array<Record<string, unknown>> = []
  for (const rawGroup of rawItems) {
    if (!rawGroup || typeof rawGroup !== 'object' || Array.isArray(rawGroup)) continue
    const group = rawGroup as Record<string, unknown>
    const rawCandidates = Array.isArray(group.candidates) ? group.candidates.slice(0, 200) : []
    const candidates: Array<Record<string, unknown>> = []
    for (const rawCandidate of rawCandidates) {
      if (!rawCandidate || typeof rawCandidate !== 'object' || Array.isArray(rawCandidate)) continue
      const candidate = rawCandidate as Record<string, unknown>
      const kindRaw = String(candidate.kind ?? 'text')
      candidates.push({
        kind: CANDIDATE_KINDS.has(kindRaw) ? kindRaw : 'text',
        sender: clipText(candidate.sender, 60),
        text: clipText(candidate.text, 1000),
        url: clipText(candidate.url, 1000),
        time: asInt(candidate.time, 0, 4_000_000_000),
      })
    }
    items.push({
      name: clipText(group.name, 80) || '未命名群',
      total: asInt(group.total),
      senders: asInt(group.senders),
      candidates,
    })
  }
  return {
    totalGroups: asInt(source.totalGroups),
    coveredGroups: asInt(source.coveredGroups),
    activeGroups: asInt(source.activeGroups),
    activeChats: asInt(source.activeChats),
    totalMessages: asInt(source.totalMessages),
    items,
  }
}

export const personalWechatReportSchema = z.object({
  ok: z.literal(true),
  date: z.string().regex(DATE_RE),
  generatedAt: z.union([z.number(), z.string()]).optional(),
  transfers: z.record(z.string(), z.unknown()).optional(),
  groups: z.record(z.string(), z.unknown()).optional(),
})

/** 只保留摘要所需字段，丢弃 self wxid、群 id、扫描统计等不必要信息。 */
export function sanitizePersonalWechatReportPayload(
  input: z.infer<typeof personalWechatReportSchema>,
  ownerName?: string | null,
): PersonalWechatStoredReport['data'] {
  const transfersRaw =
    input.transfers && typeof input.transfers === 'object' ? input.transfers : {}
  const inboundRaw = Array.isArray(transfersRaw.inbound) ? transfersRaw.inbound.slice(0, 300) : []
  const outboundRaw = Array.isArray(transfersRaw.outbound) ? transfersRaw.outbound.slice(0, 300) : []
  const transfers = {
    inbound: inboundRaw.map(sanitizeTransferRow).filter(Boolean),
    outbound: outboundRaw.map(sanitizeTransferRow).filter(Boolean),
    inboundTotals: sanitizeTotals(transfersRaw.inboundTotals),
    outboundTotals: sanitizeTotals(transfersRaw.outboundTotals),
  }
  const generatedRaw = Number(input.generatedAt)
  const data: PersonalWechatStoredReport['data'] = {
    date: input.date,
    ...(Number.isFinite(generatedRaw) && generatedRaw > 0
      ? { generatedAt: Math.trunc(generatedRaw) }
      : {}),
    transfers,
    groups: sanitizeGroups(input.groups),
  }
  if (ownerName) data.ownerName = ownerName
  return data
}

function normalizeOwnerName(value: unknown): string | undefined {
  const name = clipText(value, 24)
  return name || undefined
}

function readBinding(list: Array<{ key: string; value: string | null }>): PersonalWechatBindingRecord | null {
  const row = list.find((item) => item.key === BINDING_KEY)
  const raw = parseJsonRecord(row?.value)
  if (!raw || typeof raw.tokenHash !== 'string' || typeof raw.tokenPreview !== 'string') return null
  return {
    tokenHash: raw.tokenHash,
    tokenPreview: raw.tokenPreview,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date(0).toISOString(),
    ...(typeof raw.ownerName === 'string' && raw.ownerName ? { ownerName: raw.ownerName } : {}),
    ...(typeof raw.lastUploadAt === 'string' ? { lastUploadAt: raw.lastUploadAt } : {}),
    ...(typeof raw.lastUploadDate === 'string' ? { lastUploadDate: raw.lastUploadDate } : {}),
    ...(typeof raw.helperVersion === 'string' ? { helperVersion: raw.helperVersion } : {}),
    ...(typeof raw.helperSeenAt === 'string' ? { helperSeenAt: raw.helperSeenAt } : {}),
    ...(typeof raw.helperHost === 'string' ? { helperHost: raw.helperHost } : {}),
    ...(typeof raw.lastKeepaliveAt === 'string' ? { lastKeepaliveAt: raw.lastKeepaliveAt } : {}),
    ...(typeof raw.lastKeepaliveOk === 'boolean' ? { lastKeepaliveOk: raw.lastKeepaliveOk } : {}),
    ...(typeof raw.lastKeepaliveError === 'string' ? { lastKeepaliveError: raw.lastKeepaliveError } : {}),
    ...(typeof raw.lastError === 'string' ? { lastError: raw.lastError } : {}),
    ...(typeof raw.lastErrorAt === 'string' ? { lastErrorAt: raw.lastErrorAt } : {}),
  }
}

function clipTelemetryText(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined
  const text = value.trim().slice(0, maxLength)
  return text || undefined
}

function parseHelperVersion(value: string | null | undefined): number[] | null {
  if (!value) return null
  const match = /^v?(\d+)\.(\d+)\.(\d+)/i.exec(value.trim())
  if (!match) return null
  return [Number(match[1]), Number(match[2]), Number(match[3])]
}

export function isHelperVersionOutdated(
  current: string | null | undefined,
  latest: string = PERSONAL_WECHAT_HELPER_LATEST_VERSION,
): boolean {
  const currentParts = parseHelperVersion(current)
  const latestParts = parseHelperVersion(latest)
  if (!latestParts) return false
  if (!currentParts) return true
  for (let i = 0; i < 3; i += 1) {
    const a = currentParts[i] ?? 0
    const b = latestParts[i] ?? 0
    if (a !== b) return a < b
  }
  return false
}

export function isHelperSeenRecently(seenAt: string | null | undefined, now: number = Date.now()): boolean {
  if (!seenAt) return false
  const ts = Date.parse(seenAt)
  if (!Number.isFinite(ts)) return false
  const delta = now - ts
  return delta >= -60_000 && delta <= HELPER_ONLINE_WINDOW_MS
}

function reportDateFromKey(key: string): string | null {
  if (!key.startsWith(REPORT_KEY_PREFIX)) return null
  return normalizeDateLabel(key.slice(REPORT_KEY_PREFIX.length))
}

async function buildStatusFromRows(
  userId: string,
  rows: Array<{ key: string; value: string | null }>,
): Promise<PersonalWechatSecretaryStatus> {
  const binding = readBinding(rows)
  const reportDates = rows
    .map((row) => reportDateFromKey(row.key))
    .filter((date): date is string => Boolean(date))
    .sort()
    .reverse()
  const prefs = await readMasterReportingPrefs(userId)
  return {
    bound: Boolean(binding),
    tokenPreview: binding?.tokenPreview ?? null,
    ownerName: binding?.ownerName ?? null,
    createdAt: binding?.createdAt ?? null,
    lastUploadAt: binding?.lastUploadAt ?? null,
    lastUploadDate: binding?.lastUploadDate ?? null,
    reportDates,
    reportCount: reportDates.length,
    pushTime: prefs.personalWechatTime,
    helperSeenAt: binding?.helperSeenAt ?? null,
    helperOnline: Boolean(binding && isHelperSeenRecently(binding.helperSeenAt)),
    helperVersion: binding?.helperVersion ?? null,
    helperLatestVersion: PERSONAL_WECHAT_HELPER_LATEST_VERSION,
    helperOutdated: Boolean(binding && isHelperVersionOutdated(binding.helperVersion)),
    helperHost: binding?.helperHost ?? null,
    helperLastKeepaliveAt: binding?.lastKeepaliveAt ?? null,
    helperLastKeepaliveOk: binding?.lastKeepaliveOk ?? null,
    helperLastKeepaliveError: binding?.lastKeepaliveError ?? null,
    helperLastError: binding?.lastError ?? null,
    helperLastErrorAt: binding?.lastErrorAt ?? null,
  }
}

export async function getPersonalWechatStatus(userId: string): Promise<PersonalWechatSecretaryStatus> {
  const { list } = await findUserPreferences(userId, PERSONAL_WECHAT_GROUP)
  return buildStatusFromRows(userId, list)
}

/** 生成/轮换绑定码；旧绑定码立即失效，已上传摘要保留。 */
export async function createPersonalWechatBinding(
  userId: string,
  ownerName?: string | null,
): Promise<PersonalWechatBindingResponse> {
  const { token, tokenHash, tokenPreview } = buildPersonalWechatToken(userId)
  const record: PersonalWechatBindingRecord = {
    tokenHash,
    tokenPreview,
    createdAt: new Date().toISOString(),
    ...(normalizeOwnerName(ownerName) ? { ownerName: normalizeOwnerName(ownerName) } : {}),
  }
  await upsertUserPreference(
    userId,
    PERSONAL_WECHAT_GROUP,
    BINDING_KEY,
    JSON.stringify(record),
  )
  const { list } = await findUserPreferences(userId, PERSONAL_WECHAT_GROUP)
  const status = await buildStatusFromRows(userId, list)
  return { ...status, token }
}

/** 撤销绑定并清理已上传摘要（隐私优先：解绑即删除该组全部数据）。 */
export async function revokePersonalWechatBinding(userId: string): Promise<PersonalWechatSecretaryStatus> {
  const { list } = await findUserPreferences(userId, PERSONAL_WECHAT_GROUP)
  for (const row of list) {
    await deleteUserPreference(userId, PERSONAL_WECHAT_GROUP, row.key)
  }
  return buildStatusFromRows(userId, [])
}

export async function authenticatePersonalWechatToken(token: unknown): Promise<string> {
  const parsed = parsePersonalWechatToken(token)
  if (!parsed) {
    throw new AppError('绑定码格式不正确', 401, 'PERSONAL_WECHAT_BAD_TOKEN')
  }
  const { list } = await findUserPreferences(parsed.userId, PERSONAL_WECHAT_GROUP)
  const binding = readBinding(list)
  if (!binding || !tokenMatchesHash(parsed.token, binding.tokenHash)) {
    throw new AppError('绑定码无效或已被撤销，请到平台重新生成', 401, 'PERSONAL_WECHAT_BAD_TOKEN')
  }
  return parsed.userId
}

/** 小助手验证绑定码是否有效（不要求微信已登录，只查平台绑定）。 */
export async function getPersonalWechatHelperInfo(token: unknown): Promise<{
  ok: true
  pushTime: string
  ownerName: string | null
  lastUploadDate: string | null
  keepaliveNeeded: boolean
  keepaliveReason: 'push-unavailable' | 'context-token-stale' | null
  keepaliveChatTitle: string
  latestVersion: string
  helperOutdated: boolean
}> {
  const userId = await authenticatePersonalWechatToken(token)
  const status = await getPersonalWechatStatus(userId)
  const keepalive = await resolveWechatKeepaliveForUser(userId)
  return {
    ok: true,
    pushTime: status.pushTime,
    ownerName: status.ownerName,
    lastUploadDate: status.lastUploadDate,
    ...keepalive,
    latestVersion: PERSONAL_WECHAT_HELPER_LATEST_VERSION,
    helperOutdated: Boolean(status.helperOutdated),
  }
}

export const personalHelperTelemetrySchema = z.object({
  helperVersion: z.string().trim().max(32).optional(),
  host: z.string().trim().max(80).optional(),
  lastUploadAt: z.string().trim().max(64).nullable().optional(),
  lastUploadDate: z.string().trim().max(16).nullable().optional(),
  lastKeepaliveAt: z.string().trim().max(64).nullable().optional(),
  lastKeepaliveOk: z.boolean().nullable().optional(),
  lastKeepaliveError: z.string().trim().max(300).nullable().optional(),
  lastError: z.string().trim().max(300).nullable().optional(),
  lastErrorAt: z.string().trim().max(64).nullable().optional(),
})

export type PersonalHelperTelemetryInput = z.infer<typeof personalHelperTelemetrySchema>

/** 小助手心跳上报：只在最近 3 分钟内有上报才在连接器页显示“在线”，同时记录版本、续约结果和最近报错。 */
export async function recordPersonalWechatHelperTelemetry(
  token: unknown,
  body: unknown,
): Promise<Awaited<ReturnType<typeof getPersonalWechatHelperInfo>>> {
  const userId = await authenticatePersonalWechatToken(token)
  const input = parseOrThrow(personalHelperTelemetrySchema, body ?? {})
  const { list } = await findUserPreferences(userId, PERSONAL_WECHAT_GROUP)
  const binding = readBinding(list)
  if (!binding) {
    throw new AppError('绑定不存在，请重新生成绑定码', 401, 'PERSONAL_WECHAT_BAD_TOKEN')
  }
  const nowIso = new Date().toISOString()
  const next: PersonalWechatBindingRecord = {
    ...binding,
    helperSeenAt: nowIso,
    helperVersion: clipTelemetryText(input.helperVersion, 32) ?? binding.helperVersion,
    helperHost: clipTelemetryText(input.host, 80) ?? binding.helperHost,
  }
  const uploadAt = clipTelemetryText(input.lastUploadAt, 64)
  if (uploadAt) next.lastUploadAt = uploadAt
  const uploadDate = clipTelemetryText(input.lastUploadDate, 16)
  if (uploadDate) next.lastUploadDate = uploadDate
  const keepaliveAt = clipTelemetryText(input.lastKeepaliveAt, 64)
  if (keepaliveAt) next.lastKeepaliveAt = keepaliveAt
  if (typeof input.lastKeepaliveOk === 'boolean') next.lastKeepaliveOk = input.lastKeepaliveOk
  if (input.lastKeepaliveError !== undefined) {
    const err = clipTelemetryText(input.lastKeepaliveError, 300)
    if (err) next.lastKeepaliveError = err
    else delete next.lastKeepaliveError
  }
  const lastError = clipTelemetryText(input.lastError, 300)
  if (lastError) {
    next.lastError = lastError
    next.lastErrorAt = clipTelemetryText(input.lastErrorAt, 64) ?? nowIso
  } else if (input.lastError === null || input.lastError === '') {
    delete next.lastError
    delete next.lastErrorAt
  }
  await upsertUserPreference(userId, PERSONAL_WECHAT_GROUP, BINDING_KEY, JSON.stringify(next))
  return getPersonalWechatHelperInfo(token)
}

export async function storePersonalWechatReport(
  token: unknown,
  body: unknown,
  headerOwnerName?: string | null,
): Promise<PersonalWechatReportUploadResult> {
  const userId = await authenticatePersonalWechatToken(token)
  const input = parseOrThrow(personalWechatReportSchema, body)
  const dateLabel = normalizeDateLabel(input.date)
  if (!dateLabel) {
    throw new AppError('日期格式应为 YYYY-MM-DD', 400, 'PERSONAL_WECHAT_BAD_DATE')
  }
  assertReportDateAllowed(dateLabel)
  const { list } = await findUserPreferences(userId, PERSONAL_WECHAT_GROUP)
  const binding = readBinding(list)
  if (!binding) {
    throw new AppError('绑定不存在，请重新生成绑定码', 401, 'PERSONAL_WECHAT_BAD_TOKEN')
  }
  const ownerName = normalizeOwnerName(headerOwnerName) ?? binding.ownerName
  const data = sanitizePersonalWechatReportPayload(input, ownerName)
  const record: PersonalWechatStoredReport = {
    date: dateLabel,
    storedAt: new Date().toISOString(),
    ...(ownerName ? { ownerName } : {}),
    data,
  }
  const serialized = JSON.stringify(record)
  if (Buffer.byteLength(serialized, 'utf8') > MAX_REPORT_JSON_BYTES) {
    throw new AppError('摘要数据过大，已拒绝保存', 413, 'PERSONAL_WECHAT_REPORT_TOO_LARGE')
  }
  await upsertUserPreference(
    userId,
    PERSONAL_WECHAT_GROUP,
    `${REPORT_KEY_PREFIX}${dateLabel}`,
    serialized,
  )
  // 上传成功说明小助手本机导出与网络都已恢复，顺手清掉历史报错，连接器页不再挂着旧失败提示。
  const bindingWithoutError: PersonalWechatBindingRecord = { ...binding }
  delete bindingWithoutError.lastError
  delete bindingWithoutError.lastErrorAt
  const updatedBinding: PersonalWechatBindingRecord = {
    ...bindingWithoutError,
    lastUploadAt: record.storedAt,
    lastUploadDate: dateLabel,
    helperSeenAt: record.storedAt,
  }
  await upsertUserPreference(
    userId,
    PERSONAL_WECHAT_GROUP,
    BINDING_KEY,
    JSON.stringify(updatedBinding),
  )
  // 只保留最近 14 天摘要，避免偏好表无限增长（含刚写入的当天，旧列表里没有它）。
  const reportKeys = [
    ...list
      .map((row) => ({ key: row.key, date: reportDateFromKey(row.key) }))
      .filter((item): item is { key: string; date: string } => Boolean(item.date)),
    { key: `${REPORT_KEY_PREFIX}${dateLabel}`, date: dateLabel },
  ]
    .filter((item, index, all) => all.findIndex((other) => other.key === item.key) === index)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
  for (const stale of reportKeys.slice(REPORT_RETENTION_COUNT)) {
    await deleteUserPreference(userId, PERSONAL_WECHAT_GROUP, stale.key)
  }
  const prefs = await readMasterReportingPrefs(userId)
  logger.info('[personal-wechat] 收到用户上传摘要', {
    userId,
    date: dateLabel,
    bytes: serialized.length,
  })
  return {
    ok: true,
    date: dateLabel,
    storedAt: record.storedAt,
    nextPushHint: `平台会在每天 ${prefs.personalWechatTime}（东八区）按总管汇报设置推送；若电脑离线或未上传当天摘要，当天不会伪造空报告。`,
  }
}

/**
 * iLink 主动推送上下文最多 8 小时就过期，且一轮互动最多约 10 条主动消息。
 * 本机小助手每 6 小时主动发一条固定心跳，把上下文令牌与额度一起刷新，避免必须人工在微信里发消息。
 */
export const WECHAT_KEEPALIVE_DEFAULT_TITLE = '微信ClawBot'
export const WECHAT_KEEPALIVE_MAX_AGE_MS = 6 * 60 * 60 * 1000

function asMetaRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

/** 纯判断：这个 iLink 账号的总管会话是否该让小助手自动续约（便于单测）。 */
export function evaluateWechatKeepalive(
  metadata: unknown,
  now = Date.now(),
): { needed: boolean; reason: 'push-unavailable' | 'context-token-stale' | null; chatId: string | null } {
  const root = asMetaRecord(metadata)
  const master = asMetaRecord(root.master)
  if (master.enabled !== true) return { needed: false, reason: null, chatId: null }
  const chatId = typeof master.notifyChatId === 'string' && master.notifyChatId ? master.notifyChatId : null
  if (!chatId) return { needed: false, reason: null, chatId: null }
  const pushHealth = asMetaRecord(root.pushHealth)
  if (pushHealth.ready === false) {
    return { needed: true, reason: 'push-unavailable', chatId }
  }
  const contacts = asMetaRecord(root.contacts)
  const entry = asMetaRecord(contacts[chatId])
  const updatedAt = typeof entry.updatedAt === 'number' && Number.isFinite(entry.updatedAt) ? entry.updatedAt : 0
  if (!updatedAt || now - updatedAt >= WECHAT_KEEPALIVE_MAX_AGE_MS) {
    return { needed: true, reason: 'context-token-stale', chatId }
  }
  return { needed: false, reason: null, chatId }
}

async function resolveWechatKeepaliveForUser(userId: string): Promise<{
  keepaliveNeeded: boolean
  keepaliveReason: 'push-unavailable' | 'context-token-stale' | null
  keepaliveChatTitle: string
}> {
  try {
    const rows = await dbRead
      .select({ backend: wechatHubAccounts.backend, status: wechatHubAccounts.status, metadata: wechatHubAccounts.metadata })
      .from(wechatHubAccounts)
      .where(and(eq(wechatHubAccounts.userId, userId), eq(wechatHubAccounts.backend, 'ilink')))
    const now = Date.now()
    for (const row of rows) {
      if (row.status !== 'online') continue
      const verdict = evaluateWechatKeepalive(row.metadata, now)
      if (verdict.needed) {
        return {
          keepaliveNeeded: true,
          keepaliveReason: verdict.reason,
          keepaliveChatTitle: WECHAT_KEEPALIVE_DEFAULT_TITLE,
        }
      }
    }
  } catch (e) {
    logger.warn('[personal-wechat] 计算主动推送续约状态失败', {
      userId,
      error: e instanceof Error ? e.message : String(e),
    })
  }
  return { keepaliveNeeded: false, keepaliveReason: null, keepaliveChatTitle: WECHAT_KEEPALIVE_DEFAULT_TITLE }
}

export const HELPER_FILES = {
  'install.ps1': 'deploy/wechat-personal-helper/install.ps1',
  'personal_wechat_helper.py': 'deploy/wechat-personal-helper/personal_wechat_helper.py',
  'fetch_personal.py': 'deploy/wechat-db-sidecar/fetch_personal.py',
  'wechat-ocr.ps1': 'deploy/wechat-bridge/tools/wechat-ocr.ps1',
} as const

export type HelperFileName = keyof typeof HELPER_FILES

function findRepoRoot(): string | null {
  const starts = [process.cwd(), dirname(fileURLToPath(import.meta.url))]
  for (const start of starts) {
    let current = resolve(start)
    for (let i = 0; i < 10; i += 1) {
      if (existsSync(join(current, 'deploy/wechat-personal-helper/install.ps1'))) {
        return current
      }
      const parent = dirname(current)
      if (parent === current) break
      current = parent
    }
  }
  return null
}

export function readHelperFile(name: string): string | null {
  if (!Object.prototype.hasOwnProperty.call(HELPER_FILES, name)) return null
  const root = findRepoRoot()
  if (!root) return null
  const filePath = join(root, HELPER_FILES[name as HelperFileName])
  if (!existsSync(filePath)) return null
  return readFileSync(filePath, 'utf8')
}

export function sanitizeHelperApiBase(raw: unknown): string {
  const fallback = 'https://www.aizhs.top'
  if (typeof raw !== 'string') return fallback
  const value = raw.trim().replace(/\/+$/, '')
  if (value.length > 200 || !/^https?:\/\/[A-Za-z0-9.\-:[\]]+(?:\/[A-Za-z0-9._~\-/]*)?$/.test(value)) {
    return fallback
  }
  return value
}

export function renderHelperInstallScript(apiBase: string): string | null {
  const template = readHelperFile('install.ps1')
  if (!template) return null
  const rendered = template.split('__IHUI_API_BASE__').join(sanitizeHelperApiBase(apiBase))
  // Windows PowerShell 5.1 默认按系统 ANSI 解析无 BOM 的 .ps1，中文注释/字符串会乱码并报语法错；下发脚本必须带 UTF-8 BOM。
  return `\uFEFF${rendered}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
