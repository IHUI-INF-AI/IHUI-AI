#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * publish-mobile-apk-from-release.mjs — 安卓官网正式包中继(2026-12-30 立)。
 *
 * 解决的问题(李总实报:RN 端不自动更新到下载栏,还是老版本):
 *   iOS 有「CI 发固定 tag release → git-guardian 调 publish-mobile-ipa.mjs --from-release」
 *   的自动接力,所以 iOS 能自动上腿、自动登记;安卓正式包此前**没有同型接力** ——
 *   官网下载栏读 app_versions latest 行,只能停在上一次手工发布的 1.43.3。
 *
 * 现在与本机守护 git-guardian 的 `sweepAndroidApkRelay` 配合(每轮 1 小时节流):
 *   1. GitHub Actions `mobile-apk-official.yml` 用正式 keystore 出签名 APK,发固定 tag
 *      `android-nightly` 的两枚固定资产:`ihui-ai-latest.apk` + `android-version.json`
 *      (含 version/buildNumber/size/sha256/builtAt —— 与 iOS 的 ios-version.json 同型);
 *   2. 本脚本读取该 release,与站点腿指针 `ihui-ai-latest.apk.redirect.json` 对账:
 *      同版本同构建号 ⇒ noop(exit 0);
 *   3. 否则下载 APK 并按 size/sha256 对账(账实不符立即删除、不发布);
 *   4. 依次发布:① npm 国内镜像腿 `@ihui-ai/mobile-apk@<version>` ② 站点/OSS 快腿
 *      ③ 站点腿版本副本 + 指针 + app_versions latest 登记
 *      (③ 就是 `publish-mobile-apk.mjs`,它自己会校验 npm 腿已就绪并对站点腿回读自证；旧平台 已彻底弃用)。
 *
 * 退出码(与 iOS 中继同语义,守护按此分档):
 *   0 = 已发布 / 同版本 noop
 *   1 = 硬失败(包已落盘但发布/登记/自证失败)
 *   2 = 未判定(还没发布过 release / 取不到 release 或资产 / 账实不符,不猜不写)
 *
 * 用法:
 *   node scripts/publish-mobile-apk-from-release.mjs [--tag android-nightly] [--dry-run] [--force]
 */

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { applyEgressProxyEnv, githubToken } from './publish-mobile-ipa.mjs'
import { resolveKeyDir } from './lib/key-dir.mjs'
import { sweepDesktopUpdateAssets } from './prune-desktop-update-assets.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = join(HERE, '..')
const DEFAULT_TAG = 'android-nightly'
const DEFAULT_REPO = 'IHUI-INF-AI/IHUI-AI'
const APK_ASSET_NAME = 'ihui-ai-latest.apk'
const VERSION_ASSET_NAME = 'android-version.json'
const POINTER_REL = join('deploy', 'server-root', 'downloads', 'mobile', 'ihui-ai-latest.apk.redirect.json')
const DL_DIR_REL = join('.ihui-agent', 'tmp', 'android-apk-relay')

function parseArgs(argv) {
  const out = { tag: DEFAULT_TAG, repo: process.env.GITHUB_REPOSITORY || DEFAULT_REPO, dryRun: false, force: false, help: false }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--tag') out.tag = argv[++i] ?? DEFAULT_TAG
    else if (a === '--dry-run') out.dryRun = true
    else if (a === '--force') out.force = true
    else if (a === '--help' || a === '-h') out.help = true
    else throw new Error(`未知参数: ${a}`)
  }
  return out
}

/** 纯判据:从 release 文档里取 APK 资产 + 版本自证资产(缺任何一枚即未判定,不猜) */
export function pickApkReleaseAssets(doc) {
  if (doc === null || typeof doc !== 'object') return { state: 'undetermined', reason: 'release-doc-unreachable' }
  if (typeof doc.tag_name !== 'string') return { state: 'undetermined', reason: 'release-doc-shape' }
  const assets = Array.isArray(doc.assets) ? doc.assets : []
  const apk = assets.find((a) => a && a.name === APK_ASSET_NAME)
  if (!apk) return { state: 'undetermined', reason: `apk-asset-missing:${APK_ASSET_NAME}` }
  const url = typeof apk.browser_download_url === 'string' ? apk.browser_download_url.trim() : ''
  if (url === '') return { state: 'undetermined', reason: 'apk-asset-has-no-download-url' }
  const size = Number(apk.size)
  if (!Number.isFinite(size) || size <= 0) return { state: 'undetermined', reason: `apk-asset-size-unreadable:${String(apk.size)}` }
  const versionAsset = assets.find((a) => a && a.name === VERSION_ASSET_NAME)
  const versionUrl =
    versionAsset && typeof versionAsset.browser_download_url === 'string'
      ? versionAsset.browser_download_url.trim()
      : ''
  if (versionUrl === '') return { state: 'undetermined', reason: `version-asset-missing:${VERSION_ASSET_NAME}` }
  return { state: 'ok', tag: doc.tag_name, url, size, versionUrl }
}

/** 纯判据:android-version.json → version/buildNumber/size/sha256;取不到或形态不对不猜 */
export function judgeApkVersionDoc(input) {
  let doc = null
  if (input !== null && typeof input === 'object') doc = input
  else {
    try {
      doc = JSON.parse(String(input))
    } catch {
      return { state: 'undetermined', reason: 'version-asset-not-json' }
    }
  }
  if (doc === null || typeof doc !== 'object') return { state: 'undetermined', reason: 'version-asset-shape' }
  const version = String(doc.version ?? '').trim()
  const buildNumber = String(doc.buildNumber ?? doc.versionCode ?? '').trim()
  const size = Number(doc.size)
  const sha256 = String(doc.sha256 ?? '').trim().toLowerCase()
  if (!/^\d+\.\d+\.\d+$/.test(version)) return { state: 'undetermined', reason: `version-asset-no-semver:${version || '(空)'}` }
  if (!/^\d+$/.test(buildNumber)) return { state: 'undetermined', reason: `version-asset-no-build-number:${buildNumber || '(空)'}` }
  if (!Number.isFinite(size) || size <= 0) return { state: 'undetermined', reason: `version-asset-bad-size:${String(doc.size)}` }
  if (!/^[0-9a-f]{64}$/.test(sha256)) return { state: 'undetermined', reason: 'version-asset-bad-sha256' }
  return { state: 'ok', version, buildNumber, size, sha256, builtAt: String(doc.builtAt ?? '') }
}

function ghHeaders(token) {
  const h = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }
  if (token) h.Authorization = `Bearer ${token}`
  return h
}

async function fetchJsonOutcome(url, headers, fetchImpl) {
  try {
    const res = await fetchImpl(url, { headers, signal: AbortSignal.timeout(30000) })
    if (!res.ok) return { ok: false, kind: 'http', status: res.status }
    try {
      return { ok: true, doc: await res.json() }
    } catch {
      return { ok: false, kind: 'parse', status: res.status }
    }
  } catch (e) {
    const addr = String(e.cause?.address || e.cause?.hostname || '').slice(0, 30)
    return { ok: false, kind: 'net', cause: String(e.cause?.code || e.name || '').slice(0, 20), addr }
  }
}

function outcomeReason(o, base) {
  if (o.kind === 'http') return o.status === 404 ? `${base}-not-found` : `${base}-http-${o.status}`
  if (o.kind === 'parse') return `${base}-not-json`
  return `${base}-net:${o.cause || 'ERR'}${o.addr ? '@' + o.addr : ''}`
}

/** 下载 APK 并按 version 自证资产对账(size + sha256 任一不符立即删除,拒绝发布) */
async function downloadApkTo({ url, size, sha256, destDir, token, fetchImpl = fetch }) {
  if (!existsSync(destDir)) mkdirSync(destDir, { recursive: true })
  const dest = join(destDir, APK_ASSET_NAME)
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetchImpl(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(15 * 60 * 1000) })
  if (!res.ok) throw new Error(`下载 APK 失败 HTTP ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length !== size) {
    rmSync(dest, { force: true })
    throw new Error(`下载大小与 android-version.json 不符: 期望 ${size} / 实得 ${buf.length} ⇒ 已拒绝发布`)
  }
  const got = createHash('sha256').update(buf).digest('hex')
  if (got !== sha256) {
    rmSync(dest, { force: true })
    throw new Error(`下载 sha256 与 android-version.json 不符: 期望 ${sha256.slice(0, 16)}… / 实得 ${got.slice(0, 16)}… ⇒ 已拒绝发布`)
  }
  writeFileSync(dest, buf)
  return { file: dest, size: statSync(dest).size }
}

/** 站点腿指针里当前已发布版本 */
function readPublishedPointer(repoRoot = REPO) {
  const file = join(repoRoot, POINTER_REL)
  try {
    const doc = JSON.parse(readFileSync(file, 'utf8'))
    return { version: String(doc.version ?? ''), versionCode: String(doc.versionCode ?? '') }
  } catch {
    return null
  }
}

function loadEnvFileValue(file, key) {
  try {
    const m = readFileSync(file, 'utf8').match(new RegExp(`^${key}=(.+)$`, 'm'))
    return m ? m[1].trim() : ''
  } catch {
    return ''
  }
}

/** 子发布脚本需要的凭据:复用本机单源密钥目录(值只注入子进程 env,不进日志) */
function buildChildEnv(baseEnv = process.env) {
  const env = { ...baseEnv }
  if (!env.DATABASE_URL) {
    const db = loadEnvFileValue(join(REPO, 'apps', 'api', '.env'), 'DATABASE_URL')
    if (db) env.DATABASE_URL = db
  }
  return env
}

function tailOf(text, max = 240) {
  const lines = String(text || '').trim().split(/\r?\n/).filter(Boolean)
  return lines.slice(-2).join(' | ').slice(0, max)
}

function runNodeScript(scriptRel, args, env, out, err, timeoutMs = 30 * 60 * 1000) {
  const script = join(REPO, scriptRel)
  try {
    const stdout = execFileSync(process.execPath, [script, ...args], {
      cwd: REPO,
      env,
      encoding: 'utf8',
      windowsHide: true,
      timeout: timeoutMs,
      maxBuffer: 1 << 26,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    out(`[apk-relay] ✓ ${scriptRel}: ${tailOf(stdout)}`)
    return true
  } catch (e) {
    const detail = tailOf(`${e.stderr || ''} ${e.stdout || ''}`, 400)
    err(`[apk-relay] ✗ ${scriptRel} 失败(exit=${e.status ?? 'null'}): ${detail || e.message}`)
    return false
  }
}

function runPythonScript(scriptRel, args, env, out, err, timeoutMs = 30 * 60 * 1000) {
  const script = join(REPO, scriptRel)
  const bins = process.platform === 'win32' ? ['python.exe', 'python', 'py'] : ['python3', 'python']
  let lastErr = ''
  for (const bin of bins) {
    try {
      const stdout = execFileSync(bin, [script, ...args], {
        cwd: REPO,
        env,
        encoding: 'utf8',
        windowsHide: true,
        timeout: timeoutMs,
        maxBuffer: 1 << 26,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      out(`[apk-relay] ✓ ${scriptRel}: ${tailOf(stdout)}`)
      return true
    } catch (e) {
      if (e.code === 'ENOENT') {
        lastErr = `${bin} 不存在`
        continue
      }
      const detail = tailOf(`${e.stderr || ''} ${e.stdout || ''}`, 400)
      err(`[apk-relay] ✗ ${scriptRel} 失败(exit=${e.status ?? 'null'}): ${detail || e.message}`)
      return false
    }
  }
  err(`[apk-relay] ✗ ${scriptRel} 无法执行(找不到 python: ${lastErr})`)
  return false
}

/**
 * 顺手回收历史安装包(APK + IPA 各只留 302 指向的当前版)—— 每轮中继开跑先做一次,含「已是最新 noop」
 * 与「取不到 release 未判定」的早退分支:回收不靠"发新版"才触发,没新版本的日子旧包也不会一直占地方。
 * 唯一实现在 prune-mobile-apk.mjs 的 pruneMobileDownloads(本层只调它,不另写第二份删除逻辑)。
 */
export async function sweepMobileDownloads({ repoRoot = REPO, dryRun = false, out = () => {}, prune = null } = {}) {
  const dir = join(repoRoot, 'deploy', 'server-root', 'downloads', 'mobile')
  try {
    const fn = prune ?? (await import('./prune-mobile-apk.mjs')).pruneMobileDownloads
    const pr = await fn({ dir, dryRun })
    if (pr && pr.ok) {
      if (pr.removed?.length)
        out(`[apk-relay] ✓ 顺手回收历史安装包:删 ${pr.removed.length} 个 / 回收 ${pr.freedMB} MB,现留 ${pr.keep?.join(', ') || '(无)'}`)
      return pr
    }
    out(`[apk-relay] 历史安装包回收未判定(一个文件都没删,不阻断中继): ${pr?.undetermined ?? '未知原因'}`)
    return pr
  } catch (e) {
    out(`[apk-relay] 历史安装包回收异常(不阻断中继): ${String(e?.message ?? e).slice(0, 160)}`)
    return { ok: false, undetermined: String(e?.message ?? e) }
  }
}

export async function main(argv = process.argv.slice(2), deps = {}) {
  const args = parseArgs(argv)
  const out = deps.out ?? ((m) => console.log(m))
  const err = deps.err ?? ((m) => console.error(m))
  const env = deps.env ?? process.env
  const fetchImpl = deps.fetchImpl ?? fetch
  if (args.help) {
    out('用法: node scripts/publish-mobile-apk-from-release.mjs [--tag android-nightly] [--dry-run] [--force]')
    return 0
  }

  // 每轮先回收历史安装包(不依赖是否真有新版/是否取得 release):守门每小时调本脚本,旧包最迟一小时被清
  await (deps.sweepMobileDownloads ?? sweepMobileDownloads)({
    repoRoot: deps.repoRoot ?? REPO,
    dryRun: args.dryRun,
    out,
    prune: deps.pruneMobileDownloads ?? null,
  })

  // 同一节拍顺手回收生产机 apps/web/updates 的历史桌面更新包(只留线上 feed 指向的当前版)
  await (deps.sweepDesktopUpdateAssets ?? sweepDesktopUpdateAssets)({
    repoRoot: deps.repoRoot ?? REPO,
    dryRun: args.dryRun,
    out,
    fetchImpl,
  })

  const egress = deps.egressSource !== undefined
    ? deps.egressSource
    : await applyEgressProxyEnv(env, deps.egressPorts, deps.egressProbe)
  if (egress.source === 'live-probe') out(`[apk-relay] 出口腿:借道本地代理 ${egress.proxyUrl}(CONNECT 现测通过)`)
  else if (egress.source === 'none') out('[apk-relay] 出口腿:本地代理无一可达 ⇒ 不注入,按直连判定')

  const token = (deps.githubToken ?? githubToken)(env)
  const docRes = await (deps.fetchJsonOutcome ?? fetchJsonOutcome)(
    `https://api.github.com/repos/${args.repo}/releases/tags/${args.tag}`,
    ghHeaders(token),
    fetchImpl,
  )
  if (!docRes.ok) {
    const reason = outcomeReason(docRes, 'android-release')
    err(`[apk-relay] ✗ 未判定:${reason} —— 不发布(宁缺勿假,§0.3)`)
    return 2
  }
  const picked = (deps.pickApkReleaseAssets ?? pickApkReleaseAssets)(docRes.doc)
  if (picked.state !== 'ok') {
    err(`[apk-relay] ✗ 未判定:${picked.reason} —— 不发布(宁缺勿假,§0.3)`)
    return 2
  }
  const vRes = await (deps.fetchJsonOutcome ?? fetchJsonOutcome)(
    picked.versionUrl,
    token ? { Authorization: `Bearer ${token}` } : {},
    fetchImpl,
  )
  if (!vRes.ok) {
    const reason = outcomeReason(vRes, 'version-asset')
    err(`[apk-relay] ✗ 未判定:${reason} —— 不发布`)
    return 2
  }
  const versionDoc = (deps.judgeApkVersionDoc ?? judgeApkVersionDoc)(vRes.doc)
  if (versionDoc.state !== 'ok') {
    err(`[apk-relay] ✗ 未判定:${versionDoc.reason} —— 不发布`)
    return 2
  }
  if (versionDoc.size !== picked.size) {
    err(`[apk-relay] ✗ 未判定:version-asset-size-mismatch(${versionDoc.size}!=apk-asset-${picked.size}) —— 不发布`)
    return 2
  }

  const pointer = (deps.readPublishedPointer ?? readPublishedPointer)(deps.repoRoot ?? REPO)
  if (!args.force && pointer && pointer.version === versionDoc.version && pointer.versionCode === versionDoc.buildNumber) {
    out(`[apk-relay] 已是最新:${versionDoc.version}(${versionDoc.buildNumber}),无需发布`)
    return 0
  }
  // 2027-01-02:release 资产版本低于站点腿已发布版本时不得降级发布(实测 android-nightly 仍挂 1.51.2/105102000,
  // 站点腿已是 1.51.5/105105000 ⇒ 旧逻辑仍每轮拿旧包走发布链,被站点腿/登记拒绝 exit 1 ⇒ git-guardian 每小时误报
  // 「已下载但发布没收口」)。版本号是单调构建号:候选 buildNumber <= 已发布 versionCode 且非 --force ⇒ 直接 noop。
  const pointerCode = Number(pointer?.versionCode)
  const candidateCode = Number(versionDoc.buildNumber)
  if (!args.force && pointer && Number.isFinite(pointerCode) && Number.isFinite(candidateCode) && candidateCode <= pointerCode) {
    out(`[apk-relay] 不降级:release 资产 ${versionDoc.version}(${versionDoc.buildNumber}) 不高于站点腿已发布 ${pointer.version}(${pointer.versionCode}) ⇒ 跳过(确需回退用 --force)`)
    return 0
  }
  out(`[apk-relay] 发现待发布版本 ${versionDoc.version}(${versionDoc.buildNumber}) ${versionDoc.size}B(站点腿当前=${pointer ? `${pointer.version}(${pointer.versionCode})` : '无指针'})`)
  if (args.dryRun) {
    out('[apk-relay] --dry-run:只打印计划,未下载未发布')
    return 0
  }

  const dlDir = deps.dlDir ?? join(deps.repoRoot ?? REPO, DL_DIR_REL)
  let got
  try {
    got = await (deps.downloadApkTo ?? downloadApkTo)({
      url: picked.url,
      size: picked.size,
      sha256: versionDoc.sha256,
      destDir: dlDir,
      token,
      fetchImpl,
    })
  } catch (e) {
    err(`[apk-relay] ✗ 未判定:release 资产取不到或账实不符 —— ${String(e?.message ?? e).slice(0, 260)}`)
    return 2
  }
  out(`[apk-relay] 取到 ${got.file}(${got.size} B,size+sha256 与 android-version.json 一致)`)

  if (deps.runPipeline === false) return 0
  const childEnv = deps.childEnv ?? buildChildEnv(env)
  const runNode = deps.runNodeScript ?? runNodeScript
  const runPy = deps.runPythonScript ?? runPythonScript
  const common = ['--apk', got.file, '--version', versionDoc.version]

  // ① npm 国内镜像腿(客户端 1.42.x 起第一优先下载腿;缺它 publish-mobile-apk.mjs 会拒绝翻指针)
  if (!runNode('scripts/publish-mobile-apk-npm.mjs', [...common, '--version-code', versionDoc.buildNumber], childEnv, out, err)) return 1
  // ② 站点腿版本副本 + 指针 + update-files.json + app_versions latest 登记 + 公网自证
  if (!runNode('scripts/publish-mobile-apk.mjs', [...common, '--version-code', versionDoc.buildNumber], childEnv, out, err)) return 1
  out(`[apk-relay] ✓ 发布链完成:${versionDoc.version}(${versionDoc.buildNumber}) 已上 npm/站点腿并登记 app_versions`)
  return 0
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main()
    .then((rc) => {
      process.exitCode = rc
    })
    .catch((e) => {
      console.error(`❌ ${e?.message ?? e}`)
      process.exitCode = 1
    })
}

export const __test__ = {
  pickApkReleaseAssets,
  judgeApkVersionDoc,
  readPublishedPointer,
  sweepMobileDownloads,
  buildChildEnv,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
