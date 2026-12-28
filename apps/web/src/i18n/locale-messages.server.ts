// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 服务端词库加载(2026-12-14 从 app/layout.tsx 抽出的唯一实现)。
 *
 * 为什么要有这份独立模块:
 * ① 根布局需要它做首帧直出(shared 为底、web 全量合并);
 * ② 切页补词接口(app/api/i18n/slice)需要同一份实现做"按路由切片"。
 * 两处若各自维护 locale→文件 的映射,早晚出现"布局认得的语言、接口不认得"。
 * 只在 server 侧运行(动态 import 的 JSON 进 server bundle,不进客户端公共包)。
 */

import type { AbstractIntlMessages } from 'next-intl'
import { mergeMessages } from '@ihui/i18n/loader'
import type { Messages } from '@ihui/i18n/types'
import type { LocaleCode } from '@/lib/locale-cookie'

type LocaleMessageBundle = {
  shared: AbstractIntlMessages
  full: AbstractIntlMessages
}

// 标签栏标题独立成片：整本 web 词库被并发编辑整体覆盖时，标签标题不会随之丢失。
function withTagsviewTitles(web: Messages, titles: Messages): Messages {
  return mergeMessages(web, { tagsview: { titles } } as unknown as Messages)
}

const LOADERS: Record<string, () => Promise<[Messages, Messages]>> = {
  'zh-CN': async () => [
    (await import('@ihui/i18n/messages/shared/zh-CN.json')).default as Messages,
    withTagsviewTitles(
      (await import('@ihui/i18n/messages/web/zh-CN.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/tagsview-titles/zh-CN.json')).default as Messages,
    ),
  ],
  en: async () => [
    (await import('@ihui/i18n/messages/shared/en.json')).default as Messages,
    withTagsviewTitles(
      (await import('@ihui/i18n/messages/web/en.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/tagsview-titles/en.json')).default as Messages,
    ),
  ],
  ja: async () => [
    (await import('@ihui/i18n/messages/shared/ja.json')).default as Messages,
    withTagsviewTitles(
      (await import('@ihui/i18n/messages/web/ja.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/tagsview-titles/ja.json')).default as Messages,
    ),
  ],
  ko: async () => [
    (await import('@ihui/i18n/messages/shared/ko.json')).default as Messages,
    withTagsviewTitles(
      (await import('@ihui/i18n/messages/web/ko.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/tagsview-titles/ko.json')).default as Messages,
    ),
  ],
  'zh-TW': async () => [
    (await import('@ihui/i18n/messages/shared/zh-TW.json')).default as Messages,
    withTagsviewTitles(
      (await import('@ihui/i18n/messages/web/zh-TW.json')).default as Messages,
      (await import('@ihui/i18n/messages/web/tagsview-titles/zh-TW.json')).default as Messages,
    ),
  ],
}

/** 进程内缓存:同一语言只合并一次(整本合并约 20-40ms,切页接口会高频命中)。 */
const cache = new Map<string, LocaleMessageBundle>()

export async function loadLocaleMessages(locale: LocaleCode): Promise<LocaleMessageBundle | null> {
  const cached = cache.get(locale)
  if (cached) return cached
  const load = LOADERS[locale]
  if (!load) return null
  const [shared, web] = await load()
  const bundle: LocaleMessageBundle = {
    shared: shared as unknown as AbstractIntlMessages,
    full: mergeMessages(shared, web) as unknown as AbstractIntlMessages,
  }
  cache.set(locale, bundle)
  return bundle
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠