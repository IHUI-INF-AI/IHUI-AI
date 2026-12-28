// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 国内镜像回退（对标 Magpie MAGPIE_MIRRORS=on）。
 *
 * 默认关闭；开启后先走官方地址，只有网络错误、HTTP 429、HTTP 5xx 或 GitHub
 * rate-limit 403 才尝试镜像。npm 默认 registry.npmmirror.com，GitHub 默认 gh-proxy.com，
 * 可分别用 MAGPIE_NPM_REGISTRY / MAGPIE_GITHUB_MIRROR 覆盖。
 */

interface MirrorSettings {
  enabled: boolean
  npmRegistry: string
  githubMirror: string
}

function trimSlash(url: string): string {
  return url.trim().replace(/\/+$/, '')
}

export function resolveMirrorSettings(env: NodeJS.ProcessEnv = process.env): MirrorSettings {
  const raw = (env['MAGPIE_MIRRORS'] ?? '').trim().toLowerCase()
  const enabled = raw === 'on' || raw === '1' || raw === 'true' || raw === 'yes'
  return {
    enabled,
    npmRegistry: trimSlash(env['MAGPIE_NPM_REGISTRY'] || 'https://registry.npmmirror.com'),
    githubMirror: trimSlash(env['MAGPIE_GITHUB_MIRROR'] || 'https://gh-proxy.com'),
  }
}

export function shouldFallbackToMirror(
  status: number,
  headers?: Headers | Record<string, string | undefined>,
  bodyText = '',
): boolean {
  if (status === 429 || status === 403) {
    if (status === 403) {
      let rateRemaining: string | undefined
      if (headers instanceof Headers)
        rateRemaining = headers.get('x-ratelimit-remaining') ?? undefined
      else if (headers) {
        const found = Object.keys(headers).find((k) => k.toLowerCase() === 'x-ratelimit-remaining')
        rateRemaining = found ? headers[found] : undefined
      }
      if (rateRemaining === '0') return true
      if (/rate limit/i.test(bodyText)) return true
      return false
    }
    return true
  }
  return status >= 500 && status <= 599
}

export function githubTarballUrls(
  owner: string,
  repo: string,
  settings: MirrorSettings,
): { official: string; mirror: string | null } {
  const encOwner = encodeURIComponent(owner)
  const encRepo = encodeURIComponent(repo)
  const official = `https://api.github.com/repos/${encOwner}/${encRepo}/tarball`
  if (!settings.enabled || !settings.githubMirror) return { official, mirror: null }
  const source = `https://github.com/${encOwner}/${encRepo}/archive/HEAD.tar.gz`
  return { official, mirror: `${settings.githubMirror}/${source}` }
}

interface GithubTarballFetchResult {
  response: Response
  url: string
  usedMirror: boolean
}

function ghHeaders(): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'IHUI-Relay-Plugin-Installer',
  }
}

export async function fetchGithubTarballWithMirror(
  owner: string,
  repo: string,
  settings: MirrorSettings,
  fetchImpl: typeof fetch = fetch,
): Promise<GithubTarballFetchResult> {
  const { official, mirror } = githubTarballUrls(owner, repo, settings)
  let officialFailure: string
  try {
    const res = await fetchImpl(official, { headers: ghHeaders() })
    if (res.ok) return { response: res, url: official, usedMirror: false }
    const bodyText = typeof res.text === 'function' ? await res.text().catch(() => '') : ''
    officialFailure = `HTTP ${res.status}`
    if (!mirror || !shouldFallbackToMirror(res.status, res.headers, bodyText)) {
      throw new Error(`GitHub 下载失败：HTTP ${res.status}`)
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    if (message.startsWith('GitHub 下载失败') || !mirror) throw err
    officialFailure = `网络错误：${message}`
  }

  try {
    const res = await fetchImpl(mirror, { headers: ghHeaders() })
    if (res.ok) return { response: res, url: mirror, usedMirror: true }
    throw new Error(`GitHub 下载失败：官方 ${officialFailure}，镜像 HTTP ${res.status}`)
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('GitHub 下载失败')) throw err
    const message = err instanceof Error ? err.message : String(err)
    throw new Error(`GitHub 下载失败：官方 ${officialFailure}，镜像网络错误：${message}`)
  }
}

export function isNpmRetryableError(message: string): boolean {
  return /(ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|EPIPE|socket hang up|network|fetch failed|HTTP 429|HTTP 5\d\d|\b429\b|\b50[0-9]\b)/i.test(
    message,
  )
}