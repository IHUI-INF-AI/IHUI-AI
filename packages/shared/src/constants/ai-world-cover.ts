// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 世界（资讯 / 论文 / 工具应用）封面兜底唯一源（Web / RN 同读）。
 *
 * 库里 1 万多条 AI 世界条目没有原图（论文 5191 条全部无图，未分类资讯 3500+ 条无图），
 * 原先卡片直接不显示封面 / 详情显示 Sparkles 占位。这里按内容类型分池，并用条目 id
 * 稳定哈希选图，保证同一内容每次渲染同一张封面；已有原图则原样透传不覆盖。
 * 图片真实落点 = Web `apps/web/public/images/content-covers/`（Pexels 免费图库精选裁剪）。
 * RN 侧在宿主映射层用 `resolveWebAssetUrl` / `toAbsoluteAssetUrl` 拼成绝对地址。
 */
const AI_WORLD_NEWS_COVERS = [
  '/images/content-covers/ai-01.webp',
  '/images/content-covers/ai-02.webp',
  '/images/content-covers/ai-03.webp',
  '/images/content-covers/ai-05.webp',
  '/images/content-covers/code-07.webp',
  '/images/content-covers/art-02.webp',
  '/images/content-covers/robot-02.webp',
  '/images/content-covers/news-01.webp',
] as const

const AI_WORLD_PAPER_COVERS = [
  '/images/content-covers/ai-02.webp',
  '/images/content-covers/ai-05.webp',
  '/images/content-covers/math-01.webp',
  '/images/content-covers/math-02.webp',
  '/images/content-covers/books-01.webp',
  '/images/content-covers/books-04.webp',
  '/images/content-covers/classroom-04.webp',
  '/images/content-covers/server-01.webp',
] as const

const AI_WORLD_TOOL_COVERS = [
  '/images/content-covers/code-01.webp',
  '/images/content-covers/code-04.webp',
  '/images/content-covers/code-07.webp',
  '/images/content-covers/server-01.webp',
  '/images/content-covers/ai-01.webp',
  '/images/content-covers/art-02.webp',
  '/images/content-covers/robot-01.webp',
  '/images/content-covers/marketing-03.webp',
] as const

export const DEFAULT_AI_WORLD_COVER_PATH = AI_WORLD_NEWS_COVERS[0]

/** 条目有原封面用原封面；为空时按内容类型 + 条目 id 稳定选一张站内分类主题图。 */
export function resolveAiWorldCover(
  coverImage?: string | null,
  kind?: string | null,
  seedId?: string | null,
): string {
  const trimmed = coverImage?.trim()
  if (trimmed) return trimmed
  const pool =
    kind === 'paper'
      ? AI_WORLD_PAPER_COVERS
      : kind && kind !== 'news'
        ? AI_WORLD_TOOL_COVERS
        : AI_WORLD_NEWS_COVERS
  if (!seedId) return pool[0]
  let hash = 0
  for (let i = 0; i < seedId.length; i++) {
    hash = (hash * 31 + seedId.charCodeAt(i)) | 0
  }
  return pool[Math.abs(hash) % pool.length] ?? pool[0]
}
