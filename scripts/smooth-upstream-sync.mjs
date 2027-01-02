// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Smooth 上游自动同步器：把 fursonek/smooth 的最新 release 同步进 IHUI-AI。
 *
 * 为什么存在：tools/smooth/manifest.json 是「随包版本 / SHA-256 / 版本号」的唯一真相源；
 * 不自动跟上游，仓库内置的就永远是打包那天的旧版。本脚本把「查最新 → 下源码包 → 逐文件用
 * git blob SHA-1 对齐 GitHub 官方目录树 → 替换 tools/smooth 源码 → 重写 manifest.json 与
 * VENDOR.md 版本表」做成一步；由 .github/workflows/smooth-upstream-sync.yml 每天定时跑，
 * 也可本地/守护任务手动跑。
 *
 * 用法：
 *   node scripts/smooth-upstream-sync.mjs            只检查（不写盘）：有新版打印出来，exit 0
 *   node scripts/smooth-upstream-sync.mjs --apply    同步（写 tools/smooth 源码 + manifest.json）
 *   node scripts/smooth-upstream-sync.mjs --json     机器可读（配合 --apply）
 * 退出码：0=已最新/同步成功；1=失败或未判定（网络/校验不过，绝不半途落盘）
 *
 * 注：`smooth-tool.mjs` 的 enable/update 端侧也会直接读 GitHub 最新 release 装新版；
 * 本脚本负责的是「仓库里的源码原件与 manifest 不再过期」（桌面端打包取的是 manifest 版本）。
 */
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { compareVersions, parseLatestRelease } from './smooth-tool.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE_DIR = path.join(ROOT, 'tools', 'smooth')
const MANIFEST_PATH = path.join(SOURCE_DIR, 'manifest.json')
const RES_MANIFEST = path.join(
  ROOT,
  'apps',
  'desktop',
  'src-tauri',
  'resources',
  'smooth',
  'manifest.json',
)
const VENDOR_PATH = path.join(SOURCE_DIR, 'VENDOR.md')
const MIRRORS = (
  process.env.SMOOTH_DOWNLOAD_MIRRORS === undefined
    ? 'https://ghfast.top/,https://gh-proxy.com/,https://ghproxy.net/'
    : process.env.SMOOTH_DOWNLOAD_MIRRORS
)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

const API = 'https://api.github.com'

// 不收录的上游目录（均不参与 Rust 构建）：
//   .github/ —— 上游 CI 工作流；
//   film/    —— 上游宣传片制作工具包（Python 脚本 + 一段录制模板 HTML，该 HTML 会被仓库 UI 红线
//               守门判为「分割线」并硬拦推送，实测 film/win/w.html:14）。
const SKIP_PREFIXES = ['.github/', 'film/']

// 与仓库字节守门 scripts/check-file-size.mjs 的 BYTE_ADD_LIMIT 同口径：单文件 >2MB 不许入库。
// 上游 docs/ 里的 README 大配图（实测 docs/images/banner.webp 3.6MB）不参与构建，同步时跳过；
// 跳过项会记进 manifest.sourceExcludedDirs / sourceExcludedFiles 并在摘要里报数。
const MAX_VENDOR_FILE_BYTES = 2 * 1024 * 1024

function apiHeaders() {
  const h = { 'User-Agent': 'ihui-smooth-upstream-sync', Accept: 'application/vnd.github+json' }
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  return h
}

async function getJson(url, timeoutMs = 15000) {
  const res = await fetch(url, { headers: apiHeaders(), signal: AbortSignal.timeout(timeoutMs) })
  if (!res.ok) throw new Error(`GET ${url} → HTTP ${res.status}`)
  return res.json()
}

function repoOf(manifest) {
  const m = /^https?:\/\/github\.com\/([^/]+)\/([^/#]+)/i.exec(String(manifest.upstream || ''))
  if (!m) throw new Error(`manifest.upstream 不是 GitHub 仓库地址: ${manifest.upstream}`)
  return `${m[1]}/${m[2]}`
}

/** git blob SHA-1：sha1("blob <字节数>\0" + 内容)，与 GitHub 目录树里的 blob sha 同算法。 */
function gitBlobSha(buf) {
  return crypto.createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex')
}

function downloadWithMirrors(url) {
  // Windows 自带 curl.exe；Linux/macOS runner 上叫 curl。
  const curl = process.platform === 'win32' ? 'curl.exe' : 'curl'
  const tmp = path.join(os.tmpdir(), `smooth-sync-${process.pid}-${Date.now()}.tar.gz`)
  const urls = [...MIRRORS.map((m) => `${m.endsWith('/') ? m : `${m}/`}${url}`), url]
  const failures = []
  for (const u of urls) {
    try {
      fs.rmSync(tmp, { force: true })
      execFileSync(curl, ['-fLsS', '--connect-timeout', '15', '--max-time', '150', '-o', tmp, u], {
        stdio: 'ignore',
        timeout: 170_000,
      })
      if (fs.existsSync(tmp) && fs.statSync(tmp).size > 1024) return tmp
    } catch {
      /* 试下一个地址 */
    }
    failures.push(u)
  }
  fs.rmSync(tmp, { force: true })
  throw new Error(`源码包下载失败: ${failures.join('；')}`)
}

/** 解析 tag → 提交 sha（annotated tag 要再 deref 一次）。 */
async function tagCommit(repo, tag) {
  const ref = await getJson(`${API}/repos/${repo}/git/ref/tags/${encodeURIComponent(tag)}`)
  if (ref.object?.type === 'tag') {
    const t = await getJson(`${API}/repos/${repo}/git/tags/${ref.object.sha}`)
    return t.object.sha
  }
  return ref.object.sha
}

/** 下载 tag 源码包 → 解压 → 逐文件对照 GitHub 目录树 blob sha（跳过 .github/ 与 >2MB 文档大图）。 */
async function fetchAndVerifyTree(repo, tag) {
  const commit = await tagCommit(repo, tag)
  const tree = await getJson(`${API}/repos/${repo}/git/trees/${commit}?recursive=1`)
  if (tree.truncated) throw new Error('GitHub 目录树响应被截断，拒绝按不完整清单校验')
  const allBlobs = (tree.tree || []).filter((e) => e.type === 'blob')
  const skipOf = (b) =>
    SKIP_PREFIXES.some((pre) => b.path.startsWith(pre)) || (b.size || 0) > MAX_VENDOR_FILE_BYTES
  const skipped = allBlobs.filter(skipOf).map((b) => b.path)
  const skippedSet = new Set(skipped)
  const blobs = allBlobs.filter((b) => !skipOf(b))
  const want = new Map(blobs.map((b) => [b.path, b.sha]))

  const tar = downloadWithMirrors(`https://github.com/${repo}/archive/refs/tags/${tag}.tar.gz`)
  const extractDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smooth-sync-src-'))
  try {
    execFileSync('tar', ['-xzf', tar, '-C', extractDir], { stdio: 'ignore', timeout: 120_000 })
  } catch (e) {
    fs.rmSync(tar, { force: true })
    throw e
  }
  fs.rmSync(tar, { force: true })
  const tops = fs.readdirSync(extractDir)
  if (tops.length !== 1) throw new Error(`源码包顶层不是单目录: ${tops.join(', ')}`)
  const srcDir = path.join(extractDir, tops[0])

  const seen = new Set()
  const walk = (dir, rel) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name
      if (e.isDirectory()) walk(path.join(dir, e.name), r)
      else if (!skippedSet.has(r)) {
        const buf = fs.readFileSync(path.join(dir, e.name))
        if (want.get(r) !== gitBlobSha(buf)) throw new Error(`源码与官方目录树不一致: ${r}`)
        seen.add(r)
      }
    }
  }
  walk(srcDir, '')
  const missing = [...want.keys()].filter((p) => !seen.has(p))
  if (missing.length) throw new Error(`源码包缺文件: ${missing.slice(0, 5).join(', ')}`)
  return { srcDir, files: [...seen].sort(), totalBlobs: allBlobs.length, skipped }
}

/** 与仓库 Prettier 保持一致：短到能放进一行的字符串数组收成单行（如 ["a", "b"]），避免格式守门报漂移。 */
export function compactShortStringArrays(text) {
  return text.replace(/\[\n((?:\s+"(?:[^"\\]|\\.)*",?\n)+)\s+\]/g, (m, body) => {
    const items = body
      .split('\n')
      .map((s) => s.trim().replace(/,$/, ''))
      .filter(Boolean)
    const one = `[${items.join(', ')}]`
    return one.length <= 70 ? one : m
  })
}

function applySync({ manifest, latest, commit, srcDir, files, skipped }) {
  // 1) 替换源码：删掉旧源码里已不在新清单的文件（保留我们自己的 VENDOR.md / manifest.json）
  const keep = new Set(['VENDOR.md', 'manifest.json'])
  const old = []
  const walkOld = (dir, rel) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name
      if (e.isDirectory()) {
        if (r === 'target') continue
        walkOld(path.join(dir, e.name), r)
      } else if (!keep.has(r)) old.push(r)
    }
  }
  walkOld(SOURCE_DIR, '')
  const newSet = new Set(files)
  for (const rel of old)
    if (!newSet.has(rel)) fs.rmSync(path.join(SOURCE_DIR, rel), { force: true })
  for (const rel of files) {
    const dst = path.join(SOURCE_DIR, rel)
    fs.mkdirSync(path.dirname(dst), { recursive: true })
    fs.copyFileSync(path.join(srcDir, rel), dst)
  }

  // 2) manifest.json（版本 / tag / commit / 发布件大小与 SHA-256 / 未收录的上游文件）
  // parseLatestRelease 产出的 asset 形状（file/size/sha256/url）与 manifest.releaseAssets 完全同构。
  const next = {
    ...manifest,
    version: latest.version,
    tag: latest.tag,
    commit,
    publishedAt: (latest.publishedAt || '').slice(0, 10) || manifest.publishedAt,
    sourceExcludedDirs: SKIP_PREFIXES,
    sourceExcludedFiles: skipped.filter((p) => !SKIP_PREFIXES.some((pre) => p.startsWith(pre))),
    releaseAssets: {
      x64: latest.assets.x64 || manifest.releaseAssets.x64,
      arm64: latest.assets.arm64 || manifest.releaseAssets.arm64,
    },
  }
  const json = `${compactShortStringArrays(JSON.stringify(next, null, 2))}\n`
  fs.writeFileSync(MANIFEST_PATH, json)
  fs.mkdirSync(path.dirname(RES_MANIFEST), { recursive: true })
  fs.writeFileSync(RES_MANIFEST, json)

  // 3) VENDOR.md 版本表（匹配不上只告警，不阻塞）
  try {
    let md = fs.readFileSync(VENDOR_PATH, 'utf8')
    const dirFiles = files.length
    const dirMb = (
      files.reduce((n, rel) => n + fs.statSync(path.join(SOURCE_DIR, rel)).size, 0) /
      (1024 * 1024)
    ).toFixed(2)
    const stamp = next.publishedAt
    const rest = latest.totalBlobs - dirFiles
    const subst = [
      [/^\| 版本 \|.*$/m, `| 版本 | **${latest.tag}**（${stamp} 发布） |`],
      [/^\| 标签 \|.*$/m, `| 标签 | \`${latest.tag}\` → 提交 \`${commit}\` |`],
      [/\*\*\d+ 个文件，约 [\d.]+ MB\*\*/, `**${dirFiles} 个文件，约 ${dirMb} MB**`],
      [
        /\*\*\d+ 个文件全部一致、0 差异\*\*（该标签目录树共 \d+ 个 blob，另 \d+ 个即上述未收录项）/,
        `**${dirFiles} 个文件全部一致、0 差异**（该标签目录树共 ${latest.totalBlobs} 个 blob，另 ${rest} 个即上述未收录项）`,
      ],
    ]
    for (const [re, to] of subst) {
      if (!re.test(md)) throw new Error(`VENDOR.md 未匹配 ${re}`)
      md = md.replace(re, to)
    }
    fs.writeFileSync(VENDOR_PATH, md)
  } catch (e) {
    console.error(`[smooth-sync] VENDOR.md 版本表未更新（不阻塞）: ${e.message}`)
  }
}

export async function main(argv = process.argv.slice(2)) {
  const apply = argv.includes('--apply')
  const asJson = argv.includes('--json')
  // --force：即使版本号相同也重跑一遍同步（自检用：校验下载/校验/落盘链路并验证幂等）
  const force = argv.includes('--force')
  const say = (o) => {
    if (asJson) console.log(JSON.stringify(o))
    else console.log(o.message || JSON.stringify(o))
  }
  try {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
    const repo = repoOf(manifest)
    const rel = await getJson(`${API}/repos/${repo}/releases/latest`)
    const latest = parseLatestRelease(rel)
    if (!latest) throw new Error('上游 latest release 没有可用资产（或返回异常）')
    if (!force && compareVersions(latest.version, manifest.version) <= 0) {
      say({
        ok: true,
        action: 'sync',
        upToDate: true,
        version: manifest.version,
        latestVersion: latest.version,
        message: `Smooth 已是最新 v${manifest.version}（上游 latest v${latest.version}）`,
      })
      return 0
    }
    if (!apply) {
      say({
        ok: true,
        action: 'sync',
        upToDate: false,
        version: manifest.version,
        latestVersion: latest.version,
        message: `发现上游新版本 v${latest.version}（当前 ${manifest.version}）；加 --apply 同步`,
      })
      return 0
    }
    const commit = await tagCommit(repo, latest.tag)
    const { srcDir, files, totalBlobs, skipped } = await fetchAndVerifyTree(repo, latest.tag)
    latest.publishedAt = rel.published_at || ''
    applySync({ manifest, latest: { ...latest, totalBlobs }, commit, srcDir, files, skipped })
    fs.rmSync(path.dirname(srcDir), { recursive: true, force: true })
    say({
      ok: true,
      action: 'sync',
      upToDate: false,
      synced: true,
      from: manifest.version,
      to: latest.version,
      commit,
      files: files.length,
      skipped,
      message: `已同步 Smooth v${latest.version}（收录 ${files.length} 个源码文件并逐文件校验通过；目录树共 ${totalBlobs} 个 blob，跳过 ${skipped.length} 个：不收录目录与 >2MB 大文件）`,
    })
    return 0
  } catch (e) {
    say({ ok: false, action: 'sync', error: e && e.message ? e.message : String(e) })
    return 1
  }
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main().then((code) => {
    process.exitCode = code
  })
}
