// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * i18n 源文哈希账本的唯一读写实现。
 *
 * 真相源仍是 packages/i18n/messages/<端>/<locale>.json；账本只记录"某个 key 的 zh-CN 源文
 * 上次同步时是什么哈希、当时哪些目标语种已经翻译完成"，用于识别新增/源文变更的 key，
 * 避免重复翻译，不承载译文本身。
 *
 * 结构（紧凑存储，gzip 压缩后约 1MB）：
 *   { version: 1, updatedAt, targets: { web: { keys: { "a.b": { h: "16位sha1", s: "en,ja,ko,zh-TW" } } } } }
 * `s` 只记录已在当前 h 下确认翻译完成的语种；缺省/空串表示都还没有确认。
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { atomicWriteFileSync } from './atomic-write.mjs'
import { dirname, join } from 'node:path'
import { mkdirSync } from 'node:fs'

// gzip 压缩存储：原始 JSON 约 3.5MB（超过单文件 2MB 守门），gzip 后约 1MB；
// 仍由本模块统一读写，调用方不感知压缩格式。
export const LEDGER_REL = 'scripts/data/i18n-sync-ledger.json.gz'
export const BASE_LANG = 'zh-CN'
export const TARGET_LANGS = ['en', 'ja', 'ko', 'zh-TW']
export const ALL_LOCALES = [BASE_LANG, ...TARGET_LANGS]

/** 16 位 sha1 源文指纹：足够区分文案变更，又比完整 40 位节省约 60% 账本体积。 */
export function sourceHash(value) {
  // 字符串保持原文哈希（与既有账本兼容）；数组/对象等结构化叶值用稳定 JSON 序列化后哈希。
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  return createHash('sha1').update(text).digest('hex').slice(0, 16)
}

export function emptyLedger() {
  return { version: 1, updatedAt: null, targets: {} }
}

export function ledgerPath(root) {
  return join(root, LEDGER_REL)
}

export function loadLedger(root) {
  const file = ledgerPath(root)
  if (!existsSync(file)) return emptyLedger()
  let raw
  try {
    const buf = readFileSync(file)
    raw = JSON.parse(gunzipSync(buf).toString('utf8'))
  } catch (e) {
    throw new Error(`i18n-sync 账本读取失败: ${LEDGER_REL}（${e?.message ?? e}）`)
  }
  if (!raw || typeof raw !== 'object') return emptyLedger()
  if (raw.version !== 1 || !raw.targets || typeof raw.targets !== 'object') {
    throw new Error(`i18n-sync 账本版本或结构不合法: ${LEDGER_REL}（需要 version=1 与 targets 对象）`)
  }
  return { version: 1, updatedAt: raw.updatedAt ?? null, targets: raw.targets }
}

export function saveLedger(root, ledger, { now = new Date() } = {}) {
  const out = {
    version: 1,
    updatedAt: now.toISOString(),
    targets: ledger.targets ?? {},
  }
  const file = ledgerPath(root)
  mkdirSync(dirname(file), { recursive: true })
  const payload = gzipSync(Buffer.from(JSON.stringify(out) + '\n', 'utf8'), { level: 9 })
  atomicWriteFileSync(file, payload)
  return out
}

export function normalizeLedgerEntry(entry) {
  if (!entry || typeof entry !== 'object' || typeof entry.h !== 'string') return null
  // 紧凑约定：省略 s 表示四个目标语种都已确认；s:'' 表示都未确认；否则为逗号分隔列表。
  const s =
    entry.s === undefined
      ? TARGET_LANGS.join(',')
      : typeof entry.s === 'string'
        ? entry.s
        : Array.isArray(entry.s)
          ? entry.s.join(',')
          : ''
  return { h: entry.h, s }
}

/** 读取某个 key 在账本里的确认语种集合。 */
export function entryLocales(entry) {
  const normalized = normalizeLedgerEntry(entry)
  if (!normalized || !normalized.s) return new Set()
  return new Set(
    normalized.s
      .split(',')
      .map((s) => s.trim())
      .filter((s) => TARGET_LANGS.includes(s)),
  )
}

export function encodeEntry(hash, locales) {
  const ordered = TARGET_LANGS.filter((l) => locales.has(l))
  // 全量确认时省略 s，单条节省约 20 字节；6 万 key 账本可省约 1.2MB。
  if (ordered.length === TARGET_LANGS.length) return { h: hash }
  return { h: hash, s: ordered.join(',') }
}

/** 读某个端的账本视图（不修改入参）。 */
export function ledgerTargetView(ledger, target) {
  const t = ledger?.targets?.[target]
  return t && t.keys && typeof t.keys === 'object' ? t.keys : {}
}

export function getLedgerEntry(ledger, target, key) {
  return normalizeLedgerEntry(ledgerTargetView(ledger, target)[key])
}

/** 写入账本内某一端的数据（就地修改 ledger，不落盘）。 */
export function setLedgerTarget(ledger, target, keys, { now = new Date() } = {}) {
  ledger.targets[target] = { updatedAt: now.toISOString(), keys }
  return ledger
}

/** 清理账本里已不存在的 key（--prune 用）。 */
export function pruneLedgerKeys(ledger, target, existingKeys) {
  const view = ledger.targets?.[target]
  if (!view?.keys) return 0
  let removed = 0
  for (const key of Object.keys(view.keys)) {
    if (!existingKeys.has(key)) {
      delete view.keys[key]
      removed++
    }
  }
  return removed
}

export const __test__ = { sourceHash, entryLocales, encodeEntry, normalizeLedgerEntry }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
