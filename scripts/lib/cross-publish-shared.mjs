// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:placeholder

/**
 * 站外发布（dev.to / Hashnode）共用的站点常量与文末署名。
 *
 * 立因（2026-12-15 重复实现治理·第 52 批）：两个 cross-publish 脚本各带一份
 * 逐字相同的 SITE_URL / GITHUB_URL 常量与 buildFooter。署名里的站点域名和仓库
 * 地址一旦改，两边不同步就会出现"dev.to 指新站、Hashnode 指旧站"的分叉。
 */

export const SITE_URL = process.env.SITE_URL || 'https://aizhs.top'
export const GITHUB_URL = 'https://github.com/IHUI-INF-AI/IHUI-AI'

/** 文末英文署名：原文出处指向本站博客 + GitHub 仓库。 */
export function buildFooter(slug) {
  return (
    `\n\n---\n\n` +
    `*This article was originally published on the ` +
    `[IHUI AI Blog](${SITE_URL}/blog/${slug}). ` +
    `Follow us on [GitHub](${GITHUB_URL}) for more AI engineering content.*\n`
  )
}