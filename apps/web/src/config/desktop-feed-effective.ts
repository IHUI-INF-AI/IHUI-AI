// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * desktop-feed-effective.ts — 官网下载链的「生效快照」单一派生点(2026-12-31)。
 *
 * 立因:发版会话在共享旧工作树里跑旧版 desktop-feed-v2.mjs(不带自动同号),1.46.9 / 1.46.10
 * 两版都只烘了 desktop-feed-v2.generated.ts,官网下载页快照慢半拍 ⇒ 线上下载页版本、更新源
 * 版本不同号。快照同步器(desktop-download-snapshot-sync.mjs)负责把仓库快照补齐,本模块是
 * 运行期兜底:只要 v2 快照合法(schema=2 且载荷字段齐全),版本号、Windows 资产与
 * windows-x86_64 更新器条目一律取 v2 同一份数据;macOS 等其它资产原样保留自快照。
 *
 * 消费方:downloads-live.ts(运行期 /downloads.json 与详情页)、downloads.config.ts(底稿/展示)、
 * desktop-feed-live.ts(运行期解析器的回落基准)。三处原本都直接 import DESKTOP_FEED,现在统一
 * 改为 import 本模块的 EFFECTIVE_DESKTOP_FEED —— 不再各自判断 v2,也不新造第二份数据源。
 */
import { DESKTOP_FEED } from './desktop-feed.generated'
import type { DesktopFeed, DesktopFeedAsset } from './desktop-feed.generated'
import { DESKTOP_FEED_V2 } from './desktop-feed-v2.generated'

const SHA256_RE = /^[0-9a-f]{64}$/i

function isWindowsAsset(asset: DesktopFeedAsset): boolean {
  const probe = `${asset.format} ${asset.href}`
  return /windows|\.exe\b/i.test(probe) || /windows-x86_64\.zip/i.test(asset.href)
}

/** v2 快照合法时返回以 v2 为 Windows 真源的生效快照;v2 非法/缺失时原样返回入参快照。 */
export function effectiveDesktopFeed(feed: DesktopFeed): DesktopFeed {
  const v2 = DESKTOP_FEED_V2
  const payload = v2?.payload
  if (!v2 || v2.schema !== 2 || !v2.version || !payload) return feed
  const { url, signature, sha256, size } = payload
  if (!url || !signature || !Number.isFinite(size) || size <= 0 || !SHA256_RE.test(sha256 ?? '')) {
    return feed
  }
  const win: DesktopFeedAsset = {
    href: url,
    sizeBytes: size,
    format: 'Windows ZIP',
    arch: 'x64',
    signature,
    sha256,
  }
  const others = (feed.assets ?? []).filter((asset) => !isWindowsAsset(asset))
  return {
    ...feed,
    version: v2.version,
    assets: [win, ...others],
    updaterPlatforms: {
      ...(feed.updaterPlatforms ?? {}),
      'windows-x86_64': { url, signature, size, sha256 },
    },
  }
}

export const EFFECTIVE_DESKTOP_FEED: DesktopFeed = effectiveDesktopFeed(DESKTOP_FEED)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
