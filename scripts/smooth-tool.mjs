// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Smooth 桌面任务栏 —— IHUI-AI 内置桌面工具的「一键配置器」（唯一真相源）。
 *
 * 上游：https://github.com/fursonek/smooth（GPL-3.0-only，源码原件在 tools/smooth/，
 * 逐文件校验与 v0.7.2 官方目录树一致；版本 / 发布件大小 / SHA-256 全在 tools/smooth/manifest.json）。
 *
 * 用法：
 *   node scripts/smooth-tool.mjs status              查状态（支持 / 已装版本 / 是否在运行 / 开机自启 / 上游最新版）
 *   node scripts/smooth-tool.mjs enable              一键配置并启用（默认先查上游最新 release，有新版装新版；离线回落仓库内置版本）
 *   node scripts/smooth-tool.mjs enable --source     强制先从 tools/smooth 源码 cargo build --release 再装
 *   node scripts/smooth-tool.mjs enable --binary <f> 用指定 exe 安装（自备构建）
 *   node scripts/smooth-tool.mjs update              已安装时检查并升级到上游最新版（同样带 --source/--binary）
 *   node scripts/smooth-tool.mjs disable             退出 Smooth（守护进程自动把 Windows 原生任务栏放回来）
 *   node scripts/smooth-tool.mjs restore             异常兜底：强制还原 Windows 原生任务栏
 *   node scripts/smooth-tool.mjs build               从 tools/smooth 源码构建（需 Rust 工具链）
 *
 * 任意命令加 `--json` 输出**单行 JSON**（AI / 自动化的调用契约，退出码 0=成功 1=失败）。
 * 二进制来源优先级：--binary → （--source 时）本地源码构建 → 上游最新 release（GitHub API 查到的
 * 新版本；带资产 digest 的 SHA-256 校验）→ 仓库内置 manifest 版本（本地构建产物 → .cache/smooth
 * 缓存 → 官方发布件下载，先镜像后官方）→ 逐字节 SHA-256 + 大小校验才落盘。
 *
 * 为什么不用 `smooth --uninstall` 做程序化卸载：上游卸载会弹 MessageBox 要人点确认，不适合一键/无人值守，
 * 所以本脚本只封装无交互的生命周期（status / enable / disable / restore / build）；卸载走 Windows「已安装的应用」。
 */
import { execFileSync, spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'

// MSVC 工具链注入判据单源（scripts/lib/msvc-env.mjs，与桌面端构建入口共用，不另写一份）。
import { needsMsvcInjection, planBuildEnv } from './lib/msvc-env.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const SMOOTH_SOURCE_DIR = path.join(ROOT, 'tools', 'smooth')
const MANIFEST_PATH = path.join(SMOOTH_SOURCE_DIR, 'manifest.json')

const UNINSTALL_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Smooth'
const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'
const DEFAULT_MIRRORS = 'https://ghfast.top/,https://gh-proxy.com/,https://ghproxy.net/'

export function loadManifest(file = MANIFEST_PATH) {
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

/** 从 manifest.upstream（https://github.com/<owner>/<repo>）解析 owner/repo。 */
export function releaseRepo(manifest = loadManifest()) {
  const m = /^https?:\/\/github\.com\/([^/]+)\/([^/#]+)/i.exec(String(manifest.upstream || ''))
  if (!m) throw new Error(`manifest.upstream 不是 GitHub 仓库地址: ${manifest.upstream}`)
  return `${m[1]}/${m[2]}`
}

/** 版本号比较（按点分段数值比较；返回 -1 / 0 / 1）。 */
export function compareVersions(a, b) {
  const pa = String(a || '')
    .replace(/^v/i, '')
    .split('.')
    .map((x) => parseInt(x, 10) || 0)
  const pb = String(b || '')
    .replace(/^v/i, '')
    .split('.')
    .map((x) => parseInt(x, 10) || 0)
  const n = Math.max(pa.length, pb.length)
  for (let i = 0; i < n; i += 1) {
    const x = pa[i] || 0
    const y = pb[i] || 0
    if (x !== y) return x > y ? 1 : -1
  }
  return 0
}

/** 把 GitHub `releases/latest` JSON 解析成 {version, tag, assets:{x64?, arm64?}}；没有可用资产/脏数据返回 null。 */
export function parseLatestRelease(payload) {
  const tag = payload && typeof payload.tag_name === 'string' ? payload.tag_name.trim() : ''
  const version = tag.replace(/^v/i, '')
  if (!version) return null
  const assets = {}
  const list = Array.isArray(payload.assets) ? payload.assets : []
  for (const [arch, name] of [
    ['x64', 'smooth.exe'],
    ['arm64', 'smooth-arm64.exe'],
  ]) {
    const a = list.find((x) => x && x.name === name)
    if (!a || typeof a.browser_download_url !== 'string') continue
    const sha256 =
      typeof a.digest === 'string' ? a.digest.replace(/^sha256:/i, '').toLowerCase() : ''
    if (!/^[0-9a-f]{64}$/.test(sha256) || !(a.size > 0)) continue
    assets[arch] = { file: name, size: a.size, sha256, url: a.browser_download_url }
  }
  if (!assets.x64 && !assets.arm64) return null
  return { version, tag: tag.startsWith('v') ? tag : `v${tag}`, assets }
}

/** 读 GitHub 最新 release（超时/离线/限流一律返回 null —— 调用方回落仓库内置版本）。 */
export async function fetchLatestRelease(
  manifest = loadManifest(),
  { timeoutMs = 6000, fetchImpl = fetch } = {},
) {
  try {
    const res = await fetchImpl(
      `https://api.github.com/repos/${releaseRepo(manifest)}/releases/latest`,
      {
        headers: { 'User-Agent': 'ihui-smooth-tool', Accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(timeoutMs),
      },
    )
    if (!res || !res.ok) return null
    return parseLatestRelease(await res.json())
  } catch {
    return null
  }
}

export function detectArch(arch = process.arch) {
  if (arch === 'x64') return 'x64'
  if (arch === 'arm64') return 'arm64'
  return ''
}

export function parseWindowsBuild(release = os.release()) {
  const m = /^\d+\.\d+\.(\d+)/.exec(String(release))
  return m ? Number(m[1]) : 0
}

export function platformSupport({
  platform = process.platform,
  release = os.release(),
  arch = process.arch,
  manifest = loadManifest(),
} = {}) {
  if (platform !== 'win32')
    return { supported: false, arch: '', build: 0, reason: 'Smooth 只支持 Windows 11' }
  const a = detectArch(arch)
  if (!a) return { supported: false, arch: '', build: 0, reason: `不支持的 CPU 架构: ${arch}` }
  const build = parseWindowsBuild(release)
  const min = Number(manifest.minWindowsBuild || 22000)
  if (build < min) {
    return {
      supported: false,
      arch: a,
      build,
      reason: `需要 Windows 11（内部版本 >= ${min}），当前 ${build || '未知'}`,
    }
  }
  return { supported: true, arch: a, build, reason: '' }
}

export function resolvePaths(env = process.env) {
  const local = env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
  const roaming = env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
  return {
    installedDir: path.join(local, 'Programs', 'Smooth'),
    installedExe: path.join(local, 'Programs', 'Smooth', 'smooth.exe'),
    dataDir: path.join(local, 'Smooth'),
    shortcut: path.join(roaming, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Smooth.lnk'),
    cacheDir: path.join(ROOT, '.cache', 'smooth'),
  }
}

/** 解析 `reg query` 输出里指定值的文本（找不到返回空串）。 */
export function parseRegQueryValue(output, name) {
  for (const line of String(output || '').split(/\r?\n/)) {
    const m = new RegExp(`^\\s+${name}\\s+REG_\\w+\\s*(.*)$`, 'i').exec(line)
    if (m) return m[1].trim()
  }
  return ''
}

function regQueryValue(key, name) {
  const r = spawnSync('reg.exe', ['query', key, '/v', name], {
    encoding: 'utf8',
    windowsHide: true,
  })
  if (r.status !== 0) return ''
  return parseRegQueryValue(r.stdout, name)
}

/** 解析 `tasklist /FO CSV /NH` 的行；locale 无关（只认带引号的 "映像名","PID" 行）。 */
export function parseTasklistCsv(stdout) {
  const rows = []
  for (const line of String(stdout || '').split(/\r?\n/)) {
    const m = /^"([^"]+)","(\d+)"/.exec(line.trim())
    if (m) rows.push({ image: m[1], pid: Number(m[2]) })
  }
  return rows
}

export function listSmoothProcesses() {
  if (process.platform !== 'win32') return []
  const r = spawnSync('tasklist.exe', ['/FI', 'IMAGENAME eq smooth.exe', '/FO', 'CSV', '/NH'], {
    encoding: 'utf8',
    windowsHide: true,
  })
  return parseTasklistCsv(r.stdout).filter((p) => p.image.toLowerCase() === 'smooth.exe')
}

export function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

export function fileMatches(file, asset) {
  try {
    if (fs.statSync(file).size !== asset.size) return false
    return sha256File(file) === asset.sha256
  } catch {
    return false
  }
}

/** 下载地址链：先镜像、后官方；可用 SMOOTH_DOWNLOAD_MIRRORS 覆盖镜像（空串=只用官方）。 */
export function downloadUrls(asset, env = process.env) {
  const url = asset.url
  const raw =
    env.SMOOTH_DOWNLOAD_MIRRORS === undefined ? DEFAULT_MIRRORS : env.SMOOTH_DOWNLOAD_MIRRORS
  const mirrors = String(raw)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const out = mirrors.map((m) => `${m.endsWith('/') ? m : `${m}/`}${url}`)
  out.push(url)
  return out
}

export function getStatus(manifest = loadManifest(), env = process.env) {
  const sup = platformSupport({ manifest })
  const p = resolvePaths(env)
  const installed = fs.existsSync(p.installedExe)
  const installedVersion = installed ? regQueryValue(UNINSTALL_KEY, 'DisplayVersion') : ''
  const procs = sup.supported ? listSmoothProcesses() : []
  const running = procs.length > 0
  const autostart = Boolean(regQueryValue(RUN_KEY, 'Smooth'))
  return {
    supported: sup.supported,
    reason: sup.reason,
    arch: sup.arch,
    build: sup.build,
    expectedVersion: manifest.version,
    installed,
    installedVersion,
    running,
    processCount: procs.length,
    autostart,
    enabled: installed && running,
    paths: { installedExe: p.installedExe, dataDir: p.dataDir, shortcut: p.shortcut },
  }
}

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

function waitFor(predicate, timeoutMs, intervalMs = 400) {
  const deadline = Date.now() + timeoutMs
  do {
    if (predicate()) return true
    sleepSync(intervalMs)
  } while (Date.now() < deadline)
  return predicate()
}

export function localBuildPath() {
  return path.join(
    SMOOTH_SOURCE_DIR,
    'target',
    'release',
    process.platform === 'win32' ? 'smooth.exe' : 'smooth',
  )
}

/** 状态 + 上游最新版（离线/超时则 latestVersion 为空、updateAvailable=false）。 */
export async function getStatusWithLatest(manifest = loadManifest(), env = process.env) {
  const st = getStatus(manifest, env)
  const rel = await fetchLatestRelease(manifest)
  st.latestVersion = rel ? rel.version : ''
  const cur = st.installed && st.installedVersion ? st.installedVersion : manifest.version
  st.updateAvailable = Boolean(rel && compareVersions(rel.version, cur) > 0)
  return st
}

/** 下载官方发布件（镜像优先）到 .cache/smooth 并做 SHA-256 + 大小校验。target={version,asset} 可选（用于装上游最新版）。 */
export function ensureAsset(manifest, arch, env = process.env, log = () => {}, target = null) {
  const version = target?.version || manifest.version
  const asset = target?.asset || manifest.releaseAssets[arch]
  if (!asset) throw new Error(`manifest.json 缺少 ${arch} 架构的发布件`)
  const p = resolvePaths(env)
  fs.mkdirSync(p.cacheDir, { recursive: true })
  const cached = path.join(p.cacheDir, `${manifest.name}-${version}-${arch}.exe`)
  if (fileMatches(cached, asset)) return { binary: cached, source: 'cache', verified: true }
  const tmp = `${cached}.part`
  const failures = []
  for (const url of downloadUrls(asset, env)) {
    fs.rmSync(tmp, { force: true })
    log(`下载 ${url}`)
    const r = spawnSync(
      'curl.exe',
      ['-fLsS', '--connect-timeout', '15', '--max-time', '150', '-o', tmp, url],
      {
        encoding: 'utf8',
        windowsHide: true,
      },
    )
    if (r.status === 0 && fileMatches(tmp, asset)) {
      fs.renameSync(tmp, cached)
      return { binary: cached, source: 'download', verified: true, url }
    }
    failures.push(`${url} → ${r.status === 0 ? '校验不通过' : `exit ${r.status}`}`)
    fs.rmSync(tmp, { force: true })
  }
  throw new Error(`Smooth ${version} 发布件下载失败或校验不通过：${failures.join('；')}`)
}

/** 取 vcvars64.bat 注入后的环境块（Windows 没有现成 MSVC 环境时 cargo 找不到 link.exe）。 */
function windowsMsvcEnv(env = process.env) {
  if (!needsMsvcInjection()) return { ok: true, env }
  const runCapture = (vcvars) =>
    execFileSync(
      `${env.SystemRoot ?? 'C:\\Windows'}\\System32\\cmd.exe`,
      ['/d', '/s', '/c', 'chcp 65001 >nul && call vcvars64.bat && set'],
      {
        cwd: path.dirname(vcvars),
        encoding: 'utf8',
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        maxBuffer: 8 << 20,
      },
    )
  return planBuildEnv({ env, existsSync: fs.existsSync, runCapture })
}

/** 从 tools/smooth 源码构建（Rust >= 1.90 + VS C++ 构建工具）。 */
export function buildFromSource(log = () => {}) {
  const exe = localBuildPath()
  let env = process.env
  if (needsMsvcInjection()) {
    const plan = windowsMsvcEnv(process.env)
    if (!plan.ok) {
      throw new Error(
        `未找到 Visual Studio C++ 构建工具（MSVC 链接器）：${plan.reason}；请安装 VS Build Tools 的「使用 C++ 的桌面开发」后重试`,
      )
    }
    env = plan.env
    log(`已注入 MSVC 工具链：${plan.linkFrom}`)
  }
  // 固定产物落点：本机若设有全局 CARGO_TARGET_DIR（桌面端共用 C:\IHUI-Build\target 之类），
  // 产物就不在 tools/smooth/target 下、后续 localBuildPath() 也找不到 —— 构建前显式清掉。
  env = { ...env }
  delete env.CARGO_TARGET_DIR
  delete env.CARGO_BUILD_TARGET_DIR
  const r = spawnSync('cargo', ['build', '--release'], {
    cwd: SMOOTH_SOURCE_DIR,
    stdio: 'inherit',
    windowsHide: true,
    env,
  })
  if (r.error) throw r.error
  if (r.status !== 0) throw new Error(`cargo build --release 失败（exit ${r.status}）`)
  if (!fs.existsSync(exe)) throw new Error(`构建结束但找不到产物: ${exe}`)
  log(`构建完成: ${exe}`)
  return exe
}

/**
 * 纯函数：根据上游最新 release（`latest`，可为 null）挑出要安装的目标版本。
 * 规则：latest 有本架构资产（带 SHA-256）且版本号 > manifest.version ⇒ 装 latest；否则装仓库内置版本。
 * 返回 { target:{version,asset}, latestVersion, note }。
 */
export function pickTarget(manifest, arch, latest) {
  const builtin = { version: manifest.version, asset: manifest.releaseAssets?.[arch] || null }
  if (!latest) return { target: builtin, latestVersion: '', note: '' }
  const a = latest.assets?.[arch]
  if (a && compareVersions(latest.version, manifest.version) > 0) {
    return {
      target: { version: latest.version, asset: a },
      latestVersion: latest.version,
      note: `发现上游最新 v${latest.version}（仓库内置 v${manifest.version}），直接安装最新版`,
    }
  }
  return { target: builtin, latestVersion: latest.version, note: '' }
}

/**
 * 一键启用（默认先查上游最新版，有新版就装新版；查询失败/离线回落仓库内置版本）。
 * 取二进制 → smooth --install → 轮询核验安装完成且进程在跑。
 */
export async function enable({
  manifest = loadManifest(),
  env = process.env,
  source = false,
  binary = '',
  latest = true,
  log = () => {},
} = {}) {
  const sup = platformSupport({ manifest })
  if (!sup.supported) throw new Error(sup.reason)

  // 目标版本：默认采用上游最新 release（比仓库内置 manifest 新时才替换），否则用仓库内置版本。
  let target = { version: manifest.version, asset: manifest.releaseAssets[sup.arch] }
  let latestVersion = ''
  let latestNote = ''
  if (!binary && !source && latest) {
    const rel = await fetchLatestRelease(manifest)
    const picked = pickTarget(manifest, sup.arch, rel)
    target = picked.target
    latestVersion = picked.latestVersion
    latestNote = picked.note
    if (latestNote) log(latestNote)
  }

  let st = getStatus(manifest, env)
  if (st.running && st.installed && st.installedVersion === target.version) {
    return {
      ok: true,
      action: 'enable',
      changed: false,
      targetVersion: target.version,
      latestVersion,
      note: 'Smooth 已是目标版本且正在运行，无需重复安装',
      status: st,
    }
  }
  let bin = ''
  let from = ''
  if (binary) {
    bin = path.resolve(binary)
    from = 'explicit'
  } else if (source) {
    log('从 tools/smooth 源码构建…')
    bin = buildFromSource(log)
    from = 'source'
  } else if (target.version === manifest.version && fs.existsSync(localBuildPath())) {
    bin = localBuildPath()
    from = 'source-build'
  } else {
    const got = ensureAsset(manifest, sup.arch, env, log, target)
    bin = got.binary
    from = got.source
  }
  if (!fs.existsSync(bin)) throw new Error(`找不到 Smooth 可执行文件: ${bin}`)
  log(`执行 ${bin} --install`)
  // stdio 必须 ignore：上游 --install 会把「已安装副本」以 DETACHED 方式拉起来并继承句柄；
  // 若这里用管道收 stdout/stderr，孙子进程握着管道写端不放，spawnSync 会一直等到超时误报。
  const r = spawnSync(bin, ['--install'], { stdio: 'ignore', windowsHide: true, timeout: 60000 })
  if (r.error) throw r.error
  if (r.status !== 0) throw new Error(`smooth --install 失败（exit ${r.status}）`)
  const up = waitFor(
    () => {
      const cur = getStatus(manifest, env)
      return cur.installed && cur.running
    },
    30000,
    500,
  )
  st = getStatus(manifest, env)
  if (!up) {
    throw new Error(
      `安装命令已执行，但 30 秒内未看到 Smooth 进程启动（installed=${st.installed} running=${st.running}）`,
    )
  }
  return {
    ok: true,
    action: 'enable',
    changed: true,
    targetVersion: target.version,
    latestVersion,
    note: latestNote || undefined,
    binary: bin,
    source: from,
    status: st,
  }
}

/** 一键停用：smooth --quit，等守护进程把 Windows 原生任务栏放回来。 */
export function disable({ manifest = loadManifest(), env = process.env, log = () => {} } = {}) {
  const p = resolvePaths(env)
  let st = getStatus(manifest, env)
  if (!st.running) {
    return {
      ok: true,
      action: 'disable',
      changed: false,
      note: 'Smooth 未在运行（Windows 原生任务栏已就位）',
      status: st,
    }
  }
  if (!fs.existsSync(p.installedExe))
    throw new Error(`Smooth 在运行但找不到安装文件: ${p.installedExe}`)
  log('执行 smooth --quit')
  spawnSync(p.installedExe, ['--quit'], { windowsHide: true, timeout: 30000 })
  let stopped = waitFor(() => listSmoothProcesses().length === 0, 15000, 400)
  if (!stopped) {
    log('进程仍在，执行 smooth --restore 兜底')
    spawnSync(p.installedExe, ['--restore'], { windowsHide: true, timeout: 15000 })
    stopped = waitFor(() => listSmoothProcesses().length === 0, 8000, 400)
  }
  st = getStatus(manifest, env)
  if (!stopped)
    throw new Error(`Smooth 进程仍在运行（${st.processCount} 个），可手动执行 smooth --restore`)
  return { ok: true, action: 'disable', changed: true, status: st }
}

/** 异常兜底：强制把 Windows 原生任务栏放回来。 */
export function restore({ manifest = loadManifest(), env = process.env } = {}) {
  const p = resolvePaths(env)
  if (!fs.existsSync(p.installedExe)) throw new Error(`未安装 Smooth，找不到: ${p.installedExe}`)
  spawnSync(p.installedExe, ['--restore'], { windowsHide: true, timeout: 15000 })
  return { ok: true, action: 'restore', status: getStatus(manifest, env) }
}

export function parseArgs(argv) {
  const out = { cmd: 'status', json: false, source: false, binary: '', help: false }
  const words = []
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--json') out.json = true
    else if (a === '--source' || a === '--from-source') out.source = true
    else if (a === '--binary') out.binary = argv[i + 1] || ''
    else if (a === '--help' || a === '-h') out.help = true
    else if (!a.startsWith('-')) words.push(a)
  }
  if (words[0]) out.cmd = words[0]
  return out
}

function humanStatus(st) {
  const lines = []
  lines.push(`Smooth 目标版本 ${st.expectedVersion}（tools/smooth 源码，GPL-3.0）`)
  lines.push(
    `本机支持: ${st.supported ? `是（${st.arch} / Windows build ${st.build}）` : `否 - ${st.reason}`}`,
  )
  lines.push(`已安装: ${st.installed ? `是（版本 ${st.installedVersion || '未知'}）` : '否'}`)
  lines.push(`运行中: ${st.running ? `是（${st.processCount} 个进程）` : '否'}`)
  lines.push(`开机自启: ${st.autostart ? '是' : '否'}`)
  lines.push(`一键启用状态: ${st.enabled ? '已启用' : '未启用'}`)
  if (st.latestVersion) {
    lines.push(
      `上游最新: v${st.latestVersion}${st.updateAvailable ? '（有更新，跑 update 或 enable 即可升级）' : '（已是最新）'}`,
    )
  }
  lines.push(`安装路径: ${st.paths.installedExe}`)
  return lines.join('\n')
}

const HELP = `Smooth 一键配置器（默认安装上游最新版；离线回落仓库内置版本）
  node scripts/smooth-tool.mjs status [--json]              查状态（含上游最新版本/是否有更新）
  node scripts/smooth-tool.mjs enable [--json] [--source] [--binary <exe>]
                                                            一键配置并启用（默认取上游最新 release）
  node scripts/smooth-tool.mjs update [--json]              已安装时检查并升级到上游最新版
  node scripts/smooth-tool.mjs disable [--json]
  node scripts/smooth-tool.mjs restore [--json]
  node scripts/smooth-tool.mjs build [--json]
`

export async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv)
  const log = args.json ? () => {} : (m) => console.error(`· ${m}`)
  const emit = (payload) => {
    if (args.json) {
      console.log(JSON.stringify(payload))
    } else if (payload.ok) {
      if (payload.status) console.log(humanStatus(payload.status))
      if (payload.note) console.log(payload.note)
      if (payload.action === 'enable' && payload.changed)
        console.log(`已启用 Smooth 任务栏（v${payload.targetVersion || ''}）。`)
      if (payload.action === 'update')
        console.log(
          payload.changed
            ? `已更新到 v${payload.targetVersion}。`
            : `已是最新（v${payload.status?.installedVersion || payload.targetVersion || ''}）。`,
        )
      if (payload.action === 'disable' && payload.changed)
        console.log('已停用 Smooth，Windows 原生任务栏已恢复。')
      if (payload.action === 'restore') console.log('已请求还原 Windows 原生任务栏。')
    }
  }
  try {
    if (args.help) {
      console.log(HELP)
      return 0
    }
    const manifest = loadManifest()
    let payload
    if (args.cmd === 'status') {
      payload = { ok: true, action: 'status', status: await getStatusWithLatest(manifest) }
    } else if (args.cmd === 'enable') {
      payload = await enable({ manifest, source: args.source, binary: args.binary, log })
    } else if (args.cmd === 'update') {
      const st = getStatus(manifest)
      if (!st.installed)
        throw new Error('Smooth 尚未安装：请先运行 enable（或设置页点「一键启用」）')
      const r = await enable({ manifest, source: args.source, binary: args.binary, log })
      payload = { ...r, action: 'update' }
    } else if (args.cmd === 'disable') payload = disable({ manifest, log })
    else if (args.cmd === 'restore') payload = restore({ manifest })
    else if (args.cmd === 'build') {
      const exe = buildFromSource(log)
      payload = { ok: true, action: 'build', binary: exe }
      if (!args.json) console.log(`构建完成: ${exe}`)
      else console.log(JSON.stringify(payload))
      return 0
    } else throw new Error(`未知命令: ${args.cmd}\n${HELP}`)
    emit(payload)
    return payload.ok === false ? 1 : 0
  } catch (e) {
    const msg = e && e.message ? e.message : String(e)
    if (args.json) console.log(JSON.stringify({ ok: false, action: args.cmd, error: msg }))
    else console.error(`❌ ${msg}`)
    return 1
  }
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main().then((code) => {
    process.exitCode = code
  })
}
