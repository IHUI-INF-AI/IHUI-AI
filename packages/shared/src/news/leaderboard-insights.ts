// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型榜情报口径（共享层唯一实现，Web / API / Markdown 同源）：
 * 切片（全部 / 开源权重 / 国产模型 / 低价档 / 高性价比）、厂商索引、口径说明与 Markdown 导出。
 * 不抓第三方新数据、不编造分数，只对现有模型榜条目做透明聚合与换算。
 */

export interface LeaderboardInsightEntry {
  id: string
  modelId?: string
  modelName: string
  vendor: string
  category: string
  subcategory?: string | null
  arenaScore?: number | null
  arenaRank?: number | null
  inputPrice?: string | null
  outputPrice?: string | null
  license?: string | null
  contextWindow?: string | null
  isOverall?: boolean
  updatedAt?: string | Date | null
}

export type LeaderboardSliceKey = 'all' | 'open-source' | 'domestic' | 'low-cost' | 'value'

export interface LeaderboardSliceDef {
  key: LeaderboardSliceKey
  label: string
  description: string
}

export const LEADERBOARD_SLICES: readonly LeaderboardSliceDef[] = [
  { key: 'all', label: '全部模型', description: '当前分类下全部榜单模型' },
  { key: 'open-source', label: '开源权重', description: '许可证为开源（开源 / Open / Apache / MIT 等）的模型' },
  { key: 'domestic', label: '国产模型', description: '国产厂商发布或开源的模型' },
  { key: 'low-cost', label: '低价档', description: '输入价折合不超过 $3 / 百万 tokens（含免费与 ¥ 价格换算）' },
  { key: 'value', label: '高性价比', description: 'Arena 分 ÷ max(输入价 USD, 0.5)，分数越高越划算' },
]

/** 国产模型厂商（按模型榜实际厂商标识 + 常见中文别名兜底）。 */
const DOMESTIC_VENDOR_KEYS = new Set([
  'deepseek',
  '深度求索',
  'qwen',
  'alibaba',
  'alibaba-ath',
  'aliyun',
  '阿里',
  '通义',
  'moonshot',
  'kimi',
  '月之暗面',
  'minimax',
  'zhipu',
  'z.ai',
  '智谱',
  'bytedance',
  '字节跳动',
  'baidu',
  '百度',
  'tencent',
  '腾讯',
  'hunyuan',
  '混元',
  'iflytek',
  '科大讯飞',
  'stepfun',
  '阶跃星辰',
  '01.ai',
  'zero one',
  'baichuan',
  '百川',
  'xiaomi',
  '小米',
  'ant group',
  '蚂蚁',
  'sensetime',
  '商汤',
  'baai',
  '智源',
])

export function isLeaderboardDomesticVendor(vendor: string | null | undefined): boolean {
  const key = String(vendor ?? '').trim().toLowerCase()
  if (!key) return false
  if (DOMESTIC_VENDOR_KEYS.has(key)) return true
  return Array.from(DOMESTIC_VENDOR_KEYS).some((item) => item.length >= 2 && key.includes(item))
}

export function isLeaderboardOpenWeights(license: string | null | undefined): boolean {
  const text = String(license ?? '').trim().toLowerCase()
  if (!text) return false
  return (
    text.includes('开源') ||
    text.includes('open') ||
    text.includes('apache') ||
    text.includes('mit') ||
    text.includes('llama') ||
    text.includes('gemma') ||
    text.includes('qwen') ||
    text.includes('deepseek')
  )
}

export interface ParsedLeaderboardPrice {
  /** 原始展示值 */
  raw: string
  /** 折算成美元 / 百万 tokens 后的数值；非数字价（空 / N/A / 开源）为 null */
  usd: number | null
  /** 明确标注 0 元或免费 */
  free: boolean
  /** 展示为「开源」而非数字价格 */
  open: boolean
}

const USD_CNY_RATE = 7.2

/** 解析模型榜价格字符串：支持 $5、¥3、USD 5、CNY 3、免费、开源、N/A 等形态。 */
export function parseLeaderboardPrice(value: string | null | undefined): ParsedLeaderboardPrice {
  const raw = String(value ?? '').trim()
  if (!raw || raw === '-' || /^n\/?a$/i.test(raw)) return { raw, usd: null, free: false, open: false }
  if (raw.includes('开源') || /^open/i.test(raw)) return { raw, usd: null, free: false, open: true }
  if (raw.includes('免费') || /^free$/i.test(raw)) return { raw, usd: 0, free: true, open: false }
  const match = raw.match(/(\d+(?:\.\d+)?)/)
  if (!match) return { raw, usd: null, free: false, open: false }
  const amount = Number(match[1])
  if (!Number.isFinite(amount)) return { raw, usd: null, free: false, open: false }
  const isCny = /[¥￥元]|cny|rmb/i.test(raw)
  const usd = isCny ? amount / USD_CNY_RATE : amount
  return { raw, usd: Math.round(usd * 100) / 100, free: usd === 0, open: false }
}

export interface LeaderboardEntryTraits {
  openWeights: boolean
  domestic: boolean
  inputUsd: number | null
  outputUsd: number | null
  /** 高性价比得分 = arenaScore ÷ max(inputUsd, 0.5)；缺分数或缺数字价时为 null */
  valueScore: number | null
}

export function leaderboardEntryTraits(entry: LeaderboardInsightEntry): LeaderboardEntryTraits {
  const input = parseLeaderboardPrice(entry.inputPrice)
  const output = parseLeaderboardPrice(entry.outputPrice)
  const score = typeof entry.arenaScore === 'number' && Number.isFinite(entry.arenaScore) ? entry.arenaScore : null
  const valueScore =
    score !== null && input.usd !== null ? Math.round((score / Math.max(input.usd, 0.5)) * 10) / 10 : null
  return {
    openWeights: isLeaderboardOpenWeights(entry.license),
    domestic: isLeaderboardDomesticVendor(entry.vendor),
    inputUsd: input.usd,
    outputUsd: output.usd,
    valueScore,
  }
}

/** 应用切片筛选；保持入参顺序，实际排序交给调用方。 */
export function applyLeaderboardSlice<T extends LeaderboardInsightEntry>(
  entries: readonly T[],
  slice: LeaderboardSliceKey,
): T[] {
  if (slice === 'all') return [...entries]
  return entries.filter((entry) => {
    const traits = leaderboardEntryTraits(entry)
    if (slice === 'open-source') return traits.openWeights
    if (slice === 'domestic') return traits.domestic
    if (slice === 'low-cost') return traits.inputUsd !== null && traits.inputUsd <= 3
    return traits.valueScore !== null
  })
}

export interface LeaderboardVendorIndexRow {
  vendor: string
  count: number
  categories: string[]
  bestRank: number | null
  bestModel: string
  avgScore: number | null
  openCount: number
  domestic: boolean
}

/** 厂商索引：按厂商聚合条数、覆盖分类、最好名次、均分、开源数量与是否国产。 */
export function buildLeaderboardVendorIndex(
  entries: readonly LeaderboardInsightEntry[],
): LeaderboardVendorIndexRow[] {
  const byVendor = new Map<string, LeaderboardInsightEntry[]>()
  for (const entry of entries) {
    if (entry.isOverall) continue
    const vendor = entry.vendor?.trim()
    if (!vendor) continue
    const list = byVendor.get(vendor) ?? []
    list.push(entry)
    byVendor.set(vendor, list)
  }
  const rows: LeaderboardVendorIndexRow[] = []
  for (const [vendor, list] of byVendor) {
    let bestRank: number | null = null
    let bestModel = list[0]?.modelName ?? ''
    let bestScore = -Infinity
    let scoreSum = 0
    let scoreCount = 0
    let openCount = 0
    const categories = new Set<string>()
    for (const entry of list) {
      if (entry.category) categories.add(entry.category)
      if (typeof entry.arenaRank === 'number' && Number.isFinite(entry.arenaRank)) {
        if (bestRank === null || entry.arenaRank < bestRank) {
          bestRank = entry.arenaRank
          bestModel = entry.modelName
        }
      }
      if (typeof entry.arenaScore === 'number' && Number.isFinite(entry.arenaScore)) {
        scoreSum += entry.arenaScore
        scoreCount += 1
        if (entry.arenaScore > bestScore) {
          bestScore = entry.arenaScore
          if (bestRank === null) bestModel = entry.modelName
        }
      }
      if (isLeaderboardOpenWeights(entry.license)) openCount += 1
    }
    rows.push({
      vendor,
      count: list.length,
      categories: Array.from(categories).sort(),
      bestRank,
      bestModel,
      avgScore: scoreCount > 0 ? Math.round(scoreSum / scoreCount) : null,
      openCount,
      domestic: isLeaderboardDomesticVendor(vendor),
    })
  }
  rows.sort((a, b) => {
    if (a.bestRank !== null && b.bestRank !== null && a.bestRank !== b.bestRank) return a.bestRank - b.bestRank
    if (a.bestRank !== null && b.bestRank === null) return -1
    if (a.bestRank === null && b.bestRank !== null) return 1
    if ((b.avgScore ?? -1) !== (a.avgScore ?? -1)) return (b.avgScore ?? -1) - (a.avgScore ?? -1)
    return b.count - a.count
  })
  return rows
}

export interface LeaderboardInsightsSummary {
  total: number
  openWeights: number
  domestic: number
  lowCost: number
  valued: number
  vendors: number
}

export function summarizeLeaderboardInsights(entries: readonly LeaderboardInsightEntry[]): LeaderboardInsightsSummary {
  const seen = new Set<string>()
  let total = 0
  let openWeights = 0
  let domestic = 0
  let lowCost = 0
  let valued = 0
  const vendors = new Set<string>()
  for (const entry of entries) {
    const key = entry.modelId || entry.id
    if (seen.has(key)) continue
    seen.add(key)
    total += 1
    if (entry.vendor) vendors.add(entry.vendor)
    const traits = leaderboardEntryTraits(entry)
    if (traits.openWeights) openWeights += 1
    if (traits.domestic) domestic += 1
    if (traits.inputUsd !== null && traits.inputUsd <= 3) lowCost += 1
    if (traits.valueScore !== null) valued += 1
  }
  return { total, openWeights, domestic, lowCost, valued, vendors: vendors.size }
}

/** 模型榜口径说明（UI 与 Markdown 共用一份，禁止别处再写第二套）。 */
export const LEADERBOARD_RULES: readonly string[] = [
  '排名默认按 Arena 评分降序展示；排名变化为相对上一期榜单的位次差，null 表示暂无对比数据。',
  '开源权重按许可证字段判定（含「开源 / Open / Apache / MIT / Llama / Gemma」等标记），不靠模型名称猜测。',
  '国产模型按厂商归属判定：DeepSeek、阿里通义千问、月之暗面 Kimi、MiniMax、智谱 Z.ai、字节跳动、百度、腾讯混元、小米、智源 BAAI 等。',
  '价格统一折算为美元 / 百万 tokens：$ 原值保留，¥ 按 1 USD = 7.2 CNY 近似换算；「开源 / N/A / 空」不参与低价与性价比计算。',
  '低价档 = 输入价折合不超过 $3 / 百万 tokens；高性价比 = Arena 分 ÷ max(输入价 USD, 0.5)，分数越高单位价格换来的分数越多。',
  '本榜仅对现有模型榜条目做透明聚合与换算，不抓第三方新数据、不编造评分或价格；缺价格的模型只出现在全部榜，不进入价格切片。',
]

export interface BuildLeaderboardMarkdownOptions {
  generatedAt?: string
  origin?: string
}

function escapeCell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined || value === '' ? '-' : String(value)
  return text.replace(/\|/g, '\\|').replace(/\n+/g, ' ')
}

function markdownTable(headers: string[], rows: Array<Array<string | number | null | undefined>>): string[] {
  const lines = [`| ${headers.join(' | ')} |`, `| ${headers.map(() => '---').join(' | ')} |`]
  if (rows.length === 0) {
    lines.push(`| ${headers.map((_, index) => (index === 0 ? '暂无数据' : '-')).join(' | ')} |`)
    return lines
  }
  for (const row of rows) lines.push(`| ${row.map(escapeCell).join(' | ')} |`)
  return lines
}

const CATEGORY_LABELS: Record<string, string> = {
  overall: '总榜',
  llm: '语言模型',
  image: '图像生成',
  video: '视频生成',
  multimodal: '多模态',
  audio: '语音音频',
  embedding: '向量嵌入',
  agent: '智能体',
}

export function leaderboardInsightCategoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category
}

function byScoreDesc<T extends LeaderboardInsightEntry>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => (b.arenaScore ?? -Infinity) - (a.arenaScore ?? -Infinity))
}

function topCategoryLeader(entries: readonly LeaderboardInsightEntry[], category: string, subcategory?: string): LeaderboardInsightEntry | null {
  const list = entries.filter(
    (entry) =>
      entry.category === category &&
      !entry.isOverall &&
      (subcategory ? entry.subcategory === subcategory : true),
  )
  if (list.length === 0) return null
  return [...list].sort((a, b) => {
    const ra = a.arenaRank ?? Infinity
    const rb = b.arenaRank ?? Infinity
    if (ra !== rb) return ra - rb
    return (b.arenaScore ?? -Infinity) - (a.arenaScore ?? -Infinity)
  })[0]!
}

/** 生成模型榜 Markdown（供 /api/model-leaderboard/markdown 与页面 .md 版本使用）。 */
export function buildLeaderboardMarkdown(
  entries: readonly LeaderboardInsightEntry[],
  options: BuildLeaderboardMarkdownOptions = {},
): string {
  const unique = Array.from(new Map(entries.map((entry) => [entry.id, entry])).values())
  const summary = summarizeLeaderboardInsights(unique)
  const overall = unique
    .filter((entry) => entry.isOverall)
    .sort((a, b) => {
      const ra = a.arenaRank ?? Infinity
      const rb = b.arenaRank ?? Infinity
      if (ra !== rb) return ra - rb
      return (b.arenaScore ?? -Infinity) - (a.arenaScore ?? -Infinity)
    })
  // 分类榜按 modelId 去重（同一模型可能出现在多个分类），总榜独立展示；避免统计口径把总榜快照重复计成第二个模型。
  const categoryModels = Array.from(
    new Map(
      unique
        .filter((entry) => !entry.isOverall)
        .map((entry) => [entry.modelId || entry.id, entry]),
    ).values(),
  )
  const open = byScoreDesc(categoryModels.filter((entry) => leaderboardEntryTraits(entry).openWeights))
  const domestic = byScoreDesc(categoryModels.filter((entry) => leaderboardEntryTraits(entry).domestic))
  const lowCost = categoryModels
    .filter((entry) => {
      const usd = leaderboardEntryTraits(entry).inputUsd
      return usd !== null && usd <= 3
    })
    .sort((a, b) => (b.arenaScore ?? -Infinity) - (a.arenaScore ?? -Infinity))
  const value = categoryModels
    .map((entry) => ({ entry, traits: leaderboardEntryTraits(entry) }))
    .filter((item) => item.traits.valueScore !== null)
    .sort((a, b) => (b.traits.valueScore ?? 0) - (a.traits.valueScore ?? 0))
  const vendorIndex = buildLeaderboardVendorIndex(unique)

  const lines: string[] = []
  lines.push('# AI 模型榜 · 情报版（Markdown）')
  lines.push('')
  lines.push('> 以下为 IHUI AI 模型榜的机器可读版本：包含总榜、开源权重、国产模型、低价档、高性价比与厂商索引。')
  if (options.generatedAt) lines.push(`> 数据更新时间：${options.generatedAt}`)
  if (options.origin) lines.push(`> 在线页面：${options.origin}/news/leaderboard`)
  if (options.origin) lines.push(`> 模型独立详情页：${options.origin}/news/models/{modelId}`)
  lines.push('')
  lines.push('## 概览')
  lines.push('')
  lines.push(`- 去重后模型条目：${summary.total} 个（覆盖 ${summary.vendors} 家厂商）`)
  lines.push(`- 开源权重：${summary.openWeights} 个`)
  lines.push(`- 国产模型：${summary.domestic} 个`)
  lines.push(`- 低价档（输入价 ≤ $3）：${summary.lowCost} 个`)
  lines.push(`- 可计算高性价比：${summary.valued} 个`)
  lines.push('')

  lines.push('## 总榜 Top 10')
  lines.push('')
  lines.push(
    ...markdownTable(
      ['排名', '模型', '厂商', 'Arena 分', '许可证', '输入价', '输出价'],
      overall.slice(0, 10).map((entry, index) => [
        entry.arenaRank ?? index + 1,
        entry.modelName,
        entry.vendor,
        entry.arenaScore ?? '-',
        entry.license ?? '-',
        entry.inputPrice ?? '-',
        entry.outputPrice ?? '-',
      ]),
    ),
  )
  lines.push('')

  lines.push('## 分类榜首')
  lines.push('')
  const categoryRows: Array<Array<string | number | null | undefined>> = []
  for (const category of ['overall', 'llm', 'image', 'video', 'multimodal', 'audio', 'embedding', 'agent']) {
    if (category === 'llm') {
      for (const [sub, label] of [
        ['general', '语言模型 · 通用'],
        ['coding', '语言模型 · 编码'],
        ['reasoning', '语言模型 · 推理'],
      ] as const) {
        const leader = topCategoryLeader(unique, 'llm', sub)
        if (leader) categoryRows.push([label, leader.modelName, leader.vendor, leader.arenaScore ?? '-'])
      }
      continue
    }
    const leader = category === 'overall' ? overall[0] ?? null : topCategoryLeader(unique, category)
    if (leader) categoryRows.push([leaderboardInsightCategoryLabel(category), leader.modelName, leader.vendor, leader.arenaScore ?? '-'])
  }
  lines.push(...markdownTable(['分类', '榜首模型', '厂商', 'Arena 分'], categoryRows))
  lines.push('')

  lines.push('## 开源权重模型')
  lines.push('')
  lines.push(
    ...markdownTable(
      ['模型', '厂商', '分类', 'Arena 分', '许可证', '输入价', '输出价'],
      open.slice(0, 15).map((entry) => [
        entry.modelName,
        entry.vendor,
        leaderboardInsightCategoryLabel(entry.category),
        entry.arenaScore ?? '-',
        entry.license ?? '-',
        entry.inputPrice ?? '-',
        entry.outputPrice ?? '-',
      ]),
    ),
  )
  lines.push('')

  lines.push('## 国产模型')
  lines.push('')
  lines.push(
    ...markdownTable(
      ['模型', '厂商', '分类', 'Arena 分', '许可证', '输入价', '输出价'],
      domestic.slice(0, 15).map((entry) => [
        entry.modelName,
        entry.vendor,
        leaderboardInsightCategoryLabel(entry.category),
        entry.arenaScore ?? '-',
        entry.license ?? '-',
        entry.inputPrice ?? '-',
        entry.outputPrice ?? '-',
      ]),
    ),
  )
  lines.push('')

  lines.push('## 低价档（输入价 ≤ $3 / 百万 tokens）')
  lines.push('')
  lines.push(
    ...markdownTable(
      ['模型', '厂商', '分类', 'Arena 分', '输入价', '输出价'],
      lowCost.slice(0, 15).map((entry) => [
        entry.modelName,
        entry.vendor,
        leaderboardInsightCategoryLabel(entry.category),
        entry.arenaScore ?? '-',
        entry.inputPrice ?? '-',
        entry.outputPrice ?? '-',
      ]),
    ),
  )
  lines.push('')

  lines.push('## 高性价比 Top 10')
  lines.push('')
  lines.push(
    ...markdownTable(
      ['模型', '厂商', '分类', 'Arena 分', '输入价', '性价比分'],
      value.slice(0, 10).map((item) => [
        item.entry.modelName,
        item.entry.vendor,
        leaderboardInsightCategoryLabel(item.entry.category),
        item.entry.arenaScore ?? '-',
        item.entry.inputPrice ?? '-',
        item.traits.valueScore ?? '-',
      ]),
    ),
  )
  lines.push('')

  lines.push('## 厂商索引')
  lines.push('')
  lines.push(
    ...markdownTable(
      ['厂商', '模型数', '最佳排名', '均分', '开源数', '国产', '覆盖分类'],
      vendorIndex.map((row) => [
        row.vendor,
        row.count,
        row.bestRank ?? '-',
        row.avgScore ?? '-',
        row.openCount,
        row.domestic ? '是' : '否',
        row.categories.map(leaderboardInsightCategoryLabel).join(' / '),
      ]),
    ),
  )
  lines.push('')

  lines.push('## 补充榜单（按分类 Top 3）')
  lines.push('')
  for (const category of ['llm', 'image', 'video', 'multimodal', 'audio', 'embedding', 'agent']) {
    if (category === 'llm') {
      for (const [sub, label] of [
        ['general', '语言模型 · 通用'],
        ['coding', '语言模型 · 编码'],
        ['reasoning', '语言模型 · 推理'],
      ] as const) {
        const top = byScoreDesc(
          unique.filter((entry) => !entry.isOverall && entry.category === 'llm' && entry.subcategory === sub),
        ).slice(0, 3)
        if (top.length === 0) continue
        lines.push(`### ${label}`)
        lines.push('')
        lines.push(
          ...markdownTable(
            ['模型', '厂商', 'Arena 分', '输入价', '输出价'],
            top.map((entry) => [entry.modelName, entry.vendor, entry.arenaScore ?? '-', entry.inputPrice ?? '-', entry.outputPrice ?? '-']),
          ),
        )
        lines.push('')
      }
      continue
    }
    const top = byScoreDesc(unique.filter((entry) => !entry.isOverall && entry.category === category)).slice(0, 3)
    if (top.length === 0) continue
    lines.push(`### ${leaderboardInsightCategoryLabel(category)}`)
    lines.push('')
    lines.push(
      ...markdownTable(
        ['模型', '厂商', 'Arena 分', '输入价', '输出价'],
        top.map((entry) => [entry.modelName, entry.vendor, entry.arenaScore ?? '-', entry.inputPrice ?? '-', entry.outputPrice ?? '-']),
      ),
    )
    lines.push('')
  }

  lines.push('## 口径说明')
  lines.push('')
  for (const rule of LEADERBOARD_RULES) lines.push(`- ${rule}`)
  lines.push('')
  return lines.join('\n')
}
