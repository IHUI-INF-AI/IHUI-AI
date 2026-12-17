// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 一人公司 · 变现路径与上架草案纯逻辑（2026-12-17 上收成单一真相源）。
 *
 * Web 的 MasterMonetizeBoard、上架页预填（listing-draft-prefill）与 RN 变现路径屏共用这一份：
 * - 三路数据（在编花名册 / 产物库 / 市场上架）各自成败，读不到就整段不写，绝不补 0；
 * - 话术里只带现读到的真实数字与产物名，不拿 0 或猜测顶上；
 * - 对外动作不代按：只出方案、清单与提示，最后一步由用户自己在页面确认。
 */

/** 递给总管的变现方案话术：要能落地、只出方案、不替他执行对外动作。 */
export const MONETIZE_PROMPT_BASE =
  '帮我出变现方案：先读经营账本和我的产物，从最近做出来的东西和在编的智能体里挑 1 个最容易卖出去的，写清卖点、建议定价区间与依据、交付清单、发布文案，以及收款与交付步骤。只出方案，不要替我发送、上架或收款；涉及对外动作的地方告诉我该去哪个页面点什么。'

export type LoadState<T> = { status: 'loading' } | { status: 'ok'; data: T } | { status: 'error' }

export interface ArtifactItem {
  name: string
  kind: string
  createdAt: string
}

export interface ArtifactSummary {
  total: number
  latestName: string
  items: ArtifactItem[]
}

export interface MarketSummary {
  published: number
  pending: number
}

/** 上架草案：与后端 /api/master/monetize-draft 的归一化形状同一份字段。 */
export interface ListingDraft {
  title: string
  summary: string
  priceMinYuan: number | null
  priceMaxYuan: number | null
  priceBasis: string
  tags: string[]
  copy: string
  delivery: string[]
}

export type DraftState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ok'; data: ListingDraft }
  | { status: 'empty' }
  | { status: 'error' }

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

/** 把草案拼成一段可直接粘贴进上架页的纯文本（一键复制用）。 */
export function draftToText(draft: ListingDraft): string {
  const lines: string[] = []
  if (draft.title) lines.push(`【上架名称】${draft.title}`)
  if (draft.summary) lines.push(`【一句话简介】${draft.summary}`)
  const price = draftPriceRangeText(draft)
  if (price) {
    lines.push(`【建议定价】${price}${draft.priceBasis ? `（依据：${draft.priceBasis}）` : ''}`)
  } else if (draft.priceBasis) {
    lines.push(`【定价依据】${draft.priceBasis}`)
  }
  if (draft.tags.length > 0) lines.push(`【标签】${draft.tags.join(' / ')}`)
  if (draft.copy) lines.push(`【发布文案】${draft.copy}`)
  if (draft.delivery.length > 0) {
    lines.push('【交付清单】')
    draft.delivery.forEach((item, index) => lines.push(`${index + 1}. ${item}`))
  }
  return lines.join('\n')
}

/**
 * 把面板里已经现读到的真实数字附在话术后面（2026-12-17）。
 *
 * 总管的工具面里没有「列我全部产物」这一项，光说「读我的产物」它可能拿不到；
 * 面板这边刚读到的清单原样递过去，方案才落在真东西上。
 * 读不到的那一节整段不写，不拿 0 或猜测顶上。
 */
export function buildMonetizePrompt(input: {
  artifacts: LoadState<ArtifactSummary>
  staffTotal: number | null
  market: LoadState<MarketSummary>
  focusName?: string
}): string {
  const lines: string[] = []
  if (input.staffTotal !== null) lines.push(`- 在编数字员工：${input.staffTotal} 个`)
  if (input.focusName) lines.push(`- 我点名主推的产物：《${input.focusName}》，请优先围绕它出方案`)
  if (input.artifacts.status === 'ok') {
    const { total, items } = input.artifacts.data
    if (total === 0) {
      lines.push('- 产物库：暂时还是空的，先别硬推变现')
    } else if (items.length > 0) {
      lines.push(`- 产物库共 ${total} 份，最近几份是：`)
      items.forEach((item, index) => {
        const meta = [item.kind, item.createdAt ? item.createdAt.slice(0, 10) : '']
          .filter(Boolean)
          .join('，')
        lines.push(`  ${index + 1}.《${item.name}》${meta ? `（${meta}）` : ''}`)
      })
    } else {
      lines.push(`- 产物库里有 ${total} 份交付物`)
    }
  }
  if (input.market.status === 'ok') {
    lines.push(
      `- 智能体市场：已上架 ${input.market.data.published} 个，待审 ${input.market.data.pending} 个`,
    )
  }
  if (lines.length === 0) return MONETIZE_PROMPT_BASE
  return `${MONETIZE_PROMPT_BASE}\n\n【我这边的真实情况】\n${lines.join('\n')}`
}

/**
 * 上架后跟进话术：让总管排每天 20:00 的复盘提醒。
 * 只建提醒，不替老板发消息、上架或收款。
 */
export function buildFollowupPrompt(productName: string): string {
  const name = productName.trim() || '刚上架的智能体'
  return `我刚给《${name}》做完了上架准备。请用定时任务（schedule）工具建一个每天 20:00 的提醒，标题「上架跟进」，提醒内容：复盘《${name}》今天的曝光、咨询与成交，并给我今天能做的 1 个改进动作。不要替我发消息、上架或收款；建完告诉我建了什么、以后怎么改时间或关掉。`
}

/**
 * 解析产物库接口（`/api/artifacts?page=1&pageSize=6`）的返回。
 * 形状不对就当 0 条（调用方会显示总数 0 与空态文案）。
 */
export function parseArtifactSummary(res: unknown): ArtifactSummary {
  const body = (res && typeof res === 'object' ? res : {}) as {
    list?: Array<{ name?: unknown; kind?: unknown; created_at?: unknown }>
    total?: unknown
  }
  const total = typeof body.total === 'number' ? body.total : 0
  const rows = Array.isArray(body.list) ? body.list : []
  const items: ArtifactItem[] = rows
    .map((row) => ({
      name: typeof row?.name === 'string' ? row.name : '',
      kind: typeof row?.kind === 'string' ? row.kind : '',
      createdAt: typeof row?.created_at === 'string' ? row.created_at : '',
    }))
    .filter((item) => item.name)
  return { total, latestName: items[0]?.name ?? '', items }
}

/** 数我自己的市场上架记录：已上架与待审各几个。 */
export function parseMarketSummary(res: unknown): MarketSummary {
  const body = (res && typeof res === 'object' ? res : {}) as {
    list?: Array<{ status?: unknown }>
  }
  const rows = Array.isArray(body.list) ? body.list : []
  let published = 0
  let pending = 0
  for (const row of rows) {
    if (row?.status === 'published') published += 1
    else if (row?.status === 'pending') pending += 1
  }
  return { published, pending }
}

/** 市场上架记录那一格的说明文案（读不到不画 0）。 */
export function marketCaption(market: LoadState<MarketSummary>): string {
  if (market.status === 'ok') {
    return `已上架 ${market.data.published} 个 · 待审 ${market.data.pending} 个`
  }
  if (market.status === 'loading') return '正在读上架记录…'
  return '上架记录暂时读不到，进去看看'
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
      hint: '去上架页备注或内容发布页自己补一段',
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
