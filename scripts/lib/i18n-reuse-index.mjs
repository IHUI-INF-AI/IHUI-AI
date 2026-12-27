// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 译文复用索引：直接从现有 5 语种 JSON 语言包现场构建，不新建/不写入 TM 数据层。
 *
 * 规则（宁可不复用，也不引入错误）：
 * - 源文（zh-CN）与译文都必须是字符串；空值跳过；
 * - 源文含汉字且译文与源文完全相同 ⇒ 视为未翻译占位，不进索引；
 * - 占位符签名必须一致；含非简单占位符（如 ICU plural 或字面花括号）的文案不进索引；
 * - 同一源文在同一语种下若出现多个不同译文（历史冲突），整条标记为冲突、不复用。
 */
import fs from 'node:fs'
import { join } from 'node:path'
import { collectLeafEntries, loadLocaleJson } from './i18n-tree.mjs'
import { BASE_LANG, TARGET_LANGS, ledgerTargetView, normalizeLedgerEntry, sourceHash } from './i18n-source-ledger.mjs'

export const TARGET_DIRS = {
  web: 'packages/i18n/messages/web',
  extension: 'packages/i18n/messages/extension',
  'miniapp-taro': 'packages/i18n/messages/miniapp-taro',
  shared: 'packages/i18n/messages/shared',
  'mobile-rn': 'packages/i18n/messages/mobile-rn',
  cli: 'packages/i18n/messages/cli',
  api: 'packages/i18n/messages/api',
}

export const HAN_RE = /[\u4e00-\u9fff]/

/**
 * 返回简单占位符签名（排序去重后的名称串）；若存在无法按简单占位符解释的花括号，返回 null。
 * 支持 `{name}` 与 `{{name}}` 两种本仓既有占位符；ICU 复杂语法（`{n, plural, ...}`）返回 null。
 */
export function placeholderSignature(value) {
  if (typeof value !== 'string') return null
  const names = []
  let rest = value.replace(/\{\{\s*([A-Za-z0-9_.-]+)\s*\}\}/g, (_, name) => {
    names.push(name)
    return ''
  })
  rest = rest.replace(/\{\s*([A-Za-z0-9_.-]+)\s*\}/g, (_, name) => {
    names.push(name)
    return ''
  })
  if (rest.includes('{') || rest.includes('}')) return null
  return [...new Set(names)].sort().join(',')
}

/** 载入仓库内所有（或指定）端的 5 语种语言包；缺端/缺语种文件如实跳过。 */
export function loadAllMessages(root, targets = Object.keys(TARGET_DIRS)) {
  const out = {}
  for (const target of targets) {
    const dir = join(root, TARGET_DIRS[target] ?? '')
    if (!dir || !fs.existsSync(dir)) continue
    const messages = {}
    for (const lang of [BASE_LANG, ...TARGET_LANGS]) {
      const file = join(dir, `${lang}.json`)
      if (!fs.existsSync(file)) continue
      try {
        messages[lang] = loadLocaleJson(dir, lang)
      } catch {
        // 单份语言包损坏时跳过，由结构守门另行判红
      }
    }
    if (messages[BASE_LANG]) out[target] = messages
  }
  return out
}

/**
 * 从语言包集合构建复用索引。
 *
 * @param {Record<string, Record<string, Record<string, unknown>>>} messagesByTarget
 * @param {{ ledger?: { targets?: Record<string, any> } }} [opts]
 *   ledger 存在时，跳过"源文哈希已变化但目标译文还没重译"的 key，避免把旧译文错配到新源文上。
 */
export function buildReuseIndex(messagesByTarget, { ledger = null } = {}) {
  const candidates = {}
  const stats = {}
  const conflicts = {}
  for (const lang of TARGET_LANGS) {
    candidates[lang] = new Map()
    conflicts[lang] = {}
    stats[lang] = {
      sources: 0,
      reusable: 0,
      conflictSources: 0,
      skippedPlaceholder: 0,
      skippedUntranslated: 0,
    }
  }

  for (const [target, messages] of Object.entries(messagesByTarget)) {
    const base = messages?.[BASE_LANG]
    if (!base || typeof base !== 'object') continue
    const ledgerKeys = ledger ? ledgerTargetView(ledger, target) : {}
    const baseEntries = collectLeafEntries(base)
    const localeMaps = {}
    for (const lang of TARGET_LANGS) {
      if (!messages[lang] || typeof messages[lang] !== 'object') {
        localeMaps[lang] = null
        continue
      }
      localeMaps[lang] = new Map(collectLeafEntries(messages[lang]).map((e) => [e.key, e.value]))
    }
    for (const { key, value: source } of baseEntries) {
      if (typeof source !== 'string' || !source) continue
      const prev = normalizeLedgerEntry(ledgerKeys[key])
      if (prev && prev.h !== sourceHash(source)) continue // 源文已变、译文尚未重译：旧译文不能进入复用索引
      const sourceSig = placeholderSignature(source)
      for (const lang of TARGET_LANGS) {
        const langMap = localeMaps[lang]
        if (!langMap || !langMap.has(key)) continue
        const value = langMap.get(key)
        if (typeof value !== 'string' || !value) continue
        if (value === source && HAN_RE.test(source)) {
          stats[lang].skippedUntranslated++
          continue
        }
        if (sourceSig === null || placeholderSignature(value) !== sourceSig) {
          stats[lang].skippedPlaceholder++
          continue
        }
        let bucket = candidates[lang].get(source)
        if (!bucket) {
          bucket = new Map()
          candidates[lang].set(source, bucket)
        }
        bucket.set(value, (bucket.get(value) ?? 0) + 1)
      }
    }
  }

  const byLocale = {}
  for (const lang of TARGET_LANGS) {
    byLocale[lang] = new Map()
    stats[lang].sources = candidates[lang].size
    for (const [source, bucket] of candidates[lang]) {
      if (bucket.size === 1) {
        const [value, count] = [...bucket.entries()][0]
        byLocale[lang].set(source, { value, count })
        stats[lang].reusable++
      } else {
        stats[lang].conflictSources++
        conflicts[lang][source] = [...bucket.keys()]
      }
    }
  }
  return { byLocale, conflicts, stats }
}

/** 查找可复用译文；命中返回字符串，否则 null。 */
export function lookupReuse(index, locale, source) {
  const hit = index?.byLocale?.[locale]?.get(source)
  return hit ? hit.value : null
}

export const __test__ = { placeholderSignature, HAN_RE }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
