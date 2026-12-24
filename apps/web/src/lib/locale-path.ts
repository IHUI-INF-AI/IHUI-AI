import { UI_LOCALES } from '@ihui/types'

/** 去掉语言前缀(app/(main)/en、/ja、/ko、/zh-TW 等是独立目录)，返回站内业务路径 */
export function stripLocalePrefix(pathname: string): string {
  const segments = pathname.split('/').filter(Boolean)
  const first = segments[0]
  if (first && (UI_LOCALES as readonly string[]).includes(first)) {
    return `/${segments.slice(1).join('/')}`
  }
  return pathname || '/'
}
