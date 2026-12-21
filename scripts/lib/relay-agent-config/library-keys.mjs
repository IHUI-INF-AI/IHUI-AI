// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Library 专用 API Key（对标 Magpie `magpie gateway-key library`，2026-12-21）。
 *
 * - Key 形态：`ihui_lib_<id>_<secret>`，只保存 scrypt 派生哈希；
 * - 权限：只能访问 `/v1/magpie/admin/library/*`（指令与技能），其他所有路由一律 403；
 * - scope：`local`（仅本机回环）或 `any`（允许远程）；
 * - 存储：<libraryDir>/api-keys.json，与 Library 主文档分离，绝不混进 library.json 返回。
 */
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { resolveLibraryPaths } from './library.mjs'

const KEY_PREFIX = 'ihui_lib_'
const SCOPES = new Set(['local', 'any'])

function keysPath(opts = {}) {
  return path.join(resolveLibraryPaths(opts).libraryDir, 'api-keys.json')
}

function hashSecret(secret, salt) {
  return scryptSync(secret, salt, 32).toString('hex')
}

function loadKeys(opts = {}) {
  const file = keysPath(opts)
  if (!existsSync(file)) return { version: 1, keys: [] }
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8'))
    const keys = Array.isArray(raw?.keys)
      ? raw.keys.filter(
          (k) =>
            k &&
            typeof k.id === 'string' &&
            typeof k.salt === 'string' &&
            typeof k.secretHash === 'string',
        )
      : []
    return { version: 1, keys }
  } catch {
    return { version: 1, keys: [] }
  }
}

function saveKeys(data, opts = {}) {
  const file = keysPath(opts)
  const dir = path.dirname(file)
  mkdirSync(dir, { recursive: true })
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
  writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
  renameSync(tmp, file)
}

function publicRecord(k) {
  return {
    id: k.id,
    label: k.label || '',
    scope: k.scope === 'any' ? 'any' : 'local',
    keyPrefix: `${KEY_PREFIX}${k.id}_`,
    createdAt: k.createdAt || '',
    lastUsedAt: k.lastUsedAt || null,
  }
}

export function listLibraryKeys(opts = {}) {
  return loadKeys(opts).keys.map(publicRecord)
}

export function createLibraryKey(input = {}, opts = {}) {
  const label = String(input.label ?? '')
    .trim()
    .slice(0, 80)
  const scope = input.scope === undefined ? 'local' : String(input.scope)
  if (!SCOPES.has(scope)) throw new Error('scope 只能是 local 或 any')
  const data = loadKeys(opts)
  const id = randomBytes(4).toString('hex')
  if (data.keys.some((k) => k.id === id)) throw new Error('Key id 冲突，请重试')
  const secret = randomBytes(24).toString('hex')
  const salt = randomBytes(16).toString('hex')
  const record = {
    id,
    label,
    scope,
    salt,
    secretHash: hashSecret(secret, salt),
    createdAt: new Date().toISOString(),
    lastUsedAt: null,
  }
  data.keys.push(record)
  saveKeys(data, opts)
  return { key: `${KEY_PREFIX}${id}_${secret}`, record: publicRecord(record) }
}

export function deleteLibraryKey(id, opts = {}) {
  const target = String(id ?? '').trim()
  const data = loadKeys(opts)
  const before = data.keys.length
  data.keys = data.keys.filter((k) => k.id !== target)
  if (data.keys.length === before) return { removed: false }
  saveKeys(data, opts)
  return { removed: true }
}

export function authenticateLibraryKey(credential, opts = {}) {
  const text = String(credential ?? '').trim()
  if (!text.startsWith(KEY_PREFIX)) return { valid: false }
  const rest = text.slice(KEY_PREFIX.length)
  const sep = rest.indexOf('_')
  if (sep <= 0) return { valid: false }
  const id = rest.slice(0, sep)
  const secret = rest.slice(sep + 1)
  if (!secret) return { valid: false }
  const data = loadKeys(opts)
  const record = data.keys.find((k) => k.id === id)
  if (!record) return { valid: false }
  const actual = Buffer.from(hashSecret(secret, record.salt), 'hex')
  const expected = Buffer.from(record.secretHash, 'hex')
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return { valid: false }
  }
  record.lastUsedAt = new Date().toISOString()
  saveKeys(data, opts)
  return {
    valid: true,
    id: record.id,
    label: record.label || '',
    scope: record.scope === 'any' ? 'any' : 'local',
  }
}
