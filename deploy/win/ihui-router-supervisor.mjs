#!/usr/bin/env node
// 入口路由的常驻监督进程（cluster 主进程）：
// 1. 端口 8801/8802 的监听由 cluster 主进程持有的共享句柄承载，worker 负责业务请求；
// 2. 部署触发「无停机滚动重载」：先起新代码 worker，确认 listening 后才断开旧 worker 的新连接，
//    旧 worker 继续承接已建立的长连接（SSE/WebSocket）并在排空期结束后退出，全程端口不断；
// 3. worker 异常退出时自动拉起新 worker，主进程不退出，端口句柄不丢。
import cluster from 'node:cluster'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const runDir = process.env.IHUI_ROUTER_RUN_DIR || path.join(here, '..', 'run')
const role = process.env.IHUI_ROUTER_RELOAD_ID
  || (process.env.IHUI_BG_ROUTER_PORT === '8801' || process.env.IHUI_BG_STATE ? 'web' : 'api')
const requestFile = path.join(runDir, `router-reload-${role}.request.json`)
const resultFile = path.join(runDir, `router-reload-${role}.result.json`)
const heartbeatFile = path.join(runDir, `router-reload-${role}.heartbeat.json`)
const workerEntry = process.env.IHUI_ROUTER_WORKER_ENTRY || path.join(here, 'ihui-api-router.mjs')
// 旧 worker 先断开共享监听句柄,只把已建立连接(含最长 180s 的 AI 流式/S·S·E 与 WebSocket)
// 自然送完再退出;强制回收上限必须高于路由器长请求超时 180s,否则热重载会截断在途长流。
const drainMs = Math.max(1000, Number(process.env.IHUI_ROUTER_DRAIN_MS || 200000) || 200000)
const startTimeoutMs = Math.max(1000, Number(process.env.IHUI_ROUTER_START_TIMEOUT_MS || 60000) || 60000)
const drainReadyTimeoutMs = Math.max(200, Number(process.env.IHUI_ROUTER_DRAIN_READY_MS || 6000) || 6000)
const pollMs = 400

function log(msg) {
  console.log(`${new Date().toISOString()} [router-supervisor] ${role} ${msg}`)
}

function writeJsonAtomic(file, obj) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const tmp = `${file}.tmp-${process.pid}`
    fs.writeFileSync(tmp, JSON.stringify(obj), 'utf8')
    fs.renameSync(tmp, file)
  } catch (err) {
    log(`write ${path.basename(file)} failed: ${err && err.message}`)
  }
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

cluster.setupPrimary({ exec: workerEntry })

let current = null
let stopping = false
let reloading = false
let lastRequestId = ''
let respawnTimer = null

const staleRequest = readJson(requestFile)
if (staleRequest && staleRequest.id) lastRequestId = String(staleRequest.id)

function writeHeartbeat() {
  writeJsonAtomic(heartbeatFile, {
    role,
    supervisorPid: process.pid,
    workerPid: current && current.process ? current.process.pid : 0,
    updatedAtMs: Date.now(),
  })
}

function spawnWorker(tag) {
  return new Promise((resolve, reject) => {
    let settled = false
    let worker
    try {
      worker = cluster.fork()
    } catch (err) {
      reject(err)
      return
    }
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      cleanup()
      try { worker.process.kill() } catch {}
      reject(new Error(`worker ${tag} start timeout ${startTimeoutMs}ms`))
    }, startTimeoutMs)
    const onListening = () => {
      if (settled) return
      settled = true
      cleanup()
      log(`worker ${tag} listening pid=${worker.process.pid}`)
      resolve(worker)
    }
    const onExit = (code, signal) => {
      if (settled) return
      settled = true
      cleanup()
      reject(new Error(`worker ${tag} exited before listening code=${code} signal=${signal || ''}`))
    }
    const onError = (err) => {
      if (settled) return
      settled = true
      cleanup()
      try { worker.process.kill() } catch {}
      reject(new Error(`worker ${tag} error: ${err && err.message}`))
    }
    const cleanup = () => {
      clearTimeout(timer)
      worker.removeListener('listening', onListening)
      worker.removeListener('exit', onExit)
      worker.removeListener('error', onError)
    }
    worker.once('listening', onListening)
    worker.once('exit', onExit)
    worker.once('error', onError)
  })
}

function retireWorker(oldWorker) {
  if (!oldWorker) return
  const oldPid = oldWorker.process ? oldWorker.process.pid : 0
  const force = setTimeout(() => {
    try {
      if (!oldWorker.isDead()) oldWorker.process.kill()
    } catch {}
  }, drainMs)
  if (force.unref) force.unref()
  oldWorker.once('exit', (code, signal) => {
    clearTimeout(force)
    log(`old worker drained/exited pid=${oldPid} code=${code} signal=${signal || ''}`)
  })
  try {
    oldWorker.disconnect()
    log(`old worker disconnect started pid=${oldPid} drainMs=${drainMs}`)
  } catch (err) {
    log(`old worker disconnect failed pid=${oldPid}: ${err && err.message}`)
    try { oldWorker.process.kill() } catch {}
  }
}

async function ensureCurrent(tag = 'boot') {
  if (stopping || current) return current
  try {
    const worker = await spawnWorker(tag)
    if (stopping) {
      try { worker.process.kill() } catch {}
      return null
    }
    current = worker
    writeHeartbeat()
    return worker
  } catch (err) {
    log(`spawn ${tag} failed: ${err && err.message}`)
    writeHeartbeat()
    if (!stopping && !respawnTimer) {
      respawnTimer = setTimeout(() => {
        respawnTimer = null
        void ensureCurrent('respawn')
      }, 1000)
    }
    return null
  }
}

cluster.on('exit', (worker, code, signal) => {
  const pid = worker.process ? worker.process.pid : 0
  if (current && worker.id === current.id) {
    current = null
    log(`current worker exited unexpectedly pid=${pid} code=${code} signal=${signal || ''}`)
    writeHeartbeat()
    if (!stopping && !respawnTimer) {
      respawnTimer = setTimeout(() => {
        respawnTimer = null
        void ensureCurrent('respawn')
      }, 500)
    }
  }
})

// 通知旧 router worker 进入排空态：所有新响应回 Connection: close，
// 等 drain 前已存在的连接（多半是客户端连接池里的空闲 keep-alive）用完或超时关闭后再断开，
// 避免旧 worker 直接 close 把客户端池里的连接重置成 ECONNRESET。
function drainWorker(oldWorker) {
  return new Promise((resolve) => {
    let finished = false
    let timer = null
    const finish = (reason) => {
      if (finished) return
      finished = true
      clearTimeout(timer)
      oldWorker.removeListener('message', onMessage)
      oldWorker.removeListener('exit', onExit)
      log(`old worker drain ${reason} pid=${oldWorker.process ? oldWorker.process.pid : 0}`)
      resolve(reason)
    }
    const onMessage = (msg) => {
      if (msg && msg.type === 'ihui:router-drain-ready') finish('ready')
    }
    const onExit = () => finish('exited')
    oldWorker.on('message', onMessage)
    oldWorker.once('exit', onExit)
    timer = setTimeout(() => finish('timeout'), drainReadyTimeoutMs)
    try {
      oldWorker.send({ type: 'ihui:router-drain' })
    } catch (err) {
      finish(`send-failed:${err && err.message}`)
    }
  })
}

async function doReload(req) {
  const id = String(req && req.id ? req.id : '')
  if (!id) return
  if (reloading) return
  reloading = true
  const startedAt = Date.now()
  const old = current
  try {
    if (!old) {
      writeJsonAtomic(resultFile, { id, ok: false, error: 'no current worker', atMs: Date.now() })
      return
    }
    let next
    try {
      next = await spawnWorker(`reload:${id}`)
    } catch (err) {
      log(`reload ${id} failed, keeping old worker pid=${old.process ? old.process.pid : 0}: ${err && err.message}`)
      writeJsonAtomic(resultFile, {
        id,
        ok: false,
        error: String((err && err.message) || err),
        keptPid: old.process ? old.process.pid : 0,
        atMs: Date.now(),
      })
      return
    }
    current = next
    const newPid = next.process ? next.process.pid : 0
    const oldPid = old.process ? old.process.pid : 0
    writeHeartbeat()
    await drainWorker(old)
    retireWorker(old)
    writeJsonAtomic(resultFile, {
      id,
      ok: true,
      pid: newPid,
      oldPid,
      costMs: Date.now() - startedAt,
      atMs: Date.now(),
    })
    log(`reload ${id} switched to new worker pid=${newPid} costMs=${Date.now() - startedAt}`)
  } finally {
    reloading = false
  }
}

setInterval(() => {
  if (stopping) return
  writeHeartbeat()
  if (reloading) return
  const req = readJson(requestFile)
  const id = req && req.id ? String(req.id) : ''
  if (!id || id === lastRequestId) return
  lastRequestId = id
  void doReload(req)
}, pollMs).unref()

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.once(sig, () => {
    if (stopping) return
    stopping = true
    log(`shutdown signal ${sig}`)
    // 停机前把心跳 workerPid 清零：否则 12s 新鲜期内若有部署轮次会误以为 supervisor 可热重载，
    // 写请求后干等 75s 才回落，拖慢部署。
    current = null
    writeHeartbeat()
    for (const w of Object.values(cluster.workers || {})) {
      try { w.process.kill() } catch {}
    }
    setTimeout(() => process.exit(0), 200).unref()
  })
}

void ensureCurrent('boot')