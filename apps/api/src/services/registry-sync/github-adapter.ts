// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { errorMessage } from '@ihui/shared/utils/error-messages'
import type { RegistrySourceType } from '@ihui/types'
import {
  type RawRegistryItem,
  type RegistryAdapter,
  type SyncOptions,
  RegistryAdapterError,
  fetchWithTimeout,
} from './types.js'

const GITHUB_API = 'https://api.github.com'

const REPO_MAP: Record<'mcp' | 'skill', { owner: string; repo: string }> = {
  mcp: { owner: 'modelcontextprotocol', repo: 'servers' },
  skill: { owner: 'anthropics', repo: 'skills' },
}

interface GitHubContentItem {
  name: string
  path: string
  type: string
  download_url: string | null
  html_url: string | null
}

interface GitHubSearchItem {
  name: string
  full_name: string
  description: string | null
  html_url: string
  homepage: string | null
  stargazers_count: number
  forks_count: number
  pushed_at: string
  owner: { login: string }
  topics?: string[]
}

interface GitHubRepoInfo {
  stargazers_count: number
  forks_count: number
  pushed_at: string
}

interface GitHubFileContent {
  content: string
  encoding: string
}

// G-978074:死 token 闩 —— 任一带 token 的请求被 GitHub 拒 401(Bad credentials)⇒ 记住该值,
// 本进程内此后不再携带 Authorization(匿名 60 次/时;限流下 README 元数据优雅降级为 null,
// 列表 403 会以明确的 rate limit 错误收场),当场以匿名头重试一次。
// 旧行为:token 过期后每轮同步必 401 整轮失败,报错只有 "Bad credentials" 不含"凭据失效"线索。
// 恢复全保真:更新 apps/api/.env 的 GITHUB_TOKEN 并重启 api(闩随进程重生)。
let deadToken: string | null = null

function authHeaders(token?: string): Record<string, string> {
  const h: Record<string, string> = { Accept: 'application/vnd.github+json' }
  if (token && token !== deadToken) h.Authorization = `Bearer ${token}`
  return h
}

/** 401 且带着 token ⇒ 闩住并提示;返回 true 表示调用方应以匿名头重试一次。 */
function latchDeadToken(res: { status: number }, token: string | undefined, what: string): boolean {
  if (res.status !== 401 || !token || token === deadToken) return false
  deadToken = token
  console.warn(
    `[registry-sync][github] ${what} 返回 401(Bad credentials)—— GITHUB_TOKEN 已失效,` +
      '本进程降级为匿名请求(60 次/时,README 元数据限流下可缺);' +
      '更新 apps/api/.env 的 GITHUB_TOKEN 并重启 api 恢复全保真',
  )
  return true
}

/** 从 README 提取 name/description/categories/tags(frontmatter 优先,回退 H1 + 首段) */
function parseReadme(content: string): {
  name: string
  description: string | null
  categories: string[]
  tags: string[]
} {
  const lines = content.split('\n')
  let name = ''
  let description: string | null = null
  let categories: string[] = []
  let tags: string[] = []

  if (lines[0]?.trim() === '---') {
    const fm: Record<string, string> = {}
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i]!
      if (line.trim() === '---') break
      const idx = line.indexOf(':')
      if (idx > 0) {
        fm[line.slice(0, idx).trim()] = line
          .slice(idx + 1)
          .trim()
          .replace(/[\[\]'"]/g, '')
      }
    }
    name = fm['name'] ?? fm['title'] ?? ''
    description = fm['description'] ?? fm['summary'] ?? null
    categories = fm['categories']
      ? fm['categories']
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : []
    tags = fm['tags']
      ? fm['tags']
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : []
  }

  if (!name) {
    const h1 = lines.find((l) => l.startsWith('# '))
    if (h1) name = h1.slice(2).trim()
  }
  if (!description) {
    const desc = lines.find((l) => l.trim() && !l.startsWith('#') && !l.startsWith('---'))
    if (desc) description = desc.trim()
  }

  return { name: name || 'unknown', description, categories, tags }
}

async function fetchRepoInfo(
  owner: string,
  repo: string,
  token: string | undefined,
  timeoutMs: number,
): Promise<GitHubRepoInfo | null> {
  try {
    const res = await fetchWithTimeout(
      `${GITHUB_API}/repos/${owner}/${repo}`,
      { headers: authHeaders(token) },
      timeoutMs,
    )
    latchDeadToken(res, token, 'repo info')
    if (!res.ok) return null
    return (await res.json()) as GitHubRepoInfo
  } catch {
    return null
  }
}

async function fetchReadme(
  owner: string,
  repo: string,
  dirName: string,
  token: string | undefined,
  timeoutMs: number,
): Promise<string | null> {
  try {
    const res = await fetchWithTimeout(
      `${GITHUB_API}/repos/${owner}/${repo}/contents/${dirName}/README.md`,
      { headers: authHeaders(token) },
      timeoutMs,
    )
    latchDeadToken(res, token, 'README')
    if (!res.ok) return null
    const data = (await res.json()) as GitHubFileContent
    return data.encoding === 'base64'
      ? Buffer.from(data.content, 'base64').toString('utf8')
      : data.content
  } catch {
    return null
  }
}

/**
 * 分批并发拉取多个子目录的 README,避免一次 Promise.all 触发 GitHub rate limit。
 * 每批 batchSize 个并发,批与批之间串行。
 */
async function fetchReadmeBatched(
  dirs: GitHubContentItem[],
  owner: string,
  repo: string,
  token: string | undefined,
  timeoutMs: number,
  batchSize = 10,
): Promise<(string | null)[]> {
  const results: (string | null)[] = []
  for (let i = 0; i < dirs.length; i += batchSize) {
    const batch = dirs.slice(i, i + batchSize)
    const batchResults = await Promise.all(
      batch.map((d) => fetchReadme(owner, repo, d.name, token, timeoutMs)),
    )
    results.push(...batchResults)
  }
  return results
}

/** MCP / Skill:拉取仓库根目录子目录列表 + 每个子目录 README + 仓库级元数据 */
async function fetchFromContentsRepo(
  sourceType: 'mcp' | 'skill',
  options?: SyncOptions,
): Promise<RawRegistryItem[]> {
  const token = options?.githubToken
  const timeoutMs = options?.timeoutMs ?? 30000
  const { owner, repo } = REPO_MAP[sourceType]

  let listRes = await fetchWithTimeout(
    `${GITHUB_API}/repos/${owner}/${repo}/contents`,
    { headers: authHeaders(token) },
    timeoutMs,
  )
  if (latchDeadToken(listRes, token, 'contents API')) {
    listRes = await fetchWithTimeout(
      `${GITHUB_API}/repos/${owner}/${repo}/contents`,
      { headers: authHeaders(token) },
      timeoutMs,
    )
  }
  if (listRes.status === 403) {
    throw new RegistryAdapterError(
      'GitHub API rate limit exceeded, set githubToken to increase limit',
      'github',
    )
  }
  if (!listRes.ok) {
    throw new RegistryAdapterError(`GitHub contents API returned ${listRes.status}`, 'github')
  }
  const items = (await listRes.json()) as GitHubContentItem[]
  const dirs = items.filter((i) => i.type === 'dir')

  const [repoInfo, readmes] = await Promise.all([
    fetchRepoInfo(owner, repo, token, timeoutMs),
    fetchReadmeBatched(dirs, owner, repo, token, timeoutMs),
  ])

  const results: RawRegistryItem[] = []
  for (const [i, dir] of dirs.entries()) {
    const readme = readmes[i] ?? null
    const parsed = readme
      ? parseReadme(readme)
      : { name: dir.name, description: null, categories: [], tags: [] }
    results.push({
      sourceType,
      source: 'github',
      sourceId: `${owner}/${repo}/${dir.name}`,
      name: parsed.name,
      description: parsed.description,
      version: null,
      author: owner,
      homepage: dir.html_url,
      repoUrl: dir.html_url,
      downloadUrl: dir.download_url,
      categories: parsed.categories,
      tags: parsed.tags,
      payload: dir as unknown as Record<string, unknown>,
      meta: {
        stars: repoInfo?.stargazers_count,
        forks: repoInfo?.forks_count,
        lastCommitAt: repoInfo?.pushed_at,
        hasDocumentation: !!readme,
      },
    })
  }
  return results
}

/** 将 GitHub search API 单条结果映射为 RawRegistryItem */
function mapSearchItem(item: GitHubSearchItem): RawRegistryItem {
  return {
    sourceType: 'plugin',
    source: 'github',
    sourceId: item.full_name,
    name: item.name,
    description: item.description,
    version: null,
    author: item.owner.login,
    homepage: item.homepage ?? item.html_url,
    repoUrl: item.html_url,
    downloadUrl: item.html_url,
    categories: [],
    tags: item.topics ?? [],
    payload: item as unknown as Record<string, unknown>,
    meta: {
      stars: item.stargazers_count,
      forks: item.forks_count,
      lastCommitAt: item.pushed_at,
      hasDocumentation: item.description !== null,
    },
  }
}

/**
 * Plugin:搜索 topic:ihui-plugin,分页拉取最多 3 页(每页 100 条,共 300 条)。
 * GitHub search API 单页最大 100 条,只返回第一页会漏掉大量资源。
 * 拉取策略:
 * - 403 → rate limit,抛错
 * - !res.ok → 非首页时 break(已拉到部分数据),首页时抛错
 * - items.length < 100 → 最后一页,提前结束
 * - items.length === 0 → 无数据,提前结束
 */
async function fetchPlugins(options?: SyncOptions): Promise<RawRegistryItem[]> {
  const token = options?.githubToken
  const timeoutMs = options?.timeoutMs ?? 30000
  const MAX_PAGES = 3
  const PER_PAGE = 100
  const allItems: RawRegistryItem[] = []

  for (let page = 1; page <= MAX_PAGES; page++) {
    let res = await fetchWithTimeout(
      `${GITHUB_API}/search/repositories?q=topic:ihui-plugin&per_page=${PER_PAGE}&page=${page}`,
      { headers: authHeaders(token) },
      timeoutMs,
    )
    if (latchDeadToken(res, token, 'search API')) {
      res = await fetchWithTimeout(
        `${GITHUB_API}/search/repositories?q=topic:ihui-plugin&per_page=${PER_PAGE}&page=${page}`,
        { headers: authHeaders(token) },
        timeoutMs,
      )
    }
    if (res.status === 403) {
      throw new RegistryAdapterError(
        'GitHub API rate limit exceeded, set githubToken to increase limit',
        'github',
      )
    }
    if (!res.ok) {
      // 首页就失败 → 抛错;非首页失败(可能 rate limit secondary)→ 返回已拉到的数据
      if (page === 1) {
        throw new RegistryAdapterError(`GitHub search API returned ${res.status}`, 'github')
      }
      break
    }
    const data = (await res.json()) as { items: GitHubSearchItem[] }
    if (data.items.length === 0) break
    allItems.push(...data.items.map(mapSearchItem))
    if (data.items.length < PER_PAGE) break // 不足一页说明是最后一页
  }

  return allItems
}

export const githubAdapter: RegistryAdapter = {
  name: 'github',
  source: 'github',
  async fetch(sourceType: RegistrySourceType, options?: SyncOptions): Promise<RawRegistryItem[]> {
    try {
      if (sourceType === 'mcp') return await fetchFromContentsRepo('mcp', options)
      if (sourceType === 'skill') return await fetchFromContentsRepo('skill', options)
      if (sourceType === 'plugin') return await fetchPlugins(options)
      return []
    } catch (err) {
      if (err instanceof RegistryAdapterError) throw err
      throw new RegistryAdapterError(
        `GitHub adapter fetch failed: ${errorMessage(err)}`,
        'github',
        err,
      )
    }
  },
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
