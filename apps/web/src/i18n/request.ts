// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { getRequestConfig } from 'next-intl/server'
import type { AbstractIntlMessages } from 'next-intl'
import { mergeMessages } from '@ihui/i18n/loader'
import type { Messages } from '@ihui/i18n/types'
import { makeMessageFallback, reportI18nError } from './fallback'
// 2026-07-25 i18n 单一来源:翻译文件迁移到 @ihui/i18n/messages/{shared,web}/
// 阶段 2:用 mergeMessages 合并 shared + web(端 key 覆盖 shared,功能无变化)
import sharedZhCN from '@ihui/i18n/messages/shared/zh-CN.json'
import webZhCN from '@ihui/i18n/messages/web/zh-CN.json'
// 标签栏标题独立成片：整本 web 词库被并发编辑整体覆盖时，标签标题不会随之丢失。
import tagsviewTitlesZhCN from '@ihui/i18n/messages/web/tagsview-titles/zh-CN.json'

// 2026-12-20 服务端词库单语言化：下方 locale 一直写死 'zh-CN'（其余 4 种语言由客户端 I18nProvider
// 按需加载），旧版却静态 import 5 语言 × 2 本共 10 份 JSON（每份 1.3~1.6MB）并逐本合并，
// 进程启动与内存都白背约 15MB 死数据。现在只保留实际使用的 zh-CN，且整本合并只在模块加载时做一次。
const messages = mergeMessages(
  sharedZhCN as unknown as Messages,
  mergeMessages(
    webZhCN as unknown as Messages,
    { tagsview: { titles: tagsviewTitlesZhCN } } as unknown as Messages,
  ),
) as unknown as AbstractIntlMessages

export default getRequestConfig(async () => {
  // A 套壳方案:output:export 不支持 cookies() 动态服务端 API
  // 构建时用默认 locale(zh-CN),客户端 locale 切换通过 NextIntlClientProvider 动态 messages 加载
  const locale = 'zh-CN'
  // 服务端同样要兜底(2026-11-23):只给客户端挂 getMessageFallback 时,SSR 首帧仍会把
  // `nav.hrGroup` / `appearanceSettings.autoContrastHint` 这类键路径写进 HTML。
  return {
    locale,
    // 显式 timeZone 避免 next-intl dev 模式 ENVIRONMENT_FALLBACK 错误(SSR/CSR 时区不一致)
    timeZone: 'Asia/Shanghai',
    // next-intl AbstractIntlMessages 类型不接受数组(string[]),但运行时支持;用 as never 绕过类型限制
    messages: messages as never,
    onError: reportI18nError,
    getMessageFallback: makeMessageFallback(messages),
  }
})
