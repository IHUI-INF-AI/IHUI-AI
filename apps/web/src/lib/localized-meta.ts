// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { cookies } from 'next/headers'

/**
 * 2026-12-11: 页面 metadata 的按语言判断与生成出口(服务端)。
 *
 * 全站静态 metadata 是构建期中文(NEXT metadata 与 next-intl 解耦)；需要按用户语言
 * 输出 title/description 的页面在 generateMetadata 里调用 localizedMeta()，
 * 读 cookie 偏好返回对应语言(zh / zh-TW / en / ja / ko 五语言齐备)。
 * 读不到 cookie(静态导出/异常)按中文处理，保持原行为不变。
 */

export type LocaleKey = 'zh' | 'zh-TW' | 'en' | 'ja' | 'ko'

export async function readPreferredLocale(): Promise<LocaleKey> {
  try {
    const value = (await cookies()).get('locale')?.value
    if (value === 'en' || value === 'ja' || value === 'ko' || value === 'zh-TW') return value
    return 'zh'
  } catch {
    return 'zh'
  }
}

export async function isNonZhPreferred(): Promise<boolean> {
  return (await readPreferredLocale()) !== 'zh'
}

export interface LocalizedMetaInput {
  title: Record<LocaleKey, string>
  description?: Record<LocaleKey, string>
  /** 规范链接（只写一次即可，与语言无关）。2026-12-11 第二批：公开页统一从 public-page-meta 取。 */
  canonical?: string
  robotsNoindex?: boolean
}

function pick<T>(table: Record<LocaleKey, T>, locale: LocaleKey): T {
  return table[locale] ?? table.zh
}

export async function localizedMeta(input: LocalizedMetaInput): Promise<Metadata> {
  const locale = await readPreferredLocale()
  const title = pick(input.title, locale)
  const description = input.description ? pick(input.description, locale) : undefined
  // 2026-12-11：用 absolute 保证标题严格等于本表文案。
  // 字符串 title 会被最近祖先 layout 的 template 再套一层 `%s | IHUI AI`，
  // 而本表每条文案已自带品牌后缀，直接输出会变成双后缀。
  const metadata: Metadata = { title: { absolute: title } }
  if (description) {
    metadata.description = description
    // 2026-12-11：按语言生成 og:title / og:description，避免分享卡片仍是构建期中文。
    metadata.openGraph = {
      title,
      description,
      type: 'website',
      images: [{ url: '/images/logo.png?v=20261213c', width: 1200, height: 630, alt: title }],
    }
  }
  if (input.canonical) metadata.alternates = { canonical: input.canonical }
  if (input.robotsNoindex) metadata.robots = { index: false, follow: false }
  return metadata
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
