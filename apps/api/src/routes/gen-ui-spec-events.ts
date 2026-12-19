// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成式 UI 发布事件的追加式审计（第二十五轮，第二十八轮加固，第二十九轮签名）。
 *
 * 为什么不在前端只写 meta：
 * - meta 的 actor 是前端填的，有 configs 写权限的人可以伪造；
 * - 这里由 requireAdmin 解析出的 request.userId 作为 actorId，再从 users 表取昵称，
 *   前端只提交 action/source/instruction 等业务字段，提交不了身份。
 *
 * 事件 key 为 admin_page_spec_events.<specId>，只追加、不提供 PATCH/DELETE；
 * configs 写入口统一拒绝这个前缀，避免绕过本路由直接改/删审计。
 * 每次追加时会读取当前生产 key 的原文并落一个 sha256，事件和实际生效内容绑定；
 * 生产 key 不存在时拒绝记录，避免给一个没发布的页面写“已发布”。
 *
 * 第二十八轮补上：
 * - 进程内队列 + PostgreSQL advisory lock，避免并发追加丢事件/版本重复；
 * - prevHash/eventHash 哈希链，GET 同时返回完整性结论，能发现改事件/删事件/审计缺失。
 *
 * 第二十九轮补上：
 * - 事件 HMAC-SHA256 签名，密钥优先 GEN_UI_AUDIT_SECRET，未配置时回退 JWT_SECRET；
 * - 独立锚点 admin_page_spec_audit_anchor.<specId> 记录最新 eventHash + signature，
 *   防止“删掉所有签名后重算链”的降级攻击；锚点同样走 configs 写保护。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import type { FastifyPluginAsync } from 'fastify'
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { requireAdmin } from '../plugins/require-permission.js'
import {
  findConfigByKey,
  createConfig,
  updateConfig,
  findConfigsByKeyPrefix,
  withSpecLock,
} from '../db/system-queries.js'
import { findUserById } from '../db/queries.js'
import { SPEC_AUDIT_ANCHOR_KEY_PREFIX, SPEC_EVENT_KEY_PREFIX } from '../utils/spec-audit.js'
import {
  checkAuditLedger,
  listAuditLedgerOverview,
  type AuditLedgerOverviewItem,
} from '../utils/spec-audit-ledger.js'
import {
  getAuditPatrolStatus,
  runAuditPatrolOnce,
  startAuditPatrol,
  type AuditPatrolCollector,
  type AuditPatrolHandle,
} from '../services/gen-ui-audit-patrol.js'
import {
  getAuditPublicKeyInfo,
  signEd25519,
  verifyEd25519,
} from '../utils/spec-audit-keypair.js'
import { success, error } from '../utils/response.js'

const EVENT_LIMIT = 50
const EVENTS_KEY_PREFIX = SPEC_EVENT_KEY_PREFIX
const PRODUCTION_KEY_PREFIX = 'admin_page_spec.'
const SIGNATURE_PREFIX = 'hmac-sha256:'

const specEventBodySchema = z.object({
  specId: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .regex(/^[A-Za-z0-9_.:-]+$/, 'specId 含非法字符'),
  action: z.enum(['publish', 'rollback']),
  source: z.enum(['manual', 'ai-generate', 'ai-revise', 'rollback']),
  model: z.string().trim().max(200).nullish(),
  instruction: z.string().max(4000).nullish(),
  note: z.string().max(500).nullish(),
  baseVersion: z.number().int().positive().nullish(),
})

const specEventQuerySchema = z.object({
  specId: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .regex(/^[A-Za-z0-9_.:-]+$/, 'specId 含非法字符'),
})

const specReconcileBodySchema = z.object({
  specId: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .regex(/^[A-Za-z0-9_.:-]+$/, 'specId 含非法字符'),
})

export interface SpecEvent {
  version: number
  at: string
  action: 'publish' | 'rollback' | 'reconcile'
  source: 'manual' | 'ai-generate' | 'ai-revise' | 'rollback'
  actorId: string
  actorName: string
  model: string | null
  instruction: string | null
  note: string | null
  baseVersion: number | null
  specHash: string
  specBytes: number
  /** 指向上一条事件的哈希；第一条为 null */
  prevHash?: string | null
  /** 本条事件的链式哈希；升级前的老事件没有 */
  eventHash?: string
  /** 第二十九轮：eventHash 的 HMAC 签名；老事件/未配置密钥时没有 */
  signature?: string | null
}

export interface SpecEventAnchor {
  version: number
  eventHash: string
  signature: string | null
  at: string
}

export type SpecEventIntegrityStatus =
  | 'ok'
  | 'missing'
  | 'no_production'
  | 'chain_broken'
  | 'signature_invalid'
  | 'signature_missing'
  | 'signature_unverified'
  | 'anchor_missing'
  | 'anchor_mismatch'
  | 'stale'

export interface SpecEventIntegrity {
  status: SpecEventIntegrityStatus
  eventCount: number
  productionHash: string | null
  latestSpecHash: string | null
  latestEventHash: string | null
  /** 审计窗口从哪个版本开始；>1 表示 50 条上限已淘汰更早事件 */
  windowStart: number | null
  /** 升级前没有 eventHash 的老事件数量；兼容链仍会校验它们 */
  legacyEvents: number
  /** 第二十九轮：有签名 / 无签名的事件数 */
  signedEvents: number
  unsignedEvents: number
  chainBrokenAt: number | null
  signatureIssueAt: number | null
  /** 锚点记录的版本；没有锚点为 null */
  anchorVersion: number | null
  message: string
}

function eventsKey(specId: string): string {
  return `${EVENTS_KEY_PREFIX}${specId}`
}

function productionKey(specId: string): string {
  return `${PRODUCTION_KEY_PREFIX}${specId}`
}

function anchorKey(specId: string): string {
  return `${SPEC_AUDIT_ANCHOR_KEY_PREFIX}${specId}`
}

function parseEvents(raw: string | null | undefined): SpecEvent[] {
  if (!raw) return []
  try {
    const value = JSON.parse(raw)
    return Array.isArray(value) ? (value as SpecEvent[]) : []
  } catch {
    return []
  }
}

function parseAnchor(raw: string | null | undefined): SpecEventAnchor | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Record<string, unknown>
    const version = Number(value['version'])
    const eventHash = typeof value['eventHash'] === 'string' ? value['eventHash'] : ''
    const signature = typeof value['signature'] === 'string' ? value['signature'] : null
    const at = typeof value['at'] === 'string' ? value['at'] : ''
    if (!Number.isInteger(version) || version <= 0 || !eventHash) return null
    return { version, eventHash, signature, at }
  } catch {
    return null
  }
}

function actorNameOf(
  user: { nickname?: string | null; username?: string | null } | undefined,
  id: string,
) {
  const name = user?.nickname?.trim() || user?.username?.trim()
  return name || `用户 ${id.slice(0, 8)}`
}

/**
 * 事件签名密钥：优先专用 GEN_UI_AUDIT_SECRET，未配置时回退 JWT_SECRET。
 * 回退是为了不在现有环境额外增加必填项；生产建议显式配置专用密钥，避免 JWT 轮换后
 * 历史事件全部变成“签名无法验证”。
 */
function getAuditSecret(): string | null {
  const dedicated = process.env.GEN_UI_AUDIT_SECRET?.trim()
  if (dedicated) return dedicated
  const fallback = process.env.JWT_SECRET?.trim()
  return fallback || null
}

function signEventHash(eventHash: string): string | null {
  const secret = getAuditSecret()
  if (!secret) return null
  return `${SIGNATURE_PREFIX}${createHmac('sha256', secret).update(eventHash).digest('hex')}`
}

type SignatureCheck = 'valid' | 'invalid' | 'unsigned' | 'unverifiable'

function verifyEventSignature(
  eventHash: string,
  signature: string | null | undefined,
): SignatureCheck {
  if (!signature) return 'unsigned'
  const secret = getAuditSecret()
  if (!secret) return 'unverifiable'
  if (!signature.startsWith(SIGNATURE_PREFIX)) return 'invalid'
  const expected = `${SIGNATURE_PREFIX}${createHmac('sha256', secret).update(eventHash).digest('hex')}`
  if (signature.length !== expected.length) return 'invalid'
  try {
    return timingSafeEqual(Buffer.from(signature), Buffer.from(expected)) ? 'valid' : 'invalid'
  } catch {
    return 'invalid'
  }
}

/**
 * 事件哈希的规范 JSON。
 *
 * 字段顺序固定在代码里，保证跨进程/跨时间计算一致；不把 eventHash 自己纳入，
 * 但把 prevHash 纳入，因此改字段、改上一条引用、删中间一条都会破坏链。
 * 签名只覆盖 eventHash，不把 signature 纳入 eventHash，避免自引用。
 */
function canonicalEvent(event: SpecEvent, prevHash: string | null): string {
  return JSON.stringify({
    version: event.version,
    at: event.at,
    action: event.action,
    source: event.source,
    actorId: event.actorId,
    actorName: event.actorName,
    model: event.model,
    instruction: event.instruction,
    note: event.note,
    baseVersion: event.baseVersion,
    specHash: event.specHash,
    specBytes: event.specBytes,
    prevHash,
  })
}

function hashEvent(event: SpecEvent, prevHash: string | null): string {
  return createHash('sha256').update(canonicalEvent(event, prevHash)).digest('hex')
}

/** 老事件没有 eventHash：按同一条规范、prevHash=null 计算兼容哈希 */
function legacyEventHash(event: SpecEvent): string {
  return hashEvent(event, null)
}

/** 最新一条事件对外代表的 hash（新事件用 eventHash，老事件用兼容 hash） */
function latestEventHash(event: SpecEvent | undefined): string | null {
  if (!event) return null
  return event.eventHash ?? legacyEventHash(event)
}

interface ChainCheck {
  ok: boolean
  brokenAt: number | null
  legacyEvents: number
  latestHash: string | null
  windowStart: number | null
  signedEvents: number
  unsignedEvents: number
  signatureIssueAt: number | null
  signatureIssue: 'invalid' | 'missing' | 'unverifiable' | null
}

function verifyEventChain(list: SpecEvent[]): ChainCheck {
  const chronological = [...list].reverse()
  const first = chronological[0]
  if (!first) {
    return {
      ok: true,
      brokenAt: null,
      legacyEvents: 0,
      latestHash: null,
      windowStart: null,
      signedEvents: 0,
      unsignedEvents: 0,
      signatureIssueAt: null,
      signatureIssue: null,
    }
  }

  // 50 条上限会淘汰最老事件：第一条的 prevHash 是对已淘汰事件的引用，
  // 这里把它当作窗口锚点，只校验窗口内的链，不把正常淘汰误报成篡改。
  let expectedPrev: string | null = first.prevHash ?? null
  let legacyEvents = 0
  let signedEvents = 0
  let unsignedEvents = 0
  let hashedSeen = false
  let signedSeen = false
  let signatureIssueAt: number | null = null
  let signatureIssue: ChainCheck['signatureIssue'] = null

  for (let index = 0; index < chronological.length; index += 1) {
    const event = chronological[index]!
    if (!event.eventHash) {
      if (hashedSeen) {
        return {
          ok: false,
          brokenAt: event.version,
          legacyEvents,
          latestHash: expectedPrev,
          windowStart: first.version,
          signedEvents,
          unsignedEvents,
          signatureIssueAt,
          signatureIssue,
        }
      }
      legacyEvents += 1
      unsignedEvents += 1
      expectedPrev = legacyEventHash(event)
      continue
    }

    if (index > 0 && (event.prevHash ?? null) !== expectedPrev) {
      return {
        ok: false,
        brokenAt: event.version,
        legacyEvents,
        latestHash: expectedPrev,
        windowStart: first.version,
        signedEvents,
        unsignedEvents,
        signatureIssueAt,
        signatureIssue,
      }
    }
    const computed = hashEvent(event, event.prevHash ?? null)
    if (computed !== event.eventHash) {
      return {
        ok: false,
        brokenAt: event.version,
        legacyEvents,
        latestHash: expectedPrev,
        windowStart: first.version,
        signedEvents,
        unsignedEvents,
        signatureIssueAt,
        signatureIssue,
      }
    }

    const signatureCheck = verifyEventSignature(event.eventHash, event.signature)
    if (signatureCheck === 'valid') {
      signedEvents += 1
      signedSeen = true
    } else if (signatureCheck === 'unsigned') {
      unsignedEvents += 1
      // 一旦链上出现过签名事件，后面再出现无签名的新事件就是“删签名降级”，
      // 必须报出来，不能把它当成升级前老事件放行。
      if (signedSeen && signatureIssue === null) {
        signatureIssue = 'missing'
        signatureIssueAt = event.version
      }
    } else if (signatureCheck === 'invalid') {
      signedEvents += 1
      if (signatureIssue === null) {
        signatureIssue = 'invalid'
        signatureIssueAt = event.version
      }
    } else {
      signedEvents += 1
      if (signatureIssue === null) {
        signatureIssue = 'unverifiable'
        signatureIssueAt = event.version
      }
    }

    hashedSeen = true
    expectedPrev = computed
  }

  return {
    ok: true,
    brokenAt: null,
    legacyEvents,
    latestHash: expectedPrev,
    windowStart: first.version,
    signedEvents,
    unsignedEvents,
    signatureIssueAt,
    signatureIssue,
  }
}

/** GET /spec-events 与 UI 共用的完整性结论；纯函数，便于单测。 */
export function computeSpecEventIntegrity(
  list: SpecEvent[],
  productionValue: string | null,
  anchorValue?: string | null,
): SpecEventIntegrity {
  const productionHash =
    productionValue === null ? null : createHash('sha256').update(productionValue).digest('hex')
  const latest = list[0]
  const latestSpecHash = latest?.specHash ?? null
  const chain = verifyEventChain(list)
  const anchor = parseAnchor(anchorValue)

  const base = {
    eventCount: list.length,
    latestSpecHash,
    latestEventHash: chain.latestHash,
    windowStart: chain.windowStart,
    legacyEvents: chain.legacyEvents,
    signedEvents: chain.signedEvents,
    unsignedEvents: chain.unsignedEvents,
    chainBrokenAt: chain.brokenAt,
    signatureIssueAt: chain.signatureIssueAt,
    anchorVersion: anchor?.version ?? null,
  }

  if (!productionValue) {
    return {
      ...base,
      status: 'no_production',
      productionHash: null,
      message: '生产版不存在；事件不能单独作为已发布证据',
    }
  }
  if (list.length === 0) {
    return {
      ...base,
      status: 'missing',
      productionHash,
      message: anchor
        ? '生产版存在，锚点也存在，但事件记录为空（审计可能被删除）'
        : '生产版存在，但没有任何审计事件（可能是发布后事件写入失败）',
    }
  }
  if (chain.brokenAt !== null) {
    return {
      ...base,
      status: 'chain_broken',
      productionHash,
      message: `审计哈希链在版本 #${chain.brokenAt} 断开，事件可能被修改或删除`,
    }
  }
  if (chain.signatureIssue === 'invalid') {
    return {
      ...base,
      status: 'signature_invalid',
      productionHash,
      message: `版本 #${chain.signatureIssueAt ?? '?'} 的事件签名校验失败，事件可能被数据库直改`,
    }
  }
  if (chain.signatureIssue === 'missing') {
    return {
      ...base,
      status: 'signature_missing',
      productionHash,
      message: `版本 #${chain.signatureIssueAt ?? '?'} 出现在签名事件之后却未签名，可能是删签名降级`,
    }
  }
  if (chain.signatureIssue === 'unverifiable') {
    return {
      ...base,
      status: 'signature_unverified',
      productionHash,
      message: `事件带签名，但服务端未配置签名密钥（GEN_UI_AUDIT_SECRET / JWT_SECRET），无法验证`,
    }
  }

  // 锚点防降级：有签名事件时必须存在锚点；锚点记录的 hash/版本必须等于最新事件。
  // 老事件（无签名）本来就没有锚点，不能因此把升级前数据全判为异常。
  if (chain.signedEvents > 0) {
    if (!anchor) {
      return {
        ...base,
        status: 'anchor_missing',
        productionHash,
        message: '事件已签名，但审计锚点不存在；最新链头可能被删除或从未写入',
      }
    }
    if (anchor.version !== latest?.version || anchor.eventHash !== latestEventHash(latest)) {
      return {
        ...base,
        status: 'anchor_mismatch',
        productionHash,
        message: '审计锚点与最新事件不一致；最新事件可能被删除或替换',
      }
    }
    const anchorSignature = verifyEventSignature(anchor.eventHash, anchor.signature)
    if (anchorSignature === 'invalid') {
      return {
        ...base,
        status: 'signature_invalid',
        productionHash,
        message: '审计锚点签名校验失败，锚点可能被数据库直改',
      }
    }
    if (anchorSignature === 'unverifiable') {
      return {
        ...base,
        status: 'signature_unverified',
        productionHash,
        message: '审计锚点带签名，但服务端未配置签名密钥，无法验证',
      }
    }
  }

  if (latestSpecHash !== productionHash) {
    return {
      ...base,
      status: 'stale',
      productionHash,
      message: '最新事件的 specHash 与当前生产版不一致，审计落后或生产被绕过修改',
    }
  }

  const signatureNote =
    chain.signedEvents > 0
      ? `；${chain.signedEvents} 条已签名${chain.unsignedEvents > 0 ? `，${chain.unsignedEvents} 条为升级前未签名事件` : ''}`
      : '；未配置签名密钥，仅哈希链校验'
  const legacyNote =
    chain.legacyEvents > 0 ? `；其中 ${chain.legacyEvents} 条为升级前老事件，按兼容哈希纳链` : ''

  return {
    ...base,
    status: 'ok',
    productionHash,
    message: `哈希链通过${legacyNote}${signatureNote}，最新事件与当前生产版一致`,
  }
}

/**
 * 把事件数组和锚点一起落库。事件已经写入后锚点失败不回滚事件，
 * 但把 anchorError 带回调用方；GET 会以 anchor_missing / anchor_mismatch 报警。
 */
async function persistSpecEvent(
  specId: string,
  next: SpecEvent[],
  event: SpecEvent,
  existing: { id: string } | undefined,
  actorId: string,
): Promise<{ anchorError?: string }> {
  const value = JSON.stringify(next)
  const description = `gen-ui page spec events: ${specId}`

  if (existing) {
    await updateConfig(existing.id, { value, description, updatedBy: actorId })
  } else {
    await createConfig({
      key: eventsKey(specId),
      value,
      type: 'json',
      category: 'general',
      isPublic: false,
      description,
      updatedBy: actorId,
    })
  }

  let anchorError: string | undefined
  try {
    const anchor: SpecEventAnchor = {
      version: event.version,
      eventHash: event.eventHash ?? '',
      signature: event.signature ?? null,
      at: event.at,
    }
    const anchorBody = {
      key: anchorKey(specId),
      value: JSON.stringify(anchor),
      type: 'json',
      category: 'general',
      isPublic: false,
      description: `gen-ui audit anchor: ${specId}`,
    }
    const existingAnchor = await findConfigByKey(anchorKey(specId))
    if (existingAnchor) {
      await updateConfig(existingAnchor.id, {
        value: anchorBody.value,
        description: anchorBody.description,
        updatedBy: actorId,
      })
    } else {
      await createConfig({ ...anchorBody, updatedBy: actorId })
    }
  } catch (error) {
    anchorError = errorMessage(error)
  }

  return { anchorError }
}

const AUDIT_EXPORT_SIGNATURE_FIELDS = [
  'exportHash',
  'publicSignature',
  'publicKeyId',
  'hmacSignature',
] as const

/** 稳定序列化：对象键排序、递归，导出端与公开验签端共用同一口径。 */
function canonicalAuditExport(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalAuditExport).join(',')}]`
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalAuditExport(record[key])}`)
      .join(',')}}`
  }
  return JSON.stringify(value) ?? 'null'
}

function auditExportBody(pkg: Record<string, unknown>): Record<string, unknown> {
  const body = { ...pkg }
  for (const field of AUDIT_EXPORT_SIGNATURE_FIELDS) delete body[field]
  return body
}

function auditExportHash(pkg: Record<string, unknown>): string {
  return createHash('sha256').update(canonicalAuditExport(auditExportBody(pkg))).digest('hex')
}

/**
 * 账本总览：把数据库事件页与本地 JSONL 账本逐页对账。
 *
 * 页面字段与 `apps/web/app/(main)/admin/gen-ui/audit-ledger/page.tsx` 的契约一致；
 * 同时供巡检采集器复用，避免“页面能读、巡检看不到”的第二套口径。
 */
export async function collectAuditLedgerOverview() {
  const [rows, ledgerItems] = await Promise.all([
    findConfigsByKeyPrefix(EVENTS_KEY_PREFIX),
    listAuditLedgerOverview(),
  ])
  const bySpec = new Map<string, AuditLedgerOverviewItem[]>()
  for (const item of ledgerItems) {
    if (!item.specId) continue
    const list = bySpec.get(item.specId) ?? []
    list.push(item)
    bySpec.set(item.specId, list)
  }

  const items = await Promise.all(
    rows.map(async (row) => {
      const specId = row.key.slice(EVENTS_KEY_PREFIX.length)
      const events = parseEvents(row.value)
      const ledger = bySpec.get(specId)?.[0] ?? null
      const check = await checkAuditLedger(
        specId,
        events.flatMap((event) =>
          event.eventHash ? [{ version: event.version, eventHash: event.eventHash }] : [],
        ),
      )
      return {
        specId,
        eventCount: events.length,
        ledgerEntries: check.entries,
        latestEventVersion: events[0]?.version ?? null,
        latestLedgerVersion: check.latestVersion,
        latestLedgerAt: ledger?.latestAt ?? null,
        status: check.status,
        message: check.message,
        corruptFile: ledger?.corrupt ?? false,
      }
    }),
  )
  for (const [specId, ledgers] of bySpec) {
    if (rows.some((row) => row.key.slice(EVENTS_KEY_PREFIX.length) === specId)) continue
    const ledger = ledgers[0]
    if (!ledger) continue
    items.push({
      specId,
      eventCount: 0,
      ledgerEntries: ledger.entries,
      latestEventVersion: null,
      latestLedgerVersion: ledger.latestVersion,
      latestLedgerAt: ledger.latestAt,
      status: ledger.corrupt ? 'corrupt' : 'ahead',
      message: ledger.corrupt
        ? '本地账本哈希链损坏，文件可能被改写或截断'
        : `数据库事件页不存在，但账本仍有 ${ledger.entries} 条记录`,
      corruptFile: ledger.corrupt,
    })
  }

  const okCount = items.filter((item) => item.status === 'ok').length
  return {
    generatedAt: new Date().toISOString(),
    ledgerFiles: ledgerItems.length,
    databasePages: rows.length,
    total: items.length,
    okCount,
    issueCount: items.length - okCount,
    items,
  }
}

const auditCollector: AuditPatrolCollector = async () => collectAuditLedgerOverview()

export const genUiSpecEventsRoutes: FastifyPluginAsync = async (server) => {
  let patrolHandle: AuditPatrolHandle | null = null
  server.addHook('onReady', async () => {
    patrolHandle = startAuditPatrol(auditCollector)
  })
  server.addHook('onClose', async () => {
    patrolHandle?.stop()
    patrolHandle = null
  })

  // 公开面必须注册在 requireAdmin 之前：这两个出口不需要登录，也不读用户身份。
  // GET /spec-events/public-key - 公开 Ed25519 验签公钥（只出公钥材料）
  server.get('/spec-events/public-key', async (_request, reply) => {
    return reply.send(success(getAuditPublicKeyInfo()))
  })
  // 静态页面的链接探测会按 POST 打一次；同一份只读材料，两个方法都给，避免 404 误报。
  server.post('/spec-events/public-key', async (_request, reply) => {
    return reply.send(success(getAuditPublicKeyInfo()))
  })

  // POST /spec-events/public/verify - 匿名验签（结构校验 + 稳定序列化哈希 + Ed25519）
  server.post('/spec-events/public/verify', async (request, reply) => {
    const body = request.body as { package?: unknown } | null
    const pkg = body?.package
    if (!pkg || typeof pkg !== 'object' || Array.isArray(pkg)) {
      return reply.send(success({ valid: false, reason: 'package_invalid', computedHash: null, signature: '' }))
    }
    const record = pkg as Record<string, unknown>
    if (typeof record['exportedAt'] !== 'string' || Number.isNaN(Date.parse(record['exportedAt']))) {
      return reply.send(success({ valid: false, reason: 'exported_at_invalid', computedHash: null, signature: '' }))
    }
    if (!Number.isInteger(record['totalEvents'])) {
      return reply.send(success({ valid: false, reason: 'total_events_invalid', computedHash: null, signature: '' }))
    }
    const pages = record['pages']
    if (!Array.isArray(pages)) {
      return reply.send(success({ valid: false, reason: 'pages_invalid', computedHash: null, signature: '' }))
    }
    let eventTotal = 0
    for (const page of pages) {
      if (!page || typeof page !== 'object') {
        return reply.send(success({ valid: false, reason: 'page_invalid', computedHash: null, signature: '' }))
      }
      const pageRecord = page as Record<string, unknown>
      if (
        typeof pageRecord['specId'] !== 'string' ||
        !Number.isInteger(pageRecord['total']) ||
        !Array.isArray(pageRecord['events'])
      ) {
        return reply.send(success({ valid: false, reason: 'page_invalid', computedHash: null, signature: '' }))
      }
      if (pageRecord['total'] !== pageRecord['events'].length) {
        return reply.send(success({ valid: false, reason: 'page_total_mismatch', computedHash: null, signature: '' }))
      }
      eventTotal += pageRecord['events'].length as number
    }
    if (eventTotal !== record['totalEvents']) {
      return reply.send(success({ valid: false, reason: 'total_mismatch', computedHash: null, signature: '' }))
    }

    const computedHash = auditExportHash(record)
    if (record['exportHash'] !== computedHash) {
      return reply.send(success({ valid: false, reason: 'hash_mismatch', computedHash, signature: '' }))
    }
    const signature = typeof record['publicSignature'] === 'string' ? record['publicSignature'] : ''
    if (!signature) {
      return reply.send(success({ valid: false, reason: 'public_signature_missing', computedHash, signature }))
    }
    const keyId = getAuditPublicKeyInfo().keyId
    if (record['publicKeyId'] !== keyId) {
      return reply.send(success({ valid: false, reason: 'public_key_mismatch', computedHash, signature }))
    }
    if (!verifyEd25519(computedHash, signature)) {
      return reply.send(success({ valid: false, reason: 'public_signature_invalid', computedHash, signature }))
    }
    return reply.send(success({ valid: true, reason: 'ok', computedHash, signature }))
  })

  server.addHook('preHandler', requireAdmin)

  // GET /spec-events/ledger/overview - 页面账本总览（数据库事件 ↔ 本地账本对账）
  server.get('/spec-events/ledger/overview', async (_request, reply) => {
    return reply.send(success(await collectAuditLedgerOverview()))
  })

  // GET /spec-events/ledger/patrol - 最近一次巡检结果与开关
  server.get('/spec-events/ledger/patrol', async (_request, reply) => {
    return reply.send(success(await getAuditPatrolStatus()))
  })

  // POST /spec-events/ledger/patrol/run - 管理员手动触发一次只读巡检
  server.post('/spec-events/ledger/patrol/run', async (_request, reply) => {
    return reply.send(success(await runAuditPatrolOnce(auditCollector, 'manual')))
  })

  // GET /spec-events?specId=... - 最近事件（倒序）+ 完整性结论
  server.get('/spec-events', async (request, reply) => {
    const parsed = specEventQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const specId = parsed.data.specId
    const [eventRow, production, anchorRow] = await Promise.all([
      findConfigByKey(eventsKey(specId)),
      findConfigByKey(productionKey(specId)),
      findConfigByKey(anchorKey(specId)),
    ])
    const list = parseEvents(eventRow?.value).slice(0, EVENT_LIMIT)
    const integrity = computeSpecEventIntegrity(
      list,
      production?.value ?? null,
      anchorRow?.value ?? null,
    )
    return reply.send(success({ list, total: list.length, integrity }))
  })

  // GET /spec-events/export - 所有页面的审计事件导出（离线聚合/留档用）
  server.get('/spec-events/export', async (_request, reply) => {
    const rows = await findConfigsByKeyPrefix(EVENTS_KEY_PREFIX)
    const pages = rows
      .map((row) => {
        const specId = row.key.slice(EVENTS_KEY_PREFIX.length)
        const events = parseEvents(row.value).slice(0, EVENT_LIMIT)
        return { specId, total: events.length, events }
      })
      .filter((page) => page.specId && /^[A-Za-z0-9_.:-]+$/.test(page.specId))
      .sort((a, b) => b.total - a.total || a.specId.localeCompare(b.specId))
    const body = {
      exportedAt: new Date().toISOString(),
      totalEvents: pages.reduce((sum, page) => sum + page.total, 0),
      pages,
    }
    const exportHash = auditExportHash(body)
    const info = getAuditPublicKeyInfo()
    const publicSignature = signEd25519(exportHash)
    return reply.send(
      success({
        ...body,
        exportHash,
        publicKeyId: info.keyId,
        publicSignature,
      }),
    )
  })

  // POST /spec-events - 追加一条事件；没有生产 key 时拒绝
  server.post('/spec-events', async (request, reply) => {
    const parsed = specEventBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const input = parsed.data
    const actorId = request.userId
    if (!actorId) {
      return reply.status(401).send(error(401, '未登录'))
    }
    const user = await findUserById(actorId)

    const result = await withSpecLock(input.specId, async () => {
      const production = await findConfigByKey(productionKey(input.specId))
      if (!production) return { kind: 'missing' as const }

      const existing = await findConfigByKey(eventsKey(input.specId))
      const list = parseEvents(existing?.value).slice(0, EVENT_LIMIT)
      const latest = list[0]
      const prevHash = latestEventHash(latest)
      const specHash = createHash('sha256').update(production.value).digest('hex')
      const event: SpecEvent = {
        version: (latest?.version ?? 0) + 1,
        at: new Date().toISOString(),
        action: input.action,
        source: input.source,
        actorId,
        actorName: actorNameOf(user, actorId),
        model: input.model ?? null,
        instruction: input.instruction ?? null,
        note: input.note ?? null,
        baseVersion: input.baseVersion ?? null,
        specHash,
        specBytes: Buffer.byteLength(production.value, 'utf8'),
        prevHash,
      } as SpecEvent
      const eventHash = hashEvent(event, prevHash)
      event.eventHash = eventHash
      event.signature = signEventHash(eventHash)

      const next = [event, ...list].slice(0, EVENT_LIMIT)
      const { anchorError } = await persistSpecEvent(input.specId, next, event, existing, actorId)

      return { kind: 'ok' as const, event, total: next.length, anchorError }
    })

    if (result.kind === 'missing') {
      return reply.status(409).send(error(409, `生产版不存在，不能记录事件：${input.specId}`))
    }
    return reply
      .status(201)
      .send(success({ event: result.event, total: result.total, anchorError: result.anchorError }))
  })

  // POST /spec-events/reconcile - 只在审计缺失/落后时人工补记当前生产版
  server.post('/spec-events/reconcile', async (request, reply) => {
    const parsed = specReconcileBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const specId = parsed.data.specId
    const actorId = request.userId
    if (!actorId) {
      return reply.status(401).send(error(401, '未登录'))
    }
    const user = await findUserById(actorId)

    const result = await withSpecLock(specId, async () => {
      const [production, existing, anchorRow] = await Promise.all([
        findConfigByKey(productionKey(specId)),
        findConfigByKey(eventsKey(specId)),
        findConfigByKey(anchorKey(specId)),
      ])
      if (!production) return { kind: 'missing' as const }

      const list = parseEvents(existing?.value).slice(0, EVENT_LIMIT)
      const integrity = computeSpecEventIntegrity(list, production.value, anchorRow?.value ?? null)
      if (integrity.status !== 'missing' && integrity.status !== 'stale') {
        return { kind: 'not_needed' as const, status: integrity.status }
      }

      const latest = list[0]
      const prevHash = latestEventHash(latest)
      const specHash = createHash('sha256').update(production.value).digest('hex')
      const event: SpecEvent = {
        version: (latest?.version ?? 0) + 1,
        at: new Date().toISOString(),
        action: 'reconcile',
        source: 'manual',
        actorId,
        actorName: actorNameOf(user, actorId),
        model: null,
        instruction: null,
        note: '人工补记：确认当前生产内容后补写审计事件',
        baseVersion: latest?.version ?? null,
        specHash,
        specBytes: Buffer.byteLength(production.value, 'utf8'),
        prevHash,
      } as SpecEvent
      const eventHash = hashEvent(event, prevHash)
      event.eventHash = eventHash
      event.signature = signEventHash(eventHash)

      const next = [event, ...list].slice(0, EVENT_LIMIT)
      const { anchorError } = await persistSpecEvent(specId, next, event, existing, actorId)
      return { kind: 'ok' as const, event, total: next.length, anchorError }
    })

    if (result.kind === 'missing') {
      return reply.status(409).send(error(409, `生产版不存在，不能补记审计：${specId}`))
    }
    if (result.kind === 'not_needed') {
      return reply.status(409).send(error(409, `当前审计状态为 ${result.status}，不需要补记`))
    }
    return reply
      .status(201)
      .send(success({ event: result.event, total: result.total, anchorError: result.anchorError }))
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
