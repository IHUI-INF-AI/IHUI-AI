// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 上架草案：提示词 + 归一化（2026-12-17 立，一人公司变现最后一公里）。
 *
 * 由 `/api/master/monetize-draft` 调用 ai-service 的 LLM 生成，只做两件事：
 * 1. 给模型一份固定的「上架草案」JSON 口径；
 * 2. 把模型返回的脏数据收成前端能直接展示/复制的形状 —— 缺标题又缺简介的整份判 null，
 *    价格区间颠倒自动调正，标签/交付清单去重截断。
 *
 * 硬规矩（与 master.md「一人公司」同口径）：草案只依据老板给的产物清单与在编数来写，
 * 不编收入/销量/案例；定价只是建议区间；对外发送、上架、收款一律由老板在页面自己点。
 */

export interface ListingDraft {
  /** 上架名称（4–20 字，像商品名，不拿文件名凑） */
  title: string
  /** 一句话简介（说清帮谁解决什么） */
  summary: string
  /** 建议定价区间下限（元）；模型没给就是 null，不拿 0 冒充 */
  priceMinYuan: number | null
  /** 建议定价区间上限（元） */
  priceMaxYuan: number | null
  /** 定价依据（只依据给定事实，不编） */
  priceBasis: string
  /** 3–5 个短标签 */
  tags: string[]
  /** 一段可直接复制发布的文案 */
  copy: string
  /** 交付清单（2–4 条） */
  delivery: string[]
}

/** 交给模型的系统提示：只返回 JSON，字段与归一化口径一一对应。 */
export const MONETIZE_DRAFT_SYSTEM_PROMPT =
  '你在帮一位老板把他手里的 AI 产出写成一份可以直接拿去上架的商品草案。全程用中文，口语直白，不堆术语。' +
  '只返回 JSON：{"title":"上架名称（中文，4–20 字，像商品名，不要拿文件名凑）","summary":"一句话简介（25–60 字，说清帮谁解决什么问题）","priceMinYuan":99,"priceMaxYuan":299,"priceBasis":"定价依据（30–80 字，只依据给定事实与同类常见区间，说明这是建议价）","tags":["3–5 个短标签"],"copy":"一段可直接复制发布的文案（80–160 字，口语，不夸大、不承诺收益、不编数字）","delivery":["2–4 条交付清单，每条一句话"]}。' +
  '硬规矩：只依据用户给的产物清单、在编人数和上架数字来写；没给的信息不要编（尤其是收入、销量、客户案例、用户评价）；定价只能是建议区间，最终价格由老板在页面上定；不要替老板执行任何发送、上架、收款动作。' +
  '如果用户给了 focusName（老板点名主推的那一份产物），整份草案就围绕这一份来写：名称、简介、交付清单都要和它对应，定价依据里说清为什么是它；没有 focusName 就从产物清单里自己挑最好卖的一份。'

function toText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function toYuan(value: unknown): number | null {
  const n =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim()
        ? Number(value)
        : NaN
  if (!Number.isFinite(n) || n < 0) return null
  return Math.min(9_999_999, Math.round(n))
}

/** 把模型返回的任意形状收成一份可展示的草案；没有可用内容时返回 null。 */
export function normalizeListingDraft(raw: unknown): ListingDraft | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  const title = toText(row.title, 40)
  const summary = toText(row.summary, 200)
  if (!title && !summary) return null

  let priceMinYuan = toYuan(row.priceMinYuan)
  let priceMaxYuan = toYuan(row.priceMaxYuan)
  if (priceMinYuan !== null && priceMaxYuan !== null && priceMaxYuan < priceMinYuan) {
    ;[priceMinYuan, priceMaxYuan] = [priceMaxYuan, priceMinYuan]
  }

  const tags: string[] = []
  const rawTags = Array.isArray(row.tags) ? row.tags : []
  for (const item of rawTags) {
    const tag = toText(item, 12)
    if (tag && !tags.includes(tag)) tags.push(tag)
    if (tags.length >= 6) break
  }

  const delivery = (Array.isArray(row.delivery) ? row.delivery : [])
    .map((item) => toText(item, 200))
    .filter(Boolean)
    .slice(0, 6)

  return {
    title,
    summary,
    priceMinYuan,
    priceMaxYuan,
    priceBasis: toText(row.priceBasis, 300),
    tags,
    copy: toText(row.copy, 600),
    delivery,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
