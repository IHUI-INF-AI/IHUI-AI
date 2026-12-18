// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 技能市场(SkillMarket)宿主壳的归一化唯一出口。
 *
 * 立因(2026-12-13):两个宿主壳(`SkillMarketListScreen` / `SkillMarketDetailScreen`)里,
 * `RawMarketEntry` 接口、`toNumber` / `toText` / `toTextArray` 与 `toEntry` 四段
 * 逐字相同(合计约 46 行 × 2)。这是同一条口径 —— Redis JSON 累积写入,用户上架与
 * 内部自进化同步两条写路径都可能只带部分列、历史条目更缺后加字段,所以**全字段按 unknown 读,
 * 缺失即 0 / 空数组 / 空串**,不让一个缺字段的条目把整屏渲染成 NaN 或 undefined。
 * 这条口径散在两处,改一处必漂。
 *
 * 归一目标 `SkillMarketEntryView` 取自 `@ihui/types`(web 侧
 * `apps/web/app/(main)/skills-market/PageClient.tsx` 同用),不接受第二份形状声明。
 *
 * 域边界提醒:本模块只服务 `GET /api/skills/market`(自进化技能市场)。
 * `AiSkill` / `AiSkillDetail`(`GET /api/ai-skills`)是另一个域,字段与后端实现都不同,
 * 不得互相复用 —— 见 2026-10-25 跨端工单第 10 行。
 */
import type { SkillMarketEntryView } from '@ihui/types'

/** 裸条目形状:两条写路径都可能只带部分列,历史条目还会缺后加字段 */
export interface RawMarketEntry {
  name?: unknown
  description?: unknown
  tags?: unknown
  author?: unknown
  version?: unknown
  license?: unknown
  installCount?: unknown
  rating?: unknown
  ratingCount?: unknown
  updatedAt?: unknown
}

/** 分页总数等标量也走这条口径:后端 Redis 里可能是字符串、也可能是缺字段 */
export function toNumber(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : 0
}

function toText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function toTextArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
}

export function toEntry(raw: RawMarketEntry): SkillMarketEntryView {
  return {
    name: toText(raw.name),
    description: toText(raw.description),
    tags: toTextArray(raw.tags),
    author: toText(raw.author),
    version: toText(raw.version),
    license: toText(raw.license),
    installCount: toNumber(raw.installCount),
    rating: toNumber(raw.rating),
    ratingCount: toNumber(raw.ratingCount),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
