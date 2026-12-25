// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * i18n-sync / i18n-report 共用的核心判据（单一真相源）。
 *
 * 语言包 JSON 仍是唯一真相源；这里只做只读分析、复用匹配与账本重建。
 */
import fs from 'node:fs'
import { join } from 'node:path'
import { collectLeafEntries, deleteNested, loadLocaleJson } from './i18n-tree.mjs'
import {
  ALL_LOCALES,
  BASE_LANG,
  TARGET_LANGS,
  encodeEntry,
  entryLocales,
  normalizeLedgerEntry,
  sourceHash,
} from './i18n-source-ledger.mjs'
import { HAN_RE, TARGET_DIRS, lookupReuse, placeholderSignature } from './i18n-reuse-index.mjs'

export const VALID_TARGETS = Object.keys(TARGET_DIRS)

// 与 i18n-diff.mjs 保持一致：语言切换页的语言原生名在所有语言下同值，不算未翻译。
export const INTENTIONAL_SAME_VALUE_KEYS = new Set(['settingLanguage.d1', 'settingLanguage.d2'])

export function isUntranslated(lang, langValue, baseValue, key) {
  if (lang === 'zh-TW' || lang === 'ja') return false
  if (key && INTENTIONAL_SAME_VALUE_KEYS.has(key)) return false
  if (typeof langValue === 'string' && typeof baseValue === 'string') {
    if (langValue !== baseValue) return false
    return HAN_RE.test(langValue)
  }
  // 数组/结构化叶值（如选项列表、功能清单）：目标语与源文完全一致且含汉字时按未翻译处理。
  if (typeof langValue !== 'string' && typeof baseValue !== 'string') {
    const langText = JSON.stringify(langValue)
    const baseText = JSON.stringify(baseValue)
    if (langText !== baseText) return false
    return HAN_RE.test(langText)
  }
  return false
}

/** 叶子是否有可翻译内容：字符串非空；数组非空；其余标量非 null/undefined。 */
export function hasTranslatableValue(value) {
  if (typeof value === 'string') return Boolean(value.trim())
  if (Array.isArray(value)) return value.length > 0
  return value !== null && value !== undefined
}

export function matchPrefix(key, prefix) {
  if (!prefix) return true
  return key === prefix || key.startsWith(`${prefix}.`)
}

/** 端名必须是已登记的 7 端之一；拼错直接抛错，绝不回落到 web。 */
export function resolveTarget(root, target) {
  const dirRel = TARGET_DIRS[target]
  if (!dirRel) {
    throw new Error(
      `未知目标端 ${JSON.stringify(target)}，可用端：${VALID_TARGETS.join(' / ')}（须与 packages/i18n/messages/ 目录名逐字相同）`,
    )
  }
  const dir = join(root, dirRel)
  if (!fs.existsSync(dir)) {
    throw new Error(`目标端 ${target} 的语言包目录不存在：${dirRel}`)
  }
  return { target, dirRel, dir }
}

export function listAvailableTargets(root) {
  return VALID_TARGETS.filter((t) => fs.existsSync(join(root, TARGET_DIRS[t])))
}

export function loadTargetMessages(root, target) {
  const resolved = resolveTarget(root, target)
  const messages = {}
  for (const lang of ALL_LOCALES) {
    const file = join(resolved.dir, `${lang}.json`)
    if (!fs.existsSync(file)) continue
    messages[lang] = loadLocaleJson(resolved.dir, lang)
  }
  if (!messages[BASE_LANG]) {
    throw new Error(`目标端 ${target} 缺少基准语言包 ${BASE_LANG}.json`)
  }
  return { ...resolved, messages }
}

/**
 * 计算某端待翻译项。
 *
 * 判定顺序：缺键(missing) → 中文占位(untranslated) → 源文变更(stale)。
 * 源文变更依据账本里上次同步的源文哈希：prev.h !== 当前 h 时，该 key 所有目标语种都重新进入待译。
 */
export function collectPending({ target, messages, ledgerKeys = {}, prefix = '' }) {
  const base = messages[BASE_LANG]
  const baseEntries = collectLeafEntries(base).filter((e) => matchPrefix(e.key, prefix))
  const localeMaps = {}
  for (const lang of TARGET_LANGS) {
    localeMaps[lang] =
      messages[lang] && typeof messages[lang] === 'object'
        ? new Map(collectLeafEntries(messages[lang]).map((e) => [e.key, e.value]))
        : null
  }

  const items = []
  const pendingByLocale = {}
  const byType = { missing: 0, untranslated: 0, stale: 0 }
  const unsupportedKeys = []

  for (const lang of TARGET_LANGS) {
    pendingByLocale[lang] = []
    const langMap = localeMaps[lang]
    for (const { key, value: source } of baseEntries) {
      if (!hasTranslatableValue(source)) continue
      const prev = normalizeLedgerEntry(ledgerKeys[key])
      const h = sourceHash(source)
      const sourceChanged = Boolean(prev && prev.h !== h)
      const has = Boolean(langMap?.has(key))
      const current = has ? langMap.get(key) : undefined
      let type = null
      if (!has) type = 'missing'
      else if (isUntranslated(lang, current, source, key)) type = 'untranslated'
      else if (sourceChanged && hasTranslatableValue(current)) type = 'stale'
      if (!type) continue
      const item = {
        locale: lang,
        key,
        source,
        type,
        ...(has ? { currentValue: current } : {}),
      }
      pendingByLocale[lang].push(item)
      items.push(item)
      byType[type]++
    }
  }

  return {
    target,
    baseKeyCount: baseEntries.length,
    items,
    pendingByLocale,
    unsupportedKeys,
    stats: {
      total: items.length,
      byLocale: Object.fromEntries(TARGET_LANGS.map((l) => [l, pendingByLocale[l].length])),
      byType,
    },
  }
}

/** 复用安全性：占位符签名一致；en/ko 不允许混入中文；ja/zh-TW 沿用既有语种规则。 */
export function isSafeReuse(locale, source, translation) {
  if (typeof translation !== 'string' || !translation.trim()) return false
  const sourceSig = placeholderSignature(source)
  if (sourceSig === null || placeholderSignature(translation) !== sourceSig) return false
  if ((locale === 'en' || locale === 'ko') && HAN_RE.test(translation)) return false
  return true
}

/**
 * 把待译项先过一遍复用索引：可复用项写入 reused，其余保留为 unresolved。
 * 返回 { reused: { [locale]: { [key]: value } }, unresolved: item[], reusedCount }。
 */
export function applyReuseToPending(items, reuseIndex) {
  const reused = {}
  for (const lang of TARGET_LANGS) reused[lang] = {}
  const unresolved = []
  let reusedCount = 0
  for (const item of items) {
    // 源文变更的 key 不复用旧译文：必须重新翻译（账本已确认旧译文对应旧源文）。
    if (item.type === 'stale') {
      unresolved.push(item)
      continue
    }
    // 数组/对象型文案不做自动复用，交给 agent/人工按结构化 JSON 填 translations。
    if (typeof item.source !== 'string') {
      unresolved.push(item)
      continue
    }
    const hit = lookupReuse(reuseIndex, item.locale, item.source)
    if (hit !== null && isSafeReuse(item.locale, item.source, hit)) {
      reused[item.locale][item.key] = hit
      reusedCount++
    } else {
      unresolved.push(item)
    }
  }
  return { reused, unresolved, reusedCount }
}

/** 校验一条人工/模型译文（供 --input 与账号池 provider 共用）。返回 null 表示通过，否则返回原因。 */
export function validateTranslation(locale, source, value) {
  if (typeof source === 'string') {
    if (typeof value !== 'string' || !value.trim()) return '译文为空'
    const sourceSig = placeholderSignature(source)
    if (sourceSig !== null) {
      const valueSig = placeholderSignature(value)
      if (valueSig !== sourceSig)
        return `占位符不一致（源文 ${sourceSig || '无'} / 译文 ${valueSig ?? '复杂或损坏'}）`
    }
    if ((locale === 'en' || locale === 'ko') && HAN_RE.test(value)) return '目标语种禁止中文残留'
    return null
  }
  if (Array.isArray(source)) {
    if (!Array.isArray(value)) return '译文应为数组'
    if (value.length !== source.length)
      return `数组长度不一致（源文 ${source.length} / 译文 ${value.length}）`
    for (let i = 0; i < source.length; i++) {
      const reason = validateTranslation(locale, source[i], value[i])
      if (reason) return `第 ${i + 1} 项：${reason}`
    }
    return null
  }
  if (source && typeof source === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return '译文应为对象'
    const sourceKeys = Object.keys(source)
    const valueKeys = Object.keys(value)
    if (
      sourceKeys.length !== valueKeys.length ||
      sourceKeys.some((k) => !Object.prototype.hasOwnProperty.call(value, k))
    ) {
      return '对象结构与源文不一致'
    }
    for (const k of sourceKeys) {
      const reason = validateTranslation(locale, source[k], value[k])
      if (reason) return `${k}：${reason}`
    }
    return null
  }
  return value === source ? null : '非文本值必须与源文一致'
}

/**
 * 根据当前语言包重建某端账本 keys。
 * @param {Record<string, Record<string, unknown>>} messages
 * @param {{ previousKeys?: Record<string, any>, acceptCurrent?: boolean }} opts
 *   previousKeys 存在且源文哈希变化时，除非 acceptCurrent=true，否则不把旧译文登记为新哈希已确认，
 *   避免把"源文变了但还没重译"误记成已同步。
 */
export function buildLedgerKeys(messages, { previousKeys = {}, acceptCurrent = false } = {}) {
  const base = messages[BASE_LANG]
  const baseEntries = collectLeafEntries(base)
  const localeMaps = {}
  for (const lang of TARGET_LANGS) {
    localeMaps[lang] =
      messages[lang] && typeof messages[lang] === 'object'
        ? new Map(collectLeafEntries(messages[lang]).map((e) => [e.key, e.value]))
        : new Map()
  }
  const keys = {}
  for (const { key, value: source } of baseEntries) {
    if (!hasTranslatableValue(source)) continue
    const h = sourceHash(source)
    const prev = normalizeLedgerEntry(previousKeys[key])
    const sourceChanged = Boolean(prev && prev.h !== h)
    const locales = new Set()
    if (!sourceChanged || acceptCurrent) {
      for (const lang of TARGET_LANGS) {
        const value = localeMaps[lang].get(key)
        if (hasTranslatableValue(value) && !isUntranslated(lang, value, source, key)) {
          locales.add(lang)
        }
      }
    } else if (prev) {
      // 源文已变化且未接受现状：保留旧哈希，确保下次仍判 stale；不把旧译文登记到新哈希。
      keys[key] = encodeEntry(prev.h, entryLocales(prev))
      continue
    }
    keys[key] = encodeEntry(h, locales)
  }
  return keys
}

/** 局部(命名空间)同步时只更新该前缀的账本，其余 key 原样保留，避免把未处理的 stale 项误标为已同步。 */
export function scopeLedgerKeys(previousKeys, rebuiltKeys, prefix = '') {
  if (!prefix) return rebuiltKeys
  const out = { ...previousKeys }
  for (const key of Object.keys(out)) {
    if (matchPrefix(key, prefix) && !(key in rebuiltKeys)) delete out[key]
  }
  for (const [key, value] of Object.entries(rebuiltKeys)) {
    if (matchPrefix(key, prefix)) out[key] = value
  }
  return out
}

/**
 * 只把指定 keys 的新账本条目合并进旧账本，其余 key 原样保留。
 * 用于 --auto-safe：只接受本轮完整补齐的低风险 key，避免把未处理的高危 stale 误标为已同步。
 */
export function mergeLedgerKeysForKeys(previousKeys, rebuiltKeys, keys) {
  const out = { ...previousKeys }
  for (const key of keys) {
    if (key in rebuiltKeys) out[key] = rebuiltKeys[key]
    else delete out[key]
  }
  return out
}

export function detectOrphanKeys(messages, prefix = '') {
  const base = messages[BASE_LANG] ?? {}
  const baseEntries = collectLeafEntries(base)
  // 数组/结构化叶值同样是合法键，不能因不是字符串被误判为孤儿而遭 --prune 删除。
  const baseKeys = new Set(baseEntries.map((e) => e.key))
  const orphans = {}
  for (const lang of TARGET_LANGS) {
    if (!messages[lang] || typeof messages[lang] !== 'object') continue
    const entries = collectLeafEntries(messages[lang])
    const list = entries
      .filter((e) => !baseKeys.has(e.key) && matchPrefix(e.key, prefix))
      .map((e) => e.key)
    if (list.length) orphans[lang] = list
  }
  return orphans
}

/** 删除目标语言包中 zh-CN 已不存在的孤儿键（就地修改 messages），返回每种语言的删除数。 */
export function pruneOrphanKeys(messages, { prefix = '' } = {}) {
  const orphans = detectOrphanKeys(messages, prefix)
  const removed = {}
  for (const [lang, keys] of Object.entries(orphans)) {
    let n = 0
    for (const key of keys) {
      if (deleteNested(messages[lang], key)) n++
    }
    removed[lang] = n
  }
  return removed
}

export const __test__ = {
  isUntranslated,
  isSafeReuse,
  validateTranslation,
  matchPrefix,
  scopeLedgerKeys,
  mergeLedgerKeysForKeys,
  detectOrphanKeys,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
