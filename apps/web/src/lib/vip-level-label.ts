// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 会员档位显示名（2026-12-10 立）
 *
 * 立因：档位名来自数据库 vip_levels.name 单语言字段（如「创作者版 · 月付」），
 * 英文/日/韩态直接取用会露出中文。这里按 levelValue 映射到 vip.tierN，
 * 再按 durationDays 拼周期（vip.cycleMonthly / cycleYearly）；
 * 中文态保持数据库原文，管理后台改档位名仍然生效。
 */
export interface VipLevelLike {
  levelValue: number
  levelName: string
  durationDays?: number | null
  price?: number | null
}

/**
 * 推断档位号（2026-12-10 补丁）：线上 vip_levels 的 level_value 历史数据全部为 1
 * （创作者月付/年付/专业/企业同名同值），单靠它会把所有档都显示成「创作者版」。
 * 优先用可信的 2/3 值，其次按中文档位名关键词识别，最后才回落原值。
 */
export function inferVipTier(level: VipLevelLike): number {
  const v = level.levelValue
  if (Number.isFinite(v) && (v === 2 || v === 3)) return v
  const name = level.levelName ?? ''
  if (name.includes('免费') || name.includes('Free')) return 0
  if (name.includes('企业') || name.includes('Enterprise')) return 3
  if (name.includes('专业') || name.includes('Professional')) return 2
  if (name.includes('创作者') || name.includes('个人') || name.includes('Creator')) return 1
  if (typeof level.price === 'number' && level.price === 0) return 0
  return Number.isFinite(v) && v >= 0 && v <= 3 ? v : -1
}

export function vipLevelLabel(
  level: VipLevelLike,
  isZh: boolean,
  t: (key: string) => string,
): string {
  if (isZh) return level.levelName
  const v = inferVipTier(level)
  const tier = v >= 0 && v <= 3 ? t(`tier${v}`) : level.levelName
  const days = level.durationDays ?? 0
  if (v === 0 || days <= 0) return tier
  return `${tier} · ${days >= 300 ? t('cycleYearly') : t('cycleMonthly')}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
