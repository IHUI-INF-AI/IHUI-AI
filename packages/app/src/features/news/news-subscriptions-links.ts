// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-subscriptions-rn-20261221

import type { NewsFeedLink } from '@ihui/shared/news'
import { buildSiteShareUrl } from '@ihui/shared/share'

/** 取订阅条目的可打开绝对地址；后端未带 url 时按站点根补全。 */
export function absoluteFeedLinkUrl(link: NewsFeedLink): string {
  if (link.url) return link.url
  return link.path ? buildSiteShareUrl(link.path) : ''
}

/** 把发现入口路径补全为绝对地址，已带域名则原样返回。 */
export function absoluteDiscoveryUrl(value: string, fallbackPath: string): string {
  if (!value) return buildSiteShareUrl(fallbackPath)
  return value.startsWith('/') ? buildSiteShareUrl(value) : value
}