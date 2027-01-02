// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * /api/admin/ops-wallboard/app-release —— 数据大屏「应用发布看板」板块的后端。
 *
 * 读写约定(路径按仓库位置现推,不写死盘符):
 *   - 快照文件:<DevEnv>/state/app-release-board.json(可用 IHUI_APP_RELEASE_FILE 覆盖)
 *   - GET  读取最近一次采集快照,带 generatedAt / ageMs / stale,单文件坏只降级本块;
 *   - POST 接收本机采集器推送的脱敏快照(只存版本/状态/说明,不含任何 Cookie/密钥),
 *          做字段白名单与长度约束后原子替换。
 *
 * 数据口径:未判定写 unknown,不拿 0/正常冒充;过期由 stale 标出,由前端显式提示。
 */
import type { FastifyPluginAsync } from 'fastify'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { requireAdminWithoutTotp } from '../plugins/require-permission.js'
import { error, success } from '../utils/response.js'

const HERE = dirname(fileURLToPath(import.meta.url))

function firstExistingDir(candidates: (string | undefined)[], marker?: string): string | null {
  for (const raw of candidates) {
    const dir = raw?.trim()
    if (dir && existsSync(marker ? join(dir, marker) : dir)) return dir
  }
  return null
}

const PROD_ROOT =
  firstExistingDir(
    [process.env.IHUI_PROD_ROOT, resolve(HERE, '..', '..', '..', '..')],
    join('deploy', 'win'),
  ) ?? resolve(HERE, '..', '..', '..', '..')
const STATE_DIR =
  firstExistingDir([
    process.env.IHUI_STATE_DIR,
    process.env.IHUI_DEVENV_ROOT?.trim()
      ? join(process.env.IHUI_DEVENV_ROOT.trim(), 'state')
      : undefined,
    resolve(PROD_ROOT, '..', 'state'),
  ]) ?? resolve(PROD_ROOT, '..', 'state')
const SNAPSHOT_FILE =
  process.env.IHUI_APP_RELEASE_FILE?.trim() || join(STATE_DIR, 'app-release-board.json')

const STALE_AFTER_MS = 20 * 60 * 1000
const WALLBOARD_NETWORK = { network: { allowExternal: true } }

const CATEGORIES = new Set([
  'miniapp',
  'android',
  'harmony',
  'ios',
  'desktop',
  'service',
  'extension',
  'cli',
  'sdk',
])
const STATUSES = new Set(['online', 'reviewing', 'rejected', 'blocked', 'not_submitted', 'unknown'])
const SOURCES = new Set(['live', 'snapshot', 'manual', 'unjudged'])

export interface AppReleaseChannel {
  id: string
  category: 'miniapp' | 'android' | 'harmony' | 'ios' | 'desktop' | 'service' | 'extension' | 'cli' | 'sdk'
  name: string
  version: string | null
  status: 'online' | 'reviewing' | 'rejected' | 'blocked' | 'not_submitted' | 'unknown'
  detail: string
  checkedAt: string
  source: 'live' | 'snapshot' | 'manual' | 'unjudged'
}

export interface AppReleaseSnapshot {
  schema: 1
  generatedAt: string
  targetVersion: string
  channels: AppReleaseChannel[]
}

function cleanText(value: unknown, max: number): string {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .trim()
    .slice(0, max)
}

function isoOrFallback(value: unknown, fallback: string): string {
  const text = cleanText(value, 40)
  if (!text) return fallback
  const t = Date.parse(text)
  return Number.isFinite(t) ? new Date(t).toISOString() : fallback
}

export function sanitizeSnapshot(raw: unknown, now = new Date()): AppReleaseSnapshot {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('快照必须是 JSON 对象')
  }
  const input = raw as Record<string, unknown>
  const list = input.channels
  if (!Array.isArray(list) || list.length === 0) throw new Error('channels 必须是非空数组')
  if (list.length > 80) throw new Error('channels 数量超过 80 个上限')

  const nowIso = now.toISOString()
  const seen = new Set<string>()
  const channels: AppReleaseChannel[] = []
  for (const item of list) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const c = item as Record<string, unknown>
    const id = cleanText(c.id, 40).toLowerCase()
    if (!/^[a-z0-9-]{2,40}$/.test(id)) throw new Error(`非法的渠道 id: ${id || '(空)'}`)
    if (seen.has(id)) throw new Error(`渠道 id 重复: ${id}`)
    seen.add(id)
    const category = cleanText(c.category, 16) as AppReleaseChannel['category']
    if (!CATEGORIES.has(category)) throw new Error(`渠道 ${id} 的 category 不合法`)
    const status = cleanText(c.status, 20) as AppReleaseChannel['status']
    if (!STATUSES.has(status)) throw new Error(`渠道 ${id} 的 status 不合法`)
    const sourceRaw = cleanText(c.source, 16) as AppReleaseChannel['source']
    const source = SOURCES.has(sourceRaw) ? sourceRaw : 'snapshot'
    const name = cleanText(c.name, 40) || id
    const version = cleanText(c.version, 32) || null
    const detail = cleanText(c.detail, 300)
    const checkedAt = isoOrFallback(c.checkedAt, nowIso)
    channels.push({ id, category, name, version, status, detail, checkedAt, source })
  }
  if (channels.length === 0) throw new Error('channels 中没有合法渠道')

  return {
    schema: 1,
    generatedAt: isoOrFallback(input.generatedAt, nowIso),
    targetVersion: cleanText(input.targetVersion, 32),
    channels,
  }
}

function readSnapshot(): {
  snapshot: AppReleaseSnapshot | null
  readError: string | null
  generatedAt: string
  ageMs: number | null
  stale: boolean
} {
  const now = new Date()
  const nowIso = now.toISOString()
  if (!existsSync(SNAPSHOT_FILE)) {
    return { snapshot: null, readError: '快照文件不存在', generatedAt: nowIso, ageMs: null, stale: true }
  }
  try {
    const raw = readFileSync(SNAPSHOT_FILE, 'utf8')
    if (!raw.trim()) {
      return { snapshot: null, readError: '快照文件为空', generatedAt: nowIso, ageMs: null, stale: true }
    }
    const snapshot = sanitizeSnapshot(JSON.parse(raw), now)
    const t = Date.parse(snapshot.generatedAt)
    const ageMs = Number.isFinite(t) ? Math.max(0, now.getTime() - t) : null
    return {
      snapshot,
      readError: null,
      generatedAt: snapshot.generatedAt,
      ageMs,
      stale: ageMs === null || ageMs > STALE_AFTER_MS,
    }
  } catch (e) {
    return {
      snapshot: null,
      readError: e instanceof Error ? e.message : String(e),
      generatedAt: nowIso,
      ageMs: null,
      stale: true,
    }
  }
}

const adminAppReleaseWallboardRoutes: FastifyPluginAsync = async (server) => {
  // 与 deploy 卡片同属日常运维监控面,走无两步验证的管理员出口。
  server.addHook('preHandler', requireAdminWithoutTotp)

  server.get('/ops-wallboard/app-release', { config: WALLBOARD_NETWORK }, async (_request, reply) => {
    const data = readSnapshot()
    return reply.send(success({ generatedAt: new Date().toISOString(), ...data }))
  })

  server.post('/ops-wallboard/app-release', { config: WALLBOARD_NETWORK }, async (request, reply) => {
    let snapshot: AppReleaseSnapshot
    try {
      snapshot = sanitizeSnapshot(request.body)
    } catch (e) {
      return reply.status(400).send(error(400, e instanceof Error ? e.message : '快照不合法'))
    }
    try {
      mkdirSync(dirname(SNAPSHOT_FILE), { recursive: true })
      const tmp = `${SNAPSHOT_FILE}.tmp-${process.pid}-${Date.now()}`
      writeFileSync(tmp, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8')
      renameSync(tmp, SNAPSHOT_FILE)
    } catch (e) {
      return reply.status(500).send(error(500, `保存快照失败: ${e instanceof Error ? e.message : String(e)}`))
    }
    return reply.send(
      success({
        savedAt: new Date().toISOString(),
        generatedAt: snapshot.generatedAt,
        targetVersion: snapshot.targetVersion,
        channelCount: snapshot.channels.length,
      }),
    )
  })
}

export { adminAppReleaseWallboardRoutes, SNAPSHOT_FILE, STALE_AFTER_MS }
