// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 首页「最新动态」全自动数据源(2026-12-19 李总要求「要做到全自动」)。
 *
 * 不依赖任何人去后台手动发公告,直接读系统里已经存在的真实变化:
 * 1) 应用更新:app_versions 表里各端当前 latest 版本(近 30 天发布的手机端版本自动上条);
 * 2) 能力上新:代码主线里近 14 天的 feat 提交(剔除纯内部/样式/测试/部署类提交,
 *    去掉括号补充与开发向套话后,取最新的 N 条);
 * 3) 活动由既有 /api/activities 自动进出(进行中/14 天内开始自动上条,结束自动下条)。
 *
 * 本模块只做纯装配 + 一条只读 git 日志读取(带 60s 缓存、失败静默为空,绝不影响首页)。
 */

import { execFile } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const HERE = dirname(fileURLToPath(import.meta.url))
const DEFAULT_REPO_ROOT = process.env.IHUI_REPO_ROOT?.trim() || resolve(HERE, '..', '..', '..', '..')

const DAY_MS = 24 * 60 * 60 * 1000
/** 应用版本自动上条的时效(近 30 天发布的 latest 版本) */
export const APP_UPDATE_WINDOW_MS = 30 * DAY_MS
/** 能力上新自动上条的时效(近 14 天的 feat 提交) */
export const FEATURE_WINDOW_MS = 14 * DAY_MS
/** 自动条目打 NEW 标的时效 */
export const HIGHLIGHT_NEW_WINDOW_MS = 7 * DAY_MS
/** 能力上新最多上条数(太多会变成开发日志流水) */
export const FEATURE_HIGHLIGHT_LIMIT = 3
/** git 日志读取缓存:60 秒(与首页播报条刷新周期一致) */
const FEATURE_CACHE_TTL_MS = 60 * 1000
/** 单条能力文案最大字数(超出截断,避免播报条被一条长句占满) */
const FEATURE_TEXT_MAX_CHARS = 34

export type HomeHighlightKind = 'app-update' | 'feature'

export interface HomeHighlightItem {
  id: string
  kind: HomeHighlightKind
  text: string
  /** 点击去向(应用更新 → /download;能力上新无独立详情页不出箭头) */
  href?: string
  publishedAt: string
  isNew: boolean
  /** 管理台置顶（首页播报条会排在普通自动动态之前） */
  pinned?: boolean
}

export interface AppVersionRow {
  platform: string
  version: string
  buildNumber?: number | null
  createdAt: string | Date
  status?: string
}

export interface GitCommitRow {
  hash: string
  date: string
  subject: string
}

export interface HomeHighlightsInput {
  versions: readonly AppVersionRow[]
  commits: readonly GitCommitRow[]
  now?: number
  /** 管理台置顶/隐藏配置（按文案匹配，换提交后仍保持生效） */
  overrides?: HomeHighlightOverrides
}

function toTime(value: string | Date | null | undefined): number {
  if (!value) return Number.NaN
  const t = value instanceof Date ? value.getTime() : Date.parse(value)
  return Number.isFinite(t) ? t : Number.NaN
}

function isWithin(value: string | Date | undefined, now: number, windowMs: number): boolean {
  const t = toTime(value)
  return Number.isFinite(t) && now - t >= 0 && now - t <= windowMs
}

const MOBILE_PLATFORMS = new Set(['ios', 'android', 'harmony'])

/**
 * 应用更新:手机端(iOS/Android/鸿蒙)近 30 天发布的最新版本 → 一条「手机端 x.y.z 已上线」。
 * 多渠道同平台取发布时间最新的一条;网页端/CLI 不在此口播(网页端随时是最新)。
 */
export function buildAppVersionHighlights(
  rows: readonly AppVersionRow[],
  now: number = Date.now(),
): HomeHighlightItem[] {
  const candidates = rows
    .filter(
      (r) =>
        r &&
        r.version &&
        r.platform &&
        MOBILE_PLATFORMS.has(r.platform.toLowerCase()) &&
        (r.status === undefined || r.status === 'latest') &&
        isWithin(r.createdAt, now, APP_UPDATE_WINDOW_MS),
    )
    .sort((a, b) => {
      const ta = toTime(a.createdAt)
      const tb = toTime(b.createdAt)
      if (tb !== ta) return tb - ta
      return (b.buildNumber ?? 0) - (a.buildNumber ?? 0)
    })
  const latest = candidates[0]
  if (!latest) return []
  const published = toTime(latest.createdAt)
  return [
    {
      id: `ver-${latest.platform.toLowerCase()}-${latest.version}`,
      kind: 'app-update',
      text: `手机端 ${latest.version} 已上线`,
      href: '/download',
      publishedAt: new Date(published).toISOString(),
      isNew: now - published <= HIGHLIGHT_NEW_WINDOW_MS,
    },
  ]
}

/** 内部/工程向 scope:只改这些目录的 feat 不是用户可感知的新能力 */
const BLOCKED_SCOPES = new Set([
  'scripts',
  'script',
  'ci',
  'deps',
  'docs',
  'doc',
  'test',
  'tests',
  'guard',
  'infra',
  'deploy',
  'edge',
  'i18n',
  'chore',
  'build',
  'lint',
  'types',
  'release',
  'baseline',
  'migration',
  'search',
  'ui',
  'design',
  'style',
  'refactor',
])

/** 开发向/样式向/内部流程词:命中即不上公开播报条 */
const BLOCKED_TEXT_RE =
  /定向说明|守门|棘轮|暂存|快照|基线|哨兵|自愈|迁移|单测|测试|编译|构建|部署|预取|缓存|本地化|第\s*[\d一二三四五六七八九十]+\s*轮|收口|收尾|收编|描边|圆角|字号|间距|键盘导航|焦点|弹层|页签|顶栏|底栏|空态|薄壳|契约|判据|脚本|回归|样式|美化|打磨|接口|组件|表单|弹窗|样式表|异常自动分类|安全重试|全自动播报|预检|校准|执行引擎|兜底|回滚|白名单|黑名单|重试|幂等|落库|编排|审计|告警|并发|竞态|i18n|Hook|Section|BlurTarget|onDark|Esc|\bAPI\b|\bRN\b|SQL|token|CSS|HTML|总管|服务端|操作记录|菜单接入|数据库|数据表|状态码|错误码|解析器|依赖|协议|字段|治理|抽取|复用|去重|拆分|枚举|后台播报|置顶|隐藏|管理台|管理端|管理后台|后台管理|管理员|能力主题|活动时间|校验/i

/** 近期自动上条文案的友好化改写（key = 清洗后的原文；未命中时原样展示） */
const FEATURE_FRIENDLY_TITLES: Record<string, string> = {
  'AIHOT 实时同步与情报台升级': '资讯情报台升级，热点内容实时同步',
  '无限画布收进 AI 面板并支持自适应网格整理': '无限画布接入 AI 面板，支持网格自动整理',
  '停保参保材料自动生成并挂载': '停保参保材料自动生成，办理更省心',
  '派单详情接入时间线视图，组织视图支持搜索': '派单详情新增时间线，组织视图支持搜索',
}

function friendlyFeatureTitle(text: string): string {
  return FEATURE_FRIENDLY_TITLES[text] ?? text
}

const FEAT_SUBJECT_RE = /^feat(?:\(([^)]+)\))?!?:\s*(.+)$/i

/** 同主题归并规则：同一能力连续多条提交只保留最新一条，避免把一次升级拆成多条播报 */
const FEATURE_TOPIC_RULES: ReadonlyArray<{ key: string; re: RegExp }> = [
  { key: 'quant-trading', re: /量化|模拟盘|交易驾驶舱|实盘/i },
  { key: 'ai-panel', re: /AI\s*面板|无限画布/i },
  { key: 'aihot-news', re: /AIHOT|情报台/i },
  { key: 'home-ticker', re: /播报条|首页动态|动态播报/i },
]

function normalizeFeatureTextKey(text: string): string {
  return text.toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '')
}

function featureTopicKeysOf(text: string): string[] {
  return FEATURE_TOPIC_RULES.filter((r) => r.re.test(text)).map((r) => r.key)
}

function countCjk(text: string): number {
  const matched = text.match(/[\u4e00-\u9fff]/g)
  return matched ? matched.length : 0
}

/** 清洗一条 feat 提交标题:失败返回 null(不上条) */
export function cleanFeatureSubject(subject: string): string | null {
  const parsed = FEAT_SUBJECT_RE.exec(subject.trim())
  if (!parsed) return null
  const scope = (parsed[1] ?? '').trim().toLowerCase()
  if (scope && BLOCKED_SCOPES.has(scope)) return null

  let text = parsed[2]!.trim()
  // 去掉「；定向说明:...」尾巴
  text = text.split(/[；;]\s*(?:定向说明|说明)[:：]/)[0]!.trim()
  // 去掉末尾括号补充(多为内部实现细节 / 规格说明;含截断后未闭合的左括号尾巴)
  let prev = ''
  while (prev !== text) {
    prev = text
    text = text.replace(/\s*[（(][^（）()]*[）)]?\s*$/, '').trim()
  }
  // 去掉「——副标题」尾巴,只留主句
  text = text.split(/\s*——\s*/)[0]!.trim()
  if (!text) return null
  if (BLOCKED_TEXT_RE.test(text)) return null
  if (countCjk(text) < 4) return null

  const chars = Array.from(text)
  if (chars.length > FEATURE_TEXT_MAX_CHARS) {
    text = `${chars.slice(0, FEATURE_TEXT_MAX_CHARS - 1).join('')}…`
  }
  return text
}

/**
 * 能力上新:近 14 天 feat 提交 → 清洗去重 → 按时间倒序取最新 N 条。
 * 相同文案只保留最新一条;无法解析/被过滤的提交不上条。
 */
export function buildFeatureHighlights(
  commits: readonly GitCommitRow[],
  now: number = Date.now(),
  limit: number = FEATURE_HIGHLIGHT_LIMIT,
): HomeHighlightItem[] {
  const seen = new Set<string>()
  const seenTopics = new Set<string>()
  const items: HomeHighlightItem[] = []
  const sorted = [...commits].sort((a, b) => {
    const ta = toTime(a.date)
    const tb = toTime(b.date)
    return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0)
  })
  for (const c of sorted) {
    if (!c?.hash || !c?.subject) continue
    const t = toTime(c.date)
    if (!Number.isFinite(t) || now - t < 0 || now - t > FEATURE_WINDOW_MS) continue
    const cleaned = cleanFeatureSubject(c.subject)
    if (!cleaned) continue
    const text = friendlyFeatureTitle(cleaned)
    const textKey = normalizeFeatureTextKey(text)
    if (!textKey || seen.has(textKey)) continue
    const topicKeys = featureTopicKeysOf(text)
    if (topicKeys.some((k) => seenTopics.has(k))) continue
    seen.add(textKey)
    for (const k of topicKeys) seenTopics.add(k)
    items.push({
      id: `feat-${c.hash.slice(0, 12)}`,
      kind: 'feature',
      text,
      publishedAt: new Date(t).toISOString(),
      isNew: now - t <= HIGHLIGHT_NEW_WINDOW_MS,
    })
    if (items.length >= limit) break
  }
  return items
}

export interface HomeHighlightOverrides {
  hidden: string[]
  pinned: string[]
}

export const EMPTY_HOME_HIGHLIGHT_OVERRIDES: HomeHighlightOverrides = { hidden: [], pinned: [] }

/** 清洗后台提交的置顶/隐藏配置：去空、去重、限长、限条数 */
export function normalizeHomeHighlightOverrides(input: unknown): HomeHighlightOverrides {
  const raw = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
  const clean = (value: unknown): string[] => {
    if (!Array.isArray(value)) return []
    const seen = new Set<string>()
    const out: string[] = []
    for (const item of value) {
      if (typeof item !== 'string') continue
      const text = item.trim().slice(0, 120)
      if (!text || seen.has(text)) continue
      seen.add(text)
      out.push(text)
      if (out.length >= 50) break
    }
    return out
  }
  return { hidden: clean(raw.hidden), pinned: clean(raw.pinned) }
}

/** 按后台配置隐藏/置顶自动动态；置顶顺序按配置顺序排在最前 */
export function applyHomeHighlightOverrides(
  items: readonly HomeHighlightItem[],
  overrides: HomeHighlightOverrides,
): HomeHighlightItem[] {
  const normalized = normalizeHomeHighlightOverrides(overrides)
  const hidden = new Set(normalized.hidden)
  const visible = items.filter((item) => !hidden.has(item.text) && !hidden.has(item.id))
  const byText = new Map(visible.map((item) => [item.text, item]))
  const pinned: HomeHighlightItem[] = []
  const pinnedTexts = new Set<string>()
  for (const text of normalized.pinned) {
    const item = byText.get(text)
    if (!item || pinnedTexts.has(text)) continue
    pinnedTexts.add(text)
    pinned.push({ ...item, pinned: true })
  }
  return [...pinned, ...visible.filter((item) => !pinnedTexts.has(item.text))]
}

/** 首页自动播报合并结果:应用更新在前,能力上新在后,再套用后台置顶/隐藏 */
export function buildHomeHighlights(input: HomeHighlightsInput): HomeHighlightItem[] {
  const now = input.now ?? Date.now()
  const items = [
    ...buildAppVersionHighlights(input.versions, now),
    ...buildFeatureHighlights(input.commits, now),
  ]
  return input.overrides ? applyHomeHighlightOverrides(items, input.overrides) : items
}

interface ParsedLogLine {
  hash: string
  date: string
  subject: string
}

/** 解析 git log 的 `hash␟date␟subject` 行(纯函数,单测覆盖) */
export function parseGitLogOutput(stdout: string): GitCommitRow[] {
  const out: GitCommitRow[] = []
  for (const line of stdout.split(/\r?\n/)) {
    if (!line.trim()) continue
    const parts = line.split('\u001f')
    if (parts.length < 3) continue
    const hash = parts[0]!.trim()
    const date = parts[1]!.trim()
    const subject = parts.slice(2).join('\u001f').trim()
    if (!hash || !date || !subject) continue
    out.push({ hash, date, subject })
  }
  return out
}

interface FeatureCache {
  at: number
  commits: GitCommitRow[]
  repoRoot: string
}

let featureCache: FeatureCache | null = null
let featureInflight: { repoRoot: string; promise: Promise<GitCommitRow[]> } | null = null

async function readGitFeatureCommits(repoRoot: string): Promise<GitCommitRow[]> {
  try {
    const { stdout } = await execFileAsync(
      'git',
      [
        '-C',
        repoRoot,
        'log',
        `--since=${Math.round(FEATURE_WINDOW_MS / DAY_MS)} days ago`,
        '--no-merges',
        '-n',
        '200',
        '--pretty=format:%h%x1f%cI%x1f%s',
      ],
      { timeout: 4000, maxBuffer: 1024 * 1024, windowsHide: true },
    )
    return parseGitLogOutput(stdout)
  } catch {
    // 无 git / 无仓库 / 超时:静默为空,不拖垮首页接口
    return []
  }
}

/** 读取近 14 天主线提交(60s 缓存,并发请求合并为一次 git 调用) */
export async function getRecentFeatureCommits(options?: {
  repoRoot?: string
  now?: number
}): Promise<GitCommitRow[]> {
  const repoRoot = options?.repoRoot?.trim() || DEFAULT_REPO_ROOT
  const now = options?.now ?? Date.now()
  if (featureCache && featureCache.repoRoot === repoRoot && now - featureCache.at < FEATURE_CACHE_TTL_MS) {
    return featureCache.commits
  }
  if (featureInflight && featureInflight.repoRoot === repoRoot) return featureInflight.promise
  const promise = readGitFeatureCommits(repoRoot).then((commits) => {
    featureCache = { at: now, commits, repoRoot }
    return commits
  })
  featureInflight = { repoRoot, promise }
  try {
    return await promise
  } finally {
    if (featureInflight?.promise === promise) featureInflight = null
  }
}

/** 测试用:清空 git 缓存 */
export function resetHomeHighlightsCacheForTest(): void {
  featureCache = null
  featureInflight = null
}