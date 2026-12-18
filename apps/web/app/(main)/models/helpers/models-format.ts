// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 上下文长度的展示口径（单一实现，2026-12-15 立）。
 *
 * 病灶：ModelsMarketplace 与 ModelDetailDialog 各写了一份 `formatContext(n: number)`，
 * 内部直接 `String(n)`；而上游 `/api/llm/models` 的部分渠道（Cloudflare Workers AI、
 * Pollinations 等聚合来源）根本不返回 `context_length`，透传进来就是 undefined，
 * 页面上于是出现「上下文长度 undefined」——用户看到的是一句技术垃圾，不是信息。
 *
 * 口径：拿不到就老实显示「—」，不猜、不编、不显示 0；有值才做 K/M 归一。
 */
export function formatContextLength(n: number | null | undefined): string {
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return '—'
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`
  if (n >= 1000) return `${Math.round(n / 1000)}K`
  return String(n)
}

/**
 * 「免费模型」的唯一判据(2026-12-15 立,单一真相源;同日二修:含限流免费渠道)。
 *
 * 病灶:同一个判据曾散在三处 —— `PageClient` 统计卡 `freeCount`、`ModelsMarketplace`
 * 的 `freeTotal`(工具栏「N 个免费」)与 quickFilter `'free'`。三份一旦漂开,就会出现
 * 「统计卡说 免费 0、列表里躺着一条写着免费」这种自己打自己的页面。
 *
 * 口径(用户视角 = 用起来要不要花钱,不是渠道形态):
 * - 未上中转站(平台/号池直连):`inputPrice === 0` 即免费 —— 上游没标 token 价,
 *   免费额度与限流渠道都走这条(Pollinations 这类「每 45 秒 1 次」是典型)。
 * - 已上中转站(`relayPublic`):一律以**用户实付价**为准 —— `inputPrice` 的 0 只代表
 *   「上游没有 token 标价」,中转站已经给出真实计价,不能拿它当免费。
 *   - token 档:实付 `relayEffectiveInputPricePer1k ?? relayInputPricePer1k === 0` ⇒ 免费
 *     (`openai-fast` 官方参考价 4.32 分/千、实付 0,就属这一族);
 *   - 按张/按秒(`per_image`/`per_video`):`relayPerUnitPriceCents === 0` ⇒ 免费,
 *     有单价一律不免费;
 *   - 按次/动态成本(`per_call`/`dynamic_cost`):没有固定单位价,一律不判免费。
 */
export function isFreeModel(m: {
  inputPrice?: number | null
  relayPublic?: boolean
  relayBillingMode?: 'token' | 'per_call' | 'per_image' | 'per_video' | 'dynamic_cost'
  relayPerUnitPriceCents?: number | null
  relayInputPricePer1k?: number | null
  relayEffectiveInputPricePer1k?: number | null
}): boolean {
  if (m.relayPublic) {
    const mode = m.relayBillingMode
    if (mode === 'per_image' || mode === 'per_video') return (m.relayPerUnitPriceCents ?? 0) === 0
    if (mode === 'per_call' || mode === 'dynamic_cost') return false
    const paid = m.relayEffectiveInputPricePer1k ?? m.relayInputPricePer1k
    if (typeof paid === 'number' && Number.isFinite(paid)) return paid === 0
    return (m.inputPrice ?? 0) === 0
  }
  return (m.inputPrice ?? 0) === 0
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
