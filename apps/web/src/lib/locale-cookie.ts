// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 语言偏好的 **SSR 可见真值源**(2026-09-22 立)
 *
 * 本站语言是客户端驱动的(`useLanguageStore` + `I18nProvider`,见 app/layout.tsx 注释),
 * 服务端渲染时读不到 localStorage ⇒ `<html lang>` 只能写死 zh-CN。而 `lang` 不是装饰:
 * `src/lib/number-format.ts` 与 ai-news 4 个组件都拿 `document.documentElement.lang` 当取词口径,
 * 搜索引擎/读屏也按它判定语种。故把偏好**同时镜像进 cookie**,layout 才能首帧就渲染正确 lang。
 *
 * 键名沿用仓库既有写入口径 `locale`(**不另起新名**,否则历史 cookie 与新 cookie 会分叉)。
 * 本文件刻意不 import zustand:它要同时被 RSC(layout.tsx)与客户端 store 引用。
 */

import { safeDecodeURIComponent } from '@ihui/shared/utils/safe-decode-uri'
import { DEFAULT_LOCALE, isLocale, type Locale } from '@ihui/types'

export type LocaleCode = Locale

export const LOCALE_COOKIE = 'locale'

/**
 * cookie 来源标记(2026-12-30 根治繁体残留):只有带来源标记的 cookie 才可信。
 * - user:用户明确在语言菜单选择过,长期按该语言渲染;
 * - system:当前是跟随系统得到的渲染缓存,下次 SSR 仍按请求头 Accept-Language 现算;
 * - 缺省/非法(旧版本遗留、共享浏览器测试残留):一律不信任,按浏览器/请求语言重新解析。
 */
export const LOCALE_SOURCE_COOKIE = 'locale_source'

export type LocaleSource = 'user' | 'system'

export function isLocaleSource(value: unknown): value is LocaleSource {
  return value === 'user' || value === 'system'
}

export { UI_LOCALES as SUPPORTED_LOCALES } from '@ihui/types'

export { DEFAULT_LOCALE }

/** 校验任意来源(RSC cookie 值)的字符串是否为受支持语言 */
export function isSupportedLocale(value: unknown): value is LocaleCode {
  return isLocale(value)
}

/**
 * 写 cookie:`path=/` 全站可读,`max-age=1 年` 与 localStorage 偏好同寿命,
 * `samesite=lax` 跟随本站会话 cookie 口径(跨站子请求不带,避免偏好被第三方页读出)。
 * source 标记必须与 locale 同写,否则 SSR 会把缓存当用户显式选择。
 */
export function writeLocaleCookie(locale: LocaleCode, source: LocaleSource = 'user'): void {
  if (typeof document === 'undefined') return
  document.cookie = `${LOCALE_COOKIE}=${locale};path=/;max-age=31536000;samesite=lax`
  document.cookie = `${LOCALE_SOURCE_COOKIE}=${source};path=/;max-age=31536000;samesite=lax`
}

/** 读 SSR 侧可见的语言 cookie(无 cookie / 服务端渲染返回 undefined) */
export function readLocaleCookie(): string | undefined {
  if (typeof document === 'undefined') return undefined
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([^;]+)`))
  const raw = match?.[1]
  return raw ? safeDecodeURIComponent(raw) : undefined
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
