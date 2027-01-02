// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use strict'

/**
 * 「网络加速 · 8K」免费节点名单自动更新（Node，零第三方依赖、零付费）。
 *
 * 流程：
 *   1. 经本机加速端口（mihomo mixed，默认 127.0.0.1:17890）从免费公开源拉最新节点清单
 *      （Clash YAML 与 base64 v2ray 订阅都认）；上一份正在用的名单也一起进候选池，
 *      老节点只要还活着、还快就继续保留；
 *   2. 在数据目录下的临时工作目录起一个隔离的 mihomo 子进程（不碰 TUN、不占正式端口），
 *      把本机免费 WARP 身份（WNEW-* masque，dialer-proxy）套在候选节点上，用
 *      /proxies/{name}/delay 实测每个候选「经 WARP 出去访问 gstatic 204」的真实延迟；
 *   3. 按延迟从低到高取前 40 个能用的，命名 N00..N39，写 <data>/nodes-live.json；
 *   4. 调 setup.cjs 重新生成 mihomo.yaml（setup 优先读 nodes-live.json），再通过正式内核
 *      控制接口 PUT /configs?force=true 热重载生效；任何一步失败都自动回滚上一份名单。
 *
 * 用法：
 *   node nodes-refresh.cjs --data <数据目录> --res <资源目录> [--dry-run]
 *        [--mihomo <mihomo.exe>] [--setup <setup.cjs>] [--node <node.exe>]
 *        [--proxy http://127.0.0.1:17890] [--api http://127.0.0.1:19090]
 *        [--slot-base 35500] [--slots 40] [--accel-port 18899]
 *        [--api-port 19090] [--mixed-port 17890] [--fallback-port 17891]
 *        [--want-ids 12] [--min-ids 6] [--tun true] [--timeout 2500] [--max-test 240]
 * 输出：进度行 + 最后一行 `RESULT {json}`；成功退出码 0，失败 1（RESULT 里带 error）。
 */

const { execFile, execFileSync } = require('node:child_process')
const fs = require('node:fs')
const http = require('node:http')
const net = require('node:net')
const os = require('node:os')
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
const DATA = path.resolve(args.data || path.join(__dirname, 'data'))
const RES = path.resolve(args.res || __dirname)
const DRY_RUN = args['dry-run'] === 'true'
const MIHOMO_EXE = path.resolve(args.mihomo || path.join(RES, 'mihomo.exe'))
const SETUP_JS = path.resolve(args.setup || path.join(RES, 'setup.cjs'))
const NODE_EXE = args.node && args.node !== 'true' ? String(args.node) : process.execPath
const PROXY_URL = args.proxy && args.proxy !== 'none' ? String(args.proxy).trim() : ''
const API_URL = String(args.api || 'http://127.0.0.1:19090').replace(/\/+$/, '')
const SLOT_BASE = Number(args['slot-base'] || 35500)
const SLOT_COUNT = Number(args.slots || 40)
const ACCEL_PORT = Number(args['accel-port'] || 18899)
const API_PORT = Number(args['api-port'] || 19090)
const MIXED_PORT = Number(args['mixed-port'] || 17890)
const FALLBACK_PORT = Number(args['fallback-port'] || 17891)
const WANT_IDS = Number(args['want-ids'] || 12)
const MIN_IDS = Number(args['min-ids'] || 6)
const TUN_ON = !['false', '0', 'off', 'no'].includes(String(args.tun ?? 'true').trim().toLowerCase())
const DELAY_TIMEOUT = Number(args.timeout || 2500)
const MAX_TEST = Math.max(SLOT_COUNT * 2, Number(args['max-test'] || 240))
const MAX_DELAY_MS = Number(args['max-delay'] || 0) // 0=不设上限（只按前 SLOT_COUNT 名截断）

const LIVE_FILE = path.join(DATA, 'nodes-live.json')
const PREV_FILE = path.join(DATA, 'nodes-live.prev.json')
const META_FILE = path.join(DATA, 'nodes-refresh-meta.json')
const LOCK_FILE = path.join(DATA, 'nodes-refresh.lock')

// 免费公开节点源（零付费；公开 GitHub 仓库，经本机代理拉取）
const SOURCES = [
  { id: 'eternity', url: 'https://raw.githubusercontent.com/mahdibland/ShadowsocksAggregator/master/Eternity.yml' },
  { id: 'ripao', url: 'https://raw.githubusercontent.com/ripaojiedian/freenode/main/clash' },
  { id: 'anaer', url: 'https://raw.githubusercontent.com/anaer/Sub/main/clash.yaml' },
  { id: 'anmao', url: 'https://raw.githubusercontent.com/peasoft/NoMoreWalls/master/list.yml' },
  { id: 'pawdroid', url: 'https://raw.githubusercontent.com/Pawdroid/Free-servers/main/sub' },
  { id: 'ermaozi', url: 'https://raw.githubusercontent.com/ermaozi/get_subscribe/main/subscribe/v2ray.txt' },
]

function log(s) {
  console.log(s)
}
function out(obj) {
  console.log('RESULT ' + JSON.stringify(obj))
}
function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

// ---------- 单实例锁 ----------
function acquireLock() {
  try {
    if (fs.existsSync(LOCK_FILE)) {
      const raw = fs.readFileSync(LOCK_FILE, 'utf8')
      const pid = Number((raw.match(/^\d+/) || [0])[0])
      const age = Date.now() - fs.statSync(LOCK_FILE).mtimeMs
      if (pid && pid !== process.pid && age < 12 * 60 * 1000) {
        let alive = false
        try {
          process.kill(pid, 0)
          alive = true
        } catch {
          alive = false
        }
        if (alive) return false
      }
    }
  } catch {
    /* 锁文件坏了就覆盖 */
  }
  try {
    fs.writeFileSync(LOCK_FILE, String(process.pid))
    return true
  } catch {
    return false
  }
}
function releaseLock() {
  try {
    if (fs.existsSync(LOCK_FILE) && fs.readFileSync(LOCK_FILE, 'utf8').trim() === String(process.pid)) {
      fs.rmSync(LOCK_FILE, { force: true })
    }
  } catch {
    /* 忽略 */
  }
}

// ---------- HTTP 拉取（支持经本机代理 CONNECT 隧道 + 重定向） ----------
function httpGetOnce(urlStr, proxyUrl, timeoutMs, redirects = 0) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr)
    const isHttps = u.protocol === 'https:'
    const port = Number(u.port || (isHttps ? 443 : 80))
    let settled = false
    const timer = setTimeout(() => finish(reject, new Error('请求超时')), timeoutMs || 20000)
    function finish(fn, v) {
      if (settled) return
      settled = true
      clearTimeout(timer)
      fn(v)
    }
    const MAX_BYTES = 8 * 1024 * 1024
    let buf = Buffer.alloc(0)
    let headerDone = false
    let contentLength = -1
    let chunked = false
    const sockRef = { sock: null }
    function handleData(sock, d) {
      buf = buf.length ? Buffer.concat([buf, d]) : d
      if (buf.length > MAX_BYTES + 65536) {
        sock.destroy()
        return finish(reject, new Error('响应过大'))
      }
      if (!headerDone) {
        const idx = buf.indexOf('\r\n\r\n')
        if (idx < 0) return
        headerDone = true
        const head = buf.subarray(0, idx).toString('latin1').split('\r\n')
        const status = Number((head[0].split(' ')[1] || 0).trim())
        const hs = {}
        for (const line of head.slice(1)) {
          const i = line.indexOf(':')
          if (i > 0) hs[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim()
        }
        if ([301, 302, 303, 307, 308].includes(status) && hs.location && redirects < 5) {
          sock.destroy()
          const nextUrl = new URL(hs.location, urlStr).toString()
          httpGetOnce(nextUrl, proxyUrl, timeoutMs, redirects + 1).then(
            (v) => finish(resolve, v),
            (e) => finish(reject, e)
          )
          return
        }
        if (status !== 200) {
          sock.destroy()
          return finish(reject, new Error(`HTTP ${status}`))
        }
        chunked = (hs['transfer-encoding'] || '').toLowerCase().includes('chunked')
        if (hs['content-length']) contentLength = Number(hs['content-length'])
        buf = buf.subarray(idx + 4)
      }
      if (contentLength >= 0 && buf.length >= contentLength) {
        sock.destroy()
        finish(resolve, { status: 200, body: buf.subarray(0, contentLength) })
      }
      void chunked
    }
    function attach(sock) {
      sockRef.sock = sock
      sock.on('data', (d) => handleData(sock, d))
      sock.on('error', (e) => finish(reject, e))
      sock.on('close', () => {
        if (settled) return
        if (contentLength >= 0 && buf.length < contentLength) return finish(reject, new Error('响应不完整'))
        finish(resolve, { status: 200, body: buf })
      })
      const headers = { 'User-Agent': 'IHUI-NetAccel-NodeRefresh/1.0', Accept: '*/*', Connection: 'close' }
      if (proxyUrl && !isHttps) {
        sock.write(
          `GET ${urlStr} HTTP/1.1\r\nHost: ${u.host}\r\nUser-Agent: ${headers['User-Agent']}\r\nAccept: */*\r\nConnection: close\r\n\r\n`
        )
      } else {
        let raw = ''
        for (const [k, v] of Object.entries(headers)) raw += `${k}: ${v}\r\n`
        sock.write(`GET ${u.pathname}${u.search} HTTP/1.1\r\nHost: ${u.host}\r\n${raw}\r\n`)
      }
    }

    if (!proxyUrl) {
      const sock = isHttps
        ? tls.connect({ host: u.hostname, port, servername: u.hostname }, () => attach(sock))
        : net.connect({ host: u.hostname, port }, () => attach(sock))
      sock.on('error', (e) => finish(reject, e))
      return
    }
    let p
    try {
      p = new URL(proxyUrl)
    } catch {
      return finish(reject, new Error('代理地址无效: ' + proxyUrl))
    }
    if (!isHttps) {
      const sock = net.connect({ host: p.hostname, port: Number(p.port || 80) }, () => attach(sock))
      sock.on('error', (e) => finish(reject, e))
      return
    }
    const creq = http.request({
      host: p.hostname,
      port: Number(p.port || 80),
      method: 'CONNECT',
      path: `${u.hostname}:${port}`,
      headers: { Host: `${u.hostname}:${port}` },
    })
    creq.on('connect', (res, socket) => {
      if (res.statusCode !== 200) {
        socket.destroy()
        return finish(reject, new Error(`代理 CONNECT 失败 ${res.statusCode}`))
      }
      const tsock = tls.connect({ socket, servername: u.hostname }, () => attach(tsock))
      tsock.on('error', (e) => finish(reject, e))
    })
    creq.on('error', (e) => finish(reject, e))
    creq.setTimeout(timeoutMs || 20000, () => creq.destroy(new Error('代理连接超时')))
    creq.end()
  })
}
async function fetchText(url, proxyUrl, timeoutMs = 20000) {
  const r = await httpGetOnce(url, proxyUrl, timeoutMs)
  let txt = Buffer.from(r.body).toString('utf8')
  if (txt.startsWith('\ufeff')) txt = txt.slice(1)
  return txt
}

// ---------- 迷你 YAML 解析（只服务于 Clash proxies 段：块/流两种写法都吃） ----------
function stripComment(s) {
  let q = ''
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (q) {
      if (q === '"' && c === '\\') {
        i++
        continue
      }
      if (c === q) {
        if (q === "'" && s[i + 1] === "'") i++
        else q = ''
      }
      continue
    }
    if (c === '"' || c === "'") {
      q = c
      continue
    }
    if (c === '#' && (i === 0 || /\s/.test(s[i - 1]))) return s.slice(0, i).trimEnd()
  }
  return s.trimEnd()
}
function parseScalar(raw) {
  const s = raw.trim()
  if (!s) return ''
  if (s[0] === '"' && s.endsWith('"') && s.length >= 2) {
    const inner = s.slice(1, -1)
    let outp = ''
    for (let i = 0; i < inner.length; i++) {
      const c = inner[i]
      if (c === '\\' && i + 1 < inner.length) {
        const n = inner[++i]
        if (n === 'n') outp += '\n'
        else if (n === 't') outp += '\t'
        else if (n === 'r') outp += '\r'
        else if (n === 'u' && /^[0-9a-fA-F]{4}$/.test(inner.slice(i + 1, i + 5))) {
          outp += String.fromCharCode(parseInt(inner.slice(i + 1, i + 5), 16))
          i += 4
        } else outp += n
      } else outp += c
    }
    return outp
  }
  if (s[0] === "'" && s.endsWith("'") && s.length >= 2) return s.slice(1, -1).replace(/''/g, "'")
  if (s === 'true' || s === 'True' || s === 'TRUE') return true
  if (s === 'false' || s === 'False' || s === 'FALSE') return false
  if (s === 'null' || s === 'Null' || s === 'NULL' || s === '~') return null
  if (/^-?\d+$/.test(s)) return Number(s)
  if (/^-?\d+\.\d+$/.test(s)) return Number(s)
  return s
}
// 流式（{...} / [...]）解析：返回 [值, 新位置]
function parseFlow(s, pos) {
  const skipWs = () => {
    while (pos < s.length && /\s/.test(s[pos])) pos++
  }
  skipWs()
  const c = s[pos]
  if (c === '{') {
    pos++
    const obj = {}
    skipWs()
    if (s[pos] === '}') return [obj, pos + 1]
    while (pos < s.length) {
      skipWs()
      let key
      if (s[pos] === '"' || s[pos] === "'") {
        const q = s[pos]
        let j = pos + 1
        while (j < s.length) {
          if (q === '"' && s[j] === '\\') j += 2
          else if (s[j] === q) {
            if (q === "'" && s[j + 1] === "'") j += 2
            else break
          } else j++
        }
        key = String(parseScalar(s.slice(pos, j + 1)))
        pos = j + 1
      } else {
        let j = pos
        while (j < s.length && s[j] !== ':' && s[j] !== ',' && s[j] !== '}') j++
        key = s.slice(pos, j).trim()
        pos = j
      }
      skipWs()
      if (s[pos] === ':') pos++
      const r = parseFlow(s, pos)
      obj[key] = r[0]
      pos = r[1]
      skipWs()
      if (s[pos] === ',') {
        pos++
        continue
      }
      if (s[pos] === '}') {
        pos++
        break
      }
      if (pos >= s.length) break
      pos++
    }
    return [obj, pos]
  }
  if (c === '[') {
    pos++
    const arr = []
    skipWs()
    if (s[pos] === ']') return [arr, pos + 1]
    while (pos < s.length) {
      const r = parseFlow(s, pos)
      arr.push(r[0])
      pos = r[1]
      skipWs()
      if (s[pos] === ',') {
        pos++
        continue
      }
      if (s[pos] === ']') {
        pos++
        break
      }
      if (pos >= s.length) break
      pos++
    }
    return [arr, pos]
  }
  if (c === '"' || c === "'") {
    const q = c
    let j = pos + 1
    while (j < s.length) {
      if (q === '"' && s[j] === '\\') j += 2
      else if (s[j] === q) {
        if (q === "'" && s[j + 1] === "'") j += 2
        else break
      } else j++
    }
    return [parseScalar(s.slice(pos, j + 1)), j + 1]
  }
  let j = pos
  while (j < s.length && s[j] !== ',' && s[j] !== '}' && s[j] !== ']') j++
  return [parseScalar(s.slice(pos, j)), j]
}
function tryParseFlowLine(s) {
  const t = s.trim()
  if (!(t.startsWith('{') || t.startsWith('['))) return null
  try {
    const [v, end] = parseFlow(t, 0)
    if (t.slice(end).trim().length > 0) return null
    return v
  } catch {
    return null
  }
}
function splitKeyValue(line) {
  let q = ''
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (q) {
      if (q === '"' && c === '\\') i++
      else if (c === q) q = ''
      continue
    }
    if (c === '"' || c === "'") {
      q = c
      continue
    }
    if (c === ':' && (i + 1 >= line.length || /\s/.test(line[i + 1]))) {
      return { key: String(parseScalar(line.slice(0, i).trim())), rest: line.slice(i + 1).trim() }
    }
  }
  return null
}

/** 解析 Clash 配置 `proxies:` 段 → 代理对象数组（块写法与单行流写法都支持） */
function parseProxiesYaml(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  let start = -1
  for (let i = 0; i < lines.length; i++) {
    if (/^proxies:\s*(#.*)?$/.test(lines[i])) {
      start = i + 1
      break
    }
    if (/^proxies:\s*\[/.test(lines[i])) {
      const v = tryParseFlowLine(lines[i].slice(lines[i].indexOf('[')))
      return Array.isArray(v) ? v : []
    }
  }
  if (start < 0) return []
  let end = lines.length
  for (let i = start; i < lines.length; i++) {
    if (/^[A-Za-z0-9_.-]+:/.test(lines[i])) {
      end = i
      break
    }
  }
  const rows = []
  for (let i = start; i < end; i++) {
    if (!lines[i].trim()) continue
    const stripped = stripComment(lines[i])
    if (!stripped.trim()) continue
    rows.push({ indent: stripped.length - stripped.trimStart().length, content: stripped.trim() })
  }
  if (!rows.length) return []
  const dashRows = rows.filter((r) => r.content === '-' || r.content.startsWith('- '))
  if (!dashRows.length) return []
  const baseIndent = Math.min(...dashRows.map((r) => r.indent))
  const blocks = []
  let curBlock = null
  for (const r of rows) {
    if (r.indent === baseIndent && (r.content === '-' || r.content.startsWith('- '))) {
      curBlock = [r]
      blocks.push(curBlock)
    } else if (curBlock) curBlock.push(r)
  }
  const results = []
  for (const blk of blocks) {
    const first = blk[0]
    const restFirst = first.content === '-' ? '' : first.content.slice(1).trim()
    if (restFirst.startsWith('{') || restFirst.startsWith('[')) {
      const flow = tryParseFlowLine(restFirst)
      if (flow && typeof flow === 'object' && !Array.isArray(flow)) {
        results.push(flow)
        continue
      }
    }
    const item = {}
    const mapRows = [] // {indent, content} for nested key rows
    if (restFirst) {
      const kv = splitKeyValue(restFirst)
      if (!kv) continue // 标量项，不要
      const virtualIndent = first.indent + 2
      if (kv.rest === '' || kv.rest === '|' || kv.rest === '>' || kv.rest === '|-') {
        mapRows.push({ indent: virtualIndent, key: kv.key, val: '', pendingNested: true })
      } else {
        const flow = tryParseFlowLine(kv.rest)
        item[kv.key] = flow !== null && typeof flow === 'object' ? flow : parseScalar(kv.rest)
      }
    }
    for (let i = 1; i < blk.length; i++) {
      const r = blk[i]
      const kv = splitKeyValue(r.content)
      if (!kv) continue
      mapRows.push({ indent: r.indent, key: kv.key, val: kv.rest })
    }
    // 按缩进把 mapRows 组织成对象（支持多层嵌套映射）
    let idx = 0
    function parseMapping(target, minIndent, parentIndent) {
      while (idx < mapRows.length) {
        const row = mapRows[idx]
        if (row.indent <= parentIndent) break
        if (row.indent < minIndent) break
        idx++
        if (row.val === '' || row.val === '|' || row.val === '>' || row.val === '|-') {
          // 后续更深缩进行属于这个键
          if (idx < mapRows.length && mapRows[idx].indent > row.indent) {
            const child = {}
            parseMapping(child, row.indent + 1, row.indent)
            target[row.key] = child
          } else if (row.pendingNested) {
            target[row.key] = null
          } else {
            target[row.key] = null
          }
        } else {
          const flow = tryParseFlowLine(row.val)
          target[row.key] = flow !== null && typeof flow === 'object' ? flow : parseScalar(row.val)
        }
      }
    }
    parseMapping(item, -1, baseIndent - 1)
    results.push(item)
  }
  return results
}

// ---------- base64 / v2ray 订阅解析 ----------
function b64decode(s) {
  const t = String(s || '').replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  if (!t) return ''
  const pad = t.length % 4 ? '='.repeat(4 - (t.length % 4)) : ''
  return Buffer.from(t + pad, 'base64').toString('utf8')
}
function safeDecodeURI(s) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}
function parseV2rayUri(uri) {
  const raw = uri.trim()
  if (!raw) return null
  const scheme = (raw.match(/^([a-zA-Z0-9+.-]+):\/\//) || [])[1]
  if (!scheme) return null
  const low = scheme.toLowerCase()
  if (low === 'ss') {
    let body = raw.slice(5)
    let name = ''
    const hash = body.indexOf('#')
    if (hash >= 0) {
      name = safeDecodeURI(body.slice(hash + 1))
      body = body.slice(0, hash)
    }
    const q = body.indexOf('?')
    let query = ''
    if (q >= 0) {
      query = body.slice(q + 1)
      body = body.slice(0, q)
    }
    let method = ''
    let password = ''
    let host = ''
    let port = 0
    const at = body.lastIndexOf('@')
    if (at >= 0) {
      const userinfo = body.slice(0, at)
      const hp = body.slice(at + 1)
      let mi = userinfo
      if (!mi.includes(':')) mi = b64decode(mi)
      const ci = mi.indexOf(':')
      if (ci < 0) return null
      method = mi.slice(0, ci)
      password = mi.slice(ci + 1)
      const pm = hp.match(/^\[?([^\]]+?)\]?:(\d+)$/)
      if (!pm) return null
      host = pm[1]
      port = Number(pm[2])
    } else {
      const dec = b64decode(body)
      const m = dec.match(/^(.*?):(.*?)@\[?([^\]]+?)\]?:(\d+)$/)
      if (!m) return null
      method = m[1]
      password = m[2]
      host = m[3]
      port = Number(m[4])
    }
    const node = { name, type: 'ss', server: host, port, cipher: method, password, udp: true }
    const sp = new URLSearchParams(query)
    if (sp.get('plugin')) {
      const pluginRaw = sp.get('plugin')
      const semi = pluginRaw.indexOf(';')
      node.plugin = semi >= 0 ? pluginRaw.slice(0, semi) : pluginRaw
      if (semi >= 0) {
        const opts = {}
        for (const kv of pluginRaw.slice(semi + 1).split(';')) {
          const eq = kv.indexOf('=')
          if (eq > 0) opts[kv.slice(0, eq)] = kv.slice(eq + 1)
          else if (kv) opts[kv] = true
        }
        node['plugin-opts'] = opts
      }
    }
    return node
  }
  if (low === 'hysteria2' || low === 'hy2') {
    const u = new URL(raw.replace(/^hy2:\/\//i, 'hysteria2://'))
    const password = safeDecodeURI(u.username ? u.username + (u.password ? ':' + u.password : '') : '')
    const node = {
      name: safeDecodeURI(u.hash.slice(1) || ''),
      type: 'hysteria2',
      server: u.hostname,
      port: Number(u.port || 443),
      password,
      'skip-cert-verify': true,
    }
    const sni = u.searchParams.get('sni') || u.searchParams.get('peer')
    if (sni) node.sni = sni
    if (u.searchParams.get('insecure') === '0' || u.searchParams.get('insecure') === 'false') node['skip-cert-verify'] = false
    if (u.searchParams.get('obfs')) node.obfs = u.searchParams.get('obfs')
    if (u.searchParams.get('obfs-password')) node['obfs-password'] = u.searchParams.get('obfs-password')
    if (u.searchParams.get('alpn')) node.alpn = u.searchParams.get('alpn').split(',')
    return node
  }
  if (low === 'vless') {
    const u = new URL(raw)
    const node = {
      name: safeDecodeURI(u.hash.slice(1) || ''),
      type: 'vless',
      server: u.hostname,
      port: Number(u.port || 443),
      uuid: safeDecodeURI(u.username),
      udp: true,
    }
    const q = u.searchParams
    if (q.get('flow')) node.flow = q.get('flow')
    if (q.get('encryption')) node.encryption = q.get('encryption')
    const sec = q.get('security')
    if (sec === 'tls' || sec === 'reality' || sec === 'xtls') node.tls = true
    if (sec === 'reality') {
      const ro = {}
      if (q.get('pbk')) ro['public-key'] = q.get('pbk')
      if (q.get('sid')) ro['short-id'] = q.get('sid')
      if (Object.keys(ro).length) node['reality-opts'] = ro
    }
    if (q.get('sni')) node.servername = q.get('sni')
    else if (q.get('peer')) node.servername = q.get('peer')
    if (q.get('fp')) node['client-fingerprint'] = q.get('fp')
    if (q.get('alpn')) node.alpn = q.get('alpn').split(',')
    if (q.get('allowInsecure') === '1' || q.get('insecure') === '1') node['skip-cert-verify'] = true
    const netType = q.get('type') || 'tcp'
    if (netType === 'ws') {
      node.network = 'ws'
      const ws = {}
      if (q.get('path')) ws.path = q.get('path')
      if (q.get('host')) ws.headers = { Host: q.get('host') }
      if (Object.keys(ws).length) node['ws-opts'] = ws
    } else if (netType === 'grpc') {
      node.network = 'grpc'
      if (q.get('serviceName')) node['grpc-opts'] = { 'grpc-service-name': q.get('serviceName') }
    } else if (netType === 'http') {
      node.network = 'http'
    } else {
      node.network = 'tcp'
    }
    return node
  }
  if (low === 'trojan') {
    const u = new URL(raw)
    const node = {
      name: safeDecodeURI(u.hash.slice(1) || ''),
      type: 'trojan',
      server: u.hostname,
      port: Number(u.port || 443),
      password: safeDecodeURI(u.username),
      udp: true,
    }
    const q = u.searchParams
    if (q.get('sni')) node.sni = q.get('sni')
    else if (q.get('peer')) node.sni = q.get('peer')
    if (q.get('allowInsecure') === '1' || q.get('insecure') === '1') node['skip-cert-verify'] = true
    if (q.get('alpn')) node.alpn = q.get('alpn').split(',')
    const netType = q.get('type') || 'tcp'
    if (netType === 'ws') {
      node.network = 'ws'
      const ws = {}
      if (q.get('path')) ws.path = q.get('path')
      if (q.get('host')) ws.headers = { Host: q.get('host') }
      if (Object.keys(ws).length) node['ws-opts'] = ws
    } else if (netType === 'grpc') {
      node.network = 'grpc'
      if (q.get('serviceName')) node['grpc-opts'] = { 'grpc-service-name': q.get('serviceName') }
    }
    return node
  }
  if (low === 'vmess') {
    const dec = b64decode(raw.slice(8))
    let j
    try {
      j = JSON.parse(dec)
    } catch {
      return null
    }
    const node = {
      name: String(j.ps || ''),
      type: 'vmess',
      server: String(j.add || ''),
      port: Number(j.port || 0),
      uuid: String(j.id || ''),
      alterId: Number(j.aid || 0),
      cipher: String(j.scy || 'auto') || 'auto',
      udp: true,
    }
    if (String(j.tls || '').toLowerCase() === 'tls') node.tls = true
    if (j.sni) node.servername = String(j.sni)
    if (j.alpn) node.alpn = String(j.alpn).split(',')
    if (j.fp) node['client-fingerprint'] = String(j.fp)
    const netType = String(j.net || 'tcp')
    if (netType === 'ws') {
      node.network = 'ws'
      const ws = {}
      if (j.path) ws.path = String(j.path)
      if (j.host) ws.headers = { Host: String(j.host) }
      if (Object.keys(ws).length) node['ws-opts'] = ws
    } else if (netType === 'grpc') {
      node.network = 'grpc'
      if (j.path) node['grpc-opts'] = { 'grpc-service-name': String(j.path) }
    } else if (netType === 'h2') {
      node.network = 'h2'
      const h2 = {}
      if (j.host) h2.host = [String(j.host)]
      if (j.path) h2.path = String(j.path)
      if (Object.keys(h2).length) node['h2-opts'] = h2
    } else if (netType === 'tcp' && String(j.type || '') === 'http') {
      node.network = 'http'
    } else {
      node.network = 'tcp'
    }
    return node
  }
  return null
}
function parseSubscription(text) {
  const t = String(text || '').trim()
  if (!t) return []
  if (/^proxies:/m.test(t)) {
    try {
      return parseProxiesYaml(t)
    } catch {
      return []
    }
  }
  let decoded = t
  if (/^[A-Za-z0-9+/=_\-\s]+$/.test(t) && t.length > 32) decoded = b64decode(t)
  if (!decoded || !/[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(decoded)) decoded = t
  const out = []
  for (const line of decoded.split(/\r?\n/)) {
    const l = line.trim()
    if (!/^[a-zA-Z0-9+.-]+:\/\//.test(l)) continue
    try {
      const n = parseV2rayUri(l)
      if (n) out.push(n)
    } catch {
      /* 单条坏链接不影响其它 */
    }
  }
  return out
}

// ---------- 节点清洗与类型归一（只保留 Clash Meta 配置认得的字段） ----------
const COMMON_KEYS = new Set([
  'name',
  'type',
  'server',
  'port',
  'udp',
  'tfo',
  'skip-cert-verify',
  'sni',
  'servername',
  'client-fingerprint',
  'alpn',
  'network',
  'ws-opts',
  'grpc-opts',
  'h2-opts',
  'http-opts',
  'reality-opts',
  'ip-version',
])
const TYPE_KEYS = {
  ss: ['cipher', 'password', 'plugin', 'plugin-opts', 'udp-over-tcp', 'udp-over-tcp-version'],
  vmess: ['uuid', 'alterId', 'cipher', 'tls', 'packet-encoding'],
  vless: ['uuid', 'flow', 'tls', 'encryption', 'packet-encoding'],
  trojan: ['password', 'tls', 'packet-encoding'],
  hysteria2: ['password', 'obfs', 'obfs-password', 'up', 'down', 'fingerprint'],
  hysteria: ['auth-str', 'obfs', 'up', 'down', 'protocol'],
}
function isPrivateHost(host) {
  const h = String(host || '').trim().toLowerCase()
  if (!h) return true
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.invalid') || h.endsWith('.internal')) return true
  if (h.includes(' ')) return true
  const m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/)
  if (m) {
    const a = Number(m[1])
    const b = Number(m[2])
    if (a === 0 || a === 10 || a === 127) return true
    if (a === 169 && b === 254) return true
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
    if (a === 198 && (b === 18 || b === 19)) return true
    if (a === 100 && b >= 64 && b <= 127) return true
    if (a >= 224) return true
    return false
  }
  if (h.startsWith('[') && h.endsWith(']')) return isPrivateHost(h.slice(1, -1))
  if (h.includes(':')) {
    if (h === '::1' || h === '::') return true
    if (h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd')) return true
    return false
  }
  if (!/^[a-z0-9.-]+$/.test(h)) return true
  return false
}
function strOrUndef(v) {
  if (v === undefined || v === null) return undefined
  if (typeof v === 'string') return v
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  return undefined
}
function toBool(v) {
  if (typeof v === 'boolean') return v
  if (typeof v === 'number') return v !== 0
  if (typeof v === 'string') return ['true', '1', 'yes', 'on'].includes(v.toLowerCase())
  return false
}
function coerceAlpn(v) {
  if (Array.isArray(v)) return v.map(String).filter(Boolean)
  if (typeof v === 'string') return v.split(',').map((x) => x.trim()).filter(Boolean)
  return undefined
}
function coerceHeaders(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined
  const out = {}
  for (const [k, val] of Object.entries(v)) {
    const s = strOrUndef(val)
    if (s !== undefined) out[String(k)] = s
  }
  return Object.keys(out).length ? out : undefined
}
function coerceOpts(key, val) {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return undefined
  if (key === 'reality-opts') {
    const out = {}
    if (val['public-key'] !== undefined) out['public-key'] = String(val['public-key'])
    if (val['short-id'] !== undefined) out['short-id'] = String(val['short-id'])
    return Object.keys(out).length ? out : undefined
  }
  if (key === 'ws-opts' || key === 'http-opts') {
    const out = {}
    if (val.path !== undefined) out.path = String(val.path)
    const h = coerceHeaders(val.headers)
    if (h) out.headers = h
    if (val['max-early-data'] !== undefined) out['max-early-data'] = Number(val['max-early-data']) || 0
    if (val['early-data-header-name'] !== undefined) out['early-data-header-name'] = String(val['early-data-header-name'])
    if (val['v2ray-http-upgrade'] !== undefined) out['v2ray-http-upgrade'] = toBool(val['v2ray-http-upgrade'])
    if (val.method !== undefined) out.method = String(val.method)
    return Object.keys(out).length ? out : undefined
  }
  if (key === 'grpc-opts') {
    if (val['grpc-service-name'] === undefined) return undefined
    return { 'grpc-service-name': String(val['grpc-service-name']) }
  }
  if (key === 'h2-opts') {
    const out = {}
    if (val.host !== undefined) out.host = Array.isArray(val.host) ? val.host.map(String) : [String(val.host)]
    if (val.path !== undefined) out.path = String(val.path)
    return Object.keys(out).length ? out : undefined
  }
  if (key === 'plugin-opts') {
    const out = {}
    for (const [k, v] of Object.entries(val)) {
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') out[k] = v
    }
    return Object.keys(out).length ? out : undefined
  }
  return undefined
}
function normalizeProxy(raw) {
  if (!raw || typeof raw !== 'object') return null
  let type = String(raw.type || '').trim().toLowerCase()
  if (type === 'hy2') type = 'hysteria2'
  if (!TYPE_KEYS[type]) return null
  const server = String(raw.server || '').trim()
  const port = Number(raw.port)
  if (isPrivateHost(server)) return null
  if (!Number.isFinite(port) || port < 1 || port > 65535) return null
  const allow = new Set([...COMMON_KEYS, ...TYPE_KEYS[type]])
  const node = { type, server, port }
  for (const [k, v] of Object.entries(raw)) {
    if (k === 'name' || k === 'type' || k === 'server' || k === 'port') continue
    if (!allow.has(k)) continue
    if (k === 'alpn') {
      const a = coerceAlpn(v)
      if (a && a.length) node.alpn = a
    } else if (k === 'reality-opts' || k === 'ws-opts' || k === 'grpc-opts' || k === 'h2-opts' || k === 'http-opts' || k === 'plugin-opts') {
      const o = coerceOpts(k, v)
      if (o) node[k] = o
    } else if (k === 'udp' || k === 'tfo' || k === 'tls' || k === 'skip-cert-verify' || k === 'udp-over-tcp') {
      node[k] = toBool(v)
    } else if (k === 'alterId' || k === 'alterid') {
      node.alterId = Number(v) || 0
    } else {
      const s = strOrUndef(v)
      if (s !== undefined) node[k] = s
    }
  }
  // 类型必填项与字段修正
  if (type === 'ss') {
    if (!node.cipher || !node.password) return null
  } else if (type === 'vmess') {
    if (!node.uuid) return null
    node.cipher = node.cipher || 'auto'
    node.alterId = Number(node.alterId || 0)
    if (!Number.isFinite(node.alterId)) node.alterId = 0
    node.network = node.network || 'tcp'
  } else if (type === 'vless') {
    if (!node.uuid) return null
    node.network = node.network || 'tcp'
  } else if (type === 'trojan') {
    if (!node.password) return null
  } else if (type === 'hysteria2') {
    if (!node.password) return null
    if (node['skip-cert-verify'] === undefined) node['skip-cert-verify'] = true
  } else if (type === 'hysteria') {
    if (!node['auth-str'] && !node.password) return null
  }
  node.port = port
  node.udp = node.udp !== false
  // 去掉 undefined
  for (const k of Object.keys(node)) if (node[k] === undefined) delete node[k]
  return node
}
function dedupeKey(n) {
  const cred = n.uuid || n.password || n['auth-str'] || ''
  return [n.type, n.server, String(n.port), n.cipher || '', cred].join('|')
}
function shortSni(n) {
  const s =
    n.sni ||
    n.servername ||
    (n['ws-opts'] && n['ws-opts'].headers && (n['ws-opts'].headers.Host || n['ws-opts'].headers.host)) ||
    (n['reality-opts'] && '') ||
    ''
  return String(s).split(',')[0].trim()
}

// ---------- 网卡探测（与 setup.cjs 同一套判定） ----------
const TUN_IF_RE = /(mihomo|clash|meta|wintun|sing-?box|tailscale|zerotier|wireguard|openvpn|\btun\b|\btap\b)/i
const VIRTUAL_IF_RE =
  /(mihomo|clash|meta|wintun|sing-?box|tailscale|zerotier|wireguard|openvpn|vpn|loopback|vethernet|hyper-v|vmware|virtualbox|docker|npcap|bluetooth|teredo|isatap|\btun\b|\btap\b)/i
function detectNetInfo() {
  if (process.platform !== 'win32') return { interfaceName: '', tun: false }
  const nets = os.networkInterfaces()
  const cands = []
  let tun = false
  for (const [name, addrs] of Object.entries(nets)) {
    if (!addrs || !addrs.length) continue
    if (TUN_IF_RE.test(name)) tun = true
    for (const a of addrs) {
      if (!(a.family === 'IPv4' || a.family === 4)) continue
      if (a.address.startsWith('198.18.') || a.address.startsWith('198.19.')) tun = true
      if (a.internal || VIRTUAL_IF_RE.test(name)) continue
      if (a.address.startsWith('169.254.')) continue
      if (a.address.startsWith('198.18.') || a.address.startsWith('198.19.')) continue
      if (!a.mac || /^00:00:00:00:00:00$/.test(a.mac)) continue
      cands.push({ name, address: a.address })
      break
    }
  }
  if (!tun || !cands.length) return { interfaceName: '', tun }
  if (cands.length === 1) return { interfaceName: cands[0].name, tun }
  try {
    const outp = execFileSync('route', ['print', '-4'], {
      encoding: 'utf8',
      timeout: 2500,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    const m = outp.match(/^\s*0\.0\.0\.0\s+0\.0\.0\.0\s+\S+\s+(\d+\.\d+\.\d+\.\d+)/m)
    if (m) {
      const hit = cands.find((c) => c.address === m[1])
      if (hit) return { interfaceName: hit.name, tun }
    }
  } catch {
    /* 退回第一块 */
  }
  return { interfaceName: cands[0].name, tun }
}

// ---------- mihomo API 小工具 ----------
function apiReq(method, baseUrl, pathname, bodyObj, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    let u
    try {
      u = new URL(baseUrl)
    } catch {
      return reject(new Error('无效 API 地址: ' + baseUrl))
    }
    const payload = bodyObj === undefined ? null : Buffer.from(JSON.stringify(bodyObj), 'utf8')
    const req = http.request(
      {
        host: u.hostname,
        port: Number(u.port || 80),
        method,
        path: pathname,
        headers: payload ? { 'Content-Type': 'application/json', 'Content-Length': payload.length } : {},
        timeout: timeoutMs,
      },
      (res) => {
        const chunks = []
        res.on('data', (d) => chunks.push(d))
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8')
          let json = null
          try {
            json = JSON.parse(text)
          } catch {
            json = null
          }
          resolve({ status: res.statusCode, json, text })
        })
      }
    )
    req.on('timeout', () => req.destroy(new Error('API 超时')))
    req.on('error', reject)
    if (payload) req.write(payload)
    req.end()
  })
}
async function waitApi(baseUrl, timeoutMs) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await apiReq('GET', baseUrl, '/version', undefined, 2000)
      if (r.status === 200) return true
    } catch {
      /* 还没起来 */
    }
    await sleep(200)
  }
  return false
}
function pickFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer()
    srv.once('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address()
      srv.close(() => resolve(port))
    })
  })
}

// ---------- 临时内核配置生成 ----------
function yamlScalar(v) {
  if (v === null) return 'null'
  if (typeof v === 'string') return JSON.stringify(v)
  if (typeof v === 'boolean' || typeof v === 'number') return String(v)
  return JSON.stringify(String(v))
}
function yamlInlineAny(v) {
  if (Array.isArray(v)) return '[' + v.map((x) => yamlInlineAny(x)).join(', ') + ']'
  if (v && typeof v === 'object') {
    return '{' + Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${yamlInlineAny(x)}`).join(', ') + '}'
  }
  return yamlScalar(v)
}
function buildTempConfig(ids, tpl, testNodes, controllerPort, interfaceName) {
  const lines = []
  lines.push(`mixed-port: 0`)
  lines.push(`port: 0`)
  lines.push(`socks-port: 0`)
  lines.push(`redir-port: 0`)
  lines.push(`tproxy-port: 0`)
  lines.push(`allow-lan: false`)
  lines.push(`mode: rule`)
  lines.push(`log-level: warning`)
  lines.push(`ipv6: true`)
  lines.push(`unified-delay: true`)
  lines.push(`tcp-concurrent: true`)
  lines.push(`find-process-mode: off`)
  lines.push(`external-controller: 127.0.0.1:${controllerPort}`)
  lines.push(`profile: {store-selected: false, store-fake-ip: false}`)
  lines.push(`dns:`)
  lines.push(`  enable: true`)
  lines.push(`  ipv6: true`)
  lines.push(`  default-nameserver: ["223.5.5.5", "119.29.29.29"]`)
  lines.push(`  nameserver: ["https://223.5.5.5/dns-query", "https://1.12.12.12/dns-query"]`)
  lines.push(`  proxy-server-nameserver: ["https://223.5.5.5/dns-query"]`)
  if (interfaceName) lines.push(`interface-name: ${yamlScalar(interfaceName)}`)
  lines.push(`proxies:`)
  let idCount = 0
  ids.forEach((it, i) => {
    const priv = it.masque_priv
    if (!priv) return
    idCount++
    lines.push(`  - name: "WNEW-${i}"`)
    lines.push(`    type: masque`)
    lines.push(`    server: ${yamlScalar(tpl.server || '162.159.198.1')}`)
    lines.push(`    port: ${Number(tpl.port || 443)}`)
    lines.push(`    private-key: ${yamlScalar(priv)}`)
    lines.push(`    public-key: ${yamlScalar(tpl['public-key'] || '')}`)
    lines.push(`    ip: ${yamlScalar(it.v4 || tpl.ip || '172.16.0.2')}`)
    if (it.v6) lines.push(`    ipv6: ${yamlScalar(it.v6)}`)
    lines.push(`    mtu: 1280`)
    lines.push(`    udp: true`)
    lines.push(`    remote-dns-resolve: true`)
    lines.push(`    dns: ["1.1.1.1", "2606:4700:4700::1111"]`)
    lines.push(`    congestion-controller: bbr`)
    lines.push(`    sni: ${yamlScalar(tpl.sni || 'zt-masque.cloudflareclient.com')}`)
  })
  if (idCount === 0) throw new Error('没有可用的 WARP 身份（都缺 masque_priv）')
  testNodes.forEach((n, i) => {
    const obj = {}
    obj.name = n.testName
    obj.type = n.type
    obj.server = n.server
    obj.port = n.port
    for (const [k, v] of Object.entries(n)) {
      if (['name', 'type', 'server', 'port', 'testName', '__src'].includes(k)) continue
      obj[k] = v
    }
    obj['dialer-proxy'] = `WNEW-${i % idCount}`
    const keys = Object.keys(obj)
    keys.forEach((k, ix) => {
      const keyStr = /^[A-Za-z0-9_.-]+$/.test(k) ? k : JSON.stringify(k)
      const prefix = ix === 0 ? '  - ' : '    '
      lines.push(`${prefix}${keyStr}: ${yamlInlineAny(obj[k])}`)
    })
  })
  lines.push(`proxy-groups:`)
  lines.push(`  - name: "TEST"`)
  lines.push(`    type: select`)
  lines.push(`    proxies: [${testNodes.map((c) => yamlScalar(c.testName)).join(', ')}]`)
  lines.push(`rules:`)
  lines.push(`  - "MATCH,TEST"`)
  return lines.join('\n') + '\n'
}
function startTempMihomo(tempDir, cfgPath) {
  const outFd = fs.openSync(path.join(tempDir, 'mihomo.log'), 'a')
  return execFile(MIHOMO_EXE, ['-d', tempDir, '-f', cfgPath], { windowsHide: true, stdio: ['ignore', outFd, outFd] }, () => {})
}

// ---------- 主流程 ----------
function readJson(p, fallback) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'))
  } catch {
    return fallback
  }
}
function writeAtomic(p, text) {
  const tmp = p + '.tmp-' + process.pid
  fs.writeFileSync(tmp, text)
  fs.renameSync(tmp, p)
}
function sampleEven(arr, n) {
  if (arr.length <= n) return arr.slice()
  const out = []
  for (let i = 0; i < n; i++) out.push(arr[Math.floor((i * arr.length) / n)])
  return out
}

async function main() {
  fs.mkdirSync(DATA, { recursive: true })
  if (!acquireLock()) {
    log('SKIP 已有一个节点更新任务在跑')
    out({ ok: true, skipped: true, reason: 'locked' })
    return
  }
  const tmpRoot = path.join(DATA, 'nodes-refresh-tmp')
  let tempChild = null
  try {
    fs.rmSync(tmpRoot, { recursive: true, force: true })
    fs.mkdirSync(tmpRoot, { recursive: true })

    // 1) 读 WARP 身份与模板
    const idsRaw = readJson(path.join(DATA, 'warp_ids.json'), [])
    const ids = (Array.isArray(idsRaw) ? idsRaw : []).filter((x) => x && x.masque_priv && x.v4 && x.v6)
    let tpl = readJson(path.join(DATA, 'warp_tpl.json'), null)
    if (!tpl) tpl = readJson(path.join(RES, 'warp_tpl.json'), null)
    if (ids.length < MIN_IDS) throw new Error(`可用 WARP 身份不足（${ids.length} < ${MIN_IDS}），跳过节点更新`)
    if (!tpl || !tpl['public-key']) throw new Error('缺少 WARP 模板 warp_tpl.json')
    if (!fs.existsSync(MIHOMO_EXE)) throw new Error('缺少 mihomo 内核: ' + MIHOMO_EXE)
    if (!fs.existsSync(SETUP_JS)) throw new Error('缺少 setup.cjs: ' + SETUP_JS)
    log(`STEP 身份 ${ids.length} 个，开始从 ${SOURCES.length} 个免费公开源拉取节点清单`)

    // 2) 拉取订阅源（经本机代理；失败再直连重试一次）
    const fetched = await Promise.all(
      SOURCES.map(async (s) => {
        const attempts = PROXY_URL ? [PROXY_URL, ''] : ['']
        let lastErr = 'fetch failed'
        for (const proxy of attempts) {
          try {
            const text = await fetchText(s.url, proxy, 20000)
            return { ...s, ok: true, text, via: proxy ? 'proxy' : 'direct', bytes: Buffer.byteLength(text) }
          } catch (e) {
            lastErr = String((e && e.message) || e)
          }
        }
        return { ...s, ok: false, error: lastErr }
      })
    )
    const sourceStats = []
    const perSource = []
    for (const f of fetched) {
      if (!f.ok) {
        log(`WARN 源 ${f.id} 拉取失败：${f.error}`)
        sourceStats.push({ id: f.id, ok: false, error: f.error, candidates: 0 })
        perSource.push([])
        continue
      }
      const rawProxies = parseSubscription(f.text)
      const arr = []
      for (const rp of rawProxies) {
        const n = normalizeProxy(rp)
        if (n) {
          n.__src = f.id
          arr.push(n)
        }
      }
      log(`STEP 源 ${f.id} 拉取成功 ${f.bytes}B，解析 ${rawProxies.length} 个，可用 ${arr.length} 个（经 ${f.via}）`)
      sourceStats.push({ id: f.id, ok: true, bytes: f.bytes, parsed: rawProxies.length, candidates: arr.length, via: f.via })
      perSource.push(arr)
    }

    // 2.5) 上一份在用名单也进候选池（还活着的好节点不丢）
    let prevNodesRaw = readJson(LIVE_FILE, null)
    if (!Array.isArray(prevNodesRaw)) prevNodesRaw = readJson(path.join(RES, 'nodes.json'), [])
    const prevPool = []
    for (const p of Array.isArray(prevNodesRaw) ? prevNodesRaw : []) {
      const n = normalizeProxy(p)
      if (n) {
        n.__src = 'prev'
        prevPool.push(n)
      }
    }
    if (prevPool.length) perSource.unshift(prevPool)

    // 3) 去重 + 抽样：每个源等距抽样，避免被单一源的大列表淹没
    const seen = new Set()
    const deduped = perSource.map((arr) => {
      const out = []
      for (const n of arr) {
        const k = dedupeKey(n)
        if (seen.has(k)) continue
        seen.add(k)
        out.push(n)
      }
      return out
    })
    const totalCandidates = deduped.reduce((s, a) => s + a.length, 0)
    if (totalCandidates < SLOT_COUNT) throw new Error(`可用候选节点太少（去重后 ${totalCandidates} 个）`)
    // 正在用的旧名单全量进实测（只有几十个），其余名额按源轮询分配给新候选
    const quotas = new Array(deduped.length).fill(0)
    let remain = MAX_TEST
    if (prevPool.length && deduped[0] === prevPool) {
      const prevDedup = deduped[0]
      const ask = Math.min(prevDedup.length, SLOT_COUNT, remain)
      quotas[0] = ask
      remain -= ask
    }
    let progressed = true
    while (remain > 0 && progressed) {
      progressed = false
      for (let i = 0; i < deduped.length && remain > 0; i++) {
        if (quotas[i] < deduped[i].length && !(i === 0 && prevPool.length && deduped[0] === prevPool)) {
          quotas[i]++
          remain--
          progressed = true
        }
      }
      // 旧名单池若还没拿满（比如 deduped[0] 有 40 个但被去重少一个）就继续补
      if (prevPool.length && deduped[0] === prevPool && quotas[0] < deduped[0].length && remain > 0) {
        quotas[0]++
        remain--
        progressed = true
      }
    }
    const sampled = []
    for (let i = 0; i < deduped.length; i++) {
      if (quotas[i] > 0) sampled.push(...sampleEven(deduped[i], quotas[i]))
    }
    log(`STEP 去重后候选 ${totalCandidates} 个（含在用旧名单 ${prevPool.length} 个），本轮实测 ${sampled.length} 个`)
    if (sampled.length < SLOT_COUNT) throw new Error('可实测候选不足，保留旧名单')

    // 4) 起临时 mihomo 实测延迟
    const controllerPort = await pickFreePort()
    const testBase = `http://127.0.0.1:${controllerPort}`
    const netInfo = detectNetInfo()
    const testNodes = sampled.map((n, i) => ({ ...n, testName: `T${String(i).padStart(3, '0')}` }))
    const cfg = buildTempConfig(ids, tpl, testNodes, controllerPort, netInfo.tun ? netInfo.interfaceName : '')
    const cfgPath = path.join(tmpRoot, 'config.yaml')
    fs.writeFileSync(cfgPath, cfg)
    log(`STEP 启动临时内核校验并测速（控制口 ${controllerPort}${netInfo.interfaceName ? '，出口绑定 ' + netInfo.interfaceName : ''}）`)
    tempChild = startTempMihomo(tmpRoot, cfgPath)
    const apiOk = await waitApi(testBase, 12000)
    if (!apiOk) {
      let tail = ''
      try {
        tail = fs
          .readFileSync(path.join(tmpRoot, 'mihomo.log'), 'utf8')
          .split(/\r?\n/)
          .filter(Boolean)
          .slice(-4)
          .join(' | ')
      } catch {
        /* ignore */
      }
      throw new Error('临时内核未能启动（配置校验失败？）：' + tail.slice(0, 360))
    }
    log('STEP 临时内核已就绪，开始并发测速')

    // 5) 并发测延迟（每节点一次 gstatic 204 真实请求，经 WNEW 身份出 WARP）
    const results = []
    let cursor = 0
    const probeUrl = 'https://www.gstatic.com/generate_204'
    const failedIdx = []
    let round = 0
    while (round < 2) {
      cursor = 0
      const queue = round === 0 ? testNodes.map((_, i) => i) : failedIdx.slice()
      if (round === 1) failedIdx.length = 0
      async function worker() {
        while (cursor < queue.length) {
          const idx = queue[cursor++]
          const n = testNodes[idx]
          try {
            const p = `/proxies/${encodeURIComponent(n.testName)}/delay?timeout=${DELAY_TIMEOUT}&url=${encodeURIComponent(probeUrl)}`
            const r = await apiReq('GET', testBase, p, undefined, DELAY_TIMEOUT + 3000)
            const d = r.json && Number(r.json.delay)
            if (r.status === 200 && Number.isFinite(d) && d > 0 && (MAX_DELAY_MS <= 0 || d <= MAX_DELAY_MS)) {
              results.push({ node: n, delay: d })
              continue
            }
          } catch {
            /* 单节点失败忽略 */
          }
          if (round === 0) failedIdx.push(idx)
        }
      }
      await Promise.all(Array.from({ length: 16 }, () => worker()))
      round++
    }
    // 临时内核用完即停
    try {
      tempChild.kill()
    } catch {
      /* ignore */
    }
    tempChild = null
    results.sort((a, b) => a.delay - b.delay)
    log(`STEP 测速完成：${testNodes.length} 个候选里 ${results.length} 个可用`)
    if (results.length < SLOT_COUNT) {
      throw new Error(`可用节点不足 ${SLOT_COUNT} 个（只有 ${results.length} 个通过延迟实测），保留旧名单`)
    }

    // 6) 选前 SLOT_COUNT 个，按统一 Nxx 命名
    const picked = results.slice(0, SLOT_COUNT)
    const nameUsed = new Set()
    const finalNodes = picked.map((r, i) => {
      const n = { ...r.node }
      const src = n.__src || ''
      delete n.testName
      delete n.__src
      const sniShort = shortSni(n).slice(0, 16)
      let name = `N${String(i).padStart(2, '0')}-${n.server}-${sniShort}`
      let suffix = 1
      while (nameUsed.has(name)) name = `N${String(i).padStart(2, '0')}-${n.server}-${sniShort}#${suffix++}`
      nameUsed.add(name)
      return { name, proxy: n, delay: r.delay, src, type: n.type, prev: src === 'prev' }
    })
    const avgDelay = Math.round(picked.reduce((s, r) => s + r.delay, 0) / picked.length)
    const typeCount = {}
    for (const f of finalNodes) typeCount[f.type] = (typeCount[f.type] || 0) + 1
    const keptPrev = finalNodes.filter((f) => f.prev).length
    log(
      `STEP 选定 ${finalNodes.length} 个节点：平均 ${avgDelay}ms，最快 ${finalNodes[0].name}(${picked[0].delay}ms)，` +
        `最慢 ${finalNodes[finalNodes.length - 1].name}(${picked[picked.length - 1].delay}ms)；类型 ${JSON.stringify(typeCount)}；保留旧名单 ${keptPrev} 个`
    )
    const prevLive = readJson(LIVE_FILE, null)
    const prevNames = Array.isArray(prevLive) ? prevLive.map((x) => x && x.name) : []
    const newNames = finalNodes.map((f) => f.name)
    const changed = prevNames.length !== newNames.length || prevNames.some((n, i) => n !== newNames[i])
    log(`STEP 名单与上一份${changed ? '不同（将热更新）' : '完全相同'}`)

    const nodesJsonText = JSON.stringify(
      finalNodes.map((f) => ({ name: f.name, ...f.proxy })),
      null,
      2
    )
    const meta = {
      updatedAt: Date.now(),
      updatedAtIso: new Date().toISOString(),
      nodesCount: finalNodes.length,
      avgDelayMs: avgDelay,
      bestDelayMs: picked[0].delay,
      keptPrev,
      typeCount,
      sources: sourceStats,
      tested: testNodes.length,
      passed: results.length,
      nodes: finalNodes.map((f) => ({
        name: f.name,
        type: f.proxy.type,
        server: f.proxy.server,
        port: f.proxy.port,
        delayMs: f.delay,
        source: f.src,
      })),
    }

    if (DRY_RUN) {
      if (args['dump-nodes'] && args['dump-nodes'] !== 'true') {
        try {
          fs.writeFileSync(path.resolve(String(args['dump-nodes'])), nodesJsonText)
          log(`STEP 干跑模式：候选名单已导出到 ${path.resolve(String(args['dump-nodes']))}`)
        } catch (e) {
          log('WARN 导出名单失败：' + String((e && e.message) || e))
        }
      }
      log('STEP 干跑模式：不写名单、不动配置')
      out({
        ok: true,
        dryRun: true,
        nodes: finalNodes.length,
        avgDelay,
        tested: testNodes.length,
        passed: results.length,
        changed,
        typeCount,
        keptPrev,
        names: newNames,
      })
      return
    }

    // 7) 写新名单（先备份旧名单）
    const hadPrev = fs.existsSync(LIVE_FILE)
    if (hadPrev) fs.copyFileSync(LIVE_FILE, PREV_FILE)
    writeAtomic(LIVE_FILE, nodesJsonText)

    // 8) 重生成配置（setup.cjs 会优先读 nodes-live.json）
    const setupArgs = [
      SETUP_JS,
      '--data',
      DATA,
      '--res',
      RES,
      '--accel-port',
      String(ACCEL_PORT),
      '--slot-base',
      String(SLOT_BASE),
      '--slots',
      String(SLOT_COUNT),
      '--want-ids',
      String(WANT_IDS),
      '--min-ids',
      String(MIN_IDS),
      '--api-port',
      String(API_PORT),
      '--mixed-port',
      String(MIXED_PORT),
      '--fallback-port',
      String(FALLBACK_PORT),
      '--tun',
      TUN_ON ? 'true' : 'false',
    ]
    const runSetup = () =>
      new Promise((resolve, reject) => {
        execFile(
          NODE_EXE,
          setupArgs,
          { windowsHide: true, timeout: 120000, maxBuffer: 8 * 1024 * 1024 },
          (err, stdout, stderr) => {
            const text = String(stdout || '') + '\n' + String(stderr || '')
            const line = text
              .split(/\r?\n/)
              .reverse()
              .find((l) => l.startsWith('RESULT '))
            let res = null
            try {
              res = line ? JSON.parse(line.slice(7)) : null
            } catch {
              res = null
            }
            if (err && !res) return reject(new Error('setup.cjs 执行失败：' + String(err.message || err).slice(0, 200)))
            if (!res || res.ok !== true) {
              return reject(new Error('setup.cjs 返回失败：' + (res && res.error ? res.error : text.slice(-200))))
            }
            resolve(res)
          }
        )
      })
    const reloadMain = async () => {
      const yamlPath = path.join(DATA, 'mihomo.yaml')
      const rr = await apiReq('PUT', API_URL, '/configs?force=true', { path: yamlPath }, 20000)
      if (rr.status < 200 || rr.status >= 300) throw new Error(`热重载返回 HTTP ${rr.status} ${String(rr.text).slice(0, 120)}`)
    }
    const rollback = async () => {
      try {
        if (hadPrev) fs.copyFileSync(PREV_FILE, LIVE_FILE)
        else fs.rmSync(LIVE_FILE, { force: true })
        await runSetup().catch(() => {})
        await reloadMain().catch(() => {})
      } catch {
        /* 回滚尽力而为 */
      }
    }
    try {
      const setupRes = await runSetup()
      log(`STEP 新配置已生成（nodes=${setupRes.nodes}，来源=${setupRes.nodesSource || 'unknown'}）`)
    } catch (e) {
      await rollback()
      throw new Error('重新生成配置失败，已回滚：' + (e.message || e))
    }

    // 9) 热重载正式内核并确认新名单生效
    try {
      await reloadMain()
      let liveOk = false
      for (let attempt = 0; attempt < 12; attempt++) {
        await sleep(500)
        const pr = await apiReq('GET', API_URL, '/proxies', undefined, 5000)
        const group = pr.json && pr.json.proxies && pr.json.proxies['♻️ 自动选择']
        const all = group && Array.isArray(group.all) ? group.all : []
        if (all.length === newNames.length && newNames.every((n) => all.includes(n))) {
          liveOk = true
          break
        }
      }
      if (!liveOk) throw new Error('热重载后内核里的节点名单未更新')
    } catch (e) {
      await rollback()
      throw new Error('热重载失败，已回滚：' + (e.message || e))
    }

    // 10) 旧名单对应的 8K 干净端口/直链缓存作废（下次一键看 8K 会按新名单重新预检）
    for (const f of ['clean-ports.txt', 'clean-nodes.json']) {
      try {
        fs.rmSync(path.join(DATA, f), { force: true })
      } catch {
        /* ignore */
      }
    }
    writeAtomic(META_FILE, JSON.stringify(meta, null, 2))
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true })
    } catch {
      /* ignore */
    }
    log(`OK 节点名单已自动更新：${finalNodes.length} 个，平均 ${avgDelay}ms，已热重载生效`)
    out({
      ok: true,
      nodes: finalNodes.length,
      avgDelay,
      bestDelay: picked[0].delay,
      tested: testNodes.length,
      passed: results.length,
      changed,
      typeCount,
      keptPrev,
      updatedAt: meta.updatedAt,
    })
  } finally {
    if (tempChild) {
      try {
        tempChild.kill()
      } catch {
        /* ignore */
      }
    }
    releaseLock()
  }
}

module.exports = { parseSubscription, normalizeProxy, parseV2rayUri, parseProxiesYaml, dedupeKey }

if (require.main === module) {
  main().catch((e) => {
    log('ERROR ' + (e && e.stack ? String(e.stack).split('\n')[0] : String(e)))
    out({ ok: false, error: String((e && e.message) || e) })
    process.exit(1)
  })
}
