#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 公开页 JS 单包「漂移哨兵」：上游 Next 蓝绿重建后 chunk 指纹会整体换新，
// 此时边缘 manifest 里的 app/core 包已对不上，页面会退回「原始 81 个脚本」的未优化形态。
// 本脚本每 10 分钟比对一次「上游首页 HTML 的 chunk 集」与「manifest 里首屏应覆盖的 chunk 集」，
// 只有真的漂移才重建一次单包并重启边缘；无漂移只写一行日志，不占 CPU。
// 零弹窗：由 run-edge-bundle-watch.vbs 以隐藏窗口拉起。

import http from 'node:http'
import https from 'node:https'
import { sleep } from '../../scripts/lib/sleep.mjs'
import net from 'node:net'
import zlib from 'node:zlib'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync, unlinkSync, appendFileSync, mkdirSync, statSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { stylesheetLinks } from './lib/edge-bundle-shared.mjs'
import { isRemoteSessionActive } from './lib/remote-session-guard.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = join(HERE, '..', '..')
const BUNDLE_DIR = join(HERE, 'public-edge', 'js-bundles')
const MANIFEST = process.env.IHUI_EDGE_WATCH_MANIFEST || join(BUNDLE_DIR, 'manifest.json')
const LOCK = join(BUNDLE_DIR, '.bundle-watch.lock')
const BUILDER = join(HERE, 'build-edge-js-bundles.mjs')
const CSS_DIR = join(HERE, 'public-edge', 'css-bundles')
const CSS_MANIFEST = process.env.IHUI_EDGE_WATCH_CSS_MANIFEST || join(CSS_DIR, 'manifest.json')
const CSS_BUILDER = join(HERE, 'build-edge-css-bundles.mjs')
const ACTIVE_WEB_BG_FILE = process.env.IHUI_EDGE_WATCH_WEB_BG_FILE || join(REPO_ROOT, 'deploy', 'run', 'web-bluegreen.json')
const ACTIVE_WEB_DIR = process.env.IHUI_EDGE_WATCH_WEB_DIR || join(REPO_ROOT, 'apps', 'web')
const EDGE_SCRIPT = process.env.IHUI_EDGE_WATCH_EDGE_SCRIPT || join(HERE, 'ihui-local-edge.mjs')
const EDGE_HASH_STATE = process.env.IHUI_EDGE_WATCH_EDGE_HASH_STATE || join(HERE, 'public-edge', '.edge-script.sha')
// 2026-12-24：443 由常驻转发器 IHUI-EDGE-FRONT 持有；本机加速器迁到内部端口 1443（NSSM 环境变量
// IHUI_LOCAL_EDGE_PORT=1443），重启它不再让 443 断流（转发器自动改走备源 IHUI-PUBLIC-EDGE）。
const LOCAL_EDGE_PORT = Number(process.env.IHUI_EDGE_WATCH_LOCAL_PORT || 1443)
// 公网边缘(备源)监听 192.168.1.37:8443 / [::]:8443；重启它要恢复约 2GB 预水合快照（约 14s）后才开始监听，
// 所以必须等 8443 真正就绪再去做下一步（重启主源），否则会出现「两源同时不可用」的空窗。
const PUBLIC_EDGE_PORT = Number(process.env.IHUI_EDGE_WATCH_PUBLIC_PORT || 8443)
const PUBLIC_EDGE_PROBE_HOST = process.env.IHUI_EDGE_WATCH_PUBLIC_PROBE_HOST || '192.168.1.37'
const FRONT_EDGE_SERVICE = 'IHUI-EDGE-FRONT'
const FRONT_EDGE_PORT = Number(process.env.IHUI_EDGE_WATCH_FRONT_PORT || 443)
const LOCAL_EDGE_SERVICE = process.env.IHUI_EDGE_WATCH_LOCAL_SERVICE || 'IHUI-LOCAL-EDGE'
const LOCAL_EDGE_HASH_STATE = process.env.IHUI_EDGE_WATCH_LOCAL_EDGE_HASH_STATE || join(HERE, 'public-edge', '.local-edge-script.sha')
const EDGE_LIB_DIR = join(HERE, 'lib')
const EDGE_STABLE_MS = Math.max(0, Number(process.env.IHUI_EDGE_WATCH_STABLE_MS ?? 8000) || 0)
const DRY_RUN = process.env.IHUI_EDGE_WATCH_DRY_RUN === '1'
const NODE = process.execPath
const BASE = 'http://127.0.0.1:8801'
const HOST = 'fast.aizhs.top'
const ROUTE = '/'
const LOG_DIR = process.env.IHUI_EDGE_WATCH_LOG_DIR || join(HERE, '..', '..', 'logs')
const LOG_FILE = join(LOG_DIR, 'edge-bundle-watch.log')

function log(msg) {
  const line = `${new Date().toISOString()} ${msg}`
  console.log(line)
  try {
    mkdirSync(LOG_DIR, { recursive: true })
    appendFileSync(LOG_FILE, line + '\n', 'utf8')
  } catch {}
}

// 与构建器同口径：直接查活跃蓝绿端口（8851/8852），避免切流瞬间 8801 路由挂起导致漂移检查超时跳过。
function activeWebPort() {
  try {
    const state = JSON.parse(readFileSync(ACTIVE_WEB_BG_FILE, 'utf8'))
    const color = state && (state.active === 'green' || state.active === 'blue') ? state.active : ''
    const port = color ? Number(state[color]) : 0
    if (port > 0) return port
  } catch {}
  return 8801
}

function request(path) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port: activeWebPort(), path, method: 'GET',
        headers: { host: HOST, cookie: 'locale=zh-CN', 'accept-encoding': 'br', accept: 'text/html' } },
      (res) => {
        const chunks = []
        res.on('data', (d) => chunks.push(d))
        res.on('end', () => {
          let buf = Buffer.concat(chunks)
          try {
            if (res.headers['content-encoding'] === 'br') buf = zlib.brotliDecompressSync(buf)
            else if (res.headers['content-encoding'] === 'gzip') buf = zlib.gunzipSync(buf)
          } catch (err) { reject(new Error('decompress: ' + err.message)); return }
          resolve({ status: res.statusCode, body: buf.toString('utf8') })
        })
      },
    )
    req.on('error', reject)
    req.setTimeout(15000, () => req.destroy(new Error('timeout')))
    req.end()
  })
}

function chunkScripts(html) {
  const out = []
  const re = /<script\b([^>]*)><\/script>/gi
  let m
  while ((m = re.exec(html))) {
    const attrs = m[1] || ''
    if (/\bnoModule\b/i.test(attrs)) continue
    const src = /\bsrc="([^"]+)"/.exec(attrs)?.[1]
    if (!src) continue
    if (src.startsWith('/__edge/js/')) continue
    if (/^\/_next\/static\/chunks\/.+\.js$/.test(src)) out.push(src)
  }
  return [...new Set(out)].sort()
}

function readActiveWebBuild() {
  try {
    const state = JSON.parse(readFileSync(ACTIVE_WEB_BG_FILE, 'utf8'))
    const color = state && (state.active === 'green' || state.active === 'blue') ? state.active : ''
    if (!color) return { mtimeMs: 0, label: '' }
    const shaFile = join(ACTIVE_WEB_DIR, `.next-${color}`, 'IHUI_BUILD_SHA')
    let sha = ''
    let mtimeMs = 0
    try { sha = readFileSync(shaFile, 'utf8').trim() } catch {}
    try { mtimeMs = statSync(shaFile).mtimeMs || 0 } catch {}
    return { mtimeMs, label: `${color}:${sha || 'nosha'}` }
  } catch {
    return { mtimeMs: 0, label: '' }
  }
}

// 与 ihui-local-edge.mjs 的 edgeManifestIsFresh 保持同一口径：
// 清单带 build（配色:构建 SHA）时按身份比对，避免收尾重写 IHUI_BUILD_SHA 刷新 mtime 触发无谓重建；
// 旧清单无 build 字段时退回时间戳判据：必须在当前活跃构建落盘后生成，否则禁用单包优化。
function manifestIsFresh(manifest, activeBuild) {
  if (!activeBuild || !activeBuild.mtimeMs) return true
  if (activeBuild.label && manifest && typeof manifest.build === 'string' && manifest.build) {
    return manifest.build === activeBuild.label
  }
  const stamp = Date.parse(String(manifest?.builtAt || ''))
  if (!Number.isFinite(stamp)) return false
  return stamp >= activeBuild.mtimeMs - 2000
}

function pidAlive(pid) {
  try { process.kill(pid, 0); return true } catch { return false }
}

function takeLock() {
  if (existsSync(LOCK)) {
    const pid = Number(readFileSync(LOCK, 'utf8').trim())
    if (pid && pidAlive(pid)) return false
    try { unlinkSync(LOCK) } catch {}
  }
  writeFileSync(LOCK, String(process.pid))
  return true
}

function releaseLock() {
  try { if (Number(readFileSync(LOCK, 'utf8').trim()) === process.pid) unlinkSync(LOCK) } catch {}
}

function run(cmd, args, timeoutMs) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd: HERE, windowsHide: true })
    let out = ''
    const timer = setTimeout(() => { try { child.kill() } catch {} }, timeoutMs)
    child.stdout?.on('data', (d) => { out += d.toString() })
    child.stderr?.on('data', (d) => { out += d.toString() })
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, out: out.slice(-1500) }) })
    child.on('error', (err) => { clearTimeout(timer); resolve({ code: -1, out: String(err && err.message) }) })
  })
}

// 服务启停不能用 run()：Start-Service 拉起的常驻子进程会继承 stdout/stderr 管道，
// 'close' 事件要等到常驻进程退出才触发（实测拖住整把 watcher 锁约 2 分钟，错过部署重建窗口）。
// 这里丢弃子进程输出，只认 PowerShell 自身 'exit'，服务就绪由端口探测或后续状态查询确认。
function runWithoutPipeWait(cmd, args, timeoutMs) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd: HERE, windowsHide: true, stdio: 'ignore' })
    let settled = false
    const done = (code, out) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve({ code, out })
    }
    const timer = setTimeout(() => { try { child.kill() } catch {}; done(-1, 'timeout') }, timeoutMs)
    child.on('exit', (code) => done(code ?? -1, ''))
    child.on('error', (err) => done(-1, String(err && err.message)))
  })
}

function edgeScriptHash() {
  const h = createHash('sha256')
  h.update(readFileSync(EDGE_SCRIPT))
  let libNames = []
  try { libNames = readdirSync(EDGE_LIB_DIR).filter((n) => n.endsWith('.mjs')).sort() } catch {}
  for (const n of libNames) {
    h.update('\0' + n + '\0')
    h.update(readFileSync(join(EDGE_LIB_DIR, n)))
  }
  return h.digest('hex')
}

// 边缘主程序不随蓝绿切流自动重启：记录上次已加载的脚本哈希，发现入口代码更新就重启一次，
// 让边缘优化改动无需人工干预即可生效；首次无基线时只记录不重启，避免无谓抖动。
// 2026-12-21：本机加速器 IHUI-LOCAL-EDGE 同样是本文件作为入口，按同一口径跟着重启；
// 服务不存在时 PowerShell 直接 exit 0（不影响其它机器）。
function portListening(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const sock = net.connect({ host, port })
    let settled = false
    const done = (ok) => {
      if (settled) return
      settled = true
      try { sock.destroy() } catch {}
      resolve(ok)
    }
    sock.setTimeout(1000, () => done(false))
    sock.once('connect', () => done(true))
    sock.once('error', () => done(false))
  })
}

async function waitPortListening(port, timeoutMs, host = '127.0.0.1') {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await portListening(port, host)) return true
    await new Promise((r) => setTimeout(r, 250))
  }
  return false
}

// 端口监听只代表 TCP 已起，边缘还要完成快照/预水合才算真能对外服务。
// 重启备源后必须确认它实际返回 /api/health=200，才允许去动仍在服务的主源，杜绝两源同时空窗。
function probeEdgeHealth(serviceName) {
  return new Promise((resolve) => {
    let target
    if (serviceName === LOCAL_EDGE_SERVICE) {
      target = { host: '127.0.0.1', port: LOCAL_EDGE_PORT, hostHeader: 'api.aizhs.top' }
    } else if (serviceName === FRONT_EDGE_SERVICE) {
      target = { host: '127.0.0.1', port: FRONT_EDGE_PORT, hostHeader: 'api.aizhs.top' }
    } else {
      target = { host: PUBLIC_EDGE_PROBE_HOST, port: PUBLIC_EDGE_PORT, hostHeader: 'fast.aizhs.top' }
    }
    let done = false
    let req
    const finish = (ok) => {
      if (done) return
      done = true
      try { req?.destroy() } catch {}
      resolve(ok)
    }
    try {
      req = https.request({
        host: target.host,
        port: target.port,
        path: '/api/health',
        method: 'GET',
        rejectUnauthorized: false,
        headers: { Host: target.hostHeader, Connection: 'close' },
      }, (res) => {
        res.resume()
        finish(res.statusCode === 200)
      })
      req.setTimeout(2500, () => finish(false))
      req.on('error', () => finish(false))
      req.end()
    } catch {
      finish(false)
    }
  })
}

async function waitEdgeHealthy(serviceName, timeoutMs) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await probeEdgeHealth(serviceName)) return true
    await new Promise((r) => setTimeout(r, 400))
  }
  return false
}

async function queryServiceState(serviceName) {
  const r = await run('sc.exe', ['query', serviceName], 8000)
  const text = r.out || ''
  if (r.code === 1060 || /does not exist/i.test(text) || /指定的服务未安装/.test(text)) return 'missing'
  const m = /STATE\s*:\s*\d+\s+([A-Z_]+)/.exec(text)
  if (!m) return r.code === 0 ? 'unknown' : 'unknown'
  const state = m[1]
  if (state === 'RUNNING') return 'running'
  if (state === 'STOPPED') return 'stopped'
  return 'pending'
}


// 2026-12-21：服务启停别再起 PowerShell（高负载下启动慢且曾把 Stop-Service 拖到 60s 超时，令本地加速器中断 100s+）。
// 直接用系统自带 sc.exe 发停止/启动指令 + 轮询状态；NSSM 停止超过 12s 未完成时定点清理服务进程树，最坏十几秒收口。
async function queryServicePid(serviceName) {
  try {
    const q = await run('sc.exe', ['queryex', serviceName], 6000)
    const pm = /PID\s*:\s*(\d+)/.exec(q.out || '')
    return pm ? Number(pm[1]) : 0
  } catch { return 0 }
}
async function restartEdgeService(serviceName) {
  let last = { code: 1, out: '' }
  for (let attempt = 1; attempt <= 2; attempt++) {
    let st = await queryServiceState(serviceName)
    const beforePid = await queryServicePid(serviceName)
    let stopRes = { out: '' }
    if (st === 'missing') return { code: 0, out: 'service missing' }
    if (st !== 'stopped') {
      stopRes = await run('sc.exe', ['stop', serviceName], 8000)
      let stopped = false
      const stopDeadline = Date.now() + 15000
      while (Date.now() < stopDeadline) {
        await sleep(400)
        st = await queryServiceState(serviceName)
        if (st === 'stopped' || st === 'missing') {
          stopped = true
          break
        }
      }
      if (!stopped) {
        // 兜底：按服务 PID 强制结束整个进程树（NSSM 卡在优雅停止时避免长时间中断）。
        try {
          const pid = await queryServicePid(serviceName)
          if (pid > 0) await run('taskkill.exe', ['/F', '/T', '/PID', String(pid)], 8000)
          await sleep(700)
        } catch {}
      }
    } else {
      await sleep(300)
    }
    const startRes = await run('sc.exe', ['start', serviceName], 15000)
    let running = false
    const startDeadline = Date.now() + 20000
    while (Date.now() < startDeadline) {
      await sleep(400)
      st = await queryServiceState(serviceName)
      if (st === 'running') {
        running = true
        break
      }
    }
    if (running) {
      const afterPid = await queryServicePid(serviceName)
      // 权限不足时 stop/taskkill 会被拒绝，但 service 原本仍在 Running；只查状态会误报成功
      // 并覆盖状态 hash，导致新边缘脚本永远不会被重试加载。必须核对服务 PID 确实换新。
      if (beforePid > 0 && afterPid > 0 && afterPid === beforePid) {
        last = { code: 1, out: `service pid unchanged ${afterPid}; stop=${(stopRes.out || '').trim().slice(0, 120)}; start=${(startRes.out || '').trim().slice(0, 120)}` }
      } else {
        last = { code: 0, out: '' }
        // 2026-12-24：三个服务各等各自的监听端口真正就绪才返回：
        // 主源 IHUI-LOCAL-EDGE 等 1443；常驻转发器 IHUI-EDGE-FRONT 等 443；
        // 备源 IHUI-PUBLIC-EDGE 等它恢复约 2GB 预水合快照 ≈14s 后监听的 8443（给 30s 余量）。
        const probe = serviceName === LOCAL_EDGE_SERVICE
          ? { port: LOCAL_EDGE_PORT, host: '127.0.0.1', timeoutMs: 10000 }
          : serviceName === FRONT_EDGE_SERVICE
            ? { port: FRONT_EDGE_PORT, host: '127.0.0.1', timeoutMs: 10000 }
            : { port: PUBLIC_EDGE_PORT, host: PUBLIC_EDGE_PROBE_HOST, timeoutMs: 30000 }
        if (await waitPortListening(probe.port, probe.timeoutMs, probe.host)) {
          if (await waitEdgeHealthy(serviceName, probe.timeoutMs)) return last
          last = { code: 1, out: `port ${probe.port} listening but /api/health not 200 after restart` }
        } else {
          last = { code: 1, out: `port ${probe.port} not listening after restart` }
        }
      }
    } else {
      last = { code: 1, out: `service not running after start: ${st}; stop=${(stopRes.out || '').trim().slice(0, 120)}; start=${(startRes.out || '').trim().slice(0, 120)}` }
    }
    await sleep(1200)
  }
  return last
}

// 2026-12-21（稳定性修复）：原来把“查询超时/失败”也当成“服务没在跑”，
// 高负载下 PowerShell 启动超过 20s 被超时杀掉 → 误判 Stopped → 主动重启正在服务的边缘，
// 造成数秒到数分钟中断。现在只有连续两次明确读到 Stopped 才自愈；超时/异常一律记为未知不动作。
// 自动部署循环正在收尾时会主动重启 IHUI-LOCAL-EDGE 等入口服务；此期间任何“服务暂未 Running”都属预期，
// 守望绝不介入重启，避免与部署互相抢服务控制权造成长时间中断。
const DEPLOY_LOCK_FILE = join(REPO_ROOT, 'deploy', 'run', 'deploy-locks', '.deploy.lock')
function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try { process.kill(pid, 0); return true } catch (err) { return !!(err && err.code === 'EPERM') }
}
function isDeployInProgress() {
  try {
    const st = statSync(DEPLOY_LOCK_FILE)
    if (Date.now() - st.mtimeMs >= 10 * 60 * 1000) return false
    // 失败部署也会留下刚更新过的锁文件；若只按 mtime 判断，部署循环连续失败时
    // 边缘代码更新会被无限推迟。锁里带部署进程 pid：进程已退出即视为锁失效。
    try {
      const info = JSON.parse(readFileSync(DEPLOY_LOCK_FILE, 'utf8'))
      const pid = Number(info && info.pid)
      if (Number.isInteger(pid) && pid > 0 && !isProcessAlive(pid)) return false
    } catch {}
    return true
  } catch { return false }
}

async function serviceState(serviceName) {
  return await queryServiceState(serviceName)
}

async function waitDeployIdle(maxMs) {
  if (!isDeployInProgress()) return true
  log('deploy in progress -> waiting for deploy to finish before edge code sync')
  const deadline = Date.now() + maxMs
  while (Date.now() < deadline) {
    await sleep(3000)
    if (!isDeployInProgress()) return true
  }
  return false
}

async function syncEdgeScriptVersion() {
  let current
  try { current = edgeScriptHash() } catch (err) { log('edge code hash failed: ' + err.message); return }
  const edgeTargets = [
    { service: 'IHUI-PUBLIC-EDGE', state: EDGE_HASH_STATE },
    { service: LOCAL_EDGE_SERVICE, state: LOCAL_EDGE_HASH_STATE },
  ]
  let pendingDrift = false
  for (const target of edgeTargets) {
    try {
      const saved = readFileSync(target.state, 'utf8').trim()
      if (saved && saved !== current) { pendingDrift = true; break }
    } catch {}
  }
  // 并发提交/部署可能在几秒内连续改写边缘脚本；先等哈希稳定再滚动重启，
  // 避免同一窗口反复重启两个边缘源把可用源耗成 0。
  if (pendingDrift && EDGE_STABLE_MS > 0) {
    await sleep(EDGE_STABLE_MS)
    let after = ''
    try { after = edgeScriptHash() } catch {}
    if (after && after !== current) {
      log(`EDGE CODE CHANGING: ${current.slice(0, 12)} -> ${after.slice(0, 12)} -> defer restart until stable`)
      return
    }
  }
  // 2026-12-24：顺序必须是「先备源 IHUI-PUBLIC-EDGE、后主源 IHUI-LOCAL-EDGE」。
  // 443 由常驻转发器 IHUI-EDGE-FRONT 持有：重启主源时流量自动切到备源，重启备源时主源照常服务，
  // 两次重启都不再出现 443 无人监听 ⇒ cloudflared 不会再报 connection refused / Cloudflare 报错页。
  // 2026-12-24：备源没确认就绪（重启失败、端口没起或 /api/health≠200）就绝不动主源：
  // 主源此刻仍在正常服务，硬重启它会把流量推给一个还不存在的备源 ⇒ 两源同空窗。
  // 备源 hash 未写回，下一分钟自然会再试， succeeds 后再重启主源。
  let backupReady = false
  for (const target of edgeTargets) {
    let saved = ''
    try { saved = readFileSync(target.state, 'utf8').trim() } catch {}
    if (!saved) {
      try {
        mkdirSync(dirname(target.state), { recursive: true })
        writeFileSync(target.state, current, 'utf8')
      } catch {}
      log(`edge code baseline recorded ${current.slice(0, 12)} for ${target.service}`)
      if (target.service === 'IHUI-PUBLIC-EDGE') backupReady = await probeEdgeHealth('IHUI-PUBLIC-EDGE')
      continue
    }
    if (saved === current) {
      if (!DRY_RUN) {
        if (isDeployInProgress() && target.service !== 'IHUI-PUBLIC-EDGE') {
          log(`deploy in progress -> skip ${target.service} state self-heal`)
          continue
        }
        let st = await serviceState(target.service)
        if (st === 'stopped') {
          await new Promise((r) => setTimeout(r, 1500))
          st = await serviceState(target.service)
        }
        if (st === 'stopped') {
          log(`EDGE WATCH self-heal: ${target.service} confirmed stopped -> restart`)
          const healed = await restartEdgeService(target.service)
          log(`${target.service} self-heal code=${healed.code} ${healed.code === 0 ? '' : healed.out}`)
        } else if (st === 'unknown') {
          log(`${target.service} state query timed out -> skip self-heal (not treating unknown as stopped)`)
        }
      }
      // 备源版本已对齐时也必须确认它此刻真的能返回 200，才允许继续动主源；
      // 否则备源被部署/异常停在不可用状态会被误当成“已就绪”。
      if (!DRY_RUN && target.service === 'IHUI-PUBLIC-EDGE') {
        backupReady = await probeEdgeHealth('IHUI-PUBLIC-EDGE')
        if (!backupReady) log('backup IHUI-PUBLIC-EDGE health check not 200 -> skip restarting primary this round')
      }
      continue
    }
    log(`EDGE CODE DRIFT: ${saved.slice(0, 12)} -> ${current.slice(0, 12)} -> restart ${target.service}`)
    if (DRY_RUN) { log(`DRY_RUN skipped edge code restart ${target.service}`); continue }
    if (target.service === LOCAL_EDGE_SERVICE && !backupReady) {
      log('backup IHUI-PUBLIC-EDGE not ready/unhealthy -> skip restarting primary IHUI-LOCAL-EDGE this round')
      continue
    }
    if (!(await waitDeployIdle(300000))) {
      log(`deploy in progress -> defer edge code restart ${target.service} until deploy finishes`)
      continue
    }
    // 2026-12-29：边缘进程承载 /ws/remote 代理，重启必断正在使用的远控会话；有 viewer 在场先让路，
    // 下一分钟再试（不阻塞本守护，也不写 hash 基线，保证会话结束后仍会滚动重启收敛）。
    if (isRemoteSessionActive()) {
      log(`REMOTE-GUARD remote control session active -> defer edge code restart ${target.service} until idle`)
      continue
    }
    const hashBeforeRestart = edgeScriptHash()
    if (hashBeforeRestart !== current) {
      log(`EDGE CODE CHANGING: ${current.slice(0, 12)} -> ${hashBeforeRestart.slice(0, 12)} -> defer restart ${target.service}`)
      continue
    }
    const restart = await restartEdgeService(target.service)
    log(`${target.service} code restart code=${restart.code} ${restart.code === 0 ? '' : restart.out}`)
    if (target.service === 'IHUI-PUBLIC-EDGE') backupReady = restart.code === 0
    if (restart.code === 0) {
      try { writeFileSync(target.state, current, 'utf8') } catch {}
      log(`edge code synced ${current.slice(0, 12)} for ${target.service}`)
    }
  }
  // 2026-12-24：443 常驻转发器 IHUI-EDGE-FRONT 不参与代码 hash 漂移重启（它不随业务代码变），
  // 但被意外停掉时 443 立刻失联，按同一「连续两次确认 stopped 才自愈」口径兜底拉起。
  if (!DRY_RUN) {
    if (isDeployInProgress()) {
      log('deploy in progress -> skip IHUI-EDGE-FRONT state self-heal')
    } else {
      let frontState = await serviceState(FRONT_EDGE_SERVICE)
      if (frontState === 'stopped') {
        await new Promise((r) => setTimeout(r, 1500))
        frontState = await serviceState(FRONT_EDGE_SERVICE)
      }
      if (frontState === 'stopped') {
        log('EDGE WATCH self-heal: IHUI-EDGE-FRONT confirmed stopped -> restart')
        const healedFront = await restartEdgeService(FRONT_EDGE_SERVICE)
        log(`IHUI-EDGE-FRONT self-heal code=${healedFront.code} ${healedFront.code === 0 ? '' : healedFront.out}`)
      } else if (frontState === 'unknown') {
        log('IHUI-EDGE-FRONT state query timed out -> skip self-heal (not treating unknown as stopped)')
      }
    }
  }
}

const LOCK_WAIT_MS = Math.max(0, Number(process.env.IHUI_EDGE_WATCH_LOCK_WAIT_MS ?? 180000) || 0)

async function acquireLockWithWait() {
  if (takeLock()) return true
  const deadline = Date.now() + LOCK_WAIT_MS
  log(`lock busy, waiting up to ${Math.round(LOCK_WAIT_MS / 1000)}s for another watch/build`)
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 3000))
    if (takeLock()) return true
  }
  return false
}

async function main() {
  if (!(await acquireLockWithWait())) { log('skip: another watch/build holds the lock'); return }
  try {
    await syncEdgeScriptVersion()
    let manifest
    try { manifest = JSON.parse(readFileSync(MANIFEST, 'utf8')) } catch { log('skip: manifest unreadable'); return }
    const route = manifest.routes && manifest.routes[ROUTE]
    if (!route) { log('skip: manifest has no home route'); return }
    const expected = [...new Set([...(manifest.coreChunks || []), ...(route.extraChunks || [])])].sort()

    let html
    try {
      const res = await request(ROUTE)
      if (res.status !== 200) { log(`skip: upstream ${res.status}`); return }
      html = res.body
    } catch (err) { log('skip: upstream unreachable ' + err.message); return }

    const actual = chunkScripts(html)
    const chunksSame = actual.length === expected.length && actual.every((u, i) => u === expected[i])
    const activeBuild = readActiveWebBuild()
    const jsStale = !manifestIsFresh(manifest, activeBuild)

    let cssDrift = false
    let cssStale = false
    let cssNote = ''
    try {
      const cssManifest = JSON.parse(readFileSync(CSS_MANIFEST, 'utf8'))
      if (!manifestIsFresh(cssManifest, activeBuild)) {
        cssStale = true
        cssNote = `CSS STALE: manifest builtAt=${cssManifest.builtAt || 'missing'} < active web build ${activeBuild.label}@${activeBuild.mtimeMs ? new Date(activeBuild.mtimeMs).toISOString() : 'unknown'}`
      }
      const cssMeta = cssManifest.routes && cssManifest.routes[ROUTE]
      if (cssMeta && Array.isArray(cssMeta.links) && cssMeta.links.length) {
        const htmlCss = stylesheetLinks(html)
        const sameCss = htmlCss.length === cssMeta.links.length && htmlCss.every((u, i) => u === cssMeta.links[i])
        if (!sameCss) {
          cssDrift = true
          if (!cssNote) cssNote = `CSS DRIFT: upstream ${htmlCss.length} links vs manifest ${cssMeta.links.length}`
        }
      }
    } catch {}

    if (chunksSame && !jsStale && !cssDrift && !cssStale) {
      log(`ok: ${actual.length} chunks + css aligned (builtAt=${manifest.builtAt}, active=${activeBuild.label || 'unknown'})`)
      return
    }

    const reasons = []
    if (!chunksSame) {
      const missing = expected.filter((u) => !actual.includes(u)).length
      reasons.push(`JS DRIFT: upstream ${actual.length} chunks vs manifest ${expected.length} (mismatch ${missing})`)
    }
    if (jsStale) {
      reasons.push(`JS STALE: manifest builtAt=${manifest.builtAt || 'missing'} < active web build ${activeBuild.label}@${activeBuild.mtimeMs ? new Date(activeBuild.mtimeMs).toISOString() : 'unknown'}`)
    }
    if (cssNote) reasons.push(cssNote)
    log(reasons.join('; ') + (DRY_RUN ? ' [DRY_RUN]' : ''))

    if (!chunksSame || jsStale) {
      if (DRY_RUN) {
        log('DRY_RUN would rebuild js')
      } else {
        const built = await run(NODE, [BUILDER], 120000)
        if (built.code !== 0) { log(`js rebuild FAILED code=${built.code} :: ${built.out}`); return }
      }
    }
    if (cssDrift || cssStale) {
      if (DRY_RUN) {
        log('DRY_RUN would rebuild css')
      } else {
        const builtCss = await run(NODE, [CSS_BUILDER], 90000)
        if (builtCss.code !== 0) { log(`css rebuild FAILED code=${builtCss.code} :: ${builtCss.out}`); return }
      }
    }
    if (DRY_RUN) { log('DRY_RUN skipped restart IHUI-PUBLIC-EDGE'); return }
    // 2026-12-21：边缘主程序支持进程内合并包热切换（manifest 落盘后自动清缓存并重新预热），
    // 重建成功后不再重启两个服务，消除原流程约 9 秒的中断窗口；旧版脚本无此标记时仍走重启兜底。
    let hotReloadCapable = false
    try { hotReloadCapable = readFileSync(EDGE_SCRIPT, 'utf8').includes('EDGE_HOT_BUNDLE_RELOAD_V1') } catch {}
    if (hotReloadCapable) {
      log('rebuild ok -> edge hot reload picks up new manifest (no restart)')
    } else {
      let publicReady = false
      for (const serviceName of ['IHUI-PUBLIC-EDGE', LOCAL_EDGE_SERVICE]) {
        if (serviceName === LOCAL_EDGE_SERVICE && !publicReady) {
          log('rebuild ok -> backup IHUI-PUBLIC-EDGE not ready/unhealthy -> skip restarting primary IHUI-LOCAL-EDGE')
          continue
        }
        log(`rebuild ok -> restart ${serviceName}`)
        const restart = await restartEdgeService(serviceName)
        log(`restart ${serviceName} code=${restart.code} ${restart.code === 0 ? '' : restart.out}`)
        if (serviceName === 'IHUI-PUBLIC-EDGE') publicReady = restart.code === 0
      }
    }
    try {
      const next = JSON.parse(readFileSync(MANIFEST, 'utf8'))
      log(`new manifest builtAt=${next.builtAt} core=${next.core} homeHead=${next.routes['/']?.head} homeTail=${next.routes['/']?.tail} homeExtra=${next.routes['/']?.extra}`)
    } catch {}
  } finally {
    releaseLock()
  }
}

main().catch((err) => { log('fatal: ' + (err && err.stack ? err.stack : err)); process.exitCode = 0 })
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
