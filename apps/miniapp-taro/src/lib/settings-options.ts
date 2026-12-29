// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import type { SharedLocaleOption, SharedThemeOption } from '@ihui/rn-app'
import { LOCALE_NATIVE_NAMES, type Locale } from '@ihui/types'

/** 小程序设置页语言展示顺序(与 RN 主设置页略有差异,保持本端既有顺序)。 */
export const SETTINGS_LOCALE_ORDER = [
  'zh-CN',
  'zh-TW',
  'en',
  'ko',
  'ja',
] as const satisfies readonly Locale[]

const LOCALE_LABEL_META: Record<Locale, { key: string; fallback: string }> = {
  'zh-CN': { key: 'legal.supportedRegions.languageZhCN', fallback: LOCALE_NATIVE_NAMES['zh-CN'] },
  'zh-TW': { key: 'legal.supportedRegions.languageZhTW', fallback: LOCALE_NATIVE_NAMES['zh-TW'] },
  en: { key: 'legal.supportedRegions.languageEN', fallback: LOCALE_NATIVE_NAMES.en },
  ko: { key: 'legal.supportedRegions.languageKO', fallback: LOCALE_NATIVE_NAMES.ko },
  ja: { key: 'legal.supportedRegions.languageJA', fallback: LOCALE_NATIVE_NAMES.ja },
}

type Translate = (key: string, fallback: string) => string

/** 小程序设置页语言选项(单点构建,设置首页与用户设置页共用) */
export function buildLocaleOptions(tt: Translate): SharedLocaleOption[] {
  return [
    { value: 'system', label: tt('settings.themeSystem', '跟随系统') },
    ...SETTINGS_LOCALE_ORDER.map((value) => {
      const meta = LOCALE_LABEL_META[value]
      return { value, label: tt(meta.key, meta.fallback) }
    }),
  ]
}

/** 小程序设置页主题选项(单点构建,设置首页与用户设置页共用) */
export function buildThemeOptions(tt: Translate): SharedThemeOption[] {
  return [
    { value: 'light', label: tt('themeToggle.lightMode', '浅色模式') },
    { value: 'dark', label: tt('themeToggle.darkMode', '深色模式') },
    { value: 'system', label: tt('settings.themeSystem', '跟随系统') },
  ]
}
