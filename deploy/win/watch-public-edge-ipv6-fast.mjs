// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 公网直连「IPv4 + IPv6 双栈」快速 DNS 自愈（零成本）：每 5 秒感知本机公网 IPv6/IPv4 变化，
// 用 Cloudflare API 把 fast.aizhs.top 的 AAAA / A 同步到当前地址（系统任务每 2 分钟继续兜底）。
// 分工：本脚本只更新 DNS，不重启任何服务；边缘监听 IPv6 通配 ::、IPv4 绑定 192.168.1.37，
// 换地址后新 IP 天然已在监听。
// 防护：只改 fast.aizhs.top 的 AAAA / A 两条记录的内容与 TTL=60；探测失败绝不乱写；
// 只发布公网 IPv4（STUN/公网回显返回 100.64/10、私网地址时绝不写进 DNS）；
// Cloudflare 令牌只从既有文件读取，绝不打印或落日志；常驻进程由隐藏 VBS 拉起并在异常退出后 5 秒重启。
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import dgram from 'node:dgram'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { sleep } from '../../scripts/lib/script-utils.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(HERE, '..', '..')
const ZONE_ID = '92c4d57a9a073b6ed303d914b3c39bea'
const RECORD_NAME = 'fast.aizhs.top'
const DESIRED_TTL = 60
const CHECK_MS = Number(process.env.IHUI_DNS_FAST_INTERVAL_MS || 5000)
const RECONCILE_MS = Number(process.env.IHUI_DNS_FAST_RECONCILE_MS || 60000)
const LOG_FILE = path.join(REPO_ROOT, 'logs', 'public-edge-ipv6-fast.log')
const STATE_FILE = path.join(REPO_ROOT, 'logs', 'public-edge-ipv6-fast.state.json')
const SYSTEM_STATE_FILE = path.join(REPO_ROOT, 'logs', 'public-edge-ipv6-sync.state.json')
const CF_ENV_FILE = path.join(REPO_ROOT, 'deploy', 'cf-preferred-ip.env')
const DRY_RUN = process.argv.includes('--dry-run') || process.env.IHUI_IPV6_FAST_DRY_RUN === '1'
const ONCE = process.argv.includes('--once')

// IPv4 发现优先走轻量 STUN（UDP，一次往返、无 HTTP 限流），全部超时才退到公网回显 HTTPS。
// 只用境内直连 STUN：cloudflare/google STUN 在本机会被 Cloudflare WARP 出口接走，返回 WARP 的 104.28.x 出口地址，
// 写进 fast.aizhs.top 的 A 记录后会把全国 IPv4 用户带到 Cloudflare 边缘，导致 8443 连不上/延迟暴涨。
const STUN_SERVERS = [
  ['stun.miwifi.com', 3478],
  ['stun.qq.com', 3478],
  ['stun.chat.bilibili.com', 3478],
]
const IPV4_ECHO_URLS = ['https://ip.3322.net', 'https://myip.ipip.net']

function log(message) {
  try {
    fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true })
    try {
      const st = fs.statSync(LOG_FILE)
      if (st.size > 512 * 1024) fs.truncateSync(LOG_FILE, 0)
    } catch {}
    fs.appendFileSync(LOG_FILE, `[${new Date().toISOString()}] ${message}\n`, 'utf8')
  } catch {}
}

function writeState(state) {
  try {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true })
    const tmp = `${STATE_FILE}.${process.pid}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8')
    fs.renameSync(tmp, STATE_FILE)
  } catch {}
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function loadToken() {
  const raw = fs.readFileSync(CF_ENV_FILE, 'utf8')
  const matched = /^\s*CLOUDFLARE_API_TOKEN\s*=\s*(.+?)\s*$/m.exec(raw)
  const token = (matched?.[1] || '').trim().replace(/^["']|["']$/g, '')
  if (!token) throw new Error('missing CLOUDFLARE_API_TOKEN')
  return token
}

function normalizeV6(value) {
  const v = String(value || '').trim().toLowerCase()
  return /^[23][0-9a-f]{3}:[0-9a-f:]+$/.test(v) ? v : ''
}

function normalizeV4(value) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(value || '').trim())
  if (!m) return ''
  const parts = m.slice(1).map(Number)
  if (parts.some((n) => n < 0 || n > 255)) return ''
  return parts.join('.')
}

/** 只有公网单播 IPv4 才允许写进 DNS；CGNAT(100.64/10)、私网、回环等一律拒绝。 */
function ipv4ToInt(ip) {
  return ip.split('.').reduce((acc, part) => ((acc << 8) | Number(part)) >>> 0, 0)
}

// Cloudflare/WARP 出口段：本机开着 Cloudflare WARP 时，境外回显/STUN 会拿到这些地址，
// 它们是 WARP 出口而不是本机公网入口，绝不能写进 fast.aizhs.top 的 A 记录。
const CLOUDFLARE_V4_CIDRS = [
  '104.16.0.0/12',
  '162.158.0.0/15',
  '172.64.0.0/13',
  '173.245.48.0/20',
  '103.21.244.0/22',
  '103.22.200.0/22',
  '103.31.4.0/22',
  '141.101.64.0/18',
  '108.162.192.0/18',
  '190.93.240.0/20',
  '188.114.96.0/20',
  '197.234.240.0/22',
  '198.41.128.0/17',
  '131.0.72.0/22',
].map((cidr) => {
  const [base, bits] = cidr.split('/')
  const mask = bits === '0' ? 0 : (0xffffffff << (32 - Number(bits))) >>> 0
  return { base: ipv4ToInt(base) & mask, mask }
})

function isCloudflareOrWarpV4(ip) {
  const value = ipv4ToInt(ip)
  return CLOUDFLARE_V4_CIDRS.some(({ base, mask }) => (value & mask) === base)
}

function classifyV4(address) {
  const ip = normalizeV4(address)
  if (!ip) return 'invalid'
  const [a, b] = ip.split('.').map(Number)
  if (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  ) {
    return 'nonpublic'
  }
  if (isCloudflareOrWarpV4(ip)) return 'warp-egress'
  return 'public'
}

function extractV4(text) {
  const m = String(text || '').match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/)
  return m ? normalizeV4(m[0]) : ''
}

function localV6Candidates() {
  const out = []
  for (const list of Object.values(os.networkInterfaces())) {
    for (const item of list || []) {
      if (item.family !== 'IPv6' || item.internal) continue
      const address = normalizeV6(item.address)
      if (!address) continue
      out.push({ address, cidr: String(item.cidr || ''), scopeid: item.scopeid })
    }
  }
  return out
}

function pickStableV6() {
  const candidates = localV6Candidates()
  if (!candidates.length) return ''
  const previous = normalizeV6(readJson(STATE_FILE)?.address) || normalizeV6(readJson(SYSTEM_STATE_FILE)?.address)
  if (previous && candidates.some((item) => item.address === previous)) return previous
  try {
    // 与 sync-public-edge-ipv6.ps1 同口径：优先 RA 分配的 Link 稳定后缀，避开会轮换的 Random 隐私地址。
    const script = [
      "$c = @(Get-NetIPAddress -AddressFamily IPv6 -ErrorAction SilentlyContinue | Where-Object {",
      "  $_.AddressState -eq 'Preferred' -and $_.PrefixOrigin -eq 'RouterAdvertisement' -and",
      "  $_.SkipAsSource -eq $false -and ([string]$_.IPAddress) -match '^[23][0-9a-fA-F]{3}:'",
      "})",
      "$p = $c | Where-Object { $_.SuffixOrigin -eq 'Link' } | Select-Object -First 1",
      "if (-not $p) { $p = $c | Sort-Object { $_.ValidLifetime } -Descending | Select-Object -First 1 }",
      "if ($p) { [string]$p.IPAddress }",
    ].join('\n')
    const picked = normalizeV6(
      execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
        encoding: 'utf8',
        timeout: 10000,
        windowsHide: true,
      }).trim(),
    )
    if (picked) return picked
  } catch (err) {
    log(`挑选稳定 IPv6 失败(下次重试): ${err?.message || err}`)
  }
  const wide = candidates.filter((item) => item.cidr.endsWith('/64'))
  if (wide.length === 1) return wide[0].address
  if (candidates.length === 1) return candidates[0].address
  return ''
}

/** 对 STUN Binding Request 的最小实现：解析 XOR-MAPPED-ADDRESS（IPv4）。 */
function stunProbe(host, port, timeoutMs = 2500) {
  return new Promise((resolve) => {
    let socket
    let done = false
    const finish = (value) => {
      if (done) return
      done = true
      clearTimeout(timer)
      try {
        socket?.close()
      } catch {}
      resolve(value)
    }
    const timer = setTimeout(() => finish({ ip: '', error: 'timeout' }), timeoutMs)
    try {
      socket = dgram.createSocket('udp4')
      socket.on('error', (err) => finish({ ip: '', error: err?.message || 'socket-error' }))
      socket.on('message', (msg) => {
        try {
          if (msg.length < 20 || msg.readUInt16BE(0) !== 0x0101) return
          let pos = 20
          while (pos + 4 <= msg.length) {
            const attrType = msg.readUInt16BE(pos)
            const attrLen = msg.readUInt16BE(pos + 2)
            const valAt = pos + 4
            if (valAt + attrLen > msg.length) break
            if ((attrType === 0x0020 || attrType === 0x0001) && attrLen >= 8) {
              const family = msg[valAt + 1]
              if (family === 1) {
                let ipBytes = Buffer.from(msg.subarray(valAt + 4, valAt + 8))
                if (attrType === 0x0020) {
                  const mask = Buffer.from([0x21, 0x12, 0xa4, 0x42])
                  for (let i = 0; i < 4; i++) ipBytes[i] ^= mask[i]
                }
                const ip = [...ipBytes].join('.')
                if (normalizeV4(ip)) return finish({ ip, error: '' })
              }
            }
            pos = valAt + attrLen + ((4 - (attrLen % 4)) % 4)
          }
        } catch (err) {
          finish({ ip: '', error: err?.message || 'parse-error' })
        }
      })
      const tid = Buffer.from(Array.from({ length: 12 }, () => Math.floor(Math.random() * 256)))
      const req = Buffer.alloc(20)
      req.writeUInt16BE(0x0001, 0)
      req.writeUInt16BE(0, 2)
      req.writeUInt32BE(0x2112a442, 4)
      tid.copy(req, 8)
      socket.send(req, port, host, (err) => {
        if (err) finish({ ip: '', error: err?.message || 'send-error' })
      })
    } catch (err) {
      finish({ ip: '', error: err?.message || 'setup-error' })
    }
  })
}

let preferredStunIdx = 0
let preferredEchoIdx = 0

async function discoverV4() {
  const n = STUN_SERVERS.length
  let sawWarp = false
  for (let offset = 0; offset < n; offset++) {
    const idx = (preferredStunIdx + offset) % n
    const [host, port] = STUN_SERVERS[idx]
    const res = await stunProbe(host, port)
    if (res.ip) {
      const kind = classifyV4(res.ip)
      if (kind === 'public') {
        preferredStunIdx = idx
        return { ip: res.ip, source: `stun:${host}`, kind }
      }
      if (kind === 'warp-egress') sawWarp = true
    }
  }
  const m = IPV4_ECHO_URLS.length
  for (let offset = 0; offset < m; offset++) {
    const idx = (preferredEchoIdx + offset) % m
    try {
      const res = await fetch(IPV4_ECHO_URLS[idx], { signal: AbortSignal.timeout(5000) })
      if (!res.ok) continue
      const ip = extractV4(await res.text())
      if (!ip) continue
      const kind = classifyV4(ip)
      if (kind !== 'public') {
        if (kind === 'warp-egress') sawWarp = true
        continue
      }
      preferredEchoIdx = idx
      return { ip, source: IPV4_ECHO_URLS[idx], kind }
    } catch {
      /* 尝试下一个回显源 */
    }
  }
  return { ip: '', source: '', kind: sawWarp ? 'warp-egress' : 'unknown' }
}

let token = ''
const records = {
  AAAA: { type: 'AAAA', id: '', content: '', ttl: 0, nextReconcileAt: 0 },
  A: { type: 'A', id: '', content: '', ttl: 0, nextReconcileAt: 0 },
}
let lastV6 = ''
let lastV4 = ''
let lastStateKey = ''
let nonPublicSince = 0

function cfHeaders() {
  if (!token) token = loadToken()
  return { Authorization: `Bearer ${token}`, 'content-type': 'application/json' }
}

async function cfRequest(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: cfHeaders(),
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  })
  const json = await res.json().catch(() => null)
  if (!res.ok || !json?.success) {
    const code = json?.errors?.[0]?.code || res.status
    const message = json?.errors?.[0]?.message || `HTTP ${res.status}`
    throw new Error(`Cloudflare ${method} ${code}: ${message}`)
  }
  return json
}

async function fetchRecord(type) {
  const recState = records[type]
  const query = new URLSearchParams({ type, name: RECORD_NAME })
  const json = await cfRequest('GET', `https://api.cloudflare.com/client/v4/zones/${ZONE_ID}/dns_records?${query}`)
  const rec = Array.isArray(json.result) ? json.result[0] : null
  if (!rec) {
    recState.id = ''
    recState.content = ''
    recState.ttl = 0
    return false
  }
  recState.id = String(rec.id || '')
  recState.content = type === 'AAAA' ? normalizeV6(rec.content) : normalizeV4(rec.content)
  recState.ttl = Number(rec.ttl) || 0
  return true
}

async function createRecord(type, address) {
  const recState = records[type]
  if (DRY_RUN) {
    log(`[DryRun] 将创建 ${RECORD_NAME} ${type} ${address} TTL ${DESIRED_TTL}`)
    recState.content = address
    recState.ttl = DESIRED_TTL
    return
  }
  const json = await cfRequest('POST', `https://api.cloudflare.com/client/v4/zones/${ZONE_ID}/dns_records`, {
    type,
    name: RECORD_NAME,
    content: address,
    ttl: DESIRED_TTL,
    proxied: false,
  })
  const rec = json.result || {}
  recState.id = String(rec.id || '')
  recState.content = address
  recState.ttl = DESIRED_TTL
  log(`已创建 DNS：${RECORD_NAME} ${type} ${address} TTL ${DESIRED_TTL}`)
}

async function deleteRecord(type, reason) {
  const recState = records[type]
  if (!recState.id) return false
  if (DRY_RUN) {
    log(`[DryRun] 将删除 ${RECORD_NAME} ${type} ${recState.content}（${reason}）`)
    recState.id = ''
    recState.content = ''
    recState.ttl = 0
    return true
  }
  await cfRequest('DELETE', `https://api.cloudflare.com/client/v4/zones/${ZONE_ID}/dns_records/${recState.id}`)
  log(`已删除 DNS：${RECORD_NAME} ${type} ${recState.content}（${reason}）`)
  recState.id = ''
  recState.content = ''
  recState.ttl = 0
  return true
}

async function patchRecord(type, address) {
  const recState = records[type]
  if (!recState.id) await fetchRecord(type)
  if (DRY_RUN) {
    log(`[DryRun] 将更新 ${RECORD_NAME} ${type} ${recState.content || '-'} -> ${address} TTL ${DESIRED_TTL}`)
    recState.content = address
    recState.ttl = DESIRED_TTL
    return
  }
  await cfRequest(
    'PATCH',
    `https://api.cloudflare.com/client/v4/zones/${ZONE_ID}/dns_records/${recState.id}`,
    { content: address, ttl: DESIRED_TTL },
  )
  log(`已更新 DNS：${RECORD_NAME} ${type} ${recState.content || '-'} -> ${address} TTL ${recState.ttl || '-'} -> ${DESIRED_TTL}`)
  recState.content = address
  recState.ttl = DESIRED_TTL
}

function emitState(state) {
  const key = JSON.stringify(state)
  if (key === lastStateKey) return
  lastStateKey = key
  writeState(state)
}

async function syncFamily(type, address, now) {
  if (type === 'A' && classifyV4(address) !== 'public') {
    throw new Error(`refuse non-public/warp IPv4 ${address} (${classifyV4(address)})`)
  }
  const recState = records[type]
  if (now >= recState.nextReconcileAt) {
    await fetchRecord(type)
    recState.nextReconcileAt = now + RECONCILE_MS
  }
  if (!recState.id) {
    await createRecord(type, address)
    return { result: 'synced', action: 'dns-created', address, dns: recState.content, ttl: recState.ttl }
  }
  if (recState.content !== address || recState.ttl !== DESIRED_TTL) {
    await patchRecord(type, address)
    return { result: 'synced', action: 'dns-updated', address, dns: recState.content, ttl: recState.ttl }
  }
  return { result: 'ok', action: 'none', address, dns: recState.content, ttl: recState.ttl }
}

async function withdrawA(now) {
  const recState = records.A
  if (now >= recState.nextReconcileAt) {
    await fetchRecord('A')
    recState.nextReconcileAt = now + RECONCILE_MS
  }
  if (!recState.id) {
    return { address: '', result: 'withdrawn', action: 'none', dns: '', ttl: 0 }
  }
  await deleteRecord('A', '无公网 IPv4，避免继续指向旧地址')
  return { address: '', result: 'withdrawn', action: 'dns-deleted', dns: '', ttl: 0 }
}

async function tick() {
  const now = Date.now()
  const stableV6 = pickStableV6()
  const v4 = await discoverV4()

  if (stableV6 && lastV6 && lastV6 !== stableV6) log(`本机稳定 IPv6 变化：${lastV6} -> ${stableV6}`)
  if (stableV6) lastV6 = stableV6
  if (v4.kind === 'public' && v4.ip) {
    if (lastV4 && lastV4 !== v4.ip) log(`公网 IPv4 变化：${lastV4} -> ${v4.ip} (${v4.source})`)
    lastV4 = v4.ip
  }

  const ipv6 = stableV6
    ? { address: stableV6 }
    : { address: '', result: 'no-public-ipv6' }
  if (stableV6) {
    try {
      Object.assign(ipv6, await syncFamily('AAAA', stableV6, now))
    } catch (err) {
      records.AAAA.nextReconcileAt = 0
      ipv6.result = 'error'
      ipv6.error = String(err?.message || err).slice(0, 160)
      log(`同步 AAAA 失败(下次 5 秒重试): ${ipv6.error}`)
    }
  }

  const ipv4 = {
    address: v4.ip,
    source: v4.source,
    kind: v4.kind,
    result:
      v4.kind === 'public'
        ? 'pending'
        : v4.kind === 'nonpublic'
          ? 'no-public-ipv4'
          : v4.kind === 'warp-egress'
            ? 'warp-egress-rejected'
            : 'ipv4-undetermined',
  }
  if (v4.kind === 'public' && v4.ip) {
    nonPublicSince = 0
    try {
      Object.assign(ipv4, await syncFamily('A', v4.ip, now))
    } catch (err) {
      records.A.nextReconcileAt = 0
      ipv4.result = 'error'
      ipv4.error = String(err?.message || err).slice(0, 160)
      log(`同步 A 失败(下次 5 秒重试): ${ipv4.error}`)
    }
  } else if (v4.kind === 'nonpublic' && v4.ip) {
    // 明确探到 CGNAT/私网地址（如换到无公网 IPv4 的网络）：连续 15 秒确认后撤下 A 记录，
    // 避免 IPv4 客户端继续被带到已不属于本机的旧公网地址；IPv6 直连不受影响。
    if (!nonPublicSince) nonPublicSince = now
    if (now - nonPublicSince >= 15000) {
      try {
        Object.assign(ipv4, await withdrawA(now))
      } catch (err) {
        records.A.nextReconcileAt = 0
        ipv4.result = 'error'
        ipv4.error = String(err?.message || err).slice(0, 160)
        log(`撤下 A 记录失败(下次 5 秒重试): ${ipv4.error}`)
      }
    } else {
      ipv4.result = 'nonpublic-grace'
    }
  } else {
    nonPublicSince = 0
  }

  const actions = [ipv6.action, ipv4.action].filter(Boolean)
  const dnsAction = actions.find((a) => a.startsWith('dns-')) || ''
  const errors = [ipv6.result === 'error', ipv4.result === 'error'].filter(Boolean).length
  const v6Healthy = ipv6.result === 'ok' || ipv6.result === 'synced'
  const v4Healthy = ipv4.result === 'ok' || ipv4.result === 'synced'
  emitState({
    checkedAt: new Date().toISOString(),
    result: errors ? 'partial-error' : dnsAction ? 'synced' : v6Healthy && v4Healthy ? 'ok' : 'degraded',
    action: dnsAction || (errors ? 'error' : 'none'),
    address: stableV6 || lastV6,
    dns: ipv6.dns || '',
    ttl: ipv6.ttl ?? 0,
    lastAddress: lastV6,
    ipv6,
    ipv4,
  })
}

let stopping = false
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    stopping = true
  })
}

while (!stopping) {
  try {
    await tick()
  } catch (err) {
    log(`同步异常(下次 5 秒重试): ${err?.message || err}`)
    if (ONCE) {
      process.exitCode = 1
      break
    }
    await sleep(5000)
    continue
  }
  if (ONCE) break
  await sleep(CHECK_MS)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
