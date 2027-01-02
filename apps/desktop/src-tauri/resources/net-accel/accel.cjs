// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use strict'

/**
 * IHUI 本地 8K 加速器（Node 版，原 8k_accel.py v5 的等价移植，零第三方依赖）。
 *
 * 工作方式：mihomo 把 googlevideo.com 的 HTTPS 流量送到本机 127.0.0.1:<listen>。
 * 本进程在本地用「本机专属 leaf 证书」终结 TLS，把视频请求拆成 1MiB 小块，经
 * 127.0.0.1:<ports.txt 里 40 个专属端口>（一节点一端口，CONNECT 隧道 + TLS 到 googlevideo）
 * 按每节点 3 路并发预取（默认 120 块窗口），预取块落临时磁盘缓存、进程内不攒 1MiB 大块，
 * 播放时按 128KiB 小块边读边回传；空闲通道 3 秒放开连接、无播放 15 秒清理缓存与全部连接。块就绪即顺序流式回给播放器/下载器。
 * 端口健康管理：连续失败/403/502 的端口会被隔离冷却（最长 90 秒），自动换健康端口重试；
 * 没有在线客户端时停止预取，不空烧带宽。
 *
 * 用法：node accel.cjs --data <数据目录> --listen 18899
 * 读取：<data>/ports.txt、<data>/leaf.crt、<data>/leaf.key；追加日志到 <data>/accel.log
 */
const fs = require('node:fs')
const fsp = require('node:fs/promises')
const http = require('node:http')
const net = require('node:net')
const path = require('node:path')
const tls = require('node:tls')

// ---------- 参数 ----------
function parseArgs(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (!a.startsWith('--')) continue
    const k = a.slice(2)
    const next = argv[i + 1]
    if (next === undefined || next.startsWith('--')) out[k] = 'true'
    else {
      out[k] = next
      i++
    }
  }
  return out
}
const args = parseArgs(process.argv.slice(2))
const DATA = path.resolve(args.data || __dirname)
const LISTEN_PORT = Number(args.listen || 18899)
const FALLBACK_PORT = Number(args['fallback-port'] || 17891)
const BLOCK = 1024 * 1024
const LANE_MULT = Math.max(1, Number.parseInt(args['lanes-mult'] || '3', 10) || 3)
const AHEAD_REQUESTED = Math.max(1, Number.parseInt(args['ahead-blocks'] || '120', 10) || 120)
const LOG = path.join(DATA, 'accel.log')
// 预取块落盘缓存：1MiB 分块不再常驻 Node 堆，120 路并发时进程内存保持很小；退出/重启自动清空
const BLOCK_DIR = path.join(DATA, 'block-cache')
// 空闲标记：无播放并回收完连接后写入，桌面端看门狗看到后把本进程工作集还给系统（空闲常驻内存近 0）
const IDLE_FILE = path.join(DATA, '.accel-idle')
let idleMarked = false
let idleTimer = null
try {
  fs.rmSync(BLOCK_DIR, { recursive: true, force: true })
} catch {
  /* ignore */
}
try {
  fs.rmSync(IDLE_FILE, { force: true })
} catch {
  /* ignore */
}
process.on('exit', () => {
  try {
    fs.rmSync(BLOCK_DIR, { recursive: true, force: true })
  } catch {
    /* ignore */
  }
  try {
    fs.rmSync(IDLE_FILE, { force: true })
  } catch {
    /* ignore */
  }
})
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const CR_RE = /bytes\s+(\d+)-(\d+)\/(\d+|\*)/

let PORTS = []
try {
  PORTS = fs
    .readFileSync(path.join(DATA, 'ports.txt'), 'utf8')
    .split(/\s+/)
    .map((x) => parseInt(x, 10))
    .filter((x) => Number.isFinite(x))
} catch {
  PORTS = []
}
// WARP 免费身份对「单连接」限速约 2~3Mbps，但同一节点开多条并发连接可叠加；
// 每节点 3 路（40 节点=120 路）把全部实测可用节点聚合起来，持续吞吐约 84.7Mbps（8K 片源约 45.4Mbps），
// 比 160 路少 40 条 TLS 连接和 40MiB 预取窗口，峰值内存更低且仍保留足够余量。
const LANES = Math.max(PORTS.length * LANE_MULT, 1)
const AHEAD_BLOCKS = Math.max(LANES, AHEAD_REQUESTED)
const ACTIVE_FILE = path.join(DATA, 'clean-ports.txt')
let ACTIVE_PORTS = PORTS.slice()
function refreshActivePorts() {
  try {
    if (!fs.existsSync(ACTIVE_FILE)) {
      ACTIVE_PORTS = PORTS.slice()
      return
    }
    const raw = fs.readFileSync(ACTIVE_FILE, 'utf8').trim()
    if (!raw) {
      ACTIVE_PORTS = PORTS.slice()
      return
    }
    const allowed = new Set(PORTS)
    const next = [...new Set(raw.split(/[\s,]+/).map((x) => parseInt(x, 10)).filter((x) => allowed.has(x)))]
    if (next.length) ACTIVE_PORTS = next
  } catch {
    ACTIVE_PORTS = PORTS.slice()
  }
}
refreshActivePorts()
setInterval(refreshActivePorts, 2000).unref?.()

// clean-nodes.json：免验证入口解析出的 8K 视频/音轨签名直链（按 itag+clen+lmt 匹配）。
// 2027-01 实测同一签名直链可跨 WARP 出口节点下载并返回 206，所以下载加速池
// （clean-ports.txt）可以包含被 YouTube 验证拦过但下载很快的节点；这里保留入口直链
// 一是用于识别本影院 8K 轨道键，二是在有对应端口直链时优先使用（没有则直接用入口直链）。
const NODES_FILE = path.join(DATA, 'clean-nodes.json')
let PORT_ALT = new Map()
let ALT_KEYS = new Set()
function parseAltUrl(raw) {
  try {
    const u = new URL(raw)
    // 同一视频每次 InnerTube 解析出的 id=o-... 会变，不能拿 id 当键；
    // itag(轨道) + clen(字节数) + lmt(内容修改时间) 才是同一片源跨节点的稳定指纹。
    const itag = u.searchParams.get('itag') || ''
    const clen = u.searchParams.get('clen') || ''
    const lmt = u.searchParams.get('lmt') || ''
    const id = u.searchParams.get('id') || ''
    if (!itag || (!clen && !id)) return null
    return {
      key: clen && lmt ? `${itag}\0${clen}\0${lmt}` : `${id}\0${itag}`,
      host: u.hostname,
      path: u.pathname + (u.search || ''),
      expire: Number(u.searchParams.get('expire') || 0),
    }
  } catch {
    return null
  }
}
function altKeyOf(raw) {
  try {
    const u = new URL(raw)
    const itag = u.searchParams.get('itag') || ''
    const clen = u.searchParams.get('clen') || ''
    const lmt = u.searchParams.get('lmt') || ''
    const id = u.searchParams.get('id') || ''
    if (!itag) return ''
    return clen && lmt ? `${itag}\0${clen}\0${lmt}` : id ? `${id}\0${itag}` : ''
  } catch {
    return ''
  }
}
function refreshAltUrls() {
  try {
    if (!fs.existsSync(NODES_FILE)) {
      PORT_ALT = new Map()
      ALT_KEYS = new Set()
      return
    }
    const arr = JSON.parse(fs.readFileSync(NODES_FILE, 'utf8'))
    const next = new Map()
    for (const n of Array.isArray(arr) ? arr : []) {
      const p = Number(n && n.port)
      if (!Number.isFinite(p)) continue
      const m = new Map()
      for (const k of ['videoUrl', 'audioUrl']) {
        const a = parseAltUrl((n && n[k]) || '')
        if (a) m.set(a.key, a)
      }
      if (m.size) next.set(p, m)
    }
    PORT_ALT = next
    const ks = new Set()
    for (const m of next.values()) for (const k of m.keys()) ks.add(k)
    if (ks.size !== ALT_KEYS.size || [...ks].some((k) => !ALT_KEYS.has(k))) {
      log(`alt map refreshed ports=${next.size} keys=${ks.size}`)
    }
    ALT_KEYS = ks
  } catch {
    /* 文件正在写入/暂不可读时保留上一份，不影响转发 */
  }
}
refreshAltUrls()
setInterval(refreshAltUrls, 2000).unref?.()

function log(...parts) {
  try {
    const d = new Date()
    const ts = [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':')
    fs.appendFileSync(LOG, `${ts} ${parts.map((x) => String(x)).join(' ')}\n`)
  } catch {
    /* 日志写失败不影响转发 */
  }
}
const nowSec = () => Date.now() / 1000
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function anyLiveClient() {
  if (passthroughActive > 0) return true
  for (const e of entries.values()) if (e.clients > 0) return true
  return false
}
function markAccelActive() {
  if (idleTimer) {
    clearTimeout(idleTimer)
    idleTimer = null
  }
  if (idleMarked) {
    idleMarked = false
    try {
      fs.rmSync(IDLE_FILE, { force: true })
    } catch {
      /* ignore */
    }
  }
}
function markAccelIdle() {
  idleMarked = true
  try {
    fs.writeFileSync(IDLE_FILE, String(Date.now()))
  } catch {
    /* ignore */
  }
}
// 空闲去抖：确认没有任何在线播放后再 GC，随后写空闲标记让桌面端裁剪工作集
function scheduleIdleGc() {
  if (idleMarked || idleTimer) return
  idleTimer = setTimeout(() => {
    idleTimer = null
    if (anyLiveClient() || inFlightTasks > 0 || allConns.size > 0) return
    if (typeof global.gc === 'function') {
      try {
        global.gc()
      } catch {
        /* ignore */
      }
    }
    markAccelIdle()
  }, 1200)
  idleTimer.unref?.()
}

// ---------- 端口健康 ----------
const ph = new Map()
for (const p of PORTS) ph.set(p, { fails: 0, badUntil: 0, busy: 0, last: 0, ok: 0, fail: 0 })
let portRr = 0

function pickPort(exclude) {
  const now = nowSec()
  const n = ACTIVE_PORTS.length
  if (!n) return null
  let best = null
  for (let i = 0; i < n; i++) {
    const p = ACTIVE_PORTS[(portRr + i) % n]
    if (exclude && exclude.has(p)) continue
    const h = ph.get(p)
    if (h.badUntil > now) continue
    const score = [h.busy, h.last, (i + portRr) % n]
    if (
      best === null ||
      score[0] < best.score[0] ||
      (score[0] === best.score[0] &&
        (score[1] < best.score[1] || (score[1] === best.score[1] && score[2] < best.score[2])))
    ) {
      best = { score, p }
    }
  }
  if (!best) return null
  portRr = (portRr + 1) % n
  const h = ph.get(best.p)
  h.busy += 1
  h.last = now
  return best.p
}
// 每个通道固定归属一个节点端口（active 端口按通道号均分），避免每取一块就换端口、
// 换一次新建一条 TLS 连接并在通道内留下永不关闭的旧连接。出问题时才临时换健康端口。
function claimLanePort(lid, tried) {
  const n = ACTIVE_PORTS.length
  if (!n) return null
  const home = ACTIVE_PORTS[lid % n]
  if (home !== undefined && !(tried && tried.has(home))) {
    const h = ph.get(home)
    const now = nowSec()
    if (h && h.badUntil <= now) {
      h.busy += 1
      h.last = now
      return home
    }
  }
  return pickPort(tried)
}
function portRelease(p, ok, hard = false) {
  const now = nowSec()
  const h = ph.get(p)
  if (!h) return
  h.busy = Math.max(0, h.busy - 1)
  if (ok) {
    h.fails = 0
    h.ok += 1
  } else {
    h.fails += 1
    h.fail += 1
    if (hard || h.fails >= 2) {
      h.badUntil = now + Math.min(90, 8 * h.fails + (hard ? 25 : 0))
      h.fails = 0
    }
  }
}

// ---------- 分块任务表 ----------
const entries = new Map()
const allConns = new Set() // 所有 lane 建立的上游 TLS 连接，空闲时统一回收释放原生内存
let inFlightTasks = 0 // 已领取但还没收尾的通道任务数；>0 说明后台取块/重试还没停，不能裁剪工作集
let passthroughActive = 0 // 普通 googlevideo 透传中的请求数；透传期间同样不能判定为空闲
function getEntry(url, host, path) {
  let e = entries.get(url)
  if (!e) {
    e = {
      url,
      host,
      path,
      altKey: altKeyOf(url),
      blocks: new Map(),
      cacheDir: null,
      claimed: new Set(),
      claimT: new Map(),
      tries: new Map(),
      total: null,
      play: 0,
      ctype: 'video/mp4',
      last: nowSec(),
      lastClient: nowSec(),
      clients: 0,
      dead: false,
    }
    entries.set(url, e)
  }
  return e
}

let entrySeq = 0
const entryIds = new WeakMap()
function idOf(e) {
  let id = entryIds.get(e)
  if (!id) {
    id = ++entrySeq
    entryIds.set(e, id)
  }
  return id
}
function cmpCand(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] < b[i]) return -1
    if (a[i] > b[i]) return 1
  }
  return 0
}

// ---------- 分块磁盘缓存（把内存缓冲降到几十 KB/连接级别） ----------
function blockFilePath(e, idx) {
  if (!e.cacheDir) {
    fs.mkdirSync(BLOCK_DIR, { recursive: true })
    e.cacheDir = path.join(BLOCK_DIR, `e-${process.pid}-${idOf(e)}`)
    fs.mkdirSync(e.cacheDir, { recursive: true })
  }
  return path.join(e.cacheDir, `${idx}.bin`)
}

function dropBlock(e, idx) {
  const b = e.blocks.get(idx)
  if (!b) return
  e.blocks.delete(idx)
  if (b.path) fs.unlink(b.path, () => {})
}

function pruneBlocks(e, minKeep) {
  for (const k of [...e.blocks.keys()]) if (k < minKeep) dropBlock(e, k)
}

function dropEntryCache(e) {
  e.blocks.clear()
  if (e.cacheDir) {
    const dir = e.cacheDir
    e.cacheDir = null
    fs.rm(dir, { recursive: true, force: true }, () => {})
  }
}

function nextTask() {
  const now = nowSec()
  let hedge = null
  let best = null
  for (const e of entries.values()) {
    if (e.dead || e.clients <= 0) continue
    const pb = Math.floor(e.play / BLOCK)
    const nb = e.total ? Math.ceil(e.total / BLOCK) : pb + AHEAD_BLOCKS
    const end = Math.min(nb, pb + AHEAD_BLOCKS)
    let entryUnclaimed = null
    for (let idx = pb; idx < end; idx++) {
      if (e.blocks.has(idx)) continue
      const tries = e.tries.get(idx) || 0
      if (e.claimed.has(idx)) {
        // 慢块对冲：已领取超过 2 秒还没回来，优先再派一条通道并行去抢，避免一个慢节点卡住整段顺序播放
        if (tries < 5 && now - (e.claimT.get(idx) || 0) > 2.0) {
          const cand = [idx - pb, idx, idOf(e)]
          if (hedge === null || cmpCand(cand, hedge.cand) < 0) hedge = { cand, e, idx }
        }
        continue
      }
      if (tries >= 8) continue
      if (entryUnclaimed === null) {
        const cand = [idx - pb, idx, idOf(e)]
        entryUnclaimed = { cand, e, idx }
      }
      // 该条目最近未领取块已找到；继续扫描后面的块以寻找更值得优先对冲的慢块
    }
    if (entryUnclaimed && (best === null || cmpCand(entryUnclaimed.cand, best.cand) < 0)) best = entryUnclaimed
  }
  const pick = hedge || best
  if (!pick) return null
  const { e, idx } = pick
  e.claimed.add(idx)
  e.tries.set(idx, (e.tries.get(idx) || 0) + 1)
  e.claimT.set(idx, now)
  if (e.claimT.size > 400) {
    const minKeep = Math.floor(e.play / BLOCK) - 16
    for (const k of [...e.claimT.keys()]) if (k < minKeep) e.claimT.delete(k)
  }
  return { e, idx }
}

// ---------- socket 读缓冲（同时用于服务端 TLS 与上游隧道连接） ----------
class SocketReader {
  constructor(sock) {
    this.sock = sock
    this.buf = Buffer.alloc(0)
    this.waiters = []
    this.err = null
    this.ended = false
    this.onData = (d) => {
      this.buf = Buffer.concat([this.buf, d])
      this.wake()
    }
    this.onErr = (e) => {
      this.err = e || new Error('socket error')
      this.wake()
    }
    this.onClose = () => {
      this.ended = true
      this.wake()
    }
    sock.on('data', this.onData)
    sock.on('error', this.onErr)
    sock.on('close', this.onClose)
    sock.on('end', this.onClose)
  }
  detach() {
    this.sock.removeListener('data', this.onData)
    this.sock.removeListener('error', this.onErr)
    this.sock.removeListener('close', this.onClose)
    this.sock.removeListener('end', this.onClose)
    this.waiters = []
  }
  wake() {
    const ws = this.waiters
    this.waiters = []
    for (const w of ws) w()
  }
  wait(timeoutMs) {
    if (this.err) return Promise.reject(this.err)
    if (this.ended) return Promise.reject(new Error('EOF'))
    return new Promise((resolve, reject) => {
      let done = false
      const t = setTimeout(() => {
        if (done) return
        done = true
        reject(new Error('timeout'))
      }, timeoutMs || 15000)
      this.waiters.push(() => {
        if (done) return
        done = true
        clearTimeout(t)
        resolve()
      })
    })
  }
  async ensure(n, timeoutMs) {
    while (this.buf.length < n) {
      if (this.err) throw this.err
      if (this.ended) throw new Error('EOF')
      await this.wait(timeoutMs)
    }
  }
  async readExact(n, timeoutMs) {
    await this.ensure(n, timeoutMs)
    const out = this.buf.subarray(0, n)
    this.buf = this.buf.subarray(n)
    return out
  }
  /** 读到 \r\n\r\n 为止，返回 { lines, bodyHead } */
  async readHead(maxBytes = 65536, timeoutMs = 30000) {
    while (true) {
      if (this.err) throw this.err
      const i = this.buf.indexOf('\r\n\r\n')
      if (i >= 0) {
        const head = this.buf.subarray(0, i).toString('latin1')
        this.buf = this.buf.subarray(i + 4)
        return head
      }
      if (this.ended) {
        if (this.buf.length === 0) throw new Error('EOF')
        // 不完整头也按 EOF 处理
        const head = this.buf.toString('latin1')
        this.buf = Buffer.alloc(0)
        if (head.trim().length === 0) throw new Error('EOF')
        return head
      }
      if (this.buf.length > maxBytes) throw new Error('header too large')
      await this.wait(timeoutMs)
    }
  }
  /** 读到连接关闭（用于无 content-length 的响应） */
  async readToEnd(timeoutMs) {
    const dl = Date.now() + (timeoutMs || 15000)
    while (!this.ended && !this.err) {
      const left = dl - Date.now()
      if (left <= 0) throw new Error('timeout')
      try {
        await this.wait(left)
      } catch (e) {
        if (this.ended) break
        throw e
      }
    }
    const out = this.buf
    this.buf = Buffer.alloc(0)
    if (out.length === 0) throw new Error('EOF')
    return out
  }
}

// ---------- 上游隧道连接（CONNECT 经本地端口 → TLS → googlevideo） ----------
function waitSocketReadable(sock) {
  return new Promise((resolve, reject) => {
    let done = false
    const cleanup = () => {
      sock.off('readable', onReadable)
      sock.off('end', onEnd)
      sock.off('close', onEnd)
      sock.off('error', onErr)
    }
    const onReadable = () => {
      if (done) return
      done = true
      cleanup()
      resolve()
    }
    const onEnd = () => {
      if (done) return
      done = true
      cleanup()
      reject(new Error('EOF'))
    }
    const onErr = (e) => {
      if (done) return
      done = true
      cleanup()
      reject(e || new Error('socket error'))
    }
    sock.once('readable', onReadable)
    sock.once('end', onEnd)
    sock.once('close', onEnd)
    sock.once('error', onErr)
    if (sock.readableLength > 0) onReadable()
  })
}

class UpstreamConn {
  constructor(sock, head) {
    this.sock = sock
    this.dead = false
    this.closed = false
    allConns.add(this)
    this.reader = new SocketReader(sock)
    if (head && head.length) this.reader.buf = Buffer.concat([head, this.reader.buf])
    this.headers = {}
  }
  close() {
    if (this.closed) return
    this.closed = true
    allConns.delete(this)
    this.reader.detach()
    try {
      this.sock.destroy()
    } catch {
      /* ignore */
    }
  }
  async request({ path: reqPath, headers }) {
    if (this.dead || this.closed) throw new Error('conn closed')
    let raw = `GET ${reqPath} HTTP/1.1\r\n`
    for (const [k, v] of Object.entries(headers)) raw += `${k}: ${v}\r\n`
    raw += '\r\n'
    this.sock.write(raw, 'latin1')
    const head = await this.reader.readHead(65536, 15000)
    const lines = head.split(/\r?\n/)
    const m = /^HTTP\/\d(?:\.\d)?\s+(\d{3})/.exec(lines[0] || '')
    if (!m) throw new Error('bad status line')
    const status = Number(m[1])
    const hdrs = {}
    for (const line of lines.slice(1)) {
      const i = line.indexOf(':')
      if (i > 0) hdrs[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim()
    }
    this.headers = hdrs
    return { status, headers: hdrs }
  }
  /** 读取视频块响应体（最多 BLOCK+64 字节）；返回 Buffer（仅 chunked 兜底路径使用） */
  async readBlockBody() {
    const te = (this.headers['transfer-encoding'] || '').toLowerCase()
    const hasCl = this.headers['content-length'] !== undefined
    const connClose = (this.headers.connection || '').toLowerCase() === 'close'
    if (te.includes('chunked') || !hasCl) {
      this.dead = true
      const all = await this.reader.readToEnd(15000)
      return all.subarray(0, BLOCK + 64)
    }
    const cl = Number(this.headers['content-length'])
    if (!Number.isFinite(cl) || cl <= 0) throw new Error('bad content-length')
    const want = Math.min(cl, BLOCK + 64)
    const data = await this.reader.readExact(want, 15000)
    if (cl > want || connClose) this.dead = true
    return data
  }
  /**
   * 把响应体边收边写到磁盘文件，不在内存攒完整 1MiB；
   * 连接空闲时 socket 处于 paused 模式，靠 readable/read 拉取，避免 120 路同时堆内存。
   */
  async readBlockBodyToFile(filePath) {
    const te = (this.headers['transfer-encoding'] || '').toLowerCase()
    const hasCl = this.headers['content-length'] !== undefined
    const connClose = (this.headers.connection || '').toLowerCase() === 'close'
    if (te.includes('chunked') || !hasCl) {
      // 极少见：回退旧的一次性读取（同样落盘，不留在内存）
      const data = await this.readBlockBody()
      await fsp.writeFile(filePath, data)
      return data.length
    }
    const cl = Number(this.headers['content-length'])
    if (!Number.isFinite(cl) || cl <= 0) throw new Error('bad content-length')
    const want = Math.min(cl, BLOCK + 64)
    if (cl > want || connClose) this.dead = true
    const sock = this.sock
    const initial = this.reader.buf && this.reader.buf.length ? this.reader.buf : Buffer.alloc(0)
    this.reader.buf = Buffer.alloc(0)
    sock.pause()
    this.reader.detach()
    let fh = null
    let written = 0
    let ok = false
    let streamErr = null
    const onSockErr = (e) => {
      if (!streamErr) streamErr = e || new Error('socket error')
    }
    const onSockClose = () => {
      if (!streamErr) streamErr = new Error('EOF')
    }
    sock.on('error', onSockErr)
    sock.on('close', onSockClose)
    try {
      fh = await fsp.open(filePath, 'w')
      const writePart = async (buf) => {
        let off = 0
        while (off < buf.length && written < want) {
          const take = Math.min(buf.length - off, want - written)
          await fh.write(buf, off, take)
          off += take
          written += take
        }
      }
      if (initial.length) await writePart(initial)
      while (written < want) {
        if (streamErr) throw streamErr
        const chunk = sock.read()
        if (chunk && chunk.length) {
          await writePart(chunk)
          continue
        }
        if (sock.readableEnded || sock.destroyed) throw new Error('EOF')
        await waitSocketReadable(sock)
        if (streamErr) throw streamErr
      }
      if (initial.length > want) this.dead = true
      ok = true
      return written
    } catch (e) {
      this.dead = true
      throw e
    } finally {
      sock.off('error', onSockErr)
      sock.off('close', onSockClose)
      if (fh) await fh.close().catch(() => {})
      if (ok && !this.dead && !this.closed) {
        this.reader = new SocketReader(sock)
        sock.resume()
      } else {
        this.close()
      }
    }
  }
  /** 丢弃重定向/错误响应体：能喂掉就喂掉保持复用，喂不掉就标记弃用 */
  async drainSmallBody() {
    try {
      const hasCl = this.headers['content-length'] !== undefined
      const connClose = (this.headers.connection || '').toLowerCase() === 'close'
      if (!hasCl || connClose || !Number.isFinite(Number(this.headers['content-length']))) {
        this.dead = true
        this.close()
        return
      }
      const cl = Number(this.headers['content-length'])
      if (cl > 0 && cl <= 65536) {
        await this.reader.readExact(cl, 5000)
      } else if (cl > 65536) {
        this.dead = true
        this.close()
      }
    } catch {
      this.dead = true
      this.close()
    }
  }
}

function newUpstreamConn(port, host) {  return new Promise((resolve, reject) => {
    let settled = false
    const fail = (e) => {
      if (settled) return
      settled = true
      reject(e)
    }
    const req = http.request({
      host: '127.0.0.1',
      port,
      method: 'CONNECT',
      path: `${host}:443`,
      headers: { Host: `${host}:443` },
      agent: false,
    })
    req.setTimeout(15000, () => req.destroy(new Error('connect timeout')))
    req.on('error', (e) => fail(e))
    req.on('connect', (res, socket, head) => {
      if (res.statusCode !== 200) {
        try {
          socket.destroy()
        } catch {
          /* ignore */
        }
        return fail(new Error(`CONNECT ${res.statusCode}`))
      }
      const tsock = tls.connect({ socket, servername: host, ALPNProtocols: ['http/1.1'] }, () => {
        if (settled) {
          try {
            tsock.destroy()
          } catch {
            /* ignore */
          }
          return
        }
        settled = true
        resolve(new UpstreamConn(tsock, head))
      })
      tsock.on('error', (e) => fail(e))
    })
    req.end()
  })
}

// ---------- 普通 googlevideo 回退（非本影院 8K 视频，例如残留的 YouTube 标签） ----------
// 这类请求与 clean-nodes 的影院 8K 轨道键对不上，绝不能塞进 8K 影院加速池：
// 普通标签跟随回退出口（🎯 8K 节点，未自动优选时回落自动选择）更稳，也不占用影院带宽。
// 影院 8K 分块已按 clean-ports.txt 的下载加速池并行分发，两者互不干扰。
function openRawTls(port, host) {
  return new Promise((resolve, reject) => {
    let settled = false
    const fail = (e) => {
      if (settled) return
      settled = true
      reject(e)
    }
    const req = http.request({
      host: '127.0.0.1',
      port,
      method: 'CONNECT',
      path: `${host}:443`,
      headers: { Host: `${host}:443` },
      agent: false,
    })
    req.setTimeout(15000, () => req.destroy(new Error('connect timeout')))
    req.on('error', (e) => fail(e))
    req.on('connect', (res, socket, head) => {
      if (res.statusCode !== 200) {
        try {
          socket.destroy()
        } catch {
          /* ignore */
        }
        return fail(new Error(`CONNECT ${res.statusCode}`))
      }
      try {
        if (head && head.length) socket.unshift(head)
      } catch {
        /* ignore */
      }
      const tsock = tls.connect({ socket, servername: host, ALPNProtocols: ['http/1.1'] }, () => {
        if (settled) {
          try {
            tsock.destroy()
          } catch {
            /* ignore */
          }
          return
        }
        settled = true
        resolve(tsock)
      })
      tsock.on('error', (e) => fail(e))
    })
    req.end()
  })
}

async function passthroughVideo(tlsSock, hostname, reqPath, hdrs, method, reader) {
  try {
    if (reader) {
      reader.detach()
      if (reader.buf && reader.buf.length) tlsSock.write(reader.buf)
      reader.buf = Buffer.alloc(0)
    }
  } catch {
    /* ignore */
  }
  let up
  try {
    up = await openRawTls(FALLBACK_PORT, hostname)
  } catch (e) {
    log(`passthrough connect fail ${hostname}: ${String((e && e.message) || e).slice(0, 120)}`)
    try {
      await writeAll(tlsSock, Buffer.from('HTTP/1.1 502 Bad Gateway\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'))
    } catch {
      /* ignore */
    }
    return false
  }
  const lines = [
    `${String(method).toUpperCase()} ${reqPath} HTTP/1.1`,
    `Host: ${hostname}`,
    `User-Agent: ${UA}`,
    `Accept-Encoding: identity`,
    `Connection: close`,
  ]
  const extra = ['range', 'if-range', 'accept', 'referer', 'origin']
  for (const k of extra) if (hdrs[k]) lines.push(`${k[0].toUpperCase()}${k.slice(1)}: ${hdrs[k]}`)
  lines.push('', '')
  await new Promise((resolve) => {
    let done = false
    const finish = () => {
      if (done) return
      done = true
      try {
        up.destroy()
      } catch {
        /* ignore */
      }
      resolve()
    }
    up.on('error', finish)
    up.on('close', finish)
    tlsSock.on('close', finish)
    tlsSock.on('error', finish)
    up.pipe(tlsSock, { end: true })
    up.write(lines.join('\r\n'), 'latin1')
  })
  log(`passthrough ${hostname} ${String(method).toUpperCase()}`)
  return false
}

// ---------- 通道 ----------
// 每个节点的 googlevideo 调度集群不同：同一视频直链经不同节点请求会各自 302 到该节点
// 本地集群的 host。重定向结果必须按「端口 + URL」分别缓存，不能跨节点共用，否则会把
// A 节点的本地 host 拿去给 B 节点请求，换来大量 403/204 并把健康端口打坏。
const finalByPort = new Map() // `${port}\0${url}` -> { host, path }

async function lane(lid) {
  // 每个通道只保留一条当前上游 TLS 连接：换端口/换主机关闭旧连接，防止连接和内存随播放时长累积
  let laneConn = null
  let laneKey = ''
  let idleSince = 0
  while (true) {
    let task = null
    try {
      task = nextTask()
    } catch {
      task = null
    }
    if (!task) {
      // 空闲通道及时放开上游连接：播放进入稳态后只有当前缺块的少数通道需要连接，
      // 其余通道关掉 TLS 并清掉闭包引用（引用不松会让已关闭 socket 无法被回收）
      if (laneConn) {
        if (laneConn.closed || laneConn.dead) {
          laneConn = null
          laneKey = ''
          idleSince = 0
        } else if (!idleSince) {
          idleSince = nowSec()
        } else if (nowSec() - idleSince > 3) {
          try {
            laneConn.close()
          } catch {
            /* ignore */
          }
          laneConn = null
          laneKey = ''
          idleSince = 0
        }
      }
      await sleep(40)
      continue
    }
    idleSince = 0
    const { e, idx } = task
    inFlightTasks += 1
    const t0 = nowSec()
    let ok = false
    let err = ''
    let lastPort = null
    const tried = new Set()
    for (let attempt = 0; attempt < 5; attempt++) {
      if (e.clients <= 0) {
        // 播放端已断开：放弃还在重试的块任务，尽快停掉后台取流，避免断开后继续开连接
        e.claimed.delete(idx)
        ok = true
        break
      }
      let curHost = e.host
      let curPath = e.path
      let port = null
      let reused = false
      try {
        const now = nowSec()
        port = claimLanePort(lid, tried)
        if (port === null) {
          await sleep(500)
          port = claimLanePort(lid, tried)
        }
        if (port === null) throw new Error('no healthy port')
        const f = finalByPort.get(`${port}\0${e.url}`)
        if (f) {
          curHost = f.host
          curPath = f.path
        } else if (e.altKey) {
          // 本端口恰好也是免验证入口时优先用它自己的同轨道直链；其它下载加速节点
          // 没有自己的直链就直接用入口直链（实测跨节点下载同样 206）。
          const am = PORT_ALT.get(port)
          const alt = am ? am.get(e.altKey) : null
          if (alt && (!alt.expire || now + 30 < alt.expire)) {
            curHost = alt.host
            curPath = alt.path
          }
        }
        lastPort = port
        tried.add(port)
        const ck = `${port}\0${curHost}`
        let conn = laneConn && laneKey === ck && !laneConn.dead && !laneConn.closed ? laneConn : null
        if (!conn) {
          if (laneConn) {
            try {
              laneConn.close()
            } catch {
              /* ignore */
            }
          }
          conn = await newUpstreamConn(port, curHost)
          laneConn = conn
          laneKey = ck
          reused = false
        }
        const tReq = nowSec()
        const start = idx * BLOCK
        const end = e.total ? Math.min(start + BLOCK - 1, Math.max(e.total - 1, 0)) : start + BLOCK - 1
        if (e.total && start >= e.total) {
          e.blocks.set(idx, { path: null, length: 0 })
          e.claimed.delete(idx)
          ok = true
          break
        }
        const r = await conn.request({
          path: curPath,
          headers: {
            Host: curHost,
            'User-Agent': UA,
            'Accept-Encoding': 'identity',
            Range: `bytes=${start}-${end}`,
            Connection: 'keep-alive',
          },
        })
        const stt = r.status
        if (stt === 301 || stt === 302 || stt === 303 || stt === 307) {
          const loc = r.headers.location || ''
          await conn.drainSmallBody()
          if (conn.dead || conn.closed) {
            if (laneConn === conn) {
              laneConn = null
              laneKey = ''
            }
          }
          const usedPort = port
          portRelease(usedPort, true)
          port = null
          if (loc) {
            try {
              const pu = new URL(loc)
              if (pu.hostname && pu.pathname) {
                finalByPort.set(`${usedPort}\0${e.url}`, {
                  host: pu.hostname,
                  path: pu.pathname + (pu.search || ''),
                })
              }
              continue
            } catch {
              throw new Error('302 bad location')
            }
          }
          throw new Error('302 no location')
        }
        if (stt !== 206) {
          conn.close()
          if (laneConn === conn) {
            laneConn = null
            laneKey = ''
          }
          if (stt === 403 || stt === 410) finalByPort.delete(`${port}\0${e.url}`)
          portRelease(port, false, stt === 403 || stt === 407 || stt === 502)
          port = null
          throw new Error(`status ${stt}`)
        }
        const m = CR_RE.exec(r.headers['content-range'] || '')
        const total = m && m[3] !== '*' ? Number(m[3]) : null
        const ctype = r.headers['content-type'] || ''
        const binPath = blockFilePath(e, idx)
        const partPath = `${binPath}.part-${lid}-${attempt}-${process.pid}`
        let dataLen = 0
        try {
          dataLen = await conn.readBlockBodyToFile(partPath)
          if (!dataLen) throw new Error('empty body')
          if (e.dead) {
            fs.unlink(partPath, () => {})
            e.claimed.delete(idx)
            if (port !== null) {
              portRelease(port, true)
              port = null
            }
            ok = true
            break
          }
          if (e.blocks.has(idx) || fs.existsSync(binPath)) {
            fs.unlink(partPath, () => {})
          } else {
            try {
              await fsp.rename(partPath, binPath)
            } catch (re) {
              if (fs.existsSync(binPath)) fs.unlink(partPath, () => {})
              else {
                fs.unlink(partPath, () => {})
                throw re
              }
            }
          }
        } catch (e) {
          fs.unlink(partPath, () => {})
          throw e
        }
        if (conn.dead || conn.closed) {
          if (laneConn === conn) {
            laneConn = null
            laneKey = ''
          }
        }
        e.blocks.set(idx, { path: binPath, length: dataLen })
        if (total) e.total = total
        if (ctype && /video|audio|mp4|octet/.test(ctype)) e.ctype = ctype
        e.claimed.delete(idx)
        e.last = nowSec()
        const pb = Math.floor(e.play / BLOCK)
        pruneBlocks(e, pb - 8)
        portRelease(port, true)
        port = null
        ok = true
        // 只有每 32 块记一条，避免 120 路高并发时同步写日志拖慢取流
        if (idx % 32 === 0)
          log(
            `lane=${lid}`,
            idx,
            `dur=${(nowSec() - t0).toFixed(1)}`,
            `req=${(nowSec() - tReq).toFixed(1)}`,
            `len=${dataLen}`,
            `reused=${reused ? 1 : 0}`,
            `port=${ck.split('\0')[0]}`,
          )
        break
      } catch (ex) {
        err = String((ex && ex.message) || ex).slice(0, 110)
        log('lane retry', lid, idx, `a${attempt}`, err)
        if (port !== null) {
          try {
            portRelease(port, false, false)
          } catch {
            /* ignore */
          }
          if (laneConn) {
            try {
              laneConn.close()
            } catch {
              /* ignore */
            }
            laneConn = null
            laneKey = ''
          }
          port = null
        }
      }
    }
    if (!ok) {
      e.claimed.delete(idx)
      if ((e.tries.get(idx) || 0) >= 8) e.tries.set(idx, 8)
      log('lane fail', lid, idx, err, lastPort || '', '')
    }
    inFlightTasks -= 1
  }
}

// ---------- 后台维护 ----------
function gcLoop() {
  setInterval(() => {
    const now = nowSec()
    for (const e of [...entries.values()]) {
      if (e.clients <= 0 && now - (e.lastClient || e.last) > 15) {
        e.dead = true
        dropEntryCache(e)
        if (entries.get(e.url) === e) entries.delete(e.url)
      }
    }
    // 没有在线播放时把全部上游 TLS 连接一并收掉，释放 socket 占用的原生内存；下次播放再按需重建
    if (anyLiveClient()) return
    if (allConns.size) {
      const n = allConns.size
      for (const c of [...allConns]) {
        try {
          c.close()
        } catch {
          /* ignore */
        }
      }
      allConns.clear()
      log(`closed idle upstream conns=${n}`)
    }
    // 关闭连接后等通道收尾并清掉引用，再主动回收 V8/Buffer 包装对象，并写空闲标记
    if (inFlightTasks === 0) scheduleIdleGc()
  }, 5000)
}
function healthLoop() {
  setInterval(() => {
    const now = nowSec()
    let ok = 0
    let bad = 0
    const det = []
    for (const p of PORTS) {
      const h = ph.get(p)
      if (h.badUntil > now) {
        bad++
        det.push(`${p}:X`)
      } else {
        ok++
        det.push(`${p}:o`)
      }
    }
    log(`health ok=${ok} bad=${bad} | ${det.join(' ')}`)
  }, 20000)
}

// ---------- 播放侧（本机 TLS 终结 → 206 流式回传） ----------
function parseRange(hdrs, reqPath, total) {
  let rng = hdrs.range
  if (!rng) {
    const qi = reqPath.indexOf('?')
    if (qi >= 0) {
      const q = new URLSearchParams(reqPath.slice(qi + 1))
      if (q.has('range')) rng = 'bytes=' + q.get('range')
    }
  }
  let a = 0
  let b = null
  if (rng && rng.toLowerCase().startsWith('bytes=')) {
    const r = rng.slice(6).split(',')[0].trim()
    const dash = r.indexOf('-')
    const s = dash >= 0 ? r.slice(0, dash) : r
    const e2 = dash >= 0 ? r.slice(dash + 1) : ''
    try {
      if (s === '' && e2) {
        if (total) {
          const n = parseInt(e2, 10)
          a = Math.max(0, total - n)
          b = total - 1
        }
      } else {
        a = parseInt(s, 10) || 0
        b = e2 ? parseInt(e2, 10) : null
      }
    } catch {
      a = 0
      b = null
    }
  }
  return [a, b]
}

function writeAll(sock, buf) {
  return new Promise((resolve, reject) => {
    if (!sock.writable) return reject(new Error('socket not writable'))
    const ok = sock.write(buf, (e) => {
      if (e) reject(e)
      else resolve()
    })
    if (ok) resolve()
    else sock.once('drain', resolve)
  })
}

async function serveVideo(tlsSock, hostname, reqPath, hdrs, method, reader) {
  markAccelActive()
  const url = `https://${hostname}${reqPath}`
  let reqAlt = altKeyOf(url)
  if (reqAlt && !ALT_KEYS.has(reqAlt)) {
    // 新一批干净节点直链刚落盘时可能还没到轮询时刻：请求路径上同步补读一次
    refreshAltUrls()
    refreshActivePorts()
  }
  if (!reqAlt || !ALT_KEYS.has(reqAlt)) {
    passthroughActive += 1
    try {
      return await passthroughVideo(tlsSock, hostname, reqPath, hdrs, method, reader)
    } finally {
      passthroughActive -= 1
    }
  }
  const e = getEntry(url, hostname, reqPath)
  e.clients += 1
  e.last = nowSec()
  const tStart = nowSec()
  let sent = 0
  try {
    const [a0, b0] = parseRange(hdrs, reqPath, null)
    void b0
    if (a0 > 0) e.play = a0
    const deadline = nowSec() + 25
    while (true) {
      if (e.total !== null || e.dead || nowSec() > deadline) break
      await sleep(120)
    }
    if (e.total === null) {
      await writeAll(tlsSock, Buffer.from('HTTP/1.1 504 Gateway Timeout\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'))
      return false
    }
    let [a, b] = parseRange(hdrs, reqPath, e.total)
    if (a < 0) a = 0
    if (b === null || b >= e.total) b = e.total - 1
    if (a > b) {
      await writeAll(tlsSock, Buffer.from('HTTP/1.1 416 Range Not Satisfiable\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'))
      return false
    }
    const length = b - a + 1
    e.play = a
    const ctype = e.ctype
    const header =
      `HTTP/1.1 206 Partial Content\r\n` +
      `Content-Type: ${ctype}\r\n` +
      `Content-Range: bytes ${a}-${b}/${e.total}\r\n` +
      `Content-Length: ${length}\r\n` +
      `Accept-Ranges: bytes\r\n` +
      `Connection: keep-alive\r\n\r\n`
    await writeAll(tlsSock, Buffer.from(header, 'latin1'))
    if (String(method).toUpperCase() === 'HEAD') return true
    let pos = a
    while (pos <= b) {
      const bi = Math.floor(pos / BLOCK)
      const dl = nowSec() + 40
      let blk
      while (true) {
        e.play = pos
        e.last = nowSec()
        if (e.blocks.has(bi)) {
          blk = e.blocks.get(bi)
          break
        }
        if (!e.claimed.has(bi) && (e.tries.get(bi) || 0) >= 8) e.tries.set(bi, 0)
        if (nowSec() > dl) throw new Error(`block ${bi} timeout`)
        await sleep(25)
      }
      const off = pos - bi * BLOCK
      const len = Math.min(blk.length - off, b - pos + 1)
      if (len <= 0) throw new Error('empty chunk')
      if (!blk.path) throw new Error('missing block file')
      // 从磁盘分片读回 128KiB 小块写回播放器，内存不随视频进度增长
      const rs = fs.createReadStream(blk.path, {
        start: off,
        end: off + len - 1,
        highWaterMark: 128 * 1024,
      })
      for await (const chunk of rs) {
        await writeAll(tlsSock, chunk)
        sent += chunk.length
        pos += chunk.length
      }
      pruneBlocks(e, bi - 8)
    }
    const dt = nowSec() - tStart
    log(
      `served ${hostname} ${(sent / 1e6).toFixed(1)}MB in ${dt.toFixed(1)}s = ${((sent * 8) / 1e6 / Math.max(dt, 0.01)).toFixed(1)} Mbps range=${a}-${b}/${e.total}`,
    )
    return true
  } finally {
    e.clients -= 1
    e.last = nowSec()
    if (e.clients <= 0) e.lastClient = nowSec()
  }
}

let ctxSrv
try {
  ctxSrv = tls.createSecureContext({
    cert: fs.readFileSync(path.join(DATA, 'leaf.crt')),
    key: fs.readFileSync(path.join(DATA, 'leaf.key')),
  })
} catch (e) {
  log('fatal: 读取本地证书失败', e.message)
  process.exit(2)
}

async function handleClient(conn) {
  let tlsSock = null
  try {
    const reader = new SocketReader(conn)
    const head = await reader.readHead(65536, 30000)
    const lines = head.split(/\r?\n/)
    const first = (lines[0] || '').trim()
    if (!/^CONNECT\s/i.test(first)) {
      try {
        conn.write('HTTP/1.1 405 Method Not Allowed\r\nContent-Length: 0\r\n\r\n')
      } catch {
        /* ignore */
      }
      return
    }
    const target = first.split(/\s+/)[1] || ''
    let hostname = target
    if (target.startsWith('[')) hostname = target.slice(1, target.indexOf(']'))
    else if (target.split(':').length === 2) hostname = target.split(':')[0]
    conn.write('HTTP/1.1 200 Connection established\r\n\r\n')
    const leftover = reader.buf
    reader.detach()
    conn.pause()
    if (leftover.length) {
      try {
        conn.unshift(leftover)
      } catch {
        /* ignore */
      }
    }
    tlsSock = new tls.TLSSocket(conn, {
      isServer: true,
      secureContext: ctxSrv,
      ALPNProtocols: ['http/1.1'],
      requestCert: false,
    })
    const tre = new SocketReader(tlsSock)
    while (true) {
      let reqHead
      try {
        reqHead = await tre.readHead(65536, 180000)
      } catch (ex) {
        if (String((ex && ex.message) || ex) === 'EOF') break
        throw ex
      }
      const reqLines = reqHead.split(/\r?\n/)
      const s = (reqLines[0] || '').trim()
      if (!s) continue
      const parts = s.split(/\s+/)
      if (parts.length < 2) break
      const method = parts[0]
      let reqPath = parts[1]
      const hdrs = {}
      for (const line of reqLines.slice(1)) {
        const i = line.indexOf(':')
        if (i > 0) hdrs[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim()
      }
      if (reqPath.startsWith('http://') || reqPath.startsWith('https://')) {
        try {
          const pu = new URL(reqPath)
          reqPath = pu.pathname + pu.search
          if (pu.hostname) hostname = pu.hostname
        } catch {
          /* ignore */
        }
      }
      if (!/^(GET|HEAD)$/i.test(method)) {
        try {
          await writeAll(
            tlsSock,
            Buffer.from('HTTP/1.1 405 Method Not Allowed\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'),
          )
        } catch {
          /* ignore */
        }
        break
      }
      const ok = await serveVideo(tlsSock, hostname, reqPath, hdrs, method, tre)
      if (!ok) break
    }
  } catch (ex) {
    const msg = String((ex && ex.message) || ex)
    if (!/EOF|timeout|timed out|reset|EPIPE|socket not writable|destroyed/i.test(msg)) {
      log('client err', msg.slice(0, 200))
    }
  } finally {
    try {
      if (tlsSock) tlsSock.destroy()
    } catch {
      /* ignore */
    }
    try {
      conn.destroy()
    } catch {
      /* ignore */
    }
  }
}

// ---------- 入口 ----------
function main() {
  log('=== accel v1(node) starting === lanes', LANES, 'ports', PORTS.length, 'listen', LISTEN_PORT)
  for (let i = 0; i < LANES; i++) {
    lane(i).catch((e) => log('lane crashed', i, String((e && e.message) || e)))
  }
  gcLoop()
  healthLoop()
  const srv = net.createServer((sock) => {
    sock.setNoDelay(true)
    handleClient(sock)
  })
  srv.on('error', (e) => {
    log('server error', e.message)
    process.exit(1)
  })
  srv.listen(LISTEN_PORT, '127.0.0.1', () => {
    log('listening on', LISTEN_PORT, 'lanes', LANES)
    // 启动后无播放即视为空闲，让桌面端把空闲运行时工作集裁掉
    markAccelIdle()
  })
}

if (require.main === module) main()
module.exports = { parseRange, SocketReader }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
