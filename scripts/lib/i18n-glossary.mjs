// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 术语表读取与校验（单一真相源：scripts/brand-glossary.json 的 uiTerms）。
 *
 * 供 i18n-sync 翻译提示词、写入前校验与 check-i18n-glossary 共用；
 * 不新建第二份术语文件，也不改动既有 brands/fonts/terms/commonTech 的消费方。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { TARGET_LANGS } from './i18n-source-ledger.mjs'

export const GLOSSARY_REL = 'scripts/brand-glossary.json'
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

export function resolveGlossaryPath(root = ROOT) {
  return path.isAbsolute(root) ? path.join(root, GLOSSARY_REL) : path.resolve(root, GLOSSARY_REL)
}

/** 读取术语表；文件缺失或损坏返回 null（调用方需按“未加载”显式报名，不冒充已生效）。 */
export function loadGlossary(root = ROOT) {
  try {
    const file = resolveGlossaryPath(root)
    if (!fs.existsSync(file)) return null
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    return parsed
  } catch {
    return null
  }
}

/** 返回 uiTerms 中每个术语的规范对象：{ en: string[], ja: string[], ko: string[], 'zh-TW': string[], strict: boolean }。 */
export function uiTermsOf(glossary) {
  const raw = glossary?.uiTerms
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out = {}
  for (const [term, cfg] of Object.entries(raw)) {
    if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) continue
    const normalized = { strict: cfg.strict !== false }
    let complete = true
    for (const locale of TARGET_LANGS) {
      const value = cfg[locale]
      const list = Array.isArray(value) ? value : typeof value === 'string' ? [value] : []
      const clean = list.map((v) => String(v).trim()).filter(Boolean)
      if (!clean.length) complete = false
      normalized[locale] = clean
    }
    if (complete) out[term] = normalized
  }
  return out
}

function includesSource(source, term) {
  if (typeof source !== 'string') return false
  // “对话框”是 dialog 的名词，不是“对话（chat）”术语，避免把 dialog 文案误判为 chat 漏译。
  if (term === '对话') return source.replaceAll('对话框', '').includes(term)
  return source.includes(term)
}

function normalizeForMatch(text) {
  return String(text).toLowerCase()
}

function containsVariant(value, variant) {
  if (typeof value !== 'string' || !value) return false
  return normalizeForMatch(value).includes(normalizeForMatch(variant))
}

/**
 * 列出译文未满足术语表 strict 条目的全部问题。
 * @returns {Array<{term:string, expected:string[], path:string}>}
 */
export function glossaryViolationsForValue(glossary, locale, source, value) {
  if (!glossary) return []
  const terms = uiTermsOf(glossary)
  const out = []
  const walk = (src, val, prefix) => {
    if (typeof src === 'string') {
      if (typeof val !== 'string') return
      for (const [term, cfg] of Object.entries(terms)) {
        if (!cfg.strict || !includesSource(src, term)) continue
        const accepted = cfg[locale] ?? []
        if (accepted.length && !accepted.some((variant) => containsVariant(val, variant))) {
          out.push({ term, expected: accepted, path: prefix || term })
        }
      }
      return
    }
    if (Array.isArray(src)) {
      if (!Array.isArray(val)) return
      for (let i = 0; i < Math.min(src.length, val.length); i++) {
        walk(src[i], val[i], prefix ? `${prefix}[${i}]` : `[${i}]`)
      }
      return
    }
    if (src && typeof src === 'object' && val && typeof val === 'object') {
      for (const key of Object.keys(src)) {
        if (!Object.prototype.hasOwnProperty.call(val, key)) continue
        walk(src[key], val[key], prefix ? `${prefix}.${key}` : key)
      }
    }
  }
  walk(source, value, '')
  return out
}

/**
 * 校验译文是否满足术语表 strict 条目。
 * 返回 null 表示通过；否则返回人类可读原因。未加载术语表时视为无约束（调用方需在报告里注明）。
 */
export function validateGlossaryTranslation(glossary, locale, source, value) {
  const violations = glossaryViolationsForValue(glossary, locale, source, value)
  if (!violations.length) return null
  const v = violations[0]
  const where = v.path && v.path !== v.term ? `${v.path}：` : ''
  return `${where}术语「${v.term}」应使用规范译法（${v.expected.join(' / ')}）`
}

/**
 * 为翻译提示词生成术语约束块（只列当前批次源文真正出现的词，避免无关术语干扰）。
 * 优先 uiTerms；英文目标额外复用既有 terms（如 人工智能→AI）；品牌/通用技术词保留官方写法。
 */
export function buildGlossaryPromptBlock(glossary, locale, sources = []) {
  if (!glossary || !TARGET_LANGS.includes(locale)) return ''
  const sourceList = sources.filter((s) => typeof s === 'string')
  if (!sourceList.length) return ''
  const lines = []
  const seen = new Set()
  const add = (line, key) => {
    if (!key || seen.has(key)) return
    seen.add(key)
    lines.push(line)
  }

  const uiTerms = uiTermsOf(glossary)
  for (const [term, cfg] of Object.entries(uiTerms)) {
    if (!sourceList.some((src) => src.includes(term))) continue
    const canonical = cfg[locale]?.[0]
    if (canonical) add(`- ${term} → ${canonical}（统一译法，不要改成同义词）`, `ui:${term}`)
  }

  if (locale === 'en' && glossary.terms && typeof glossary.terms === 'object') {
    for (const [term, canonical] of Object.entries(glossary.terms)) {
      if (!canonical || !sourceList.some((src) => src.includes(term))) continue
      add(`- ${term} → ${canonical}（统一技术术语）`, `term:${term}`)
    }
  }

  if (glossary.brands && typeof glossary.brands === 'object') {
    for (const [brand, canonical] of Object.entries(glossary.brands)) {
      if (!canonical || !sourceList.some((src) => src.includes(brand))) continue
      add(`- 品牌名 ${brand} → ${canonical}（使用官方写法）`, `brand:${brand}`)
    }
  }

  if (glossary.commonTech && typeof glossary.commonTech === 'object') {
    for (const [tech, canonical] of Object.entries(glossary.commonTech)) {
      if (!canonical || !sourceList.some((src) => src.includes(tech))) continue
      add(`- 技术名 ${tech} → ${canonical}（保持原文/官方写法）`, `tech:${tech}`)
    }
  }

  if (!lines.length) return ''
  return `术语表（来自 ${GLOSSARY_REL}，必须遵守）：\n${lines.slice(0, 80).join('\n')}`
}

export const __test__ = {
  uiTermsOf,
  glossaryViolationsForValue,
  validateGlossaryTranslation,
  buildGlossaryPromptBlock,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
