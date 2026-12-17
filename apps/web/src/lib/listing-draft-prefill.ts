// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 上架草案 → 上架页预填 + 上架前检查清单（2026-12-17，一人公司路线收尾）。
 *
 * 单一真相源：变现面板（MasterMonetizeBoard）写，上架页（/agents/create）读一次即清；
 * 检查清单与预填映射都在这里，面板和页面不各自再算一份。
 *
 * 三条规矩：
 * 1. 只预填上架页真有的栏位（名称 / 简介 / 价格 / 免费开关 / 备注），不碰分类、技能、封面；
 * 2. 备注里按【发布文案】【建议定价】【标签】【交付清单】分块，用户在上架页也能看到全貌；
 * 3. 检查清单缺什么就明说缺什么（金色提示），不把缺项画成绿勾。
 */

export interface ListingDraftLike {
  title: string
  summary: string
  priceMinYuan: number | null
  priceMaxYuan: number | null
  priceBasis: string
  tags: string[]
  copy: string
  delivery: string[]
}

export interface ListingDraftPrefill {
  name: string
  description: string
  price: string
  isFree: boolean
  remark: string
  tags: string[]
}

export interface DraftCheckItem {
  key: string
  label: string
  ok: boolean
  hint?: string
}

export const LISTING_DRAFT_STORAGE_KEY = 'ihui.master.listing-draft-prefill'

/** 价格区间的中文写法（面板、预填备注与检查清单共用这一份）。 */
export function draftPriceRangeText(
  draft: Pick<ListingDraftLike, 'priceMinYuan' | 'priceMaxYuan'>,
): string {
  const { priceMinYuan: min, priceMaxYuan: max } = draft
  if (min !== null && max !== null) return min === max ? `¥${min}` : `¥${min} – ¥${max}`
  if (min !== null) return `¥${min} 起`
  if (max !== null) return `¥${max} 以内`
  return ''
}

/** 把草案映射成上架页表单能直接用的预填值。 */
export function buildListingDraftPrefill(draft: ListingDraftLike): ListingDraftPrefill {
  const positive = [draft.priceMinYuan, draft.priceMaxYuan].filter(
    (n): n is number => n !== null && n > 0,
  )
  const priceNumber = positive.length > 0 ? Math.min(...positive) : 0
  const remarkLines: string[] = []
  if (draft.copy.trim()) remarkLines.push(`【发布文案】\n${draft.copy.trim()}`)
  const priceText = draftPriceRangeText(draft)
  const basis = draft.priceBasis.trim()
  if (priceText) remarkLines.push(`【建议定价】${priceText}${basis ? `（依据：${basis}）` : ''}`)
  else if (basis) remarkLines.push(`【定价依据】${basis}`)
  if (draft.tags.length > 0) remarkLines.push(`【标签】${draft.tags.join(' / ')}`)
  if (draft.delivery.length > 0) {
    remarkLines.push(
      `【交付清单】\n${draft.delivery.map((item, index) => `${index + 1}. ${item}`).join('\n')}`,
    )
  }
  return {
    name: draft.title.trim().slice(0, 100),
    description: draft.summary.trim(),
    price: String(priceNumber),
    isFree: positive.length === 0,
    remark: remarkLines.join('\n'),
    tags: [...draft.tags].slice(0, 6),
  }
}

/** 变现面板「去上架页」时写入本次会话（sessionStorage），只带这一份，不落盘。 */
export function saveListingDraftPrefill(draft: ListingDraftLike): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(
      LISTING_DRAFT_STORAGE_KEY,
      JSON.stringify(buildListingDraftPrefill(draft)),
    )
  } catch {
    // 浏览器不让存（隐私模式或配额满）就当没存：上架页仍可手填，不阻断主流程。
  }
}

/** 上架页读取预填；形状不对或名称为空就当没有，绝不把脏数据填进表单。 */
export function readListingDraftPrefill(): ListingDraftPrefill | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(LISTING_DRAFT_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    const row = parsed as Record<string, unknown>
    const name = typeof row.name === 'string' ? row.name.trim() : ''
    if (!name) return null
    const price = typeof row.price === 'string' && /^\d+(\.\d+)?$/.test(row.price) ? row.price : '0'
    return {
      name: name.slice(0, 100),
      description: typeof row.description === 'string' ? row.description.slice(0, 2000) : '',
      price,
      isFree: row.isFree === true,
      remark: typeof row.remark === 'string' ? row.remark.slice(0, 4000) : '',
      tags: Array.isArray(row.tags)
        ? row.tags.filter((tag): tag is string => typeof tag === 'string').slice(0, 6)
        : [],
    }
  } catch {
    return null
  }
}

/** 上架页读完立即清掉，避免下次新建时又被旧草案覆盖。 */
export function clearListingDraftPrefill(): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(LISTING_DRAFT_STORAGE_KEY)
  } catch {
    // 清不掉不影响使用
  }
}

/**
 * 上架前检查清单：把「这份草案能不能直接搬进上架页」逐条摆出来。
 * 每一项都对应上架页的真实栏位或买家真会看的信息，缺的明说建议怎么补。
 */
export function checkListingDraft(draft: ListingDraftLike): DraftCheckItem[] {
  const items: DraftCheckItem[] = []
  const title = draft.title.trim()
  if (title) {
    items.push({
      key: 'name',
      label: `名称已填：${title.length} 字（上架页名称上限 100 字）`,
      ok: true,
    })
  } else {
    items.push({
      key: 'name',
      label: '名称是空的，上架页必填项过不了',
      ok: false,
      hint: '让总管重新生成一次，或去上架页自己补个名称',
    })
  }

  const summary = draft.summary.trim()
  if (summary) {
    items.push({ key: 'summary', label: `一句话简介已写：${summary.length} 字`, ok: true })
  } else {
    items.push({
      key: 'summary',
      label: '一句话简介没写，上架页描述栏会空着',
      ok: false,
      hint: '补一句「帮谁解决什么问题」，买家一眼能懂',
    })
  }

  const priceText = draftPriceRangeText(draft)
  const hasPrice =
    (draft.priceMinYuan !== null && draft.priceMinYuan > 0) ||
    (draft.priceMaxYuan !== null && draft.priceMaxYuan > 0)
  if (!hasPrice) {
    items.push({
      key: 'price',
      label: '草案没给出大于 0 的定价',
      ok: false,
      hint: '定价由你定：先定个价再上架；想免费送就保留下面的免费开关',
    })
  } else {
    const basis = draft.priceBasis.trim()
    items.push({
      key: 'price',
      label: `建议定价 ${priceText}${basis ? `，依据：${basis}` : ''}`,
      ok: true,
      ...(basis ? {} : { hint: '没写定价依据，上架前自己再核一下值不值这个价' }),
    })
  }

  const copy = draft.copy.trim()
  if (copy) {
    items.push({ key: 'copy', label: '发布文案已写好，可直接贴到内容发布', ok: true })
  } else {
    items.push({
      key: 'copy',
      label: '发布文案没写',
      ok: false,
      hint: '去上架页备注或 /publish/new 自己补一段',
    })
  }

  if (draft.delivery.length > 0) {
    items.push({
      key: 'delivery',
      label: `交付清单 ${draft.delivery.length} 条，买家知道付钱后能拿到什么`,
      ok: true,
    })
  } else {
    items.push({
      key: 'delivery',
      label: '交付清单是空的，买家不知道付钱后能拿到什么',
      ok: false,
      hint: '至少写一条：买家付钱后你交付什么',
    })
  }

  if (draft.tags.length > 0) {
    items.push({
      key: 'tags',
      label: `标签 ${draft.tags.length} 个（上架页没有标签栏，发布内容时可带上）`,
      ok: true,
    })
  } else {
    items.push({
      key: 'tags',
      label: '没给标签（可选）',
      ok: true,
      hint: '发布内容时手动带两三个话题就行',
    })
  }

  return items
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
