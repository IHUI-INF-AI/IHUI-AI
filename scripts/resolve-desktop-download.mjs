#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/* eslint-disable no-console -- 解析脚本为 CLI 工具,需 console 输出诊断信息 */

/**
 * resolve-desktop-download.mjs — 动态解析桌面端下载产物(零手动维护)
 *
 * 背景:downloads.config.ts 的 desktop 段曾硬编码 GitHub Release URL / 大小 / 版本号,
 * 每次发版(desktop-vX.Y.Z)后需手动同步,易遗漏、易错。本脚本从 GitHub Releases API
 * 动态解析最新 desktop-v* release 的安装包资产,生成入库快照
 * `apps/web/src/config/desktop-feed.generated.ts`,前端构建期读取快照渲染下载页。
 *
 * 数据源:GitHub Releases API(公开 repo 无需 token;可选 GITHUB_TOKEN 提升限流)。
 * 资产 size 由 API 直接返回,无需下载文件(故不必 HEAD 大文件;2026-10-18 现读 Windows 包
 * 已回到 ~10MB —— 旧句"230MB+"属 offlineInstaller 时代)。这个 size 就是字节对账的权威侧,
 * 口径见 giteeBytesVerdict:量过且等长才改用 Gitee;量不到 ⇒ 未判定 ⇒ 保持 GitHub。
 *
 * 用法:
 *   node scripts/resolve-desktop-download.mjs                # 解析线上 → 有差异则写快照
 *   node scripts/resolve-desktop-download.mjs --check        # 仅对比线上 vs 本地快照(有差异退出码 1)
 *   node scripts/resolve-desktop-download.mjs --dry-run      # 预览:打印将写入的内容,不落盘
 *   node scripts/resolve-desktop-download.mjs --offline      # 不联网,仅打印本地快照内容
 *   node scripts/resolve-desktop-download.mjs --help         # 帮助
 *
 * 环境变量:
 *   GITHUB_REPOSITORY — owner/repo(默认 IHUI-INF-AI/IHUI-AI)
 *   GITHUB_TOKEN      — GitHub API token(可选,公开 repo 限流 60 req/h 足够)
 *   ALLOW_NARROWER_FEED  — 人工放行「updaterPlatforms 比本地快照变窄」的拒写(确属故意收窄才带)
 *   IHUI_FEED_SNAPSHOT     — 覆盖本地快照落点(测试/取证通道;读写同一路径,不影响仓库内快照)
 *
 * 退出码:
 *   0 — 解析完成且(写模式:快照无变化 / check 模式:一致 / dry-run / offline)
 *   1 — 有差异(check 模式)/ 网络或解析错误
 *   2 — 参数错误
 *
 * CI 集成:
 *   - release-desktop.yml(sync-downloads job):发布完成后运行本脚本写快照,
 *     快照路径纳入 git status + commit,自动提交回 main。
 *   - sync-downloads.yml(每日 cron):兜底刷新(幂等,无变化不产生提交)。
 */
import { execFileSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
// 平台映射判据唯一真相源(与 scripts/generate-latest-json.mjs 共用,勿在此二次实现)
import {
  inferPlatformForPackage,
  buildUpdaterPlatforms,
  findPlatformAmbiguity,
} from './lib/tauri-updater-platforms.mjs'
import { formatBytes } from './lib/format-bytes.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const PROJECT_ROOT = resolve(__dirname, '..')

// ─── 路径常量 ────────────────────────────────────────────────
const SNAPSHOT_PATH = join(PROJECT_ROOT, 'apps/web/src/config/desktop-feed.generated.ts')
const TAURI_CONF_PATH = join(PROJECT_ROOT, 'apps/desktop/src-tauri/tauri.conf.json')
const DEFAULT_REPO = 'IHUI-INF-AI/IHUI-AI'
const RELEASE_PREFIX = 'desktop-v'
const RELEASES_PAGE = 'https://github.com/IHUI-INF-AI/IHUI-AI/releases'
// Gitee 镜像仓坐标(与 resolveFromGitee 的 GITEE_OWNER/GITEE_REPO 默认值同源 ——
// 2026-10-18 起它由字节对账决定 host 归属(giteeBytesVerdict),常量仍是两侧拼链的单一出处)。
const GITEE_OWNER = process.env.GITEE_OWNER || 'JLSLSSZWHYXGS_0'
const GITEE_REPO = process.env.GITEE_REPO || 'IHUI-AI'

// 收窄护栏的两个出口:一个是人工放行,一个是把本地快照落点改到别处(测试/取证通道)。
const ALLOW_NARROWER_ENV = 'ALLOW_NARROWER_FEED'
const IHUI_FEED_SNAPSHOT_ENV = 'IHUI_FEED_SNAPSHOT'

// ─── 控制台颜色 + 日志 ──────────────────────────────────────
const C = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  reset: '\x1b[0m',
}

/** @param {'info'|'ok'|'warn'|'err'} level @param {string} msg */
function log(level, msg) {
  const colorMap = { info: 'cyan', ok: 'green', warn: 'yellow', err: 'red' }
  const iconMap = { info: 'ℹ', ok: '✓', warn: '⚠', err: '✗' }
  console.log(`${C[colorMap[level]]}${iconMap[level]} ${msg}${C.reset}`)
}

/** 格式化字节数 */
/**
 * 比较两个 SemVer 版本号(a>b 返回正数)。Gitee/GitHub 两条解析路径共用。
 * 两处都必须"取版本最大者"而非依赖 API 返回顺序 —— GitHub /releases 会把 draft
 * 排在最前,曾导致快照被 draft 的 desktop-v0.1.16 覆盖(2026-09-18 实测)。
 */
function cmpVer(a, b) {
  const pa = String(a).split('.').map(Number)
  const pb = String(b).split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0)
  return 0
}

/** 判定文件名中是否包含目标版本("_0.1.14_" 或 "-0.1.14-" 分隔形式均可命中) */
function nameMatchesVersion(name, version) {
  return (
    name.includes(`_${version}_`) || name.includes(`-${version}-`) || name.endsWith(`_${version}`)
  )
}

/**
 * 安装包资产 → DownloadAsset 快照条目。
 * 仅收录与 release 版本一致的产物(release 中可能混有历史版本残留,
 * 如 desktop-v0.1.14 资产中的 0.1.13 exe/msi——与 generate-latest-json.mjs 同理)。
 * @param {{ name: string; size: number; browser_download_url: string }} asset
 * @param {string} version
 * @returns {{ href: string; sizeBytes: number; format: string; arch?: string } | null}
 */
function mapAsset(asset, version) {
  const name = asset.name
  if (!nameMatchesVersion(name, version)) return null
  if (name.endsWith('.sig') || name.endsWith('.app.tar.gz')) return null

  const base = { href: asset.browser_download_url, sizeBytes: asset.size }

  // Windows:IHUI.AI_0.1.14_x64-setup.exe(NSIS,优先)/ IHUI.AI_0.1.14_x64_en-US.msi
  if (name.endsWith('.exe') && name.includes('setup')) {
    return { ...base, format: 'Windows NSIS exe', arch: 'x64' }
  }
  if (name.endsWith('.msi')) {
    return { ...base, format: 'Windows MSI', arch: 'x64' }
  }
  // Windows 自更新 zip(1.40.8 起正式包形态,与 /dl/update 同一份字节)
  if (/^ihui-\d+\.\d+\.\d+-windows-(?:x86_64|x64|amd64)\.zip$/.test(name)) {
    return { ...base, format: 'Windows ZIP', arch: 'x64' }
  }
  // macOS:1.40.9 起下载页主安装包改用 PKG(双击进安装器,不再拖拽);旧版 DMG 继续识别
  if (name.endsWith('.pkg')) {
    const arch = name.includes('universal')
      ? 'universal'
      : name.includes('aarch64') || name.includes('arm64')
        ? 'aarch64'
        : 'x64'
    return { ...base, format: 'macOS PKG', arch }
  }
  // macOS:IHUI.AI_0.1.14_x64.dmg / aarch64.dmg / universal.dmg
  if (name.endsWith('.dmg')) {
    const arch = name.includes('universal')
      ? 'universal'
      : name.includes('aarch64') || name.includes('arm64')
        ? 'aarch64'
        : 'x64'
    return { ...base, format: 'macOS DMG', arch }
  }
  // Linux:AppImage(优先)/ deb
  if (name.endsWith('.AppImage')) {
    return { ...base, format: 'Linux AppImage', arch: 'amd64' }
  }
  if (name.endsWith('.deb')) {
    return { ...base, format: 'Linux DEB', arch: 'amd64' }
  }
  // rpm 不在下载页展示(与 deb 重复,且 deb/AppImage 已覆盖)
  return null
}

/**
 * 抓取 .sig 签名内容,**把"取不到"和"没有"分开**。
 * 2026-09-18:统一封装 —— 快照字段形状恒定(此前「有签名才写字段」会让 assets 形状
 * 随数据漂移,下游 TS 访问 .signature 直接报错)。
 * 2026-09-27 改:旧写法把 404 / 限流 / 断网 / 超时**全折成同一个空串**,于是"feed 从
 * 4 档缩到 1 档"在账面上与"这一版真的只有 Windows"完全同形 —— 而实测前者才是常态
 * (未带 GITHUB_TOKEN 时被限流)。现在失败会重试,仍失败则 `failed:true` 上报,
 * 由调用方大声点名;判红权在护栏(decidePlatformNarrowing),不在这里。
 * @param {string | undefined} url
 * @param {{retries?: number, timeoutMs?: number}} [opts]
 * @returns {Promise<{sig: string, failed: boolean}>}
 */
async function fetchSignature(url, { retries = 2, timeoutMs = 15000 } = {}) {
  if (!url) return { sig: '', failed: false }
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) })
      if (res.ok) return { sig: (await res.text()).trim(), failed: false }
      // 404 = 该 release 确实没挂这个资产(不是故障);403/429/5xx = 取不到,可重试
      if (res.status === 404) return { sig: '', failed: false }
    } catch {
      /* 断网/超时按"取不到"处理,进入重试 */
    }
    if (attempt < retries) await new Promise((r) => setTimeout(r, 500 * (attempt + 1)))
  }
  return { sig: '', failed: true }
}

/** 读取 tauri.conf.json version(校验 release 与源码版本一致性) */
function readTauriVersion() {
  try {
    const conf = JSON.parse(readFileSync(TAURI_CONF_PATH, 'utf-8'))
    return typeof conf.version === 'string' ? conf.version : null
  } catch {
    return null
  }
}

/** 读取本地快照(不存在返回 null) */
async function readLocalSnapshot(snapshotPath = SNAPSHOT_PATH) {
  if (!existsSync(snapshotPath)) return null
  try {
    return parseSnapshot(await readFile(snapshotPath, 'utf-8'))
  } catch {
    return null
  }
}

/**
 * 从快照源码解出 DESKTOP_FEED 对象(读不出即 null)。与读盘分离,使"能不能解出键集"
 * 这件事可以被真实文件内容喂进纯函数证明 —— 否则测试只能证明"函数会给答案"。
 */
function parseSnapshot(src) {
  // 2026-09-24 修既有缺陷:快照实际导出形态是带类型标注的
  // `export const DESKTOP_FEED: DesktopFeed = {`,旧 marker 找的是无标注形态,
  // 永远 indexOf === -1 → 本地快照恒读成 null → --check 恒判"有差异"、
  // snapshotEqual 恒 false(每次 CI 都重写快照)。改为容忍类型标注的正则。
  const markerMatch = src.match(/export const DESKTOP_FEED(?:\s*:\s*[\w.<>\s|]+)?\s*=\s*/)
  if (!markerMatch || markerMatch.index === undefined) return null
  // 自产格式:marker 之后即对象字面量(尾随注释不影响 eval),整体 eval 解析
  const body = src.slice(markerMatch.index + markerMatch[0].length)
  return Function(`"use strict"; return (${body})`)()
}

/**
 * 测试通道:把本地快照的落点从仓库内改到别处(读与写都走它)。
 * 只此一条通道 —— 同时给 `--snapshot` 旗就会有两套口径可被误用。
 */
function snapshotPathFor(env = process.env) {
  const override = env[IHUI_FEED_SNAPSHOT_ENV]
  return override ? resolve(override) : SNAPSHOT_PATH
}

/**
 * 收窄护栏的纯判据。基线三态必须分开,否则"读不到基线"会被写成"没有变窄":
 * 旧实现只拿 local 的键集做差,local 为 null(文件在而解不出)时差集恒空 ⇒ 护栏永不触发。
 * @param {{baselineExists: boolean, baseline: {updaterPlatforms?: Record<string, unknown>} | null, online: {updaterPlatforms?: Record<string, unknown>} | null, allowNarrower?: boolean}} p
 * @returns {{verdict: 'allow'|'blocked'|'blind', reason: string, lost: string[], before: string[], after: string[]}}
 */
function decidePlatformNarrowing({ baselineExists, baseline, online, allowNarrower = false }) {
  const after = Object.keys((online && online.updaterPlatforms) || {})
  if (allowNarrower)
    return { verdict: 'allow', reason: 'explicit-allow', lost: [], before: [], after }
  // 快照文件本来就不在(首次生成) ⇒ 无基线可比,如实喊出"这一格没判",不冒绿也不冒红
  if (!baselineExists)
    return { verdict: 'blind', reason: 'no-baseline', lost: [], before: [], after }
  // 文件在而读不出 ⇒ 无法判断是否变窄,一律拒写(把"没判"写成"判过了"是本仓最高频失效型)
  if (!baseline)
    return { verdict: 'blocked', reason: 'baseline-unreadable', lost: [], before: [], after }
  const before = Object.keys(baseline.updaterPlatforms || {})
  const lost = before.filter((k) => !after.includes(k))
  return lost.length > 0
    ? { verdict: 'blocked', reason: 'narrowed', lost, before, after }
    : { verdict: 'allow', reason: 'not-narrowed', lost, before, after }
}

/**
 * 分页取全 release 列表 —— 两家 API 都只给一页,而"第 1 页含不含最新版"是**排序假设**,
 * 不是契约。实测踩到的形态:Gitee 的 /releases 把 desktop-v0.1.49 排在 `per_page=20`
 * 的那一页之外,于是解析器在 0.1.49 已发布、Gitee 同步 job 已 success 的前提下,
 * 仍然"正确地"报出 0.1.48 ⇒ 线上 feed 停在旧版,**所有老用户收不到自动更新提示**,
 * 而发版链路每一环都是绿的。仓库里的 release 只会越来越多,这一格是必然恶化的。
 *
 * 三条要求:① 翻到"短页"为止(有上限,防被无限分页拖死);② 把**扫到多少条**打出来
 * (枚举面自证 —— 静默少扫与扫全是同一个颜色);③ 首页就失败时返回 null 交给上层降级,
 * 中途失败则带着已拿到的部分继续(比"整个源判死"更接近真相,且上层仍按 SemVer 取最高)。
 */
async function fetchReleasesPaged(baseUrl, headers, label, { perPage = 100, maxPages = 10 } = {}) {
  const sep = baseUrl.includes('?') ? '&' : '?'
  const out = []
  for (let page = 1; page <= maxPages; page++) {
    let batch
    try {
      const res = await fetch(`${baseUrl}${sep}per_page=${perPage}&page=${page}`, { headers })
      if (!res.ok) {
        if (page === 1) return null
        console.warn(
          `[resolve] ${label} 第 ${page} 页 ${res.status},按已拿到的 ${out.length} 条继续`,
        )
        break
      }
      batch = await res.json()
    } catch (e) {
      if (page === 1) return null
      console.warn(
        `[resolve] ${label} 第 ${page} 页取失败(${String(e).slice(0, 60)}),按已拿到的 ${out.length} 条继续`,
      )
      break
    }
    if (!Array.isArray(batch)) {
      if (page === 1) return null
      break
    }
    out.push(...batch)
    if (batch.length < perPage) break
  }
  console.log(`[resolve] ${label} 扫描 release ${out.length} 条(分页取全,非单页截断)`)
  return out
}

/**
 * 从 Gitee API 解析最新 desktop release(2026-09-17 立:本机一键发版只发 Gitee,
 * 下载页须能反映最新版本;Gitee 直链国内下载也快)。无匹配则返回 null 由 GitHub 兜底。
 */
async function resolveFromGitee() {
  // 仓坐标用模块级常量(GITEE_OWNER/GITEE_REPO)—— 与快照里可能出现的 Gitee 直链同源拼装
  let releases
  try {
    releases = await fetchReleasesPaged(
      `https://gitee.com/api/v5/repos/${GITEE_OWNER}/${GITEE_REPO}/releases`,
      { Accept: 'application/json' },
      'Gitee',
    )
  } catch {
    return null
  }
  if (releases === null) return null
  const list = (Array.isArray(releases) ? releases : []).filter(
    (r) => r.tag_name && r.tag_name.startsWith(RELEASE_PREFIX) && !r.draft,
  )
  if (list.length === 0) return null
  // 版本号最大者为准(避免依赖 API 排序;cmpVer 见模块级定义)
  list.sort((a, b) =>
    cmpVer(a.tag_name.replace(RELEASE_PREFIX, ''), b.tag_name.replace(RELEASE_PREFIX, '')),
  )
  const release = list[list.length - 1]
  const version = release.tag_name.replace(RELEASE_PREFIX, '')
  const releaseDate = (release.created_at || release.published_at || '').slice(0, 10)
  const assets = []
  /** Gitee 侧 updater 候选(.app.tar.gz / rpm,见循环内 isUpdaterPkg 注释) */
  const updaterEntries = []
  /** 签名"取不到"(限流/断网/超时)的资产名 —— 与"该 release 没挂 sig"必须分开报 */
  const sigFetchFailures = []
  for (const asset of release.assets || []) {
    const href = `https://gitee.com/${GITEE_OWNER}/${GITEE_REPO}/releases/download/${release.tag_name}/${encodeURIComponent(asset.name)}`
    // Gitee 列表 API 不返回 size → HEAD 取 content-length(302 后为真实文件大小)
    let size = Number(asset.size || asset.file_size || 0)
    if (!size) {
      try {
        const head = await fetch(href, { method: 'HEAD', redirect: 'follow' })
        size = Number(head.headers.get('content-length') || 0)
      } catch {
        size = 0
      }
    }
    // 2026-09-21(0.1.43 run 35562703606 实测):CI 环境对 Gitee 302 链 HEAD 拿不到
    // content-length(size=0)→ 下载页显示 "-"。Range GET(bytes=0-0)取
    // content-range 总长兜底(206 响应头形如 "bytes 0-0/4070601")。
    if (!size) {
      try {
        const ranged = await fetch(href, { headers: { Range: 'bytes=0-0' }, redirect: 'follow' })
        const cr = ranged.headers.get('content-range') || ''
        const total = cr.split('/')[1]
        if (total && /^\d+$/.test(total)) size = Number(total)
      } catch {
        size = size || 0
      }
    }
    const mapped = mapAsset({ name: asset.name, browser_download_url: href, size }, version)
    // 2026-10-12:Gitee 侧也收集 updater 候选(.app.tar.gz / rpm 等 mapAsset 不展示、
    // 但 inferPlatformForPackage 命中的资产)。历史注释"mac/linux 的 Gitee 直链实测 404"
    // 已失效——Gitee 资产 2026-10-12 起由 backfill-gitee-assets.py 补齐,直链 200,
    // updater feed 的 mac/linux 平台键应同样走 Gitee(国内直连可达),GitHub 仅兜底。
    const isUpdaterPkg =
      !asset.name.endsWith('.sig') && Boolean(inferPlatformForPackage(asset.name))
    if (!mapped && !isUpdaterPkg) continue
    const fetched = await fetchSignature(`${href}.sig`)
    if (fetched.failed) sigFetchFailures.push(`${asset.name}.sig`)
    if (mapped) {
      mapped.signature = fetched.sig
      assets.push(mapped)
    }
    if (isUpdaterPkg) {
      // size 必带:合并时按"同名条目 size 一致"防冒名件(Gitee 侧存在历史同名旧版
      // 包体且直链永取第一个,无法覆盖,只能靠 size 对账弃用——2026-10-12 实锤)。
      updaterEntries.push({ name: asset.name, url: href, signature: fetched.sig, size })
    }
  }
  if (assets.length === 0) return null
  // 2026-09-18(实测):Gitee 同步失败/部分完成时该 release 可能只有个别资产
  // (desktop-v0.1.36 实测只有 1 个 Windows 条目),当时要求三平台齐全才采纳。
  // 2026-09-21(实测 0.1.42 重演):本机一键发版通道只传 Windows 到 Gitee,
  // 「三平台齐全」门槛把 Gitee 源整单弃用 → 全量回退 GitHub → 更新器 feed 的
  // 下载 URL 指向 github.com,国内直连被重置(本机实测 curl exit 56),
  // 自动更新对中国用户整体失效。改为:不再整单回退,返回部分资产,交由
  // resolveOnline 按 format+arch 与 GitHub 源合并(Gitee 命中的平台国内直链
  // 可达,缺失平台由 GitHub 补齐,下载页与 feed 永不缺平台)。
  const families = new Set(assets.map((a) => String(a.format).split(' ')[0]))
  const complete = families.has('Windows') && families.has('macOS') && families.has('Linux')
  if (!complete) {
    console.warn(
      `[resolve] Gitee ${release.tag_name} 资产不完整(${assets.length} 个:${[...families].join('/')}),交由合并逻辑用 GitHub 补齐`,
    )
  }
  if (sigFetchFailures.length) {
    console.warn(
      `[resolve] Gitee ${release.tag_name} 有 ${sigFetchFailures.length} 个 .sig **取不到**(重试后仍失败,不是该 release 没挂):${sigFetchFailures.join(', ')} —— 这些平台不会进 updater feed`,
    )
  }
  return {
    version,
    releaseDate,
    giteeReleasesUrl: `https://gitee.com/${GITEE_OWNER}/${GITEE_REPO}/releases`,
    resolvedFromTag: release.tag_name,
    assets,
    updaterEntries,
  }
}

/**
 * 从 GitHub API 解析最新 desktop release 快照(原 resolveOnline 的 GitHub 段抽出)。
 * @returns {Promise<{ version: string; releaseDate: string; githubReleasesUrl: string; resolvedFromTag: string; resolvedAt: string; assets: Array<{ href: string; sizeBytes: number; format: string; arch?: string }> }>}
 */
async function resolveFromGithub() {
  const repo = process.env.GITHUB_REPOSITORY || DEFAULT_REPO
  const headers = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }
  const token = process.env.GITHUB_TOKEN
  if (token) headers.Authorization = `Bearer ${token}`

  const releases = await fetchReleasesPaged(
    `https://api.github.com/repos/${repo}/releases`,
    headers,
    'GitHub',
  )
  // 首页就取不到 ⇒ 保持原有的"硬失败"语义(调用方据此不落快照),不得静默当成"没有 release"
  if (releases === null) {
    throw new Error('GitHub Releases API failed: 首页不可达或非数组响应')
  }
  // 2026-09-18(实测):GitHub /releases 把 draft 排在列表**最前**,仓库里存有一个
  // draft 的 desktop-v0.1.16(2026-09-05 遗留草稿,17 个资产)。裸 find() 会命中它,
  // 生成指向草稿 untagged-* 资产 URL 的快照 → 下载页版本从 0.1.35 掉回 0.1.16 死链。
  // 此处显式排除 draft/prerelease,并在全部候选中按 SemVer 取最高,不再依赖 API 顺序。
  const candidates = (releases || []).filter(
    (r) => r.tag_name && r.tag_name.startsWith(RELEASE_PREFIX) && !r.draft && !r.prerelease,
  )
  candidates.sort((a, b) =>
    cmpVer(b.tag_name.replace(RELEASE_PREFIX, ''), a.tag_name.replace(RELEASE_PREFIX, '')),
  )
  const release = candidates[0]
  if (!release) {
    throw new Error(`No published (non-draft) release matching ${RELEASE_PREFIX}* found in ${repo}`)
  }

  const version = release.tag_name.replace(new RegExp(`^${RELEASE_PREFIX}`), '')
  if (!version || version === release.tag_name) {
    throw new Error(`Cannot extract version from tag: ${release.tag_name}`)
  }
  const releaseDate = (release.published_at || '').slice(0, 10)

  // 2026-09-18:签名抓取此前只存在于 Gitee 分支 → GitHub 源快照恒无 signature,
  // 既让 /api/desktop-feed 输出空签名(Tauri 更新器判定无效、拒绝自动更新),
  // 又使快照字段形状在两个数据源之间漂移(下游 TS 访问 .signature 报错)。
  // 此处按 release 资产清单精确配对 `<安装包名>.sig`,缺失即空串(形状恒定)。
  const sigUrlByName = new Map(
    (release.assets || [])
      .filter((a) => typeof a.name === 'string' && a.name.endsWith('.sig'))
      .map((a) => [a.name, a.browser_download_url]),
  )
  // 同一 .sig 可能被下载页资产与 updater 条目各取一次 → 会话内缓存去重
  const sigCache = new Map()
  /** 签名"取不到"(限流/断网/超时)的资产名 —— 与"该 release 没挂 sig"必须分开报 */
  const sigFetchFailures = []
  /** @param {string | undefined} url @returns {Promise<string>} */
  const getSignature = async (url) => {
    if (!url) return ''
    if (!sigCache.has(url)) sigCache.set(url, await fetchSignature(url))
    const r = sigCache.get(url)
    if (r.failed && !sigFetchFailures.includes(url)) sigFetchFailures.push(url.split('/').pop())
    return r.sig
  }
  const assets = []
  // updater 候选(2026-09-24):含下载页不展示的 `.app.tar.gz`(macOS 唯一可更新产物);
  // dmg 由 inferPlatformForPackage 判 null 天然排除。空签名条目由 buildUpdaterPlatforms 过滤。
  const updaterEntries = []
  for (const asset of release.assets || []) {
    const mapped = mapAsset(asset, version)
    // `.sig` 资产名同样能被 inferPlatformForPackage 命中(.app.tar.gz.sig 等),
    // 但其 URL 是签名文件本体,绝不能作为安装包条目 → 显式排除。
    const isUpdaterPkg =
      !asset.name.endsWith('.sig') && Boolean(inferPlatformForPackage(asset.name))
    if (!mapped && !isUpdaterPkg) continue
    const signature = await getSignature(sigUrlByName.get(`${asset.name}.sig`))
    if (mapped) {
      mapped.signature = signature
      assets.push(mapped)
    }
    if (isUpdaterPkg) {
      updaterEntries.push({
        name: asset.name,
        url: asset.browser_download_url,
        signature,
        size: asset.size,
      })
    }
  }
  if (assets.length === 0) {
    throw new Error(`No install assets found in release ${release.tag_name} for version ${version}`)
  }
  if (sigFetchFailures.length) {
    console.warn(
      `[resolve] GitHub ${release.tag_name} 有 ${sigFetchFailures.length} 个 .sig **取不到**(重试后仍失败,通常是未带 GITHUB_TOKEN 被限流,不是该 release 没挂):${sigFetchFailures.join(', ')} —— 这些平台不会进 updater feed`,
    )
  }

  return {
    version,
    releaseDate,
    githubReleasesUrl: RELEASES_PAGE,
    resolvedFromTag: release.tag_name,
    resolvedAt: new Date().toISOString(),
    assets,
    updaterEntries,
  }
}

/** 平台优先级排序:Windows(exe→msi)→ macOS(PKG→旧 DMG)→ Linux(AppImage→deb);同架构有 PKG 时隐藏 DMG */
function sortAssets(assets) {
  const order = ['Windows NSIS exe', 'Windows MSI', 'Windows ZIP', 'macOS PKG', 'macOS DMG', 'Linux AppImage', 'Linux DEB']
  const pkgArchs = new Set(assets.filter((a) => a.format === 'macOS PKG').map((a) => a.arch))
  const preferred = assets.filter((a) => !(a.format === 'macOS DMG' && pkgArchs.has(a.arch)))
  return preferred.sort((a, b) => {
    const ai = order.indexOf(a.format)
    const bi = order.indexOf(b.format)
    if (ai !== bi) return ai - bi
    if (a.arch === b.arch) return 0
    // 同格式多架构:universal(双芯片通用)优先,其次 x64,aarch64 在后
    if (a.arch === 'universal') return -1
    if (b.arch === 'universal') return 1
    if (a.arch === 'x64') return -1
    if (b.arch === 'x64') return 1
    return (a.arch || '') < (b.arch || '') ? -1 : 1
  })
}

/**
 * 总解析入口:Gitee 优先 + GitHub 兜底,**按 format+arch 合并**。
 * 2026-09-21:由「Gitee 三平台齐全才采纳,否则整单回退 GitHub」改为按平台合并 ——
 * 根治 0.1.42 实测事故:本机一键发版通道只传 Windows 到 Gitee,Gitee 源被整单弃用,
 * feed 下载 URL 全量指向 github.com,国内直连被重置(curl exit 56),自动更新失效。
 * 合并规则:
 *   - Gitee 命中的平台用 Gitee 直链(国内可达);
 *   - Gitee 缺失平台由 GitHub 补齐(下载页全平台永不缺失);
 *   - Gitee 资产签名缺失时用 GitHub 同平台签名兜底(同一 CI 产物上传两端,字节一致);
 *   - 跨版本窗口期(本机发版后 CI 未跑完):Gitee=新 / GitHub=旧 时会混入旧版
 *     macOS/Linux 资产,输出 warn;CI sync-downloads 跑完后自动归一。
 */
/** 从资产 href 反解文件名(github 直链为原样名、gitee 直链为 encodeURIComponent 形态) */
function nameFromHref(href) {
  const last = String(href).split('/').pop().split('?')[0]
  try {
    return decodeURIComponent(last)
  } catch {
    return last
  }
}

/**
 * 由最终快照数据构建 updaterPlatforms(站点 feed 的 platforms 映射)。
 * 条目取序 = 合并后的 assets(下载页与 feed 同源 —— windows 键与旧 route
 * `assets.find(/Windows/i)` 消费的是同一对象,逐字节不变),再加下载页不展示的
 * updater 专属产物兜底(macOS 唯一可更新产物 `.app.tar.gz`、rpm 等,URL 恒为
 * GitHub 直链 —— Gitee mac/linux 资产实测 404)。空签名/白名单外 host 不出键。
 *
 * 2026-10-18 **取消 host 盲钉**:同名 ≠ 同字节。两条实锤 ——
 *   ① desktop-v0.1.75:Gitee 那份是 02:28:50Z 的 10,118,299 字节,CI 03:53:54Z 构建并签名的
 *      是 10,122,472 字节;盲钉把 CI 的签名配到了别的字节上 ⇒ 客户端下载成功而验签必失败,
 *      自动更新静默失效(比 404 更难发现)。
 *   ② 0.1.54 那份入库快照:盲钉按"确定性推导"给它钉了 `gitee.com/.../desktop-v0.1.54/...exe`,
 *      而 Gitee 只镜像了 v0.1.47/v0.1.74/v0.1.75 —— 该直链实测 404,于是 live 一取不到,
 *      兜底就同时给出「降级 21 版」+「死链」。当年正是"判据因此红"把这条钉出来的。
 * host 现在只由 `resolveOnline` 里的**字节对账**决定(见 `giteeBytesVerdict`):量过且等长
 * 才用 Gitee;不等长或量不到 ⇒ 保持 GitHub(慢而正确),并逐条大声报「未判定」,
 * 绝不把"没量过"记成"量过了"。
 */
/** 同名资产是不是同一份字节:same / different / undetermined(任一侧 size 量不到)。 */
export function giteeBytesVerdict(ghSize, giteeSize) {
  const a = Number(ghSize || 0)
  const b = Number(giteeSize || 0)
  if (!a || !b) return 'undetermined'
  return a === b ? 'same' : 'different'
}

function withUpdaterPlatforms(data) {
  // gitee 源单独命中时 data 带着 giteeReleasesUrl,它不进快照 → 解构剥离(下划线前缀 = 刻意弃用,eslint /^_/u)
  const { updaterEntries, giteeReleasesUrl: _giteeReleasesUrl, ...rest } = data
  // host 一律沿用**合并时按字节对账定下来的那一份**,这里不再做任何改写:
  // 下载页 assets 与 updaterPlatforms 同读同一对象,「两形态并读」断言(windows 键 url
  // 必须与 assets 里那条 Windows 资产同值)因此天然成立,不需要靠盲钉去凑。
  // 统一排序后再派生 updater 条目:Windows ZIP 必须排在 macOS DMG 前(页面顺序稳定)。
  rest.assets = sortAssets(data.assets || [])
  const assetEntries = rest.assets.map((a) => ({
    name: nameFromHref(a.href),
    url: a.href,
    signature: a.signature || '',
  }))
  const seenNames = new Set(assetEntries.map((e) => e.name))
  const extras = (updaterEntries || []).filter((entry) => !seenNames.has(entry.name))
  const all = [...assetEntries, ...extras]
  // 同优先级、同版本匹配、签名却不同的候选 = 择优靠"保留首个"静默决定。
  // 2026-09-24 实测 Gitee 上真同时挂着 CI 与本机通道两份 Windows exe ⇒ 必须吼出来。
  for (const a of findPlatformAmbiguity(all, { version: data.version })) {
    console.warn(
      `[resolve] ⚠ 平台键歧义 ${a.platform}:保留 ${a.kept},弃 ${a.dropped}(两者签名不同、优先级相同,顺序决定结果)`,
    )
  }
  return {
    ...rest,
    updaterPlatforms: buildUpdaterPlatforms(all, { version: data.version }),
  }
}

async function resolveOnline() {
  const fromGitee = await resolveFromGitee()
  let fromGithub = null
  try {
    fromGithub = await resolveFromGithub()
  } catch (err) {
    if (!fromGitee) throw err
    console.warn(
      `[resolve] GitHub 源解析失败(${err instanceof Error ? err.message : String(err)}),仅用 Gitee 源 ${fromGitee.resolvedFromTag}(${fromGitee.assets.length} 个资产)`,
    )
    // GitHub 不可达时 darwin/linux 无可靠直链(Gitee 侧实测 404),updaterPlatforms
    // 只会剩 windows 键 —— 空签名/被拒 host 不出键,行为与旧版站点 feed 等价。
    return withUpdaterPlatforms({
      ...fromGitee,
      resolvedAt: new Date().toISOString(),
      githubReleasesUrl: fromGitee.giteeReleasesUrl,
    })
  }
  if (!fromGitee) {
    console.log(
      `[resolve] Gitee 源未命中,使用 GitHub 源: ${fromGithub.resolvedFromTag}(${fromGithub.assets.length} 个资产)`,
    )
    return withUpdaterPlatforms(fromGithub)
  }
  if (fromGitee.version !== fromGithub.version) {
    console.warn(
      `[resolve] 两源版本不一致:Gitee=${fromGitee.version} / GitHub=${fromGithub.version},合并将混入 GitHub 旧版资产(发版窗口期正常,CI 完成后自动归一)`,
    )
  }

  console.log(
    `[resolve] Gitee 源命中: ${fromGitee.resolvedFromTag}(${fromGitee.assets.length} 个资产),与 GitHub 源按平台合并`,
  )
  const keyOf = (a) => `${a.format}|${a.arch || ''}`
  const giteeMap = new Map(fromGitee.assets.map((a) => [keyOf(a), a]))
  // 2026-10-18:assets 侧此前**完全没有**字节对账(updater 侧有),Gitee 同名条目是无条件
  // 采纳的 ⇒ 与下面 updater 侧会得出不同 host,两形态并读靠盲钉硬凑。现在两侧同一把尺子:
  // 只有量过且等长才改用 Gitee,否则保持 GitHub 条目。
  const merged = fromGithub.assets.map((a) => {
    const g = giteeMap.get(keyOf(a))
    if (!g) return a
    const verdict = giteeBytesVerdict(a.sizeBytes, g.sizeBytes)
    if (verdict !== 'same') {
      console.warn(
        `[resolve] Gitee 同名资产未采用(${a.format}|${a.arch || '-'}) 字节对账=${verdict}` +
          `:GH=${a.sizeBytes} / Gitee=${g.sizeBytes} ⇒ 保持 GitHub 直链`,
      )
      return a
    }
    giteeMap.delete(keyOf(a))
    return { ...g, signature: g.signature || a.signature }
  })
  for (const g of giteeMap.values()) merged.push(g)

  // updater 候选按资产名合并,Gitee 优先(2026-10-12:Gitee 资产已由
  // backfill-gitee-assets.py 补齐,mac/linux 平台键应走国内直链);Gitee 条目
  // 签名为空(sig 抓取失败)时回退 GitHub 条目,避免整平台被空签名过滤掉。
  // 2026-10-12 加 size 对账:Gitee 同名直链永取第一个附件且附件不可删——历史上
  // 曾有旧版包体冒名占用无版本号资产名(AI_universal.app.tar.gz 实锤,size
  // 11425039 ≠ GH 0.1.51 的 13126884)。同名且 size 不符的 Gitee 条目一律弃用
  // (GH 条目兜底);GH 无同名(带版本号新名直链)才直接采信。
  // 2026-10-18 改判方向:旧口径"任一侧量不到 size ⇒ 采信"把**未判定**当成了**已核对**。
  // desktop-v0.1.75 实锤就是这条:Gitee 那份同名 exe 与 CI 签名的字节差 4173 字节,
  // 采信即等于把签名配到别人的字节上 ⇒ 客户端下载成功、验签必失败、自动更新静默失效。
  // 所以量不到现在也回 GitHub(慢而正确),并吼出是"未判定"而不是"对上了"。
  const ghByName = new Map((fromGithub.updaterEntries || []).map((e) => [e.name, e]))
  const giteeTrustable = (g) => {
    const gh = ghByName.get(g.name)
    if (!gh) return true
    const verdict = giteeBytesVerdict(gh.size, g.size)
    if (verdict !== 'same') {
      console.warn(
        `[resolve] Gitee updater 条目 ${g.name} 未采用:字节对账=${verdict}` +
          `(GH=${gh.size} / Gitee=${g.size})⇒ 保持 GitHub`,
      )
      return false
    }
    return true
  }
  const mergedUpdaterEntries = [
    ...(fromGitee.updaterEntries || [])
      .filter((g) => g.signature && giteeTrustable(g))
      .map((g) => ({ name: g.name, url: g.url, signature: g.signature })),
    ...(fromGithub.updaterEntries || []).filter(
      (e) => !(fromGitee.updaterEntries || []).some(
        (g) => g.name === e.name && g.signature && giteeTrustable(g),
      ),
    ),
  ]
  return withUpdaterPlatforms({
    version: fromGitee.version,
    releaseDate: fromGitee.releaseDate,
    githubReleasesUrl: fromGitee.giteeReleasesUrl,
    resolvedFromTag: fromGitee.resolvedFromTag,
    resolvedAt: new Date().toISOString(),
    assets: sortAssets(merged),
    // 与 assets 重名者由 withUpdaterPlatforms 去重
    updaterEntries: mergedUpdaterEntries,
  })
}

/** 序列化快照为 TS 文件内容(prettier 兼容格式:单引号 + 2 空格 + 尾逗号) */
function serializeSnapshot(data) {
  const assetLines = data.assets
    .map((a) => {
      // 2026-09-18:signature 恒定输出(缺失为空串)—— 字段有无不再随数据变化,
      // 下游 TS 类型因此稳定,不会出现「快照一刷新就 typecheck 报 TS2339」的反复回归。
      return `    { href: '${a.href}', sizeBytes: ${a.sizeBytes}, format: '${a.format}', arch: '${a.arch}', signature: '${a.signature || ''}' },`
    })
    .join('\n')
  // 2026-09-24:updater 四平台映射(站点 feed 直接输出,不再由 route 自己按
  // /Windows/i 挑单条)。键由 buildUpdaterPlatforms 保证稳定序与非空签名。
  const platformLines = Object.entries(data.updaterPlatforms || {})
    .map(([k, v]) => `    '${k}': { url: '${v.url}', signature: '${v.signature}' },`)
    .join('\n')
  return `// AUTO-GENERATED by scripts/resolve-desktop-download.mjs — 请勿手动编辑
// 数据源:GitHub Releases 最新 ${RELEASE_PREFIX}* release 资产(发版后由 CI 自动刷新)
export interface DesktopFeedAsset {
  href: string
  sizeBytes: number
  format: string
  arch: string
  /** Tauri 更新器签名(release 未附 .sig 资产时为空串 → 更新器判定无效) */
  signature: string
}

/** Tauri updater 平台条目:url 必须是 GitHub/Gitee 资产直链,signature 非空 */
export interface DesktopFeedUpdaterEntry {
  url: string
  signature: string
  /** v2 客户端解析 platforms 时 size/sha256 必填；legacy 更新器忽略这两个字段。 */
  size?: number
  sha256?: string
}

export interface DesktopFeed {
  version: string
  releaseDate: string
  githubReleasesUrl: string
  resolvedFromTag: string
  resolvedAt: string
  assets: DesktopFeedAsset[]
  /**
   * Tauri updater feed 的 platforms 映射(键:windows-x86_64 / linux-x86_64 /
   * darwin-x86_64 / darwin-aarch64;缺签名/host 不可达的平台不出现)。
   * 历史快照无此字段(route 有 windows 兜底派生)。
   */
  updaterPlatforms?: Record<string, DesktopFeedUpdaterEntry>
}

export const DESKTOP_FEED: DesktopFeed = {
  version: '${data.version}',
  releaseDate: '${data.releaseDate}',
  githubReleasesUrl: '${data.githubReleasesUrl}',
  resolvedFromTag: '${data.resolvedFromTag}',
  resolvedAt: '${data.resolvedAt}',
  assets: [
${assetLines}
  ],${
    platformLines
      ? `
  updaterPlatforms: {
${platformLines}
  },`
      : ''
  }
}
`
}

/** 深度比较两份 updaterPlatforms(键集 + 每键 url/signature) */
function updaterPlatformsEqual(a, b) {
  const pa = (a && a.updaterPlatforms) || {}
  const pb = (b && b.updaterPlatforms) || {}
  const ka = Object.keys(pa).sort()
  const kb = Object.keys(pb).sort()
  if (ka.join('|') !== kb.join('|')) return false
  return ka.every(
    (k) => pa[k].url === pb[k].url && (pa[k].signature || '') === (pb[k].signature || ''),
  )
}

/** 深度比较两份快照(忽略 resolvedAt) */
function snapshotEqual(a, b) {
  if (!a || !b) return false
  if (a.version !== b.version || a.releaseDate !== b.releaseDate) return false
  if (a.githubReleasesUrl !== b.githubReleasesUrl) return false
  if ((a.assets || []).length !== (b.assets || []).length) return false
  if (!updaterPlatformsEqual(a, b)) return false
  return (a.assets || []).every((item, i) => {
    const other = (b.assets || [])[i]
    return (
      item.href === other.href &&
      item.sizeBytes === other.sizeBytes &&
      item.format === other.format &&
      item.arch === other.arch &&
      (item.signature || '') === (other.signature || '')
    )
  })
}

function printSnapshot(label, data) {
  console.log(`${C.dim}── ${label} ──${C.reset}`)
  console.log(`  version:       ${C.bold}${data.version}${C.reset}`)
  console.log(`  releaseDate:   ${data.releaseDate}`)
  console.log(`  release tag:   ${data.resolvedFromTag}`)
  console.log(`  resolvedAt:    ${data.resolvedAt}`)
  for (const a of data.assets) {
    console.log(`  - ${a.format}${a.arch ? ` (${a.arch})` : ''} ${formatBytes(a.sizeBytes)}`)
    console.log(`    ${C.dim}${a.href}${C.reset}`)
  }
  const platformKeys = Object.keys(data.updaterPlatforms || {})
  if (platformKeys.length === 0) {
    console.log(`  updaterPlatforms: ${C.yellow}(空 — 站点 feed 将回落 windows 派生)${C.reset}`)
  } else {
    console.log(`  updaterPlatforms: ${platformKeys.join(', ')}`)
  }
}

// ─── CLI ─────────────────────────────────────────────────────
const HELP_TEXT = `
resolve-desktop-download.mjs — 动态解析桌面端下载产物(零手动维护)

用法:
  node scripts/resolve-desktop-download.mjs             解析线上 → 有差异则写快照
  node scripts/resolve-desktop-download.mjs --check     仅对比线上 vs 本地快照(有差异退出码 1)
  node scripts/resolve-desktop-download.mjs --dry-run   预览:打印将写入的内容,不落盘
  node scripts/resolve-desktop-download.mjs --offline   不联网,仅打印本地快照内容
  node scripts/resolve-desktop-download.mjs --help      帮助

环境变量:
  GITHUB_REPOSITORY  owner/repo(默认 ${DEFAULT_REPO})
  GITHUB_TOKEN       GitHub API token(可选)
  ${ALLOW_NARROWER_ENV}  人工放行「updaterPlatforms 变窄」的拒写
  ${IHUI_FEED_SNAPSHOT_ENV}    覆盖本地快照落点(测试/取证通道,读写同一路径)
`

/**
 * CLI 主体。**返回退出码**而不是就地 process.exit —— 否则"少一键 ⇒ 1 且没改写快照"
 * 这半边证据只能在子进程外面看,拿不到"文件字节未变"与"退出码"的同一次观测。
 * @param {string[]} argv
 * @param {Record<string, string | undefined>} [env]
 * @param {{ resolveOnlineImpl?: () => Promise<object> }} [deps] resolveOnlineImpl 是线上数据的注入口(测试喂构造结果,不碰网络)
 * @returns {Promise<number>} 退出码
 */
async function runCli(argv, env = process.env, deps = {}) {
  const resolveOnlineImpl = deps.resolveOnlineImpl || resolveOnline
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(HELP_TEXT)
    return 0
  }
  const checkMode = argv.includes('--check')
  const dryRun = argv.includes('--dry-run')
  const offline = argv.includes('--offline')
  const snapshotPath = snapshotPathFor(env)

  // ── offline:只读本地快照 ──
  if (offline) {
    const local = await readLocalSnapshot(snapshotPath)
    if (!local) {
      log('err', `本地快照不存在: ${snapshotPath} — 请先联网运行一次`)
      return 1
    }
    printSnapshot('本地快照', local)
    return 0
  }

  // ── 在线解析 ──
  let online
  try {
    online = await resolveOnlineImpl()
  } catch (err) {
    log('err', `解析线上数据失败: ${err instanceof Error ? err.message : String(err)}`)
    return 1
  }

  // 版本一致性校验(源码 tauri.conf.json vs 最新 release,仅告警不阻塞)
  const tauriVersion = readTauriVersion()
  if (tauriVersion && tauriVersion !== online.version) {
    log(
      'warn',
      `tauri.conf.json version=${tauriVersion} 与最新 release ${online.version} 不一致 — 下载页将展示 release 版本,请确认源码版本已 bump`,
    )
  }

  const baselineExists = existsSync(snapshotPath)
  const local = baselineExists ? await readLocalSnapshot(snapshotPath) : null
  const changed = !snapshotEqual(local, online)

  // 平台集合变窄 ⇒ 拒写。判"变窄"而不是"看条数",因为 updater 键是**空签名不出键**导出的,
  // 任何一次取不到签名都会让键静默消失,而脚本照样报"有差异,将写入"。
  // 实测到过一次:同一份数据先后两跑,一跑输出 `updaterPlatforms: windows-x86_64, linux…,
  // darwin…`,另一跑只剩 `windows-x86_64`(降级那份当时已写进工作树快照)。**具体成因未复现**
  // —— 我一度归因于"没带 GITHUB_TOKEN",随后不带 token 重跑得到的是完整 4 键,该归因已否证。
  // 正因为成因不明,这一格不能靠"下次记得看输出"兜:收窄一律拒写,确属故意再显式放行。
  // 判据住在 decidePlatformNarrowing(纯函数),实证入口 scripts/tests/resolve-desktop-download.test.mjs。
  const narrowing = decidePlatformNarrowing({
    baselineExists,
    baseline: local,
    online,
    allowNarrower: Boolean(env[ALLOW_NARROWER_ENV]),
  })
  if (narrowing.verdict === 'blocked') {
    printSnapshot('线上数据', online)
    if (narrowing.reason === 'baseline-unreadable') {
      log('err', `本地快照在位却解不出 DESKTOP_FEED(${snapshotPath})⇒ 无从判断会不会写窄,拒写`)
      log('err', `确要按线上数据重建快照:带 ${ALLOW_NARROWER_ENV}=1 重跑(它会连带放行真变窄那一格)`)
    } else {
      log(
        'err',
        `updaterPlatforms 比现有快照少 ${narrowing.lost.join(', ')}(现 ${narrowing.before.length} → 新 ${narrowing.after.length})`,
      )
      log(
        'err',
        `最常见原因是签名资产取不到(未带 GITHUB_TOKEN / 被限流),而不是这一版真没有这些平台;确属故意收窄请带 ${ALLOW_NARROWER_ENV}=1 重跑`,
      )
    }
    return 1
  }
  if (narrowing.verdict === 'blind') {
    // 无基线不是"通过":它必须是喊出来的一句"这一格没判",否则首次生成之后没人知道护栏没生效
    log('warn', `本地快照不存在(${snapshotPath})⇒ 收窄护栏无基线可比,本次不判(首次生成属正常)`)
  }

  if (checkMode) {
    printSnapshot('线上数据', online)
    if (local) printSnapshot('本地快照', local)
    if (changed) {
      log('err', `快照与线上不一致(check 模式)→ 期望退出码 1`)
      return 1
    }
    log('ok', '快照与线上一致,无需刷新')
    return 0
  }

  if (dryRun) {
    printSnapshot('线上数据(将写入快照)', online)
    log('info', changed ? '快照有差异,将写入(当前为 --dry-run,未落盘)' : '快照无差异,无需写入')
    return 0
  }

  if (!changed) {
    printSnapshot('线上数据', online)
    log('ok', `快照已是最新(${snapshotPath} 无需更新)`)
    return 0
  }

  await writeFile(snapshotPath, serializeSnapshot(online), 'utf-8')
  // 生成器必须自带注入:本产物由 release-desktop.yml 的 sync-downloads job 与 sync-downloads.yml
  // 每日 cron 自动提交回 main,那条链不过本地 husky,而 CI 侧 `watermark.mjs verify` 是严格判定。
  // 2026-09-27 实测:缺这一句时,自动提交把当天补上的水印横幅又盖回无载荷态,CI 恒红一格。
  try {
    execFileSync(process.execPath, [join(__dirname, 'watermark.mjs'), 'inject', snapshotPath], {
      stdio: 'inherit',
      windowsHide: true,
    })
  } catch (err) {
    const why = err instanceof Error ? err.message : String(err)
    log('err', `水印注入失败,拒绝把无横幅快照留在待提交面上: ${why}`)
    return 1
  }
  printSnapshot('已写入快照', online)
  log('ok', `快照已更新 → ${snapshotPath}`)
  return 0
}

async function main() {
  const code = await runCli(process.argv.slice(2), process.env)
  if (code !== 0) process.exit(code)
}

// §22d:本文件既是 CLI 又被测试 import —— 无守卫时 import 就会真跑一次解析并写盘。
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  main().catch((err) => {
    log('err', `致命错误: ${err instanceof Error ? err.message : String(err)}`)
    if (err instanceof Error && err.stack) console.error(C.dim + err.stack + C.reset)
    process.exit(1)
  })
}

export const __test__ = {
  decidePlatformNarrowing,
  fetchSignature,
  mapAsset,
  parseSnapshot,
  readLocalSnapshot,
  runCli,
  serializeSnapshot,
  snapshotPathFor,
  ALLOW_NARROWER_ENV,
  IHUI_FEED_SNAPSHOT_ENV,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
