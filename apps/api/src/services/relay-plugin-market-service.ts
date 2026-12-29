// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 插件市场发现服务（2026-12-20 立，对标 Magpie 插件市场 Discover）。
 *
 * 零付费公开数据源：
 * - GitHub topic `magpie-plugin` 仓库（社区插件，按星标排序）；
 * - npm registry 关键词 `magpie-plugin` / `opencode-plugin` 包。
 * 结果统一归并为 `{ id, name, description, url, source, installSpec, stars?, version?, keywords, updatedAt? }`，
 * 5 分钟进程缓存；某个来源异常只在 `sources` 中回报错误，不拖垮另一个来源。
 */
import { toStringArray } from '@ihui/shared/utils/trim-string'

interface PluginMarketItem {
  id: string
  name: string
  description: string
  url: string
  source: 'github' | 'npm'
  installSpec: string
  stars?: number
  version?: string
  owner?: string
  avatarUrl?: string
  keywords: string[]
  updatedAt?: string
}

interface PluginMarketSourceStatus {
  ok: boolean
  count: number
  error?: string
}

interface PluginMarketSearchResult {
  query: string
  items: PluginMarketItem[]
  sources: { github: PluginMarketSourceStatus; npm: PluginMarketSourceStatus }
  cached: boolean
  fetchedAt: string
}

interface PluginMarketSearchOptions {
  fetchImpl?: typeof fetch
  ttlMs?: number
  githubLimit?: number
  npmLimit?: number
  timeoutMs?: number
}

interface CacheEntry {
  items: PluginMarketItem[]
  sources: { github: PluginMarketSourceStatus; npm: PluginMarketSourceStatus }
  fetchedAt: number
}

const DEFAULT_TTL_MS = 5 * 60_000
const DEFAULT_TIMEOUT_MS = 8000
const DEFAULT_LIMIT = 30

let cache: CacheEntry | null = null

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

const stringArray = (v: unknown) => toStringArray(v, { trim: false })

function githubAvatarUrl(owner: string): string {
  return `https://avatars.githubusercontent.com/${encodeURIComponent(owner)}?size=96`
}

/** 从 GitHub 仓库/主页地址或 npm scope 提取作者，用于展示该插件归属的真实头像。 */
function githubOwnerFromText(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  const text = raw.trim()
  if (!text) return ''
  const match = text.match(/(?:github\.com[/:]|^github:)([A-Za-z0-9_.-]+)(?:[/#?]|$)/i)
  if (match?.[1] && match[1].toLowerCase() !== 'sponsors') return match[1]
  return ''
}

function npmOwnerOf(name: string, links: Record<string, unknown>, raw: unknown): string {
  const fromRepo = githubOwnerFromText(links['repository'])
  if (fromRepo) return fromRepo
  const fromHomepage = githubOwnerFromText(links['homepage'])
  if (fromHomepage) return fromHomepage
  if (name.startsWith('@')) {
    const scope = name.slice(1).split('/')[0]?.trim()
    if (scope) return scope
  }
  if (isRecord(raw)) {
    const maintainers = Array.isArray(raw['maintainers']) ? raw['maintainers'] : []
    const first = maintainers[0]
    if (isRecord(first) && typeof first['username'] === 'string' && first['username'].trim()) {
      return first['username'].trim()
    }
  }
  return ''
}

function githubItemOf(raw: unknown): PluginMarketItem | null {
  if (!isRecord(raw)) return null
  const fullName = typeof raw['full_name'] === 'string' ? raw['full_name'].trim() : ''
  const url = typeof raw['html_url'] === 'string' ? raw['html_url'].trim() : ''
  if (!fullName || !url) return null
  const ownerRaw = raw['owner']
  const owner =
    isRecord(ownerRaw) && typeof ownerRaw['login'] === 'string' ? ownerRaw['login'].trim() : ''
  const avatarUrl =
    isRecord(ownerRaw) && typeof ownerRaw['avatar_url'] === 'string'
      ? ownerRaw['avatar_url'].trim()
      : owner
        ? githubAvatarUrl(owner)
        : ''
  return {
    id: `gh:${fullName}`,
    name: fullName,
    description:
      typeof raw['description'] === 'string' && raw['description'].trim()
        ? raw['description'].trim()
        : '',
    url,
    source: 'github',
    installSpec: `github:${fullName}`,
    ...(owner ? { owner } : {}),
    ...(avatarUrl ? { avatarUrl } : {}),
    ...(typeof raw['stargazers_count'] === 'number' ? { stars: raw['stargazers_count'] } : {}),
    keywords: stringArray(raw['topics']),
    ...(typeof raw['updated_at'] === 'string' ? { updatedAt: raw['updated_at'] } : {}),
  }
}

function npmItemOf(raw: unknown): PluginMarketItem | null {
  if (!isRecord(raw) || !isRecord(raw['package'])) return null
  const pkg = raw['package']
  const name = typeof pkg['name'] === 'string' ? pkg['name'].trim() : ''
  if (!name) return null
  const links = isRecord(pkg['links']) ? pkg['links'] : {}
  const repoUrl = typeof links['repository'] === 'string' ? links['repository'].trim() : ''
  const npmUrl =
    typeof links['npm'] === 'string' && links['npm'].trim()
      ? links['npm'].trim()
      : `https://www.npmjs.com/package/${name}`
  const owner = npmOwnerOf(name, links, pkg)
  return {
    id: `npm:${name}`,
    name,
    description: typeof pkg['description'] === 'string' ? pkg['description'].trim() : '',
    url: repoUrl || npmUrl,
    source: 'npm',
    installSpec: `npm:${name}`,
    ...(owner ? { owner, avatarUrl: githubAvatarUrl(owner) } : {}),
    ...(typeof pkg['version'] === 'string' ? { version: pkg['version'] } : {}),
    keywords: stringArray(pkg['keywords']),
    ...(typeof raw['updated_at'] === 'string' ? { updatedAt: raw['updated_at'] } : {}),
  }
}

async function fetchJson(
  fetchImpl: typeof fetch,
  url: string,
  headers: Record<string, string>,
  timeoutMs: number,
): Promise<unknown> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetchImpl(url, { headers, signal: controller.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

async function fetchGithub(
  limit: number,
  opts: Required<PluginMarketSearchOptions>,
): Promise<{
  items: PluginMarketItem[]
  status: PluginMarketSourceStatus
}> {
  try {
    const query = encodeURIComponent(`topic:magpie-plugin`)
    const url = `https://api.github.com/search/repositories?q=${query}&sort=stars&order=desc&per_page=${limit}`
    const json = await fetchJson(
      opts.fetchImpl,
      url,
      {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'IHUI-Relay-Plugin-Market',
      },
      opts.timeoutMs,
    )
    const rawItems = isRecord(json) && Array.isArray(json['items']) ? json['items'] : []
    const items = rawItems.map(githubItemOf).filter((x): x is PluginMarketItem => x !== null)
    return { items, status: { ok: true, count: items.length } }
  } catch (e) {
    return { items: [], status: { ok: false, count: 0, error: errorText(e) } }
  }
}

async function fetchNpm(
  limit: number,
  opts: Required<PluginMarketSearchOptions>,
): Promise<{
  items: PluginMarketItem[]
  status: PluginMarketSourceStatus
}> {
  try {
    const text = encodeURIComponent('keywords:magpie-plugin keywords:opencode-plugin')
    const url = `https://registry.npmjs.org/-/v1/search?text=${text}&size=${limit}`
    const json = await fetchJson(
      opts.fetchImpl,
      url,
      { Accept: 'application/json', 'User-Agent': 'IHUI-Relay-Plugin-Market' },
      opts.timeoutMs,
    )
    const rawItems = isRecord(json) && Array.isArray(json['objects']) ? json['objects'] : []
    const items = rawItems.map(npmItemOf).filter((x): x is PluginMarketItem => x !== null)
    return { items, status: { ok: true, count: items.length } }
  } catch (e) {
    return { items: [], status: { ok: false, count: 0, error: errorText(e) } }
  }
}

/** 发现社区插件（GitHub topic + npm 关键词），5 分钟缓存；query 仅做本地大小写不敏感过滤。 */
export async function searchPluginMarket(
  query = '',
  options: PluginMarketSearchOptions = {},
): Promise<PluginMarketSearchResult> {
  const opts: Required<PluginMarketSearchOptions> = {
    fetchImpl: options.fetchImpl ?? fetch,
    ttlMs: options.ttlMs ?? DEFAULT_TTL_MS,
    githubLimit: Math.min(100, Math.max(1, Math.trunc(options.githubLimit ?? DEFAULT_LIMIT))),
    npmLimit: Math.min(100, Math.max(1, Math.trunc(options.npmLimit ?? DEFAULT_LIMIT))),
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  }
  const now = Date.now()
  let entry = cache
  if (!entry || now - entry.fetchedAt > opts.ttlMs) {
    const [gh, npm] = await Promise.all([
      fetchGithub(opts.githubLimit, opts),
      fetchNpm(opts.npmLimit, opts),
    ])
    const dedup = new Map<string, PluginMarketItem>()
    for (const item of [...gh.items, ...npm.items]) {
      if (!dedup.has(item.id)) dedup.set(item.id, item)
    }
    entry = {
      items: [...dedup.values()],
      sources: { github: gh.status, npm: npm.status },
      fetchedAt: now,
    }
    cache = entry
  }
  const q = query.trim().toLowerCase()
  const items = q
    ? entry.items.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.keywords.some((k) => k.toLowerCase().includes(q)),
      )
    : entry.items
  return {
    query: query.trim(),
    items,
    sources: entry.sources,
    cached: entry.fetchedAt !== now,
    fetchedAt: new Date(entry.fetchedAt).toISOString(),
  }
}

/** 清空插件市场缓存（手动刷新 / 单测用）。 */
export function clearPluginMarketCache(): void {
  cache = null
}