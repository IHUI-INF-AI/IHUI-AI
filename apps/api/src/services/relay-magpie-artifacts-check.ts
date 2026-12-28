/**
 * Magpie Artifacts artifact_check 静态校验（2026-12-23 第 373 批）。
 *
 * 对标上游 internal/gateway/artifacts_check_mcp.go 的 verifyArtifactStatic：
 * 检查 doctype/title/script 平衡、application/json script 块、相对文件与 /_blob/ 引用、
 * claude.use() 能力声明，并汇总页面/文件/数据/资产/未解决评论统计与近期运行遥测。
 * 本部署禁止 API 进程自起 Chromium/Playwright 内核，preview 如实返回 browser_available:false。
 */
import { promises as fs } from 'node:fs'
import { extname, join, posix } from 'node:path'
import {
  ARTIFACT_CAPABILITIES,
  ArtifactError,
  artifactDataStats,
  artifactsDir,
  pageTitle,
  parseArtifactRef,
  readArtifactMeta,
  type ArtifactMeta,
  type ArtifactVersion,
} from './relay-magpie-artifacts.js'
import { listCommentThreads } from './relay-magpie-artifacts-comments.js'
import { listArtifactAssets } from './relay-magpie-artifacts-runtime.js'
import {
  recentArtifactTelemetry,
  type ArtifactTelemetryEvent,
} from './relay-magpie-artifacts-telemetry.js'

export interface ArtifactCheckIssue {
  severity: 'error' | 'warning'
  code: string
  file?: string
  message: string
}

export interface ArtifactCheckStats {
  page_bytes: number
  files: number
  version_bytes: number
  db_docs: number
  db_bytes: number
  assets: number
  asset_bytes: number
  open_comments: number
}

export interface ArtifactCheckOptions {
  action?: string
  version?: number
}

export interface ArtifactCheckResult {
  id: string
  version: number
  contract: unknown
  ok: boolean
  issues: ArtifactCheckIssue[]
  stats: ArtifactCheckStats
  capabilities: string[]
  runtime_telemetry?: ArtifactTelemetryEvent[]
  browser_available?: boolean
  preview_note?: string
}

const SERVED_CAPS = new Set<string>(
  ARTIFACT_CAPABILITIES.filter((name) => name !== 'notifications'),
)
const CHECK_USE_RE = /claude\.use\(\s*['"]([a-zA-Z0-9_-]+)['"]\s*\)/g
const CHECK_REF_ATTR_RE = /\b(?:src|href)\s*=\s*(?:"([^"]+)"|'([^']+)')/gi
const CHECK_JSON_TAG_RE =
  /<script\b[^>]*\btype\s*=\s*["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi
const CHECK_SCRIPT_OPEN_RE = /<script\b/gi
const CHECK_SCRIPT_END_RE = /<\/script>/gi

function countMatches(text: string, re: RegExp): number {
  const m = text.match(re)
  return m ? m.length : 0
}

export async function verifyArtifactStatic(
  meta: ArtifactMeta,
  version: ArtifactVersion,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ issues: ArtifactCheckIssue[]; stats: ArtifactCheckStats }> {
  const issues: ArtifactCheckIssue[] = []
  const vdir = join(artifactsDir(env), meta.id, `v${version.n}`)
  const rawPage = await fs.readFile(join(vdir, 'index.html'))
  const page = rawPage.toString('utf8')
  const trimmed = page.trim()
  if (trimmed === '') {
    issues.push({
      severity: 'error',
      code: 'empty_page',
      file: 'index.html',
      message: 'index.html is empty',
    })
  } else if (!trimmed.toLowerCase().startsWith('<!doctype html>')) {
    issues.push({
      severity: 'warning',
      code: 'missing_doctype',
      file: 'index.html',
      message: 'page does not start with <!doctype html>',
    })
  }
  if (pageTitle(rawPage.toString('utf8')) === '') {
    issues.push({
      severity: 'warning',
      code: 'missing_title',
      file: 'index.html',
      message: 'page has no <title> element',
    })
  }
  const opens = countMatches(page, CHECK_SCRIPT_OPEN_RE)
  const closes = countMatches(page, CHECK_SCRIPT_END_RE)
  if (opens !== closes) {
    issues.push({
      severity: 'error',
      code: 'unbalanced_script',
      file: 'index.html',
      message: `mismatched <script> (${opens}) and </script> (${closes}) tags`,
    })
  }

  let jsonIdx = 0
  for (const m of page.matchAll(CHECK_JSON_TAG_RE)) {
    jsonIdx += 1
    const body = (m[1] ?? '').trim()
    if (body === '') continue
    if (body.includes('<')) {
      issues.push({
        severity: 'warning',
        code: 'unescaped_json_script',
        file: 'index.html',
        message: `JSON script block #${jsonIdx} contains raw '<'; escape as \\u003c`,
      })
    }
    try {
      JSON.parse(body)
    } catch (e) {
      issues.push({
        severity: 'error',
        code: 'invalid_json_script',
        file: 'index.html',
        message: `JSON script block #${jsonIdx} is invalid JSON: ${e instanceof Error ? e.message : String(e)}`,
      })
    }
  }

  const fileSet = new Set<string>(['index.html', ...version.files.map((f) => f.path)])
  const assets = await listArtifactAssets(meta.id, env)
  const assetSet = new Set(assets.assets.map((a) => a.id))
  const seenRef = new Set<string>()
  for (const m of page.matchAll(CHECK_REF_ATTR_RE)) {
    const ref = (m[1] ?? m[2] ?? '').trim()
    if (!ref || seenRef.has(ref)) continue
    seenRef.add(ref)
    const low = ref.toLowerCase()
    if (
      low.startsWith('http://') ||
      low.startsWith('https://') ||
      low.startsWith('data:') ||
      low.startsWith('blob:') ||
      low.startsWith('mailto:') ||
      low.startsWith('javascript:') ||
      low.startsWith('#') ||
      ref.startsWith('//')
    ) {
      continue
    }
    const cleanRef = ref.split('#')[0]!.split('?')[0]!
    if (cleanRef === '') continue
    if (cleanRef.startsWith('/_blob/')) {
      const aid = cleanRef.slice('/_blob/'.length)
      if (!assetSet.has(aid)) {
        issues.push({
          severity: 'error',
          code: 'missing_asset',
          file: 'index.html',
          message: `references missing asset ${cleanRef}`,
        })
      }
      continue
    }
    if (cleanRef.startsWith('/')) continue
    const norm = posix.normalize(cleanRef.replace(/^\.\//, ''))
    if (!fileSet.has(norm)) {
      issues.push({
        severity: 'warning',
        code: 'missing_file',
        file: 'index.html',
        message: `references "${cleanRef}" which is not in this version's files`,
      })
    }
  }

  const caps = version.capabilities ?? {}
  const hasCap = (name: string): boolean => Object.prototype.hasOwnProperty.call(caps, name)
  const scanUses = (fname: string, text: string) => {
    const seen = new Set<string>()
    for (const m of text.matchAll(CHECK_USE_RE)) {
      const capName = m[1]!
      if (seen.has(capName)) continue
      seen.add(capName)
      if (capName === 'permissions' || capName === 'user') continue
      const declared =
        hasCap(capName) ||
        (capName === 'artifact' && hasCap('self')) ||
        (capName === 'self' && hasCap('artifact'))
      if (!declared) {
        issues.push({
          severity: 'error',
          code: 'undeclared_capability',
          file: fname,
          message: `calls claude.use("${capName}") without declaring "${capName}" in capabilities`,
        })
      } else if (!SERVED_CAPS.has(capName)) {
        issues.push({
          severity: 'warning',
          code: 'unserved_capability',
          file: fname,
          message: `claude.use("${capName}") resolves null in this runtime version`,
        })
      }
    }
  }
  scanUses('index.html', page)
  for (const f of version.files) {
    const ext = extname(f.path).toLowerCase()
    if (ext !== '.js' && ext !== '.mjs' && ext !== '.html' && ext !== '.htm') continue
    const fp = join(vdir, ...f.path.split('/'))
    try {
      const st = await fs.stat(fp)
      if (st.size > 2 << 20) continue
      scanUses(f.path, await fs.readFile(fp, 'utf8'))
    } catch {
      // 文件缺失/不可读时跳过源码扫描，由文件列表统计保留原始版本信息
    }
  }

  const dataStats = await artifactDataStats(meta.id, env)
  let openThreads = 0
  try {
    const threads = await listCommentThreads(meta.id, env)
    openThreads = threads.filter((t) => !t.resolved).length
  } catch {
    openThreads = 0
  }
  const stats: ArtifactCheckStats = {
    page_bytes: rawPage.length,
    files: version.files.length,
    version_bytes:
      rawPage.length + version.files.reduce((sum, f) => sum + (Number(f.size) || 0), 0),
    db_docs: dataStats.docs,
    db_bytes: dataStats.bytes,
    assets: assets.usage.count,
    asset_bytes: assets.usage.bytes,
    open_comments: openThreads,
  }
  return { issues, stats }
}

export async function checkArtifact(
  idInput: string,
  opts: ArtifactCheckOptions = {},
  env: NodeJS.ProcessEnv = process.env,
): Promise<ArtifactCheckResult> {
  const ref = parseArtifactRef(idInput)
  if (!ref) {
    throw new ArtifactError('bad_ref', `artifact ${JSON.stringify(idInput)} isn't an id or address`)
  }
  const meta = await readArtifactMeta(ref.id, env)
  const n = opts.version || ref.version || meta.versions[meta.versions.length - 1]!.n
  const version = meta.versions.find((v) => v.n === n)
  if (!version) {
    throw new ArtifactError('not_found', `artifact ${ref.id} has no version ${n}`)
  }
  const action = (opts.action ?? '').trim() || 'verify'
  if (action !== 'verify' && action !== 'preview') {
    throw new ArtifactError(
      'bad_action',
      `${JSON.stringify(action)} isn't an action: verify or preview`,
    )
  }
  const { issues, stats } = await verifyArtifactStatic(meta, version, env)
  const hasErr = issues.some((it) => it.severity === 'error')
  const telemetry = recentArtifactTelemetry(ref.id, n)
  const result: ArtifactCheckResult = {
    id: ref.id,
    version: n,
    contract: (version as unknown as { contract?: unknown }).contract ?? null,
    ok: !hasErr,
    issues,
    stats,
    capabilities: Object.keys(version.capabilities ?? {}).sort(),
    ...(telemetry.length > 0 ? { runtime_telemetry: telemetry } : {}),
  }
  if (action === 'preview') {
    result.browser_available = false
    result.preview_note =
      'headless browser preview is not available in this deployment (the server does not spawn Chromium/Playwright); verify checks ran and the artifact can be opened in the built-in browser'
  }
  return result
}
