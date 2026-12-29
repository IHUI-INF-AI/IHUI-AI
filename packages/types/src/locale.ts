// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 全站语言/地区基础清单单一真相源(2026-12-21 第242批)。
 * 各端只允许从这里取语言码、展示名与徽标,不得再在端内手抄五语数组。
 */
export const SUPPORTED_LOCALES = ['zh-CN', 'en', 'ja', 'ko', 'zh-TW'] as const

/** 受支持的界面语言 */
export type Locale = (typeof SUPPORTED_LOCALES)[number]

/** 语言选择器/导航等 UI 的固定展示顺序(中文优先,繁体紧随) */
export const UI_LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const

export const DEFAULT_LOCALE: Locale = 'zh-CN'

/** 各语言的本族语名称 */
export const LOCALE_NATIVE_NAMES: Record<Locale, string> = {
  'zh-CN': '简体中文',
  'zh-TW': '繁體中文',
  en: 'English',
  ja: '日本語',
  ko: '한국어',
}

/** 各语言的英文名称(语言选择页副标题) */
export const LOCALE_ENGLISH_NAMES: Record<Locale, string> = {
  'zh-CN': 'Simplified Chinese',
  'zh-TW': 'Traditional Chinese',
  en: 'English',
  ja: 'Japanese',
  ko: 'Korean',
}

/** 侧边栏语言菜单徽标 */
export const LOCALE_BADGES: Record<Locale, string> = {
  'zh-CN': 'ZH',
  'zh-TW': 'TW',
  en: 'EN',
  ja: 'JA',
  ko: 'KO',
}

/** 校验任意来源字符串是否为受支持语言 */
export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value)
}

/** 语言偏好中的「跟随系统」哨兵值(2026-12-30 立) */
export const SYSTEM_LOCALE = 'system' as const

/** 用户语言偏好:明确指定某语言,或跟随系统 */
export type LocalePreference = Locale | typeof SYSTEM_LOCALE

export function isLocalePreference(value: unknown): value is LocalePreference {
  return value === SYSTEM_LOCALE || isLocale(value)
}

/**
 * 单个语言标签匹配(内部):只认受支持语言,无法识别时返回 null 由调用方决定回落。
 * 规则与 RN 既有口径保持一致,Web / RN / 小程序共用这一份,不再各写一套。
 */
function matchLocaleTag(raw: unknown): Locale | null {
  const tag = typeof raw === 'string' ? raw.replace(/_/g, '-').toLowerCase() : ''
  if (!tag) return null
  if (tag.startsWith('zh')) {
    // 繁体三地 + Hant 脚本都归 zh-TW;其余中文(含 zh、zh-CN、zh-Hans)归简体
    const traditional =
      /(?:^|-)tw(?:-|$)/.test(tag) ||
      /(?:^|-)hk(?:-|$)/.test(tag) ||
      /(?:^|-)mo(?:-|$)/.test(tag) ||
      tag.includes('hant')
    return traditional ? 'zh-TW' : 'zh-CN'
  }
  if (tag.startsWith('ja')) return 'ja'
  if (tag.startsWith('ko')) return 'ko'
  if (tag.startsWith('en')) return 'en'
  return null
}

/** 设备/App/浏览器语言标签 → 受支持 Locale(无法识别回落默认中文) */
export function resolveLocaleTag(raw: unknown): Locale {
  return matchLocaleTag(raw) ?? DEFAULT_LOCALE
}

/**
 * 多语言候选列表 → 受支持 Locale:按顺序取第一个可识别的,
 * 跳过不支持的语言(例如系统列表为 fr-FR,en-US 时取 en 而非直接回落中文)。
 */
export function resolveLocaleFromTags(tags: readonly unknown[] | string | undefined): Locale {
  const list = typeof tags === 'string' ? [tags] : (tags ?? [])
  for (const raw of list) {
    const hit = matchLocaleTag(raw)
    if (hit) return hit
  }
  return DEFAULT_LOCALE
}
