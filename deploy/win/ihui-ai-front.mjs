#!/usr/bin/env node
// ihui-ai-front.mjs —— AI 服务(8803)常驻 TCP 转发器（重启期间请求排队等待，不返回 502）
//
// 立因：IHUI-AI-SERVICE 在部署刷新代码时由 NSSM stop→start（约 15~20s），期间 8803 无监听，
// 所有经 Next 重写与本地直连的 /api/llm、/api/v1/ai 等请求直接连接失败 ⇒ 用户看到报错。
// 本服务常驻持有 127.0.0.1:8803，把连接透传到 AI 后端(默认 127.0.0.1:8813)；后端重启时
// 新连接先暂停读取客户端数据并排队重连（默认最多 90s），后端就绪后原样转发，不丢请求。
//
// 环境变量：
//   IHUI_AI_FRONT_LISTEN           默认 127.0.0.1:8803
//   IHUI_AI_FRONT_BACKEND          默认 127.0.0.1:8813
//   IHUI_AI_FRONT_RETRY_WINDOW_MS  默认 90000（后端不可用时单连接最长排队时长；后端冷启动实测偶发超过 45s）
//   IHUI_AI_FRONT_RETRY_DELAY_MS   默认 150（重连间隔）
//   IHUI_AI_FRONT_CONNECT_TIMEOUT_MS 默认 1500（单次建连超时）

import net from 'node:net'
import os from 'node:os'
import { pathToFileURL } from 'node:url'
import { parseHostPort, parseHostPortList } from './ihui-edge-front.mjs'

const DEFAULT_LISTEN = '127.0.0.1:8803'
const DEFAULT_BACKEND = '127.0.0.1:8813'

function normalizeListen(raw) {
  if (Array.isArray(raw)) return raw
  if (raw && typeof raw === 'object' && raw.host !== undefined) return [raw]
  return parseHostPortList(raw || DEFAULT_LISTEN)
}

function normalizeBackend(raw) {
  if (raw && typeof raw === 'object' && raw.host !== undefined) return raw
  return parseHostPort(raw || DEFAULT_BACKEND)
}

export function createAiFront(options = {}) {
  const env = process.env
  const log = options.log || ((line) => console.log(`${new Date().toISOString()} [ai-front] ${line}`))
  const listenList = normalizeListen(options.listen ?? env.IHUI_AI_FRONT_LISTEN ?? DEFAULT_LISTEN)
  const backend = normalizeBackend(options.backend ?? env.IHUI_AI_FRONT_BACKEND ?? DEFAULT_BACKEND)
  const retryWindowMs = Math.max(0, Number(options.retryWindowMs ?? env.IHUI_AI_FRONT_RETRY_WINDOW_MS ?? 90000) || 0)
  const retryDelayMs = Math.max(20, Number(options.retryDelayMs ?? env.IHUI_AI_FRONT_RETRY_DELAY_MS ?? 150) || 150)
  const connectTimeoutMs = Math.max(100, Number(options.connectTimeoutMs ?? env.IHUI_AI_FRONT_CONNECT_TIMEOUT_MS ?? 1500) || 1500)
  if (!listenList.length) throw new Error('ihui-ai-front: no listen address')
  if (!backend) throw new Error('ihui-ai-front: no backend')

  let closed = false
  let totalConnections = 0
  let heldConnections = 0
  let failedConnections = 0
  let lastUnavailableLogAt = 0
  const clients = new Set()
  const servers = []
  const addresses = []

  function handleClient(client) {
    if (closed) { try { client.destroy() } catch {} ; return }
    totalConnections += 1
    clients.add(client)
    try { client.setNoDelay(true) } catch {}
    // 建好上游前先暂停读取：客户端请求数据留在读缓冲，排队重试不会丢首包。
    client.pause()
    const deadline = Date.now() + retryWindowMs
    let finished = false
    let attemptSeq = 0
    let current = null
    let retryTimer = null
    let connectTimer = null
    let announcedHold = false
    let holdStartedAt = 0

    const clearTimers = () => {
      if (retryTimer) { clearTimeout(retryTimer); retryTimer = null }
      if (connectTimer) { clearTimeout(connectTimer); connectTimer = null }
    }
    const finish = (destroyClient) => {
      if (finished) return
      finished = true
      clearTimers()
      clients.delete(client)
      if (current) { try { current.destroy() } catch {} }
      if (destroyClient) { try { client.destroy() } catch {} }
    }
    client.on('error', () => finish(true))
    client.on('close', () => finish(false))

    const fail = (reason) => {
      if (finished) return
      failedConnections += 1
      log(`backend ${backend.host}:${backend.port} unavailable for ${retryWindowMs}ms (${reason || 'connect failed'}) -> client closed`)
      finish(true)
    }

    const scheduleRetry = (reason) => {
      if (finished) return
      if (Date.now() >= deadline) { fail(reason); return }
      if (!announcedHold) {
        announcedHold = true
        heldConnections += 1
        holdStartedAt = Date.now()
        if (holdStartedAt - lastUnavailableLogAt > 5000) {
          lastUnavailableLogAt = holdStartedAt
          log(`backend ${backend.host}:${backend.port} unavailable (${reason || 'connect failed'}) -> holding requests up to ${retryWindowMs}ms`)
        }
      }
      if (retryTimer) return
      retryTimer = setTimeout(() => {
        retryTimer = null
        openBackend()
      }, retryDelayMs)
    }

    function openBackend() {
      if (finished) return
      if (Date.now() >= deadline) { fail('retry window exhausted'); return }
      const my = ++attemptSeq
      let phase = 'connecting'
      let up
      try {
        up = net.connect({ host: backend.host, port: backend.port })
      } catch (err) {
        scheduleRetry(err && err.code ? err.code : 'connect error')
        return
      }
      current = up
      connectTimer = setTimeout(() => {
        if (finished || my !== attemptSeq || phase !== 'connecting') return
        phase = 'done'
        try { up.destroy() } catch {}
        scheduleRetry('connect timeout')
      }, connectTimeoutMs)
      const attemptFailed = (reason) => {
        if (finished || my !== attemptSeq || phase !== 'connecting') return
        phase = 'done'
        if (connectTimer) { clearTimeout(connectTimer); connectTimer = null }
        try { up.destroy() } catch {}
        scheduleRetry(reason)
      }
      up.on('error', (err) => {
        if (phase === 'connecting') { attemptFailed(err && err.code ? err.code : 'connect error'); return }
        if (my === attemptSeq && !finished) finish(true)
      })
      up.on('close', () => {
        if (phase === 'connecting') attemptFailed('closed before connect')
      })
      up.once('connect', () => {
        if (finished || my !== attemptSeq || phase !== 'connecting') { try { up.destroy() } catch {} ; return }
        phase = 'streaming'
        if (connectTimer) { clearTimeout(connectTimer); connectTimer = null }
        try { up.setNoDelay(true) } catch {}
        try { up.setKeepAlive(true, 30000) } catch {}
        if (announcedHold) log(`backend ready -> released queued request after ${Date.now() - holdStartedAt}ms`)
        try { client.pipe(up) } catch {}
        try { up.pipe(client) } catch {}
        try { client.resume() } catch {}
        if (client.readableEnded) { try { up.end() } catch {} }
      })
    }

    openBackend()
  }

  function listenOptions(addr) {
    return { host: addr.host, port: addr.port }
  }

  function createListener(addr) {
    const server = net.createServer({ allowHalfOpen: false }, handleClient)
    let attempts = 0
    server.on('error', (err) => {
      const code = err && err.code ? err.code : 'error'
      if ((code === 'EADDRINUSE' || code === 'EADDRNOTAVAIL') && attempts < 240 && !closed) {
        attempts += 1
        if (attempts === 1 || attempts % 20 === 0) log(`listen ${addr.host}:${addr.port} ${code}, retrying...`)
        setTimeout(() => {
          if (closed) return
          try { server.listen(listenOptions(addr)) } catch {}
        }, 250)
        return
      }
      log(`listen ${addr.host}:${addr.port} failed: ${code} ${err && err.message ? err.message : ''}`)
    })
    server.on('listening', () => {
      const a = server.address()
      if (a && typeof a === 'object' && !addresses.some((x) => x.host === a.address && x.port === a.port)) {
        addresses.push({ host: a.address, port: a.port })
      }
      log(`listening ${a && typeof a === 'object' ? a.address : addr.host}:${a && typeof a === 'object' ? a.port : addr.port} -> ${backend.host}:${backend.port}`)
    })
    servers.push(server)
    return server
  }

  function start() {
    return new Promise((resolve, reject) => {
      let pending = listenList.length
      let failed = false
      const settle = () => {
        pending -= 1
        if (pending === 0 && !failed) resolve()
      }
      for (const addr of listenList) {
        const server = createListener(addr)
        const onError = (err) => {
          const code = err && err.code ? err.code : 'error'
          if ((code === 'EADDRINUSE' || code === 'EADDRNOTAVAIL') && !closed) return
          if (failed) return
          failed = true
          reject(err)
        }
        server.once('error', onError)
        server.once('listening', () => {
          server.removeListener('error', onError)
          settle()
        })
        server.listen(listenOptions(addr))
      }
      if (!listenList.length) resolve()
    })
  }

  function close() {
    closed = true
    for (const s of servers) { try { s.close() } catch {} }
    for (const c of Array.from(clients)) { try { c.destroy() } catch {} }
  }

  return {
    backend,
    start,
    close,
    addresses: () => addresses.slice(),
    stats: () => ({ totalConnections, heldConnections, failedConnections, activeConnections: clients.size }),
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  // 与入口转发器同口径：高优先级，避免并发构建把 AI 入口转发饿死。
  try { os.setPriority(process.pid, -10) } catch {}
  const front = createAiFront()
  front.start().catch((err) => {
    console.error(`${new Date().toISOString()} [ai-front] fatal: ${err && err.stack ? err.stack : err}`)
    process.exit(1)
  })
  const shutdown = (signal) => {
    console.log(`${new Date().toISOString()} [ai-front] ${signal} -> closing listeners`)
    try { front.close() } catch {}
    setTimeout(() => process.exit(0), 200).unref()
  }
  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGBREAK', () => shutdown('SIGBREAK'))
}