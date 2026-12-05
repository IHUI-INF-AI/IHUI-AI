#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Qoder Agent SDK 便携化抽取器 —— 把官方 SDK 从客户端安装目录里"取出来"，
 * 落到仓内的 .runtime/qoder-sdk，让桥不再依赖 Qoder CN.exe / Electron 运行时。
 *
 * 为什么可行(2026-12-05 实测):
 *   - SDK 的 package.json 自述 "engines": {"node": ">=18.0.0"}，
 *     dependencies 只有公开的 @modelcontextprotocol/sdk，peerDependencies 只有 zod；
 *     没有任何 Electron 运行时期望。
 *   - 用系统 node 直接 import 该目录的 dist/index.js 成功。导出符号数随版本变：
 *     本地 2.4.3 装的 1.0.55 是 64 个，官方安装包里带的 1.0.25 是 50 个，
 *     桥用到的入口两者都在，所以不按符号数判死活。
 *   - 桥在"没有安装目录、没有 .DevEnv"的空目录里跑，READY 行报 runtime=portable；
 *     用账号池真实 token 打 /v1/chat/completions 拿到 http=200 与正常回答。
 *
 * 用法:
 *   node scripts/qoder-sdk-portable.mjs --from-installer   # 目标机从零：自动下官方安装包(242MB,缓存)并解出 SDK
 *   node scripts/qoder-sdk-portable.mjs --verify-e2e     # 起桥自检：验到 healthz；给了 token 就验到真实出话
 *   node scripts/qoder-sdk-portable.mjs                 # 自动探测安装目录 → 默认落到 .runtime/qoder-sdk
 *   node scripts/qoder-sdk-portable.mjs --from "D:/Qoder CN"
 *   node scripts/qoder-sdk-portable.mjs --out .runtime/qoder-sdk --force
 *   node scripts/qoder-sdk-portable.mjs --check          # 只校验已存在的便携目录能不能 import
 *
 * 退出码: 0 成功/已是目标态; 2 未判定(取不到输入); 3 失败
 *
 * 说明: 本仓**不入库 SDK 本体**(35-39MB 专有产物)。两条来源档:
 *   ① --from-installer：目标机不需要装任何客户端，脚本自己下官方安装包(7z 自解压,非 NSIS)、
 *      只解 SDK 那一个目录(整包解会因几十万小文件被实时扫描拖死)；缺解包器时自动下 602KB 的 7zr.exe。
 *   ② --from "<安装目录>"：已有一份安装目录时直接从里面抽。
 *   都落到 .runtime/qoder-sdk，之后桥用 QODER_SDK_DIR 指向它即可脱离客户端运行。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_OUT = path.join(REPO_ROOT, '.runtime', 'qoder-sdk')
const SDK_PKG = path.join('node_modules', '@qoder-ai', 'qoder-agent-sdk')
const PUBLIC_DEPS = ['@modelcontextprotocol/sdk@^1.27.1', 'zod@^3.25.0']

function arg(name, fallback = '') {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : fallback
}
const hasFlag = (f) => process.argv.includes(`--${f}`)

const log = (m) => process.stdout.write(`${m}\n`)

function isDir(p) {
  try {
    return fs.statSync(p).isDirectory()
  } catch {
    return false
  }
}
function isFile(p) {
  try {
    return fs.statSync(p).isFile()
  } catch {
    return false
  }
}

/** 安装根候选：env 优先，其余为仓内约定与常见安装位（与桥保持同一套顺序） */
function appDirCandidates() {
  return [
    process.env.QODER_APP_DIR,
    path.join(REPO_ROOT, '.DevEnv', 'tools', 'Qoder CN'),
    'C:/Qoder CN',
    'D:/Qoder CN',
    'C:/Program Files/Qoder CN',
    'C:/Program Files (x86)/Qoder CN',
  ].filter(Boolean)
}

/** 在安装根下找最新版本目录里的 unpacked SDK 实体 */
function findSdkFromInstall(appDir) {
  const versionsDir = path.join(appDir, '.qoder-versions')
  const roots = []
  if (isDir(versionsDir)) {
    const vers = fs
      .readdirSync(versionsDir)
      .filter((v) => /^\d+\.\d+\.\d+$/.test(v))
      .sort((a, b) => {
        const pa = a.split('.').map(Number)
        const pb = b.split('.').map(Number)
        for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pb[i] - pa[i]
        return 0
      })
    for (const v of vers) roots.push({ root: path.join(versionsDir, v), version: v })
  }
  roots.push({ root: appDir, version: 'unknown' })
  for (const { root, version } of roots) {
    const cand = path.join(root, 'resources', 'app.asar.unpacked', 'node_modules', '@qoder-ai')
    for (const pkg of ['qoder-agent-sdk', 'qoder-cn-agent-sdk']) {
      const dir = path.join(cand, pkg)
      if (isFile(path.join(dir, 'dist', 'index.js'))) return { sdkDir: dir, version }
    }
  }
  return null
}

function detect() {
  const explicit = arg('from', process.env.QODER_APP_DIR || '')
  const dirs = explicit ? [explicit] : appDirCandidates()
  const tried = []
  for (const dir of dirs) {
    if (!isDir(dir)) {
      tried.push(`${dir} (不存在)`)
      continue
    }
    const hit = findSdkFromInstall(dir)
    if (hit) return { ...hit, appDir: dir }
    tried.push(`${dir} (无 unpacked SDK)`)
  }
  return { failed: tried }
}

// ─────────────────────────────────────────────────────────────────────────────
// 第二条来源档：--from-installer（不需要任何已安装的客户端）
//
// 2026-12-05 实测：QoderWorkCN-Setup-x64.exe 不是 NSIS，而是 **7z 自解压包**
// （文件前 212960 字节是 PE 引导头，其后是标准 7z 数据），所以不需要装 7-Zip
// 完整版，一个 602KB 的 7zr.exe 就够；只解 SDK 那一个目录 27 秒完成
// （整包解 20 分钟没解完，因为几十万个小文件 + 实时扫描）。
// ─────────────────────────────────────────────────────────────────────────────
const INSTALLER_URL =
  process.env.QODER_INSTALLER_URL ||
  'https://static.qoder.com.cn/qoder-work-cn/releases/latest/QoderWorkCN-Setup-x64.exe'
const SEVEN_ZR_URL = process.env.QODER_7ZR_URL || 'https://www.7-zip.org/a/7zr.exe'
const CACHE_DIR = path.join(REPO_ROOT, '.runtime', 'cache')
const TOOLS_DIR = path.join(REPO_ROOT, '.runtime', 'tools')
/** 只解 SDK 一个目录：整包解开是几十万个小文件，在 Windows 上会被实时扫描拖到不可用 */
const SDK_IN_ARCHIVE = 'resources\\app.asar.unpacked\\node_modules\\@qoder-ai\\qoder-agent-sdk\\*'

function sevenZipCandidates() {
  return [
    process.env.QODER_7Z,
    path.join(TOOLS_DIR, '7zr.exe'),
    'C:/Program Files/7-Zip/7z.exe',
    'C:/Program Files (x86)/7-Zip/7z.exe',
    path.join(REPO_ROOT, '.runtime', '7z', '7za.exe'),
    'C:/Program Files/Docker/Docker/7zr.exe',
  ].filter(Boolean)
}

function resolve7z() {
  for (const c of sevenZipCandidates()) {
    if (isFile(c)) return c
  }
  return ''
}

async function downloadTo(url, dest, label) {
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  const part = `${dest}.part`
  const res = await fetch(url, { redirect: 'follow' })
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`)
  const total = Number(res.headers.get('content-length') || 0)
  const { Readable } = await import('node:stream')
  const body = Readable.fromWeb(res.body)
  const out = fs.createWriteStream(part)
  let got = 0
  let mark = 0
  await new Promise((resolve, reject) => {
    body.on('data', (c) => {
      got += c.length
      if (total && got - mark >= 32 * 1048576) {
        mark = got
        log(`  ${label} ${(got / 1048576).toFixed(0)}/${(total / 1048576).toFixed(0)}MB`)
      }
    })
    body.on('error', reject)
    out.on('error', reject)
    out.on('finish', resolve)
    body.pipe(out)
  })
  fs.renameSync(part, dest)
  return { bytes: got, total }
}

/** 从官方安装包自动下载并只解出 SDK 目录；返回 SDK 实体路径 */
async function fromInstaller() {
  log('MODE from-installer（目标机不需要安装任何 Qoder 客户端）')
  fs.mkdirSync(TOOLS_DIR, { recursive: true })
  fs.mkdirSync(CACHE_DIR, { recursive: true })

  let z = resolve7z()
  if (!z) {
    const zr = path.join(TOOLS_DIR, '7zr.exe')
    log(`  SEVENZIP 缺失 → 下载 ${SEVEN_ZR_URL}`)
    const t0 = Date.now()
    await downloadTo(SEVEN_ZR_URL, zr, '7zr')
    log(`  SEVENZIP OK ${zr} ${(fs.statSync(zr).size / 1024).toFixed(0)}KB ${((Date.now() - t0) / 1000).toFixed(1)}s`)
    z = zr
  }
  log(`  SEVENZIP ${z}`)

  const installer = path.join(CACHE_DIR, path.basename(new URL(INSTALLER_URL).pathname))
  const MIN = 200 * 1048576

  // 缓存判据不能只看"文件够不够大"：官方发新版时大小可能不变，只看大小会一直用旧的。
  // 先 HEAD 一次拿 content-length + etag + last-modified 当指纹；HEAD 拿不到就退回按大小判，
  // 并按"未知"记一笔（不把"没问到"当成"没变化"）。
  const metaPath = `${installer}.meta.json`
  let remote = null
  try {
    const h = await fetch(INSTALLER_URL, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(20_000),
    })
    if (h.ok) {
      remote = {
        length: Number(h.headers.get('content-length') || 0) || 0,
        etag: (h.headers.get('etag') || '').replace(/^W\//, '').replace(/"/g, ''),
        lastModified: h.headers.get('last-modified') || '',
      }
    }
  } catch {
    remote = null
  }
  let cachedMeta = null
  if (isFile(metaPath)) {
    try {
      cachedMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8'))
    } catch {
      cachedMeta = null
    }
  }
  const localSize = isFile(installer) ? fs.statSync(installer).size : 0
  let staleReason = ''
  if (localSize < MIN) staleReason = localSize === 0 ? 'no-cache' : `too-small(${(localSize / 1048576).toFixed(1)}MB)`
  else if (remote && remote.length && remote.length !== localSize) staleReason = `size-changed(${localSize}→${remote.length})`
  else if (remote && remote.etag && cachedMeta?.etag && remote.etag !== cachedMeta.etag) staleReason = 'etag-changed'
  else if (remote && remote.lastModified && cachedMeta?.lastModified && remote.lastModified !== cachedMeta.lastModified)
    staleReason = 'last-modified-changed'
  else if (!remote) staleReason = '' // 问不到远端就不判它过期，按本地可用处理（未知不等于有变）

  if (!staleReason) {
    log(`  CACHED ${installer} ${(localSize / 1048576).toFixed(1)}MB${remote ? ' (远端指纹一致)' : ' (远端指纹未知,按本地可用)'}`)
    // 命中缓存也把远端指纹记下来：下次官方发新版时才有得比，否则每次都只能退到按大小判。
    if (remote && (!cachedMeta || cachedMeta.etag !== remote.etag || cachedMeta.lastModified !== remote.lastModified)) {
      fs.writeFileSync(
        metaPath,
        JSON.stringify(
          {
            url: INSTALLER_URL,
            length: localSize,
            etag: remote.etag || '',
            lastModified: remote.lastModified || '',
            downloadedAt: cachedMeta?.downloadedAt || '',
            verifiedAt: new Date().toISOString(),
          },
          null,
          2,
        ),
        'utf8',
      )
    }
  } else {
    log(`  DOWNLOAD ${INSTALLER_URL} ［原因 ${staleReason}］`)
    const t0 = Date.now()
    await downloadTo(INSTALLER_URL, installer, 'installer')
    const got = fs.statSync(installer).size
    if (got < MIN) throw new Error(`安装包只有 ${(got / 1048576).toFixed(1)}MB，疑似下载不全`)
    fs.writeFileSync(
      metaPath,
      JSON.stringify(
        {
          url: INSTALLER_URL,
          length: got,
          etag: remote?.etag || '',
          lastModified: remote?.lastModified || '',
          downloadedAt: new Date().toISOString(),
        },
        null,
        2,
      ),
      'utf8',
    )
    log(`  DOWNLOADED ${(got / 1048576).toFixed(1)}MB in ${((Date.now() - t0) / 1000).toFixed(0)}s`)
  }

  const tmp = path.join(CACHE_DIR, 'unpack-sdk')
  fs.rmSync(tmp, { recursive: true, force: true })
  log('  EXTRACT sdk 目录（只解这一个，不整包解）')
  const t1 = Date.now()
  const r = spawnSync(z, ['x', installer, SDK_IN_ARCHIVE, `-o${tmp}`, '-y'], {
    stdio: 'inherit',
    windowsHide: true,
  })
  if (r.status !== 0) throw new Error(`${z} exit ${r.status}`)
  const sdkDir = path.join(
    tmp,
    'resources',
    'app.asar.unpacked',
    'node_modules',
    '@qoder-ai',
    'qoder-agent-sdk',
  )
  if (!isFile(path.join(sdkDir, 'dist', 'index.js'))) {
    throw new Error(`解包后找不到 SDK 入口（${sdkDir}）`)
  }
  log(`  EXTRACTED ${((Date.now() - t1) / 1000).toFixed(1)}s`)
  return sdkDir
}

async function verifyImport(outDir) {
  const entry = path.join(outDir, SDK_PKG, 'dist', 'index.js')
  if (!isFile(entry)) return { ok: false, reason: `入口不存在: ${entry}` }
  try {
    const m = await import(pathToFileURL(entry).href)
    return { ok: true, exports: Object.keys(m).length }
  } catch (e) {
    return { ok: false, reason: `${e?.code || 'ERR'} :: ${String(e?.message || e).slice(0, 300)}` }
  }
}

function copyTree(src, dst) {
  fs.mkdirSync(dst, { recursive: true })
  fs.cpSync(src, dst, { recursive: true, force: true })
}

function installPublicDeps(outDir) {
  fs.mkdirSync(outDir, { recursive: true })
  const pkgPath = path.join(outDir, 'package.json')
  fs.writeFileSync(
    pkgPath,
    JSON.stringify({ name: 'ihui-qoder-sdk-portable', private: true, type: 'module' }, null, 2),
    'utf8',
  )
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const r = spawnSync(npm, ['install', ...PUBLIC_DEPS, '--no-audit', '--no-fund', '--loglevel=error'], {
    cwd: outDir,
    stdio: 'inherit',
    windowsHide: true,
    shell: process.platform === 'win32',
  })
  return r.status === 0
}

const OUT = path.resolve(arg('out', DEFAULT_OUT))
const FORCE = hasFlag('force')

if (hasFlag('check')) {
  const v = await verifyImport(OUT)
  if (v.ok) {
    log(`CHECK_OK ${OUT} exports=${v.exports}`)
    process.exit(0)
  }
  log(`CHECK_FAIL ${OUT} :: ${v.reason}`)
  process.exit(3)
}

// ─────────────────────────────────────────────────────────────────────────────
// --verify-e2e：起真桥自检。
// 没给 token 就只验到 /healthz（证明 SDK 能被加载、桥能监听）；
// 给 QODER_DEVICE_TOKEN（或 --token）就一路验到真实出话。
// 为什么要有这一档：SDK 能 import 不等于桥能起，桥能起不等于能出话，
// 三层都验过才算通 —— 这是本仓对"造好没装车"的固定对策。
// ─────────────────────────────────────────────────────────────────────────────
if (hasFlag('verify-e2e')) {
  const sdkEntry = path.join(OUT, SDK_PKG, 'dist', 'index.js')
  if (!isFile(sdkEntry)) {
    log(`VERIFY_E2E_UNDETERMINED 没有 SDK 可验（${OUT}）`)
    log('先跑: node scripts/qoder-sdk-portable.mjs --from-installer')
    process.exit(2)
  }
  const bridge = path.join(REPO_ROOT, 'scripts', 'qoder-chat-bridge.mjs')
  if (!isFile(bridge)) {
    log(`VERIFY_E2E_UNDETERMINED 找不到 ${bridge}`)
    process.exit(2)
  }
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'qoder-e2e-'))
  const child = spawn(process.execPath, [bridge, '--port', '0', '--cwd', cwd], {
    cwd: REPO_ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, QODER_SDK_DIR: path.join(OUT, SDK_PKG) },
    windowsHide: true,
  })
  let outBuf = ''
  let errBuf = ''
  let port = 0
  const grabPort = (s) => {
    if (port) return
    const m = s.match(/QODER_BRIDGE_READY\s*(\{[\s\S]*?\})/) || s.match(/listening 127\.0\.0\.1:(\d+)/)
    if (!m) return
    if (m[1] && m[1].startsWith('{')) {
      try {
        port = Number(JSON.parse(m[1]).port) || 0
      } catch {}
    } else if (m[1]) port = Number(m[1]) || 0
    if (!port) {
      const p = s.match(/"port":(\d+)/)
      if (p) port = Number(p[1])
    }
  }
  child.stdout.on('data', (b) => {
    outBuf += b.toString('utf8')
    grabPort(outBuf)
    const p = outBuf.match(/"port":(\d+)/)
    if (p && !port) port = Number(p[1])
  })
  child.stderr.on('data', (b) => {
    errBuf += b.toString('utf8')
    grabPort(errBuf)
  })
  const stop = () => {
    try {
      child.kill('SIGKILL')
    } catch {}
  }
  process.on('exit', stop)

  const deadline = Date.now() + 90_000
  while (!port && Date.now() < deadline && child.exitCode === null) {
    await new Promise((r) => setTimeout(r, 250))
  }
  if (!port) {
    stop()
    log('VERIFY_E2E_FAIL 桥没在 90 秒内报出端口')
    if (outBuf.trim()) log(`  stdout: ${outBuf.trim().slice(-400)}`)
    if (errBuf.trim()) log(`  stderr: ${errBuf.trim().slice(-600)}`)
    process.exit(3)
  }
  log(`  BRIDGE_READY port=${port}`)

  let health
  try {
    const r = await fetch(`http://127.0.0.1:${port}/healthz`, { signal: AbortSignal.timeout(20_000) })
    health = await r.json()
  } catch (e) {
    stop()
    log(`VERIFY_E2E_FAIL /healthz :: ${String(e?.message || e)}`)
    process.exit(3)
  }
  log(`  HEALTH ${JSON.stringify(health)}`)

  const token = String(process.env.QODER_DEVICE_TOKEN || arg('token', '') || '').trim()
  if (!token) {
    stop()
    log('VERIFY_E2E_PARTIAL 桥起来了、healthz 正常；没给 token，所以没验到出话')
    log('  要验到出话: QODER_DEVICE_TOKEN=<device token> node scripts/qoder-sdk-portable.mjs --verify-e2e')
    process.exit(0)
  }
  const exp = String(process.env.QODER_TOKEN_EXP || Date.now() + 3_600_000)
  const t0 = Date.now()
  let status = 0
  let reply = ''
  try {
    const r = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'x-qoder-token-exp': exp,
      },
      body: JSON.stringify({
        model: 'qmodel_latest',
        messages: [{ role: 'user', content: '用两个字回答：便携' }],
        max_tokens: 32,
        stream: false,
      }),
      signal: AbortSignal.timeout(150_000),
    })
    status = r.status
    const txt = await r.text()
    try {
      reply = JSON.parse(txt)?.choices?.[0]?.message?.content ?? ''
    } catch {
      reply = txt
    }
  } catch (e) {
    stop()
    log(`VERIFY_E2E_FAIL 出话请求失效 :: ${String(e?.message || e)}`)
    process.exit(3)
  }
  stop()
  const secs = ((Date.now() - t0) / 1000).toFixed(1)
  const flat = String(reply).replace(/\s+/g, ' ').slice(0, 200)
  if (status === 200 && flat) {
    log(`VERIFY_E2E_OK http=${status} s=${secs} reply=${flat.slice(0, 40)}`)
    process.exit(0)
  }
  log(`VERIFY_E2E_FAIL http=${status} s=${secs} body=${flat}`)
  process.exit(3)
}

if (isFile(path.join(OUT, SDK_PKG, 'dist', 'index.js')) && !FORCE) {
  const v = await verifyImport(OUT)
  if (v.ok) {
    log(`ALREADY_OK ${OUT} exports=${v.exports}（要重取加 --force）`)
    process.exit(0)
  }
  log(`EXISTS_BUT_BROKEN ${OUT} :: ${v.reason}`)
  log('建议加 --force 重取')
  process.exit(3)
}

let sourceDir
if (hasFlag('from-installer')) {
  try {
    sourceDir = await fromInstaller()
  } catch (e) {
    log(`FAIL from-installer :: ${String(e?.message || e)}`)
    log('这不是"不存在"，是"没取到"：网络或解包器不可用时，可改用 --from "<安装目录>" 走第一条来源档')
    process.exit(3)
  }
} else {
  const found = detect()
  if (!found.sdkDir) {
    log('UNDETERMINED 没找到可当来源的安装目录（这是"未判定"，不是"不存在"）')
    for (const t of found.failed ?? []) log(`  - ${t}`)
    log('两个来源档二选一:')
    log('  node scripts/qoder-sdk-portable.mjs --from-installer        # 目标机从零：自动下官方安装包并解出 SDK')
    log('  node scripts/qoder-sdk-portable.mjs --from "<Qoder CN 安装目录>"  # 已有一份安装目录')
    process.exit(2)
  }
  sourceDir = found.sdkDir
  log(`SOURCE ${sourceDir}`)
  log(`  app=${found.appDir} version=${found.version}`)
}

const size = (() => {
  let total = 0
  let files = 0
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) walk(p)
      else {
        files += 1
        total += fs.statSync(p).size
      }
    }
  }
  walk(sourceDir)
  return { files, mb: +(total / 1048576).toFixed(2) }
})()
log(`  files=${size.files} size=${size.mb}MB`)

if (FORCE && isDir(OUT)) {
  for (const rel of ['node_modules/@qoder-ai']) {
    fs.rmSync(path.join(OUT, rel), { recursive: true, force: true })
  }
}

// 顺序要紧:先装公开依赖,再拷 SDK 本体。
// 反过来的话 npm install 会把清单外的 node_modules/@qoder-ai 当多余包清掉(2026-12-05 实测踩过)。
if (!installPublicDeps(OUT)) {
  log('FAIL npm install @modelcontextprotocol/sdk zod')
  process.exit(3)
}

copyTree(sourceDir, path.join(OUT, SDK_PKG))
log(`COPIED → ${path.join(OUT, SDK_PKG)}`)

// 从安装包解出来的那棵临时树已经拷完了，35MB 留着没用；只清我们自己造的那一份。
if (path.resolve(sourceDir).startsWith(path.resolve(path.join(CACHE_DIR, 'unpack-sdk')) + path.sep)) {
  fs.rmSync(path.join(CACHE_DIR, 'unpack-sdk'), { recursive: true, force: true })
  log('  CLEANED unpack-sdk 临时目录')
}

const v = await verifyImport(OUT)
if (!v.ok) {
  log(`VERIFY_FAIL ${v.reason}`)
  log('提示: 该 SDK 可能新增了别的运行时依赖，请把缺失包名补进 PUBLIC_DEPS 再重跑')
  process.exit(3)
}

log(`OK ${OUT} exports=${v.exports}`)
log('下一步: 设 QODER_SDK_DIR 指向本目录的 node_modules/@qoder-ai/qoder-agent-sdk，桥即可脱离客户端运行')
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
