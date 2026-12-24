#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//
// ihui-edge-front.mjs —— 443 常驻 TCP 转发器（边缘重启期间入口不断流的“保险丝”）
//
// 立因（2026-12-24）：
//   cloudflared 隧道与 hosts 都指向 127.0.0.1:443 的 IHUI-LOCAL-EDGE。该服务随边缘代码更新
//   被 stop→start 重启（每次 2~5 秒），期间 443 无人监听 ⇒ cloudflared dial refused ⇒ Cloudflare 报错页。
//   本服务只做四层 TCP 透传（不终止 TLS、不解析 HTTP、不缓存、不改写），常驻持有 443：
//     · 主源 127.0.0.1:1443 = IHUI-LOCAL-EDGE（迁到内部端口）
//     · 备源 192.168.1.37:8443 = IHUI-PUBLIC-EDGE（同代码同快照，证书 fast.aizhs.top，cloudflared 免校验可直用）
//   某个源连不上（重启中）时，这条连接自动改走另一个活源；上游恢复后自动切回主源。
//   本脚本自身几乎不随业务代码改动，不需要随边缘代码重启；它只在首次上线/升级时重启一次。
//
// 环境变量：
//   IHUI_EDGE_FRONT_LISTEN             默认 127.0.0.1:443,::1:443（逗号分隔 host:port）
//   IHUI_EDGE_FRONT_BACKENDS           默认 127.0.0.1:1443,192.168.1.37:8443（按优先级从高到低）
//   IHUI_EDGE_FRONT_CONNECT_TIMEOUT_MS 默认 1500（单源建连超时）
//   IHUI_EDGE_FRONT_FIRST_BYTE_TIMEOUT_MS 默认 1800（主源 TCP 已连上但迟迟不回 TLS 首包时的换源超时）
//   IHUI_EDGE_FRONT_FAIL_COOLDOWN_MS   默认 1500（某源失败后暂避时长，避免后续连接反复撞死源）

import net from 'node:net'
import os from 'node:os'
import { pathToFileURL } from 'node:url'

const DEFAULT_LISTEN = '127.0.0.1:443,::1:443'
const DEFAULT_BACKENDS = '127.0.0.1:1443,192.168.1.37:8443'

/** 解析单条 `host:port`（支持 `[::1]:443` 与 `::1:443` 两种写法）。 */
export function parseHostPort(raw) {
  const s = String(raw || '').trim()
  if (!s) return null
  const idx = s.lastIndexOf(':')
  if (idx <= 0) return null
  let host = s.slice(0, idx).trim()
  const port = Number(s.slice(idx + 1))
  if (host.startsWith('[') && host.endsWith(']')) host = host.slice(1, -1)
  if (!host || !Number.isInteger(port) || port <= 0 || port > 65535) return null
  return { host, port }
}

export function parseHostPortList(raw) {
  const out = []
  for (const part of String(raw || '').split(',')) {
    const parsed = parseHostPort(part)
    if (parsed) out.push(parsed)
  }
  return out
}

/**
 * 创建转发器（不自动监听；调用 start() 才开始）。返回：
 *   start() / close() / addresses() / stats() / backends
 */
export function createEdgeFront(options = {}) {
  const env = process.env
  const log = options.log || ((line) => console.log(`${new Date().toISOString()} [edge-front] ${line}`))
  const listenList = options.listen || parseHostPortList(env.IHUI_EDGE_FRONT_LISTEN || DEFAULT_LISTEN)
  const backends = options.backends || parseHostPortList(env.IHUI_EDGE_FRONT_BACKENDS || DEFAULT_BACKENDS)
  const connectTimeoutMs = Math.max(100, Number(options.connectTimeoutMs || env.IHUI_EDGE_FRONT_CONNECT_TIMEOUT_MS || 1500) || 1500)
  const rawFirstByteTimeout = Number(options.firstByteTimeoutMs || env.IHUI_EDGE_FRONT_FIRST_BYTE_TIMEOUT_MS || 1800)
  const firstByteTimeoutMs = Math.max(100, Number.isFinite(rawFirstByteTimeout) ? rawFirstByteTimeout : 1800)
  const rawCooldown = Number(options.failCooldownMs ?? env.IHUI_EDGE_FRONT_FAIL_COOLDOWN_MS ?? 1500)
  const failCooldownMs = Math.max(0, Number.isFinite(rawCooldown) ? rawCooldown : 1500)
  if (!listenList.length) throw new Error('ihui-edge-front: no listen address')
  if (!backends.length) throw new Error('ihui-edge-front: no backend')

  const failUntil = backends.map(() => 0)
  const failLogAt = backends.map(() => 0)
  let lastGood = -1
  let totalConnections = 0
  let failoverConnections = 0
  let failedConnections = 0
  let closed = false
  const clients = new Set()

  const backendLabel = (i) => `${backends[i].host}:${backends[i].port}`

  function markFail(i, reason) {
    failUntil[i] = Date.now() + failCooldownMs
    const now = Date.now()
    if (now - failLogAt[i] > 3000) {
      failLogAt[i] = now
      log(`backend[${i}] ${backendLabel(i)} unavailable (${reason})${lastGood === i ? ' -> failing over' : ''}`)
    }
  }

  function markOk(i) {
    failUntil[i] = 0
    if (lastGood !== i) {
      if (lastGood !== -1) log(`traffic switched to backend[${i}] ${backendLabel(i)}`)
      lastGood = i
    }
  }

  function candidateOrder(now) {
    // 新鲜（不在暂避期）的源按原优先级排前；暂避中的排后但绝不剔除（避免两源都进入暂避期时直接放弃）。
    const fresh = []
    const cooling = []
    for (let i = 0; i < backends.length; i++) (failUntil[i] <= now ? fresh : cooling).push(i)
    return fresh.concat(cooling)
  }

  function handleClient(client) {
    if (closed) { try { client.destroy() } catch {} ; return }
    totalConnections += 1
    clients.add(client)
    // 建好上游前先暂停读取：客户端首包（TLS ClientHello）留在读缓冲里，换源不会丢字节。
    client.pause()
    try { client.setNoDelay(true) } catch {}
    let winner = null
    let finished = false
    let lastErr = ''
    let pending = []
    let attempts = []
    let orderPos = 0
    const order = candidateOrder(Date.now())
    if (order[0] !== 0) failoverConnections += 1

    const clearAttemptTimers = (a) => {
      if (a.connectTimer) { clearTimeout(a.connectTimer); a.connectTimer = null }
      if (a.firstByteTimer) { clearTimeout(a.firstByteTimer); a.firstByteTimer = null }
    }
    const destroyAttempt = (a) => {
      if (a.done) return
      a.done = true
      clearAttemptTimers(a)
      try { a.up.destroy() } catch {}
    }
    const destroyAllAttempts = () => {
      for (const a of attempts) destroyAttempt(a)
      attempts = []
    }
    const cleanup = () => {
      if (finished) return
      finished = true
      clients.delete(client)
      destroyAllAttempts()
    }

    client.on('error', () => cleanup())
    client.on('close', () => cleanup())

    // 选出赢家前统一收集客户端字节并广播给每个已就绪的上游：慢主源继续等，同时并行拉起备源竞速，
    // 任一源先回首个字节就选它，其他源销毁；客户端字节原样重放给后连上的源，不丢也不重复。
    const capture = (chunk) => {
      if (winner || finished) return
      pending.push(chunk)
      for (const a of attempts) {
        if (!a.done && a.ready) { try { a.up.write(chunk) } catch {} }
      }
    }
    client.on('data', capture)

    const giveUp = () => {
      if (finished || winner) return
      failedConnections += 1
      log(`all backends unavailable (${lastErr || 'connect failed'}) -> client closed`)
      cleanup()
      try { client.destroy() } catch {}
    }

    const winAttempt = (attempt, firstChunk) => {
      if (finished || winner || attempt.done) return
      winner = attempt
      attempt.streaming = true
      markOk(attempt.idx)
      for (const a of attempts) {
        clearAttemptTimers(a)
        if (a === attempt) continue
        if (a.timedOut) markFail(a.idx, 'first byte timeout')
        destroyAttempt(a)
      }
      attempts = [attempt]
      client.removeListener('data', capture)
      pending = []
      try { client.write(firstChunk) } catch {}
      try { attempt.up.pipe(client) } catch {}
      try { client.pipe(attempt.up) } catch {}
      if (client.readableEnded) { try { attempt.up.end() } catch {} }
    }

    const startNextAttempt = () => {
      if (finished || winner) return
      if (orderPos >= order.length) {
        if (!attempts.some((a) => !a.done)) giveUp()
        return
      }
      const idx = order[orderPos++]
      const target = backends[idx]
      const attempt = {
        idx, up: null, done: false, ready: false, timedOut: false, streaming: false,
        connectTimer: null, firstByteTimer: null,
      }
      attempts.push(attempt)
      const failAttempt = (reason) => {
        if (attempt.done || winner) return
        attempt.done = true
        clearAttemptTimers(attempt)
        attempts = attempts.filter((a) => a !== attempt)
        lastErr = reason
        markFail(idx, reason)
        try { attempt.up.destroy() } catch {}
        if (finished || winner) return
        if (attempts.some((a) => !a.done)) {
          if (orderPos < order.length) startNextAttempt()
          return
        }
        startNextAttempt()
      }
      try {
        attempt.up = net.connect({ host: target.host, port: target.port })
      } catch (err) {
        attempt.done = true
        attempts = attempts.filter((a) => a !== attempt)
        lastErr = err && err.code ? err.code : 'connect'
        markFail(idx, lastErr)
        if (attempts.some((a) => !a.done)) { if (orderPos < order.length) startNextAttempt(); return }
        startNextAttempt()
        return
      }
      const up = attempt.up
      attempt.connectTimer = setTimeout(() => {
        if (attempt.done || attempt.ready || winner) return
        failAttempt('connect timeout')
      }, connectTimeoutMs)
      up.on('error', (err) => {
        if (attempt.streaming) {
          if (winner === attempt) { try { client.destroy() } catch {} }
          return
        }
        failAttempt(err && err.code ? err.code : 'connect error')
      })
      up.on('close', () => {
        if (attempt.streaming) return // 交给 up.pipe(client) 优雅结束，避免截断最后一段响应
        if (!attempt.done) failAttempt('closed before response')
      })
      up.on('connect', () => {
        if (attempt.done || finished || winner) { destroyAttempt(attempt); return }
        attempt.ready = true
        if (attempt.connectTimer) { clearTimeout(attempt.connectTimer); attempt.connectTimer = null }
        try { up.setNoDelay(true) } catch {}
        try { up.setKeepAlive(true, 30000) } catch {}
        // 先挂首字节监听再回放/开始广播，避免响应先到被错过。
        up.once('data', (firstChunk) => winAttempt(attempt, firstChunk))
        attempt.firstByteTimer = setTimeout(() => {
          if (attempt.done || winner) return
          attempt.timedOut = true
          // 不杀掉慢源，只并行启动下一源竞速：备源也慢/不可达时慢主源仍可胜出，避免高负载下把慢误判成死。
          startNextAttempt()
        }, firstByteTimeoutMs)
        for (const chunk of pending) {
          try { up.write(chunk) } catch {}
        }
        try { client.resume() } catch {}
      })
    }

    startNextAttempt()
  }

  const servers = []
  const addresses = []

  function createListener(addr) {
    const server = net.createServer({ allowHalfOpen: false }, handleClient)
    let attempts = 0
    server.on('error', (err) => {
      const code = err && err.code ? err.code : 'error'
      // 首次切换上线时旧进程可能还没释放端口：短间隔重试，避免转发器一启动就退出。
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
      log(`listening ${a && typeof a === 'object' ? a.address : addr.host}:${a && typeof a === 'object' ? a.port : addr.port} -> ${backends.map((_, i) => backendLabel(i)).join(', ')}`)
    })
    servers.push(server)
    return server
  }

  function listenOptions(addr) {
    // `::` 通配时必须 ipv6Only，否则会和单独绑定的 IPv4 地址（如 192.168.1.37）争抢同一端口。
    if (addr.host === '::') return { host: addr.host, port: addr.port, ipv6Only: true }
    return { host: addr.host, port: addr.port }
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
          if ((code === 'EADDRINUSE' || code === 'EADDRNOTAVAIL') && !closed) return // 重试由 createListener 的定时器接管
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
    backends,
    start,
    close,
    addresses: () => addresses.slice(),
    unref() { for (const s of servers) { try { s.unref() } catch {} } },
    stats: () => ({ totalConnections, failoverConnections, failedConnections, lastGood }),
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  // 与 ihui-local-edge.mjs 同口径：边缘进程提为 High 优先级（非实时），避免被构建压到抖动。
  try { os.setPriority(process.pid, -10) } catch {}
  const front = createEdgeFront()
  front.start().catch((err) => {
    console.error(`${new Date().toISOString()} [edge-front] fatal: ${err && err.stack ? err.stack : err}`)
    process.exit(1)
  })
  const shutdown = (signal) => {
    console.log(`${new Date().toISOString()} [edge-front] ${signal} -> closing listeners`)
    try { front.close() } catch {}
    setTimeout(() => process.exit(0), 200).unref()
  }
  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGBREAK', () => shutdown('SIGBREAK'))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
