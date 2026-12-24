import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const SUPERVISOR = path.join(ROOT, 'deploy', 'win', 'ihui-router-supervisor.mjs')
const DEPLOY_SCRIPT = path.join(ROOT, 'deploy', 'win', 'ihui-deploy.ps1')

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer()
    s.on('error', reject)
    s.listen(0, '127.0.0.1', () => {
      const port = s.address().port
      s.close(() => resolve(port))
    })
  })
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)) }

async function waitFor(fn, timeoutMs = 15000, intervalMs = 100) {
  const deadline = Date.now() + timeoutMs
  let lastErr = null
  while (Date.now() < deadline) {
    try {
      const v = await fn()
      if (v) return v
    } catch (err) { lastErr = err }
    await sleep(intervalMs)
  }
  throw new Error(`waitFor timeout${lastErr ? `: ${lastErr.message}` : ''}`)
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { timeout: 1500 }, (res) => {
      let body = ''
      res.setEncoding('utf8')
      res.on('data', (c) => { body += c })
      res.on('end', () => {
        if (res.statusCode !== 200) return reject(new Error(`status ${res.statusCode}`))
        try { resolve(JSON.parse(body)) } catch (err) { reject(err) }
      })
    })
    req.on('timeout', () => req.destroy(new Error('timeout')))
    req.on('error', reject)
  })
}

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch { return null }
}

test('router supervisor 滚动重载期间端口零中断，坏代码不伤旧 worker', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-router-sup-'))
  const port = await freePort()
  const versionFile = path.join(dir, 'version.txt')
  const runDir = path.join(dir, 'run')
  fs.mkdirSync(runDir, { recursive: true })
  fs.writeFileSync(versionFile, 'v1')
  const workerFile = path.join(dir, 'worker.mjs')
  fs.writeFileSync(workerFile, `
import http from 'node:http'
import fs from 'node:fs'
const ver = fs.readFileSync(${JSON.stringify(versionFile)}, 'utf8').trim()
if (ver === 'bad') process.exit(2)
const sockets = new Set()
let draining = false
let drainPending = null
let drainReadySent = false
function signalReady() {
  if (!draining || drainReadySent) return
  if (drainPending && drainPending.size > 0) return
  drainReadySent = true
  try { if (typeof process.send === 'function') process.send({ type: 'ihui:router-drain-ready' }) } catch {}
}
process.on('message', (msg) => {
  if (!msg || msg.type !== 'ihui:router-drain' || draining) return
  draining = true
  server.keepAliveTimeout = 1
  drainPending = new Set(sockets)
  signalReady()
})
const server = http.createServer((req, res) => {
  const headers = { 'content-type': 'application/json' }
  if (draining) headers.connection = 'close'
  res.writeHead(200, headers)
  res.end(JSON.stringify({ ver, pid: process.pid }))
})
server.on('connection', (socket) => {
  sockets.add(socket)
  socket.on('close', () => {
    sockets.delete(socket)
    if (drainPending && drainPending.delete(socket)) signalReady()
  })
})
server.listen(${port}, '127.0.0.1')
`)
  const requestFile = path.join(runDir, 'router-reload-test.request.json')
  const resultFile = path.join(runDir, 'router-reload-test.result.json')
  const heartbeatFile = path.join(runDir, 'router-reload-test.heartbeat.json')
  const child = spawn(process.execPath, [SUPERVISOR], {
    env: {
      ...process.env,
      IHUI_ROUTER_RUN_DIR: runDir,
      IHUI_ROUTER_RELOAD_ID: 'test',
      IHUI_ROUTER_WORKER_ENTRY: workerFile,
      IHUI_ROUTER_DRAIN_MS: '1500',
      IHUI_ROUTER_START_TIMEOUT_MS: '5000',
      IHUI_ROUTER_DRAIN_READY_MS: '3000',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let logs = ''
  child.stdout.on('data', (d) => { logs += d })
  child.stderr.on('data', (d) => { logs += d })
  try {
    await waitFor(async () => {
      const hb = readJson(heartbeatFile)
      return hb && hb.workerPid > 0 ? hb : null
    })
    const first = await getJson(`http://127.0.0.1:${port}/`)
    assert.equal(first.ver, 'v1')

    // 开始持续请求，覆盖整段重载切换
    let probing = true
    let total = 0
    let fails = 0
    const failDetails = []
    const vers = new Set()
    const probe = (async () => {
      while (probing) {
        total += 1
        try {
          const r = await getJson(`http://127.0.0.1:${port}/`)
          vers.add(r.ver)
        } catch (err) { fails += 1; failDetails.push(String(err && (err.code || err.message) || err)) }
        await sleep(8)
      }
    })()

    fs.writeFileSync(versionFile, 'v2')
    fs.writeFileSync(requestFile, JSON.stringify({ id: 'r2', atMs: Date.now() }))
    const res2 = await waitFor(() => {
      const r = readJson(resultFile)
      return r && r.id === 'r2' ? r : null
    })
    assert.equal(res2.ok, true, logs)
    assert.notEqual(res2.pid, first.pid)
    const second = await waitFor(async () => {
      const r = await getJson(`http://127.0.0.1:${port}/`)
      return r.ver === 'v2' ? r : null
    })
    assert.equal(second.ver, 'v2')

    // 坏代码：新 worker 起不来，旧 worker 保持在线，重载结果如实报失败
    fs.writeFileSync(versionFile, 'bad')
    fs.writeFileSync(requestFile, JSON.stringify({ id: 'r3', atMs: Date.now() }))
    const res3 = await waitFor(() => {
      const r = readJson(resultFile)
      return r && r.id === 'r3' ? r : null
    })
    assert.equal(res3.ok, false, logs)
    const still = await getJson(`http://127.0.0.1:${port}/`)
    assert.equal(still.ver, 'v2')
    assert.equal(still.pid, second.pid)

    // 恢复后再重载应成功
    fs.writeFileSync(versionFile, 'v3')
    fs.writeFileSync(requestFile, JSON.stringify({ id: 'r4', atMs: Date.now() }))
    const res4 = await waitFor(() => {
      const r = readJson(resultFile)
      return r && r.id === 'r4' ? r : null
    })
    assert.equal(res4.ok, true, logs)
    await waitFor(async () => {
      const r = await getJson(`http://127.0.0.1:${port}/`)
      return r.ver === 'v3' ? r : null
    })

    probing = false
    await probe
    assert.equal(fails, 0, `滚动重载期间不允许一次请求失败: ${fails}/${total} details=${JSON.stringify(failDetails)}`)
    assert.ok(vers.has('v1') && vers.has('v2') && vers.has('v3'))
  } finally {
    try { child.kill() } catch {}
    await sleep(400)
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch {}
  }
})

test('部署脚本接线：router 哈希变化优先走 supervisor 零停机滚动重载，保留旧重启回落', () => {
  const src = fs.readFileSync(DEPLOY_SCRIPT, 'utf8')
  const start = src.indexOf('function Invoke-EntryLayerRefresh')
  assert.ok(start > 0)
  const block = src.slice(start, start + 9000)
  assert.match(block, /router-reload-\$role\.heartbeat\.json/)
  assert.match(block, /router-reload-\$role\.request\.json/)
  assert.match(block, /无停机滚动重载/)
  assert.ok(block.indexOf('router-reload-$role.heartbeat.json') < block.indexOf('Restart-IhuiService -Name $t.Name'), '必须先尝试 supervisor 滚动重载，再回落旧重启通道')
  assert.match(block, /Restart-IhuiService -Name \$t\.Name/)
  assert.ok(fs.existsSync(SUPERVISOR), 'supervisor 脚本必须在位')
  const hashBlock = src.slice(src.indexOf('function Get-EntryLayerHash'), start)
  assert.match(hashBlock, /ihui-router-supervisor\.mjs/)
})