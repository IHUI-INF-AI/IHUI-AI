// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @ihui/i18n loader 工具 — 各端 I18nProvider 共享的翻译查找 + 占位符替换

import type { Locale, Messages } from './types.js'
import { formatIcu, hasIcuSyntax, setIcuLocale } from './icu.js'

/** 按点分路径查找原始值(支持 string / 对象 / 数组等任意类型) */
export function getValueByPath(obj: unknown, path: string): unknown {
  if (!obj || typeof obj !== 'object') return undefined
  const parts = path.split('.')
  let current: unknown = obj
  for (const part of parts) {
    if (current && typeof current === 'object' && part in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[part]
    } else {
      return undefined
    }
  }
  return current
}

export interface TranslateOptions {
  fallback?: Messages
  params?: Record<string, string | number>
  /** ICU plural/number 所依 locale;缺省为运行时 ICU 语言(由消息包语言登记,见 getMessagesForLocale) */
  locale?: string
  /** 运行期可读占位:缺键(目标语言与 fallback 均无字符串)时返回可读兜底文案,不再把键名直接显示给用户 */
  readableFallback?: boolean
  /** 运行期缺键回调(只在目标语言与 fallback 都没有字符串时触发),供各端接入去重后的轻量日志 */
  onMissingKey?: (key: string, locale?: string) => void
}

/** 五语言共有的「文案暂不可用」兜底键(shared 语言包自带) */
export const TEXT_UNAVAILABLE_KEY = 'common.textUnavailable'
/** 词库连兜底键都缺失时的最终硬兜底文案(按 locale 取内置五语种,避免给英文用户显示中文) */
const HARD_TEXT_UNAVAILABLE_BY_LOCALE: Record<string, string> = {
  'zh-CN': '文案暂不可用',
  'zh-TW': '文案暫不可用',
  en: 'Text unavailable',
  ja: 'テキストを表示できません',
  ko: '텍스트를 표시할 수 없습니다',
}
export const HARD_FALLBACK_TEXT = HARD_TEXT_UNAVAILABLE_BY_LOCALE['zh-CN'] ?? '文案暂不可用'

/** 取可读兜底文案:当前词库 → fallback 词库 → 按 locale 的内置五语种硬兜底 */
export function runtimeFallbackText(
  messages: Messages,
  fallback?: Messages,
  locale?: string,
): string {
  for (const tree of [messages, fallback]) {
    const value = getValueByPath(tree, TEXT_UNAVAILABLE_KEY)
    if (typeof value === 'string' && value.trim()) return value
  }
  return (locale && HARD_TEXT_UNAVAILABLE_BY_LOCALE[locale]) || HARD_FALLBACK_TEXT
}

export type MissingKeyReporter = (key: string, locale?: string) => void

export interface MissingKeyReporterOptions {
  /** 最多记录多少个唯一的端+语种+键,防止异常调用无限占用内存 */
  maxKeys?: number
  log?: (line: string) => void
}

const DEFAULT_MAX_MISSING_KEYS = 200

/** 各端运行期轻量缺键日志:按「端/语种/键」去重并封顶,避免每帧刷屏 */
export function createMissingKeyReporter(
  end: string,
  options: MissingKeyReporterOptions = {},
): MissingKeyReporter {
  const seen = new Set<string>()
  const maxKeys = options.maxKeys ?? DEFAULT_MAX_MISSING_KEYS
  const log =
    options.log ??
    ((line: string) => {
      console.warn(line)
    })
  return (key: string, locale?: string) => {
    const id = `${locale ?? ''}\u0000${key}`
    if (seen.has(id) || seen.size >= maxKeys) return
    seen.add(id)
    log(`[i18n] 缺键 ${end}/${locale ?? 'unknown'}: ${key} —— 已用可读兜底文案`)
  }
}

function interpolate(
  text: string,
  params: Record<string, string | number>,
  locale?: string,
): string {
  if (hasIcuSyntax(text)) return formatIcu(text, params, { locale })
  return text
    .replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
      const v = params[name]
      return v !== undefined ? String(v) : ''
    })
    .replace(/\{(\w+)\}/g, (_, name: string) => {
      const v = params[name]
      return v !== undefined ? String(v) : ''
    })
}

export function translate(messages: Messages, key: string, options?: TranslateOptions): string {
  let value = getValueByPath(messages, key)
  if (value === undefined && options?.fallback) {
    value = getValueByPath(options.fallback, key)
  }
  if (typeof value !== 'string') {
    // 兼容动态模板键(如 t('hello {{name}}', { name })):带占位符的键按原文插值,不算缺键
    if (options?.params && /\{\{?\w+\}?\}/.test(key)) {
      return interpolate(key, options.params, options.locale)
    }
    options?.onMissingKey?.(key, options.locale)
    if (options?.readableFallback) {
      return runtimeFallbackText(messages, options.fallback, options.locale)
    }
    if (!options?.params) return key
    // 当 key 未找到且有 params 时,对 key 本身做插值(如 t('hello {{name}}', {name:'IHUI'}))
    return interpolate(key, options.params, options.locale)
  }
  if (!options?.params) {
    // 无 params 也走一次 ICU:否则 plural/select 键在非 web 端会把语法原样吐成文案
    return hasIcuSyntax(value) ? formatIcu(value, {}, { locale: options?.locale }) : value
  }
  return interpolate(value, options.params, options.locale)
}

export function resolveList(messages: Messages, key: string, fallback?: Messages): string[] {
  const value = getValueByPath(messages, key)
  if (Array.isArray(value)) {
    return value.filter((v): v is string => typeof v === 'string')
  }
  if (fallback) {
    const fb = getValueByPath(fallback, key)
    if (Array.isArray(fb)) {
      return fb.filter((v): v is string => typeof v === 'string')
    }
  }
  return []
}

export function mergeMessages(base: Messages, override: Messages): Messages {
  const result: Messages = { ...base }
  for (const key of Object.keys(override)) {
    const val = override[key]
    const baseVal = result[key]
    if (
      val &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      baseVal &&
      typeof baseVal === 'object' &&
      !Array.isArray(baseVal)
    ) {
      result[key] = mergeMessages(baseVal as Messages, val as Messages)
    } else if (val !== undefined) {
      result[key] = val
    }
  }
  return result
}

export function getMessagesForLocale(locale: Locale, messages: Record<Locale, Messages>): Messages {
  // BUG-73:选包即登记 ICU 判据语言 —— 非 web 端不往 t() 传 locale,但它们必然
  // 经本函数取当前语言包,这一步就是"在 loader 层按消息包语言兜底透传"的落点。
  // 回落 zh-CN 时登记实际生效的那一门,不登记请求了却未命中的语言。
  // DBG-28:zh-CN 也缺失时兜底空 Messages,保证返回值与标注类型 Messages 一致
  // (原实现返回 undefined,调用方按 Messages 取键即崩)。
  const resolved = messages[locale] ?? messages['zh-CN'] ?? {}
  setIcuLocale(messages[locale] ? locale : 'zh-CN')
  return resolved
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
