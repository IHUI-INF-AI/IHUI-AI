// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use strict'

/**
 * 「网络加速 · 8K」首次启用准备脚本（Node，零第三方依赖）。
 *
 * 做三件事（全部幂等，可反复运行）：
 *   1. 证书：数据目录缺 ca.crt/leaf.crt 时用 cert.cjs 现场生成本机专属 CA + *.googlevideo.com 叶子证书；
 *   2. 免费 WARP 身份：数据目录 warp_ids.json 不足 wantIds 时向 Cloudflare 免费注册接口注册
 *      （无账号、零付费），至少要有 minIds 个才允许继续；
 *   3. 生成 mihomo 配置 mihomo.yaml（12 个 WARP 身份轮询绑定 40 个免费节点 + 40 个专属端口 +
 *      本地 8K 加速器入口）与 ports.txt。
 *
 * 用法：
 *   node setup.cjs --data <数据目录> [--res <资源目录>] [--upstream http://127.0.0.1:7890]
 *                  [--accel-port 18899] [--slot-base 35500] [--want-ids 12] [--min-ids 6]
 *                  [--api-port 19090] [--mixed-port 17890]
 * 输出：进度行 + 最后一行 `RESULT {json}`；成功退出码 0，失败 1（RESULT 里带 error）。
 */
const { execFileSync } = require('node:child_process')
const crypto = require('node:crypto')
const fs = require('node:fs')
const http = require('node:http')
const os = require('node:os')
const path = require('node:path')
const tls = require('node:tls')

const { generateLocalCerts, verifyLocalCerts } = require('./cert.cjs')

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
const ACCEL_PORT = Number(args['accel-port'] || 18899)
const SLOT_BASE = Number(args['slot-base'] || 35500)
const SLOT_COUNT = Number(args['slots'] || 40)
const WANT_IDS = Number(args['want-ids'] || 12)
const MIN_IDS = Number(args['min-ids'] || 6)
const API_PORT = Number(args['api-port'] || 19090)
const MIXED_PORT = Number(args['mixed-port'] || 17890)
const FALLBACK_PORT = Number(args['fallback-port'] || 17891)
const UPSTREAM = args.upstream && args.upstream !== 'none' ? String(args.upstream).trim() : ''
// 全机 TUN 接管（默认开）。客户端非管理员时由 Rust 侧显式传 --tun false，退回「系统代理」模式。
const TUN_ON = !['false', '0', 'off', 'no'].includes(String(args.tun ?? 'true').trim().toLowerCase())

function log(s) {
  console.log(s)
}
function out(obj) {
  console.log('RESULT ' + JSON.stringify(obj))
}

// ---------- 最小 YAML 发射器（JSON 双引号字符串即合法 YAML 标量） ----------
function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
}
function yScalar(v) {
  if (v === null) return 'null'
  if (typeof v === 'string') return JSON.stringify(v)
  if (typeof v === 'boolean' || typeof v === 'number') return String(v)
  return JSON.stringify(String(v))
}
function yInline(v) {
  if (Array.isArray(v)) return '[' + v.map((x) => yInline(x)).join(', ') + ']'
  return yScalar(v)
}
function yKeys(obj) {
  return Object.keys(obj).filter((k) => obj[k] !== undefined)
}
function yObject(obj, indent) {
  const lines = []
  for (const k of yKeys(obj)) {
    const v = obj[k]
    const key = /^[A-Za-z0-9_.-]+$/.test(k) ? k : JSON.stringify(k)
    if (isPlainObject(v)) {
      lines.push(`${indent}${key}:`)
      lines.push(...yObject(v, indent + '  '))
    } else if (Array.isArray(v) && v.length > 0 && v.some(isPlainObject)) {
      lines.push(`${indent}${key}:`)
      for (const item of v) {
        if (isPlainObject(item)) {
          const childIndent = indent + '    '
          const sub = yObject(item, childIndent)
          sub[0] = `${indent}  - ${sub[0].slice(childIndent.length)}`
          lines.push(...sub)
        } else lines.push(`${indent}  - ${yInline(item)}`)
      }
    } else {
      lines.push(`${indent}${key}: ${yInline(v)}`)
    }
  }
  return lines
}
function toYaml(doc) {
  return yObject(doc, '').join('\n') + '\n'
}

// ---------- 原始 HTTPS POST（支持经 HTTP 代理 CONNECT 隧道） ----------
function decodeChunked(buf) {
  let out = Buffer.alloc(0)
  let i = 0
  while (i < buf.length) {
    const nl = buf.indexOf('\r\n', i)
    if (nl < 0) break
    const size = parseInt(buf.subarray(i, nl).toString('ascii').split(';')[0].trim(), 16)
    if (!Number.isFinite(size) || size === 0) break
    out = Buffer.concat([out, buf.subarray(nl + 2, nl + 2 + size)])
    i = nl + 2 + size + 2
  }
  return out
}
function findHeaderEnd(buf) {
  return buf.indexOf('\r\n\r\n')
}
function parseHttpResponse(buf) {
  const end = findHeaderEnd(buf)
  if (end < 0) throw new Error('响应不完整')
  const head = buf.subarray(0, end).toString('latin1').split('\r\n')
  const status = Number((head[0].split(' ')[1] || '0').trim())
  const headers = {}
  for (const line of head.slice(1)) {
    const idx = line.indexOf(':')
    if (idx > 0) headers[line.slice(0, idx).trim().toLowerCase()] = line.slice(idx + 1).trim()
  }
  let body = buf.subarray(end + 4)
  if ((headers['transfer-encoding'] || '').toLowerCase().includes('chunked')) body = decodeChunked(body)
  return { status, headers, body }
}

function httpsPostViaTunnel(urlStr, bodyStr, headers, proxyUrl, timeoutMs) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr)
    const payload = Buffer.from(bodyStr || '', 'utf8')
    const reqHeaders = {
      Host: u.hostname,
      'Content-Type': 'application/json',
      'Content-Length': String(payload.length),
      Connection: 'close',
      ...headers,
    }
    let settled = false
    const done = (fn, v) => {
      if (settled) return
      settled = true
      fn(v)
    }
    const timer = setTimeout(() => done(reject, new Error('请求超时')), timeoutMs || 20000)
    const finish = (fn, v) => {
      clearTimeout(timer)
      done(fn, v)
    }

    const sendOver = (socket, _tlsHost) => {
      let raw = ''
      for (const [k, v] of Object.entries(reqHeaders)) raw += `${k}: ${v}\r\n`
      const head = `${'POST'} ${u.pathname}${u.search} HTTP/1.1\r\n${raw}\r\n`
      const chunks = []
      socket.on('data', (d) => chunks.push(d))
      socket.on('error', (e) => finish(reject, e))
      socket.on('close', () => {
        try {
          finish(resolve, parseHttpResponse(Buffer.concat(chunks)))
        } catch (e) {
          finish(reject, e)
        }
      })
      socket.write(Buffer.concat([Buffer.from(head, 'latin1'), payload]))
    }

    if (!proxyUrl) {
      const sock = tls.connect({ host: u.hostname, port: Number(u.port || 443), servername: u.hostname }, () => {
        sendOver(sock, u.hostname)
      })
      sock.on('error', (e) => finish(reject, e))
      return
    }
    let p
    try {
      p = new URL(proxyUrl)
    } catch {
      return finish(reject, new Error('上游代理地址无效: ' + proxyUrl))
    }
    const creq = http.request({
      host: p.hostname,
      port: Number(p.port || (p.protocol === 'https:' ? 443 : 80)),
      method: 'CONNECT',
      path: `${u.hostname}:${u.port || 443}`,
      headers: { Host: `${u.hostname}:${u.port || 443}` },
    })
    creq.on('connect', (res, socket) => {
      if (res.statusCode !== 200) {
        socket.destroy()
        return finish(reject, new Error(`代理 CONNECT 失败 ${res.statusCode}`))
      }
      const tsock = tls.connect({ socket, servername: u.hostname }, () => sendOver(tsock, u.hostname))
      tsock.on('error', (e) => finish(reject, e))
    })
    creq.on('error', (e) => finish(reject, e))
    creq.setTimeout(timeoutMs || 20000, () => creq.destroy(new Error('代理连接超时')))
    creq.end()
  })
}

async function httpsJson(urlStr, bodyStr, headers, proxyUrl, timeoutMs) {
  const r = await httpsPostViaTunnel(urlStr, bodyStr, headers, proxyUrl, timeoutMs)
  let json = null
  try {
    json = JSON.parse(r.body.toString('utf8'))
  } catch {
    json = null
  }
  return { status: r.status, json, text: r.body.toString('utf8').slice(0, 300) }
}

// ---------- 免费 WARP 身份注册 ----------
function genWarpKey() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  // 注册接口要 PKCS#8 DER base64（与 wgcf 一致）；mihomo masque 的 private-key 要 SEC1 DER base64
  const pubSpki = publicKey.export({ type: 'spki', format: 'der' })
  const privPkcs8 = privateKey.export({ type: 'pkcs8', format: 'der' })
  const privSec1 = privateKey.export({ type: 'sec1', format: 'der' })
  return {
    registerPriv: privPkcs8.toString('base64'),
    registerPub: pubSpki.toString('base64'),
    masquePriv: privSec1.toString('base64'),
  }
}

function isoNoMs(d) {
  return d.toISOString().replace(/\.\d{3}Z$/, '.000Z')
}

async function registerOne(proxyUrl) {
  const keys = genWarpKey()
  const body = JSON.stringify({
    key: keys.registerPub,
    install_id: '',
    fcm_token: '',
    tos: isoNoMs(new Date()),
    model: 'PC',
    serial_number: '',
    locale: 'en_US',
  })
  const headers = {
    'User-Agent': 'okhttp/3.12.1',
    'CF-Client-Version': 'a-6.30.1',
    'Content-Type': 'application/json',
  }
  const res = await httpsJson('https://api.cloudflareclient.com/v0a2158/reg', body, headers, proxyUrl, 25000)
  if (res.status !== 200 || !res.json || !res.json.config) {
    throw new Error(`注册失败 HTTP ${res.status} ${res.text || ''}`.trim())
  }
  const d = res.json
  const cfg = d.config || {}
  const iface = cfg.interface || {}
  const addrs = iface.addresses || {}
  const peer = (cfg.peers || [{}])[0] || {}
  return {
    priv: keys.registerPriv,
    masque_priv: keys.masquePriv,
    pub: keys.registerPub,
    peer_pub: peer.public_key || '',
    v4: addrs.v4 || '',
    v6: addrs.v6 || '',
    client_id: cfg.client_id || '',
    id: d.id || '',
    created: Math.floor(Date.now() / 1000),
  }
}

function regProxies() {
  const list = []
  if (UPSTREAM) list.push(UPSTREAM)
  if (process.env.HTTPS_PROXY) list.push(process.env.HTTPS_PROXY)
  if (process.env.HTTP_PROXY) list.push(process.env.HTTP_PROXY)
  list.push('http://127.0.0.1:7890')
  list.push('')
  return [...new Set(list)]
}

async function ensureIdentities(idsFile) {
  let ids = []
  if (fs.existsSync(idsFile)) {
    try {
      const raw = JSON.parse(fs.readFileSync(idsFile, 'utf8'))
      if (Array.isArray(raw)) ids = raw.filter((x) => x && x.priv && x.v4 && x.v6)
    } catch {
      ids = []
    }
  }
  const save = (arr) => fs.writeFileSync(idsFile, JSON.stringify(arr, null, 1))
  // 补齐 masque_priv 字段（老数据只有 priv）
  for (const it of ids) {
    if (!it.masque_priv && it.priv) {
      try {
        const k = crypto.createPrivateKey({ key: Buffer.from(it.priv, 'base64'), format: 'der', type: 'pkcs8' })
        it.masque_priv = k.export({ type: 'sec1', format: 'der' }).toString('base64')
      } catch {
        /* 留空，构建配置时跳过 */
      }
    }
  }
  const need = Math.max(0, WANT_IDS - ids.length)
  if (need === 0) {
    save(ids)
    return ids
  }
  log(`STEP 正在免费注册 WARP 身份：已有 ${ids.length} 个，再注册 ${need} 个（零付费，Cloudflare 免费接口）`)
  const candidates = regProxies()
  let idx = 0
  let wrote = false
  async function worker() {
    while (idx < need) {
      const my = idx++
      let lastErr = null
      for (let attempt = 0; attempt < Math.max(3, candidates.length); attempt++) {
        const proxy = candidates[attempt % candidates.length]
        try {
          const rec = await registerOne(proxy)
          ids.push(rec)
          save(ids)
          wrote = true
          log(`OK 身份 ${ids.length}/${WANT_IDS} v4=${rec.v4}${proxy ? ' 经代理 ' + proxy : ' 直连'}`)
          lastErr = null
          break
        } catch (e) {
          lastErr = e
          log(`WARN 注册重试(${attempt + 1})：${e.message || e}`)
        }
      }
      if (lastErr) log(`FAIL 身份 ${my + 1} 注册失败：${lastErr.message || lastErr}`)
    }
  }
  await Promise.all([worker(), worker(), worker()])
  if (!wrote && ids.length > 0) save(ids)
  return ids
}

// ---------- 网卡探测（与其它 TUN 代理共存时绑定物理网卡，避免回环/断流） ----------
const PROBE_URL = 'https://www.gstatic.com/generate_204'
const TUN_IF_RE = /(mihomo|clash|meta|wintun|sing-?box|tailscale|zerotier|wireguard|openvpn|\btun\b|\btap\b)/i
const VIRTUAL_IF_RE =
  /(mihomo|clash|meta|wintun|sing-?box|tailscale|zerotier|wireguard|openvpn|vpn|loopback|vethernet|hyper-v|vmware|virtualbox|docker|npcap|bluetooth|teredo|isatap|\btun\b|\btap\b)/i

function isIpv4(a) {
  return a && (a.family === 'IPv4' || a.family === 4)
}

/**
 * 选默认出口的物理网卡：排除 TUN/虚拟网卡/无 MAC/链路本地/198.18 测试段，
 * 优先用 Windows 默认路由（0.0.0.0）对应的网卡 IP 反查名称。
 */
function detectNetInfo() {
  if (process.platform !== 'win32') return { interfaceName: '', tun: false }
  const nets = os.networkInterfaces()
  const cands = []
  let tun = false
  for (const [name, addrs] of Object.entries(nets)) {
    if (!addrs || !addrs.length) continue
    if (TUN_IF_RE.test(name)) tun = true
    for (const a of addrs) {
      if (!isIpv4(a)) continue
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
    const out = execFileSync('route', ['print', '-4'], {
      encoding: 'utf8',
      timeout: 2500,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    const m = out.match(/^\s*0\.0\.0\.0\s+0\.0\.0\.0\s+\S+\s+(\d+\.\d+\.\d+\.\d+)/m)
    if (m) {
      const hit = cands.find((c) => c.address === m[1])
      if (hit) return { interfaceName: hit.name, tun }
    }
  } catch {
    /* route 命令不可用时退回第一块候选网卡 */
  }
  return { interfaceName: cands[0].name, tun }
}

// ---------- 配置生成 ----------
// 豆包 + 字节系国内域名白名单（与 Clash Verge 脚本、WarpMihomo 旧配置保持同一份清单）：
// 这些域名必须永远直连，命中第一条 DOMAIN-SUFFIX 就直接出网，不经过任何 WARP 节点/代理组。
const DIRECT_CN_DOMAINS = [
  'doubao.com',
  'doubao.cn',
  'doubaocdn.com',
  'bytedance.com',
  'bytedanceapi.com',
  'bytedancevod.com',
  'byteimg.com',
  'bytecdn.cn',
  'bytedns1.com',
  'bytedns2.com',
  'bytegoofy.com',
  'ibytedtos.com',
  'ibytedapm.com',
  'zijieapi.com',
  'pstatp.com',
  'snssdk.com',
  'volces.com',
  'volcengine.com',
  'volccdn.com',
  'feishu.cn',
  // 网易 UU 远程 / 网易系：控制信令与中继域名永远真实解析并直连，不能被 fake-ip/TUN 拐进代理。
  '163.com',
  '126.com',
  '126.net',
  '127.net',
  'netease.com',
  'netease.im',
]

// 国产大模型厂商域名（老 WarpMihomo「全球直连」清单里的同类项）：国产模型永远直连，不绕境外节点。
const DIRECT_DOMESTIC_AI_DOMAINS = [
  'deepseek.com',
  'moonshot.cn',
  'moonshotai.com',
  'kimi.com',
  'bigmodel.cn',
  'zhipuai.cn',
  'minimaxi.com',
  'hailuoai.com',
  'siliconflow.cn',
  'dashscope.aliyuncs.com',
  'coze.cn',
]

// 国外 AI 服务域名：从老 WarpMihomo 配置的「AI服务」清单逐条移植（去掉上面已直连的国产域名）。
const AI_SERVICE_DOMAINS = [
  'ai21.com', 'aistudio.google.com', 'anthropic.com', 'assemblyai.com', 'bolt.new', 'chat.com',
  'chat.mistral.ai', 'chromadb.com', 'civitai.com', 'claude.ai', 'claudeusercontent.com', 'codeium.com',
  'cognition.ai', 'cohere.ai', 'cohere.com', 'copy.ai', 'cursor.com', 'cursor.sh', 'deepgram.com',
  'deepmind.com', 'devin.ai', 'eleven-labs.com', 'elevenlabs.io', 'exa.ai', 'fireworks.ai',
  'gemini.google.com', 'generativelanguage.googleapis.com', 'grok.com', 'groq.com', 'hf.co',
  'huggingface.co', 'huggingface.js.org', 'ideogram.ai', 'jasper.ai', 'kagi.com', 'krea.ai', 'labs.google',
  'langchain.com', 'langsmith.com', 'leonardo.ai', 'lovable.dev', 'lumalabs.ai', 'meta.ai', 'midjourney.com',
  'minimax.io', 'mistral.ai', 'modal.com', 'notebooklm.google', 'notebooklm.google.com', 'notion.so',
  'openai.fm', 'openrouter.ai', 'operator.chatgpt.com', 'perplexity.ai', 'perplexity.com', 'phind.com',
  'pika.art', 'pinecone.io', 'play.ht', 'poe.com', 'pplx.ai', 'qdrant.tech', 'quora.com', 'recraft.ai',
  'replicate.com', 'replicate.delivery', 'runpod.io', 'runwayml.com', 'sourcegraph.com', 'stability.ai',
  'stablediffusionweb.com', 'suno.ai', 'suno.com', 'tabnine.com', 'tavily.com', 'together.ai',
  'together.xyz', 'udio.com', 'v0.app', 'v0.dev', 'wandb.ai', 'weaviate.io', 'weightsandbiases.com',
  'windsurf.com', 'writesonic.com', 'x.ai', 'you.com', 'z.ai',
]

// 国外 AI 服务补充（2027-01-02 李总要求补齐国外平台）：主站/静态资源/代码助手显式走 AI 服务组，
// 避免只靠旧规则集漏掉 chatgpt.com、oaistatic.com 或 copilot.microsoft.com 被微软直连组带走。
const FOREIGN_AI_EXTRA_DOMAINS = [
  'openai.com', 'chatgpt.com', 'oaistatic.com', 'oaiusercontent.com', 'sora.com',
  'deepmind.google', 'copilot.microsoft.com', 'githubcopilot.com',
]

// 国外主流流媒体/视频平台补充：显式归到「🌍 国外媒体」，不依赖旧规则集里零散的条目。
const FOREIGN_MEDIA_EXTRA_DOMAINS = [
  'disneyplus.com', 'disney.com', 'bamgrid.com', 'dssott.com', 'hotstar.com',
  'hulu.com', 'huluim.com', 'max.com', 'hbomax.com', 'hbomaxcdn.com', 'hbo.com',
  'primevideo.com', 'aiv-cdn.net', 'aiv-delivery.net', 'pv-cdn.net', 'amazonvideo.com',
  'paramountplus.com', 'cbs.com', 'cbsivideo.com', 'peacocktv.com',
  'crunchyroll.com', 'crunchyrollsvc.com', 'vrv.co', 'funimation.com',
  'abema.tv', 'abema.io', 'dazn.com', 'daznservices.com', 'viu.com', 'viu.tv',
  'viki.com', 'rakuten.tv', 'pluto.tv', 'tubitv.com', 'roku.com', 'pbs.org',
  'bbc.com', 'bbc.co.uk', 'itv.com', 'channel4.com', 'tv.apple.com',
  'tiktok.com', 'tiktokv.com', 'tiktokcdn.com', 'tiktokcdn-us.com', 'tiktokcdn-eu.com',
  'musical.ly', 'byteoversea.com', 'tiktokglobalshop.com',
  'twitch.tv', 'twitchcdn.net', 'ttvnw.net', 'jtvnw.net', 'justin.tv',
  'spotify.com', 'scdn.co', 'spotifycdn.com', 'spoti.fi',
  'soundcloud.com', 'sndcdn.com', 'vimeo.com', 'vimeocdn.com',
]

// 国外主流社交/社区/开发者/云服务/资讯平台补充：显式归到「🚀 节点选择」（默认走实时自动选择）。
// 只列明确属于境外服务的域名；国内域名、Apple/微软直连组与 Steam 下载 CDN 不在这里重复。
const FOREIGN_PLATFORM_DOMAINS = [
  // 社交 / 社区
  'x.com', 'twitter.com', 'twimg.com', 't.co', 'twitpic.com',
  'instagram.com', 'cdninstagram.com', 'facebook.com', 'fbcdn.net', 'fb.com', 'fbsbx.com',
  'messenger.com', 'threads.net', 'threads.com', 'meta.com',
  'whatsapp.com', 'whatsapp.net', 'wa.me',
  'snapchat.com', 'snap.com', 'sc-cdn.net', 'sc-static.net', 'snapkit.com',
  'pinterest.com', 'pinimg.com',
  'reddit.com', 'redd.it', 'redditstatic.com', 'redditmedia.com', 'reddituploads.com',
  'bsky.app', 'bsky.social', 'bsky.network', 'cdn.bsky.app',
  'mastodon.social', 'mastodon.online', 'joinmastodon.org', 'mas.to',
  'discord.com', 'discord.gg', 'discordapp.com', 'discordapp.net', 'discordcdn.com',
  'discordsays.com', 'discordstatus.com',
  'signal.org', 'signal.me', 'whispersystems.org',
  'medium.com', 'mediumcdn.com', 'tumblr.com', 'tumblr.co',
  // 开发者 / 效率 / 云服务
  'github.com', 'githubusercontent.com', 'githubassets.com', 'github.io', 'ghcr.io',
  'github.dev', 'github.blog', 'gitlab.com', 'bitbucket.org',
  'notion.site', 'notionusercontent.com', 'figma.com', 'figmafiles.com', 'figmausercontent.com',
  'slack.com', 'slack-edge.com', 'slack-imgs.com',
  'zoom.us', 'zoom.com', 'zoomcdn.com',
  'dropbox.com', 'dropboxapi.com', 'dropboxusercontent.com', 'box.com', 'boxcdn.net',
  'mega.nz', 'proton.me', 'protonmail.com', 'protonvpn.com',
  'airtable.com', 'trello.com', 'asana.com', 'atlassian.com', 'atlassian.net', 'jira.com',
  'canva.com', 'canvausercontent.com', 'duolingo.com',
  'coursera.org', 'udemy.com', 'khanacademy.org', 'edx.org', 'archive.org',
  'patreon.com', 'substack.com', 'wordpress.com', 'wp.com', 'wix.com', 'shopify.com',
  'stripe.com', 'paypal.com', 'wise.com', 'revolut.com',
  'binance.com', 'coinbase.com', 'kraken.com', 'okx.com',
  // 电商 / 云 / 资讯
  'amazon.com', 'amazon.co.jp', 'amazon.co.uk', 'amazon.de', 'amazonaws.com', 'aws.amazon.com',
  'wikipedia.org', 'wikimedia.org',
  'nytimes.com', 'wsj.com', 'bloomberg.com', 'reuters.com', 'apnews.com',
  'cnn.com', 'theguardian.com', 'economist.com', 'ft.com', 'washingtonpost.com',
  'forbes.com', 'techcrunch.com', 'theverge.com', 'wired.com',
]

// 分流规则集清单（rule00..rule26）：只读本地文件，不依赖 GitHub 在线拉取（离线/被墙也能起）。
const RULESET_IDS = Array.from({ length: 27 }, (_, i) => `rule${String(i).padStart(2, '0')}`)

// 自有服务域名（官网、API、快入口、远程控制、静态资源）必须永远直连：
// 一旦被 TUN 假 IP 接管走代理出口，WebSocket 会被代理缓冲/掐断，表现为页面白屏、
// 远程控制连不上或周期性成批卡顿。必须进入 fake-ip-filter + 首条 DIRECT 规则。
const DIRECT_SELF_DOMAINS = ['aizhs.top']

// UU 远程（网易 GameViewer）的进程必须永远直连：被控端串流、输入和 P2P 打洞全走这些进程，
// 一旦 TUN 把它们的 TCP/UDP 接进代理出口，直连打洞会退化成中继并出现周期性卡顿。
const DIRECT_REMOTE_PROCESSES = [
  'GameViewer.exe',
  'GameViewerServer.exe',
  'GameViewerService.exe',
  'GameViewerHealthd.exe',
  'UUDpiGuard.exe',
  'uuyc-cli.exe',
  'uuyc-mux.exe',
  'GameViewerLauncher.exe',
]

// TUN 模式下 DNS 用 fake-ip；这套国内/豆包/自有域名走真实解析（直连规则才不会被假 IP 干扰）。
const DNS_FAKE_IP_FILTER = [
  '+.lan',
  '+.local',
  '*.msftconnecttest.com',
  '*.msftncsi.com',
  ...DIRECT_SELF_DOMAINS.map((d) => `+.${d}`),
  ...DIRECT_CN_DOMAINS.map((d) => `+.${d}`),
]

function buildConfig(ids, nodes, tpl, interfaceName = '') {
  const proxies = []
  ids.forEach((it, i) => {
    const priv = it.masque_priv
    if (!priv) return
    proxies.push({
      name: `WNEW-${i}`,
      type: 'masque',
      server: tpl.server || '162.159.198.1',
      port: tpl.port || 443,
      'private-key': priv,
      'public-key': tpl['public-key'],
      ip: it.v4 || tpl.ip || '172.16.0.2',
      ipv6: it.v6 || '',
      mtu: 1280,
      udp: true,
      'remote-dns-resolve': true,
      dns: tpl.dns || ['1.1.1.1', '2606:4700:4700::1111'],
      'congestion-controller': 'bbr',
      // Cloudflare 的 MASQUE 接入点按账号类型分不同 SNI：本项目的免费 WARP 身份登记在
      // Zero Trust 组织域名下，必须用 zt-masque.cloudflareclient.com；mihomo 默认的
      // consumer-masque 会被拒（握手超时 / unknown certificate），12 个身份全灭、40 个节点全 504。
      sni: tpl.sni || 'zt-masque.cloudflareclient.com',
    })
  })
  const idCount = proxies.length
  if (idCount === 0) throw new Error('没有可用的 WARP 身份（都缺 masque_priv）')
  nodes.forEach((n, i) => {
    proxies.push({ ...n, 'dialer-proxy': `WNEW-${i % idCount}` })
  })
  proxies.push({ name: '🎬 本地8K加速', type: 'http', server: '127.0.0.1', port: ACCEL_PORT })
  let upstreamName = ''
  if (UPSTREAM) {
    try {
      const u = new URL(UPSTREAM)
      upstreamName = '🔁 原有代理'
      proxies.push({
        name: upstreamName,
        type: u.protocol.startsWith('socks') ? 'socks5' : 'http',
        server: u.hostname,
        port: Number(u.port || 80),
      })
    } catch {
      upstreamName = ''
    }
  }
  const nodeNames = nodes.map((n) => n.name)
  const listeners = []
  for (let i = 0; i < SLOT_COUNT && i < nodes.length; i++) {
    listeners.push({
      name: `slot-${String(i).padStart(2, '0')}`,
      type: 'http',
      port: SLOT_BASE + i,
      listen: '127.0.0.1',
      proxy: nodeNames[i],
    })
  }
  // 非 8K 影院（如用户自己开着的 YouTube 标签）的 googlevideo 请求走这条回退通道，
  // 不占用「按节点独立签名直链」的 8K 干净通路，避免跨 IP 403/204 把 8K 端口健康打坏。
  // 回退出口优先使用自动优选出的最快干净节点；还没优选完成时该分组默认第一个是自动选择。
  listeners.push({
    name: 'googlevideo-fallback',
    type: 'http',
    port: FALLBACK_PORT,
    listen: '127.0.0.1',
    proxy: '🎯 8K 节点',
  })
  // 2026-12-29 李总定规：豆包与字节系国内域名无论何时都直连（不走任何代理出口）。
  // 必须排在规则最前面——即使以后有人往前面加代理规则或配置了 UPSTREAM，豆包也不会被拐去境外。
  // 其后完整移植老 WarpMihomo 的分流链：国产大模型/国内域名直连 → 国外 AI 服务 → 广告拦截/应用净化 →
  // 谷歌FCM/微软/苹果/电报 → AI 规则集 → 油管(googlevideo 走本地 8K 加速) → 奈飞/国外媒体 → 节点选择 →
  // 国内域名/IP 直连 → 未命中走「漏网之鱼」（代理出口，和旧配置一致）。
  const rules = [
    ...DIRECT_REMOTE_PROCESSES.map((p) => `PROCESS-NAME,${p},DIRECT`),
    ...DIRECT_SELF_DOMAINS.map((d) => `DOMAIN-SUFFIX,${d},DIRECT`),
    ...DIRECT_CN_DOMAINS.map((d) => `DOMAIN-SUFFIX,${d},DIRECT`),
    'DOMAIN-SUFFIX,challenges.cloudflare.com,DIRECT',
    'AND,((NETWORK,UDP),(DST-PORT,443),(DOMAIN-SUFFIX,enzonic.com)),REJECT',
    ...DIRECT_DOMESTIC_AI_DOMAINS.map((d) => `DOMAIN-SUFFIX,${d},🎯 全球直连`),
    ...AI_SERVICE_DOMAINS.map((d) => `DOMAIN-SUFFIX,${d},🤖 AI服务`),
    ...FOREIGN_AI_EXTRA_DOMAINS.map((d) => `DOMAIN-SUFFIX,${d},🤖 AI服务`),
    ...FOREIGN_MEDIA_EXTRA_DOMAINS.map((d) => `DOMAIN-SUFFIX,${d},🌍 国外媒体`),
    ...FOREIGN_PLATFORM_DOMAINS.map((d) => `DOMAIN-SUFFIX,${d},🚀 节点选择`),
    'RULE-SET,rule00,🎯 全球直连',
    'RULE-SET,rule01,🎯 全球直连',
    'RULE-SET,rule02,🎯 全球直连',
    'RULE-SET,rule03,🛑 全球拦截',
    'RULE-SET,rule04,🍃 应用净化',
    'RULE-SET,rule05,🍃 应用净化',
    'RULE-SET,rule06,🍃 应用净化',
    'RULE-SET,rule07,📢 谷歌FCM',
    'RULE-SET,rule08,🎯 全球直连',
    'RULE-SET,rule09,🎯 全球直连',
    'RULE-SET,rule10,Ⓜ️ 微软服务',
    'RULE-SET,rule11,🍎 苹果服务',
    'RULE-SET,rule12,📲 电报信息',
    'RULE-SET,rule13,🤖 AI服务',
    'RULE-SET,rule14,🤖 AI服务',
    'RULE-SET,rule15,🤖 AI服务',
    'RULE-SET,rule16,🤖 AI服务',
    'RULE-SET,rule17,🤖 AI服务',
    'RULE-SET,rule18,🤖 AI服务',
    'AND,((NETWORK,UDP),(DST-PORT,443),(DOMAIN-SUFFIX,googlevideo.com)),REJECT',
    'DOMAIN-SUFFIX,googlevideo.com,🎬 本地8K加速',
    'DOMAIN-SUFFIX,youtube.com,📹 油管视频',
    'DOMAIN-SUFFIX,youtu.be,📹 油管视频',
    'DOMAIN-SUFFIX,ytimg.com,📹 油管视频',
    'DOMAIN-SUFFIX,ggpht.com,📹 油管视频',
    'DOMAIN-SUFFIX,googleusercontent.com,📹 油管视频',
    'DOMAIN-SUFFIX,youtubei.googleapis.com,📹 油管视频',
    // 接管后，浏览器/系统的 Google 后台请求如果落直连会在国内超时刷屏，统一走代理出口
    'DOMAIN-SUFFIX,googleapis.com,📹 油管视频',
    'DOMAIN-SUFFIX,gstatic.com,📹 油管视频',
    'DOMAIN-SUFFIX,google.com,📹 油管视频',
    'DOMAIN-SUFFIX,googlesyndication.com,📹 油管视频',
    'DOMAIN-SUFFIX,googleadservices.com,📹 油管视频',
    'DOMAIN-SUFFIX,doubleclick.net,📹 油管视频',
    'DOMAIN-SUFFIX,gvt1.com,📹 油管视频',
    'DOMAIN-SUFFIX,gvt2.com,📹 油管视频',
    'RULE-SET,rule19,📹 油管视频',
    'RULE-SET,rule20,🎥 奈飞视频',
    'RULE-SET,rule21,🌍 国外媒体',
    'RULE-SET,rule22,🌍 国外媒体',
    'RULE-SET,rule23,🚀 节点选择',
    'RULE-SET,rule24,🚀 节点选择',
    'RULE-SET,rule25,🎯 全球直连',
    'RULE-SET,rule26,🎯 全球直连',
    // 通用自动分流兜底（2026-12-29 李总定规：国内直连、国外走代理，不靠逐个点名）：
    // 国内域名（GeoSite cn）直连 → 国内/局域网 IP 直连 → 其余未命中的境外流量才走代理。
    'GEOSITE,cn,🎯 全球直连',
    'GEOIP,LAN,🎯 全球直连,no-resolve',
    'GEOIP,CN,🎯 全球直连',
  ]
  if (upstreamName) rules.push(`MATCH,${upstreamName}`)
  else rules.push('MATCH,🐟 漏网之鱼')

  // 本地规则集（file 型 reader）：路径指向数据目录里的 ruleset/*.list，由 setup.cjs 主流程从资源目录同步。
  const ruleProviders = {}
  for (const id of RULESET_IDS) {
    ruleProviders[id] = {
      type: 'file',
      behavior: 'classical',
      format: 'text',
      path: path.join(DATA, 'ruleset', `${id}.list`),
    }
  }

  // 分类代理组（名字与老 WarpMihomo 一致，方便对照；默认出口沿用现有节点组，不另起第二套节点池）。
  const extraGroups = [
    { name: '🚀 节点选择', type: 'select', proxies: ['♻️ 自动选择', '⚡ 精选快节点', '🛰 整合代理', 'DIRECT'] },
    { name: '🤖 AI服务', type: 'select', proxies: ['🚀 节点选择', '♻️ 自动选择', '⚡ 精选快节点', 'DIRECT'] },
    { name: '🎥 奈飞视频', type: 'select', proxies: ['🚀 节点选择', '♻️ 自动选择', '⚡ 精选快节点', 'DIRECT'] },
    { name: '🌍 国外媒体', type: 'select', proxies: ['🚀 节点选择', '♻️ 自动选择', '⚡ 精选快节点', '🎯 全球直连'] },
    { name: '📲 电报信息', type: 'select', proxies: ['🚀 节点选择', '♻️ 自动选择', '🎯 全球直连'] },
    { name: '📢 谷歌FCM', type: 'select', proxies: ['🚀 节点选择', '🎯 全球直连', '♻️ 自动选择'] },
    { name: 'Ⓜ️ 微软服务', type: 'select', proxies: ['🎯 全球直连', '🚀 节点选择', '♻️ 自动选择'] },
    { name: '🍎 苹果服务', type: 'select', proxies: ['🎯 全球直连', '🚀 节点选择', '♻️ 自动选择'] },
    { name: '🎯 全球直连', type: 'select', proxies: ['DIRECT', '🚀 节点选择', '♻️ 自动选择'] },
    { name: '🛑 全球拦截', type: 'select', proxies: ['REJECT', 'DIRECT'] },
    { name: '🍃 应用净化', type: 'select', proxies: ['REJECT', 'DIRECT'] },
    { name: '🐟 漏网之鱼', type: 'select', proxies: ['🚀 节点选择', '🎯 全球直连', '♻️ 自动选择'] },
  ]

  const doc = {
    'mixed-port': MIXED_PORT,
    'allow-lan': false,
    mode: 'rule',
    'log-level': 'warning',
    ipv6: true,
    'unified-delay': true,
    'tcp-concurrent': true,
    // 顶部的 UU 远程 PROCESS-NAME 直连规则需要进程匹配；strict 只在命中进程规则时查表，开销最小。
    'find-process-mode': 'strict',
    'external-controller': `127.0.0.1:${API_PORT}`,
    'geo-auto-update': false,
    'rule-providers': ruleProviders,
    profile: { 'store-selected': false, 'store-fake-ip': false },
    dns: TUN_ON
      ? {
          enable: true,
          ipv6: true,
          'enhanced-mode': 'fake-ip',
          'fake-ip-range': '198.18.0.1/16',
          'fake-ip-filter': DNS_FAKE_IP_FILTER,
          'default-nameserver': ['223.5.5.5', '119.29.29.29'],
          nameserver: ['https://223.5.5.5/dns-query', 'https://1.12.12.12/dns-query'],
          'proxy-server-nameserver': ['https://223.5.5.5/dns-query'],
          'nameserver-policy': {
            'geosite:cn,private': ['https://223.5.5.5/dns-query', 'https://1.12.12.12/dns-query'],
            'geosite:geolocation-!cn': ['https://223.5.5.5/dns-query', 'https://1.12.12.12/dns-query'],
          },
        }
      : {
          enable: true,
          ipv6: true,
          'default-nameserver': ['223.5.5.5', '119.29.29.29'],
          nameserver: ['https://223.5.5.5/dns-query', 'https://1.12.12.12/dns-query'],
          'proxy-server-nameserver': ['https://223.5.5.5/dns-query'],
        },
    proxies,
    'proxy-groups': [
      {
        name: '♻️ 自动选择',
        type: 'url-test',
        url: PROBE_URL,
        // 5 分钟测一次即可：自动挑最快节点，同时避免高频 40 路 TLS 健康检查把 8K 吞吐拖垮
        interval: 300,
        tolerance: 50,
        timeout: 3000,
        'max-failed-times': 2,
        'expected-status': 204,
        lazy: false,
        proxies: nodeNames,
      },
      {
        // 纯兜底通道：不再单独做健康检查，避免与自动选择重复 40 路探测叠加拖速
        name: '⚡ 精选快节点',
        type: 'load-balance',
        strategy: 'round-robin',
        proxies: nodeNames,
      },
      {
        // 无测速字段时 mihomo 按顺序选第一个可用子组（自动选择优先，失败再落到精选快节点）
        name: '🛰 整合代理',
        type: 'fallback',
        proxies: ['♻️ 自动选择', '⚡ 精选快节点'],
      },
      {
        // 一键看 8K 专用选择器：默认自动选择，Rust 预检 YouTube 干净节点后显式切到某个具体节点
        name: '🎯 8K 节点',
        type: 'select',
        proxies: ['♻️ 自动选择', ...nodeNames],
      },
      {
        name: '📹 油管视频',
        type: 'select',
        proxies: ['🛰 整合代理', '🎯 8K 节点', '♻️ 自动选择', '⚡ 精选快节点', 'DIRECT'],
      },
      ...extraGroups,
    ],
    rules,
    listeners,
  }
  if (TUN_ON) {
    // 全机 TUN 接管（与老 WarpMihomo 同一套参数）：mixed 栈 + 自动路由 + DNS 劫持；退出即随内核消失。
    doc.tun = {
      enable: true,
      stack: 'mixed',
      'auto-route': true,
      'auto-detect-interface': true,
      'strict-route': true,
      'dns-hijack': ['any:53', 'tcp://any:53'],
      device: 'Mihomo',
      mtu: 1500,
    }
    // TLS SNI / QUIC 嗅探：TUN 按 IP 收包时靠嗅探还原域名，域名规则才能命中
    doc.sniffer = {
      enable: true,
      sniff: {
        HTTP: { ports: [80, '8080-8880'], 'override-destination': true },
        TLS: { ports: [443, 8443] },
        QUIC: { ports: [443, 8443] },
      },
      'skip-domain': ['+.push.apple.com', '+.apple.com'],
    }
  }
  if (interfaceName) doc['interface-name'] = interfaceName
  return doc
}

// ---------- 主流程 ----------
async function main() {
  fs.mkdirSync(DATA, { recursive: true })
  // 节点清单：优先用「自动更新」写进数据目录的最新名单 nodes-live.json（由 nodes-refresh.cjs
  // 从免费公开源拉取并实测筛选），没有/不合法时回落安装包自带的 nodes.json。校验不通过绝不采用。
  const bundledNodesFile = path.join(RES, 'nodes.json')
  const liveNodesFile = path.join(DATA, 'nodes-live.json')
  let nodesFile = bundledNodesFile
  let nodesSource = 'bundled'
  if (fs.existsSync(liveNodesFile)) {
    try {
      const live = JSON.parse(fs.readFileSync(liveNodesFile, 'utf8'))
      const valid =
        Array.isArray(live) &&
        live.length > 0 &&
        live.every(
          (n) =>
            n &&
            typeof n === 'object' &&
            typeof n.name === 'string' &&
            n.name.startsWith('N') &&
            typeof n.type === 'string' &&
            typeof n.server === 'string' &&
            n.server.length > 0 &&
            Number.isFinite(Number(n.port)) &&
            Number(n.port) > 0
        )
      if (valid) {
        nodesFile = liveNodesFile
        nodesSource = 'live'
      } else {
        log('WARN 数据目录里的自动更新节点名单不合法，本次沿用随包节点清单')
      }
    } catch {
      log('WARN 数据目录里的自动更新节点名单读取失败，本次沿用随包节点清单')
    }
  }
  const tplFile = path.join(RES, 'warp_tpl.json')
  if (!fs.existsSync(nodesFile)) throw new Error('缺少节点清单 ' + nodesFile)
  if (!fs.existsSync(tplFile)) throw new Error('缺少 WARP 模板 ' + tplFile)
  const nodes = JSON.parse(fs.readFileSync(nodesFile, 'utf8'))
  if (!Array.isArray(nodes) || nodes.length === 0) throw new Error('节点清单为空 ' + nodesFile)
  log(`STEP 节点清单来源：${nodesSource === 'live' ? '自动更新名单 nodes-live.json' : '随包 nodes.json'}（${nodes.length} 个）`)
  const tpl = JSON.parse(fs.readFileSync(tplFile, 'utf8'))

  // 1) 证书（本机专属，存在即复用；叶子证书 15 天内到期或 CA 缺失则重签）
  const caCrt = path.join(DATA, 'ca.crt')
  const caKey = path.join(DATA, 'ca.key')
  const leafCrt = path.join(DATA, 'leaf.crt')
  const leafKey = path.join(DATA, 'leaf.key')
  let certInfo = null
  let needCert = !(fs.existsSync(caCrt) && fs.existsSync(caKey) && fs.existsSync(leafCrt) && fs.existsSync(leafKey))
  if (!needCert) {
    try {
      const x = new crypto.X509Certificate(fs.readFileSync(leafCrt, 'utf8'))
      const daysLeft = (new Date(x.validTo).getTime() - Date.now()) / 86400000
      if (!(daysLeft > 15)) needCert = true
      certInfo = { thumbprint: new crypto.X509Certificate(fs.readFileSync(caCrt, 'utf8')).fingerprint.replace(/:/g, ''), validTo: x.validTo }
    } catch {
      needCert = true
    }
  }
  if (needCert) {
    // 整套重签（CA + 叶子）；Rust 侧发现 thumbprint 变化会替换当前用户根证书库里的旧证
    certInfo = generateLocalCerts(DATA)
    const v = verifyLocalCerts(DATA)
    if (!v.ok) throw new Error('本地证书自检失败')
    log(`STEP 已生成本机专属证书 thumbprint=${certInfo.thumbprint}`)
  } else {
    log(`STEP 复用已有本机证书 thumbprint=${certInfo.thumbprint}`)
  }

  // 2) 免费 WARP 身份
  const idsFile = path.join(DATA, 'warp_ids.json')
  const ids = await ensureIdentities(idsFile)
  if (ids.length < MIN_IDS) {
    throw new Error(`免费 WARP 身份只有 ${ids.length} 个（至少需要 ${MIN_IDS} 个）。请检查网络后重试；已有身份保留未丢。`)
  }
  log(`STEP 免费 WARP 身份就绪 ${ids.length} 个`)

  // 2.5) 同步 GeoIP/GeoSite 数据库与 TUN 驱动（资源目录 → 数据目录；缺了 mihomo 会去 GitHub 下载，直连网络下必然失败）
  let geoCopied = 0
  for (const name of ['geoip.metadb', 'geosite.dat', 'country.mmdb', 'wintun.dll']) {
    const s = path.join(RES, name)
    const d = path.join(DATA, name)
    if (!fs.existsSync(s)) continue
    let same = false
    try {
      same = fs.existsSync(d) && fs.statSync(d).size === fs.statSync(s).size
    } catch {
      same = false
    }
    if (!same) {
      fs.copyFileSync(s, d)
      geoCopied++
    }
  }
  log(`STEP GeoIP/TUN 资源就绪（更新 ${geoCopied} 个）`)

  // 3) 同步分流规则集（资源目录 ruleset/*.list → 数据目录；只读本地文件，不联网）
  const rsSrc = path.join(RES, 'ruleset')
  const rsDst = path.join(DATA, 'ruleset')
  if (!fs.existsSync(rsSrc)) throw new Error('缺少分流规则集目录 ' + rsSrc)
  fs.mkdirSync(rsDst, { recursive: true })
  let rsCopied = 0
  for (const id of RULESET_IDS) {
    const s = path.join(rsSrc, `${id}.list`)
    const d = path.join(rsDst, `${id}.list`)
    if (!fs.existsSync(s)) throw new Error(`缺少分流规则集文件 ${s}`)
    const sb = fs.readFileSync(s)
    let same = false
    try {
      same = fs.existsSync(d) && fs.readFileSync(d).equals(sb)
    } catch {
      same = false
    }
    if (!same) {
      fs.writeFileSync(d, sb)
      rsCopied++
    }
  }
  log(`STEP 分流规则集就绪 ${RULESET_IDS.length} 个（更新 ${rsCopied} 个）`)

  // 4) 生成配置（检测到其它 TUN 时绑定默认物理网卡，与旧代理并存不断流）
  const netInfo = detectNetInfo()
  const cfg = buildConfig(ids, nodes, tpl, netInfo.interfaceName)
  const cfgText = toYaml(cfg)
  fs.writeFileSync(path.join(DATA, 'mihomo.yaml'), cfgText)
  const ports = Array.from({ length: Math.min(SLOT_COUNT, nodes.length) }, (_, i) => String(SLOT_BASE + i))
  fs.writeFileSync(path.join(DATA, 'ports.txt'), ports.join('\n') + '\n')
  log(
    `STEP 已生成 mihomo.yaml（${ids.length} 身份 × ${nodes.length} 节点，${ports.length} 通道，` +
      `分流规则 ${cfg.rules.length} 条，${TUN_ON ? '全机 TUN 接管：开' : '系统代理模式：TUN 关'}）`
  )
  if (netInfo.tun) {
    log(
      netInfo.interfaceName
        ? `STEP 检测到 TUN 共存，出口绑定物理网卡：${netInfo.interfaceName}`
        : 'WARN 检测到 TUN 但没找到可用物理网卡，保持系统默认出口'
    )
  }

  out({
    ok: true,
    identities: ids.length,
    nodes: nodes.length,
    nodesSource,
    slots: ports.length,
    accelPort: ACCEL_PORT,
    apiPort: API_PORT,
    mixedPort: MIXED_PORT,
    dataDir: DATA,
    thumbprint: certInfo && certInfo.thumbprint,
    tun: TUN_ON,
    rulesets: RULESET_IDS.length,
  })
}

main().catch((e) => {
  log('ERROR ' + (e && e.stack ? e.stack.split('\n')[0] : String(e)))
  out({ ok: false, error: String((e && e.message) || e) })
  process.exit(1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
