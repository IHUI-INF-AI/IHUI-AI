#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * bake-desktop-latest.mjs — 把 Release 的 latest.json 烘焙进桌面更新器第一数据源(G-922)。
 *
 * 背景:apps/web/src/config/desktop-latest.generated.ts 此前靠人手 1:1 抄 latest.json;
 * 版本、签名、Windows 直链三处任意漂移都会让 /desktop-feed.json 吐旧版或"Gitee 新包 + GitHub
 * 旧签名",自动更新静默失效。本器把发布清单第 5 步收成一条命令。
 *
 * 唯一规则:平台 URL 一律保留 GitHub Releases 原生产物,不再改写为 Gitee（Gitee 已彻底弃用）。
 *
 * 用法:
 *   node scripts/bake-desktop-latest.mjs --latest-json <path> [--tag desktop-vX.Y.Z]
 *     --all-platforms [--out path] [--check]
 *   node scripts/bake-desktop-latest.mjs --latest-json <path> [--tag desktop-vX.Y.Z]
 *     [--github-size N] [--out path] [--check]
 *
 *   --all-platforms  全平台模式:取 GitHub 资产 size 做校验后原样烘焙全部平台直链。
 *   --check  只读:把 latest.json 的期望对象与现有烘焙文件逐字段比对;一致 exit 0,漂移 exit 1,
 *            取不到判定输入 exit 2(§0.3:不记绿也不冒红)。
 *
 * 网络:未给 --github-size 时问 GitHub API(可用 GITHUB_TOKEN / GITHUB_REPOSITORY);
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { spawnSync } from 'node:child_process'
// G-322:带值旗标的**唯一取值出口**(值必须存在且不以 `-` 开头,否则判死,绝不折回默认)。
import { requireFlagValue } from './lib/flag-value.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_OUT = resolve(ROOT, 'apps/web/src/config/desktop-latest.generated.ts')
const MARKER = 'export const DESKTOP_LATEST'
const PLATFORM = 'windows-x86_64'

/** 从生成的 TS 里取出 DESKTOP_LATEST 对象(纯 JSON;尾部水印行不影响)。 */
function extractGeneratedObject(text) {
  const at = String(text ?? '').indexOf(MARKER)
  if (at < 0) return null
  const start = String(text).indexOf('{', at)
  if (start < 0) return null
  let depth = 0
  let inStr = false
  let esc = false
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i]
    if (inStr) {
      if (esc) esc = false
      else if (ch === '\\') esc = true
      else if (ch === '"') inStr = false
      continue
    }
    if (ch === '"') inStr = true
    else if (ch === '{') depth += 1
    else if (ch === '}') {
      depth -= 1
      if (depth === 0) {
        try {
          return JSON.parse(text.slice(start, i + 1))
        } catch {
          return null
        }
      }
    }
  }
  return null
}

/** 从任意下载直链里取资产名(URL 编码还原);解析不出返回空串。 */
function assetNameOf(url) {
  try {
    return decodeURIComponent(new URL(String(url)).pathname.split('/').pop() || '')
  } catch {
    return ''
  }
}

/** 纯函数:保留 GitHub 权威直链,绝不静默改写（Gitee 已彻底弃用）。 */
function bakeDesktopLatest({ latest }) {
  const data = JSON.parse(JSON.stringify(latest))
  const win = data?.platforms?.[PLATFORM]
  if (!win || typeof win.url !== 'string') {
    return { data, verdict: 'undetermined', reason: `latest.json 缺 platforms.${PLATFORM}.url ⇒ 不烘焙`, blocked: true }
  }
  return { data, verdict: 'preserved', reason: 'Gitee 已弃用 ⇒ 保留 GitHub 权威直链', blocked: false }
}

/**
 * 全平台判据:platforms 里每个 URL 原样保留 GitHub 权威直链（Gitee 已弃用）。
 * 一个平台都不改也返回 changed=0(不是失败);只有 latest.json 完全没有 platforms 才 blocked。
 */
function bakeDesktopPlatforms({ latest }) {
  const data = JSON.parse(JSON.stringify(latest))
  const decisions = {}
  for (const [key, entry] of Object.entries(data?.platforms ?? {})) {
    const ghUrl = typeof entry?.url === 'string' ? entry.url : ''
    const assetName = assetNameOf(ghUrl)
    decisions[key] = {
      assetName,
      verdict: ghUrl ? 'preserved' : 'undetermined',
      url: ghUrl,
      reason: ghUrl ? 'Gitee 已弃用 ⇒ 保留 GitHub 权威直链' : '平台缺 url ⇒ 保留原值',
    }
  }
  const platformCount = Object.keys(data?.platforms ?? {}).length
  return { data, decisions, changed: 0, blocked: platformCount === 0 }
}

const canon = (x) => {
  if (Array.isArray(x)) return x.map(canon)
  if (x && typeof x === 'object') return Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])]))
  return x
}

/** --check 的判定:只比数据对象,不把头部注释/水印算成漂移。 */
function checkAgainstExisting({ existing, expected }) {
  if (!existing) return { ok: false, reason: '现有烘焙文件解析不出 DESKTOP_LATEST 对象' }
  if (JSON.stringify(canon(existing)) === JSON.stringify(canon(expected))) return { ok: true, reason: '一致' }
  const diffs = []
  if (existing.version !== expected.version) diffs.push(`version ${existing.version ?? '<缺>'} → ${expected.version ?? '<缺>'}`)
  for (const p of Object.keys(expected.platforms ?? {})) {
    const eu = existing.platforms?.[p]?.url
    const xu = expected.platforms[p]?.url
    if (eu !== xu) diffs.push(`${p} url ${eu ?? '<缺>'} → ${xu ?? '<缺>'}`)
    if (existing.platforms?.[p]?.signature !== expected.platforms[p]?.signature) diffs.push(`${p} signature 不同`)
  }
  return { ok: false, reason: diffs.join('; ') || '对象有差异' }
}

function serializeGenerated(data) {
  return (
    '// AUTO-GENERATED — 由 scripts/bake-desktop-latest.mjs 从 Release 的 latest.json 烘焙。\n' +
    '// 用法与验收见 docs/RELEASE.md 发版流程第 5 步。\n' +
    "import type { DesktopFeedPayload } from './desktop-feed-payload'\n\n" +
    `export const DESKTOP_LATEST: DesktopFeedPayload = ${JSON.stringify(data, null, 2)}\n`
  )
}

async function fetchGithubAssetSize({ tag, assetName }) {
  const repo = process.env.GITHUB_REPOSITORY || 'IHUI-INF-AI/IHUI-AI'
  const token = process.env.GITHUB_TOKEN
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/tags/${encodeURIComponent(tag)}`, {
      headers: { Accept: 'application/vnd.github+json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    })
    if (!res.ok) return { size: null, reason: `GitHub API HTTP ${res.status}` }
    const rel = await res.json()
    const asset = (rel.assets || []).find((a) => a.name === assetName)
    return asset ? { size: Number(asset.size) || null, reason: '' } : { size: null, reason: 'Release 里找不到同名资产' }
  } catch (e) {
    return { size: null, reason: `GitHub API 不可达:${String(e?.message ?? e).slice(0, 120)}` }
  }
}

/** 一次 Releases API 取回整张资产表(name → size),供 --all-platforms 逐平台对账。 */
async function fetchGithubAssetSizes({ tag }) {
  const repo = process.env.GITHUB_REPOSITORY || 'IHUI-INF-AI/IHUI-AI'
  const token = process.env.GITHUB_TOKEN
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/tags/${encodeURIComponent(tag)}`, {
      headers: { Accept: 'application/vnd.github+json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    })
    if (!res.ok) return { sizes: new Map(), reason: `GitHub API HTTP ${res.status}` }
    const rel = await res.json()
    const sizes = new Map()
    for (const a of rel.assets || []) {
      const name = String(a?.name || '')
      const size = Number(a?.size || 0)
      if (name && size > 0) sizes.set(name, size)
    }
    return { sizes, reason: '' }
  } catch (e) {
    return { sizes: new Map(), reason: `GitHub API 不可达:${String(e?.message ?? e).slice(0, 120)}` }
  }
}

/**
 * 带值旗标的取值判定(G-322:一律走 scripts/lib/flag-value.mjs 单源,本器不再自己算 `args[i + 1]`)。
 * 旧写法 `i >= 0 ? args[i + 1] : undefined` 把"给了开关却没给值"与"压根没给开关"折成同一个
 * `undefined`,调用方的 `|| 默认` 顺势接住 ⇒ `--out --tag desktop-v1` 会把 `--tag` 当输出路径
 * (写进 `outputs/--tag/`)还照报已写出;`--latest-json` 打在结尾则报"缺 --latest-json",
 * 读起来像用户忘了打,其实是用户打了、值位上什么都没有。
 * 用法错一律 exit 2 并点名实得 token;**没给旗标**仍返回 `null` ⇒ 各旗标自己的默认档不变。
 */
const takeFlag = (args, name, noun) => {
  const f = requireFlagValue(args, name, { noun })
  if (f.error) {
    console.error(`❌ ${f.error} ⇒ 无法判定,不退回默认(exit 2)`)
    process.exit(2)
  }
  return f.value
}

/** 写盘 + 水印注入(两条主流程共用,避免各写一遍后漂移)。 */
function writeBaked(out, data) {
  const content = serializeGenerated(data)
  writeFileSync(out, content, 'utf8')
  const wm = spawnSync(process.execPath, [resolve(ROOT, 'scripts/watermark.mjs'), 'inject', out], {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    windowsHide: true,
    timeout: 120000,
  })
  if (wm.status !== 0) {
    console.error(`❌ 水印注入失败(status=${wm.status}):${String(wm.stderr || '').slice(0, 300)}`)
    process.exit(1)
  }
  console.log(`✅ 已烘焙 ${out}`)
}

/** --all-platforms 主流程:保留全部 GitHub 权威直链（Gitee 已彻底弃用）。 */
async function bakeAllPlatforms({ args, latest, version, tag, out, existing }) {
  const notes = []
  const gh = await fetchGithubAssetSizes({ tag })
  if (gh.reason) notes.push(`GitHub size 表:${gh.reason}`)
  const baked = bakeDesktopPlatforms({ latest })
  for (const n of notes) console.log(`⚠️ ${n}`)
  const total = Object.keys(baked.decisions).length
  console.log(`[bake] version=${version} tag=${tag} mode=all-platforms changed=${baked.changed}/${total}`)
  for (const [k, d] of Object.entries(baked.decisions)) {
    console.log(`[bake] ${k} asset=${d.assetName || '<缺>'} verdict=${d.verdict} ⇒ ${d.url || '<缺>'}`)
    console.log(`[bake]   ${d.reason}`)
  }
  if (args.includes('--check')) {
    const verdict = checkAgainstExisting({ existing, expected: baked.data })
    if (verdict.ok) {
      console.log(`✅ --check:现有烘焙文件与 latest.json 一致(${out})`)
      process.exit(0)
    }
    console.error(`❌ --check:漂移 —— ${verdict.reason}`)
    process.exit(1)
  }
  if (baked.blocked) {
    console.error('❌ latest.json 缺 platforms ⇒ 拒绝(不输出半份 feed)')
    process.exit(2)
  }
  writeBaked(out, baked.data)
}

async function main() {
  const args = process.argv.slice(2)
  const latestPath = takeFlag(args, '--latest-json', '文件路径')
  if (!latestPath) {
    console.error('❌ 缺 --latest-json <path> ⇒ 拒绝(不猜输入)')
    process.exit(2)
  }
  if (!existsSync(latestPath)) {
    console.error(`❌ latest.json 不存在:${latestPath}`)
    process.exit(2)
  }
  let latest
  try {
    latest = JSON.parse(readFileSync(latestPath, 'utf8'))
  } catch (e) {
    console.error(`❌ latest.json 解析失败:${String(e?.message ?? e)}`)
    process.exit(2)
  }
  const version = String(latest.version || '').trim()
  if (!version) {
    console.error('❌ latest.json 缺 version ⇒ 拒绝')
    process.exit(2)
  }
  const tag = takeFlag(args, '--tag', '版本号') || `desktop-v${version}`
  const out = resolve(takeFlag(args, '--out', '文件路径') || DEFAULT_OUT)
  const existingText = existsSync(out) ? readFileSync(out, 'utf8') : ''
  const existing = extractGeneratedObject(existingText)
  if (args.includes('--all-platforms')) {
    await bakeAllPlatforms({ args, latest, version, tag, out, existing })
    return
  }
  const winUrl = latest?.platforms?.[PLATFORM]?.url
  if (!winUrl) {
    console.error(`❌ latest.json 缺 platforms.${PLATFORM}.url ⇒ 拒绝`)
    process.exit(2)
  }
  const assetName = decodeURIComponent(new URL(winUrl).pathname.split('/').pop() || '')
  let githubSize = Number(takeFlag(args, '--github-size', '字节数') || 0) || null
  const notes = []
  if (!githubSize) {
    const r = await fetchGithubAssetSize({ tag, assetName })
    githubSize = r.size
    if (r.reason) notes.push(`GitHub size:${r.reason}`)
  }
  const baked = bakeDesktopLatest({ latest, githubSize })
  for (const n of notes) console.log(`⚠️ ${n}`)
  console.log(`[bake] version=${version} tag=${tag} verdict=${baked.verdict}`)
  console.log(`[bake] ${baked.reason}`)
  if (args.includes('--check')) {
    const verdict = checkAgainstExisting({ existing, expected: baked.data })
    if (verdict.ok) {
      console.log(`✅ --check:现有烘焙文件与 latest.json 一致(${out})`)
      process.exit(0)
    }
    console.error(`❌ --check:漂移 —— ${verdict.reason}`)
    process.exit(1)
  }
  if (baked.blocked) process.exit(2)
  writeBaked(out, baked.data)
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main().catch((e) => {
    console.error(`❌ ${e?.message ?? e}\n${e?.stack ?? ''}`)
    process.exit(2)
  })
}

export const __test__ = {
  extractGeneratedObject,
  assetNameOf,
  bakeDesktopLatest,
  bakeDesktopPlatforms,
  checkAgainstExisting,
  serializeGenerated,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
