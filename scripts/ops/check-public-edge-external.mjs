#!/usr/bin/env node
/**
 * 公网直连入口(fast.aizhs.top:8443)「外部真实可达性」核验（零成本，匿名公共探点）。
 *
 * 背景（2026-12-21 实测）：
 *  - 本机 curl --resolve fast.aizhs.top:8443:<本机公网 IPv6> 很快返回 200，但那是 Windows
 *    把目标当作本机网卡地址在主机内部路由，并不代表外网可达；
 *  - 换联通家宽后，Globalping 的国内 + 海外探点访问 https://fast.aizhs.top:8443/api/health
 *    全部 TCP 超时，而本机 Windows 防火墙丢包日志里没有任何入站 8443 记录 ⇒ 报文在家里的
 *    光猫(IPv6 防火墙)或运营商侧就被丢了，根本没到本机。公网 IPv4(175.17.194.178) 是运营商
 *    共享 CGNAT 出口，也不可用。
 *  - 2026-12-21 晚已登录光猫关闭 IPv6 SPI 防火墙(Ipv6spi)放行入站，本脚本随即转绿。
 *  - 同一份探点逻辑同时供 scripts/ops/watch-public-edge-external.mjs 定时巡检 import 复用，
 *    平台口径只此一份（改探点/判据只改这里）。
 *
 * 用法：
 *   node scripts/ops/check-public-edge-external.mjs            # 国内 + 海外各 3 个探点
 *   node scripts/ops/check-public-edge-external.mjs --china    # 只用国内探点
 * 退出码：0 = 至少一个探点成功拿到 HTTP 响应；1 = 全部不可达；2 = 探点服务本身没跑通（未判定）。
 */
import process from 'node:process'
import { pathToFileURL } from 'node:url'

export const HOST = 'fast.aizhs.top'
export const PORT = Number(process.env.IHUI_EDGE_EXTERNAL_PORT || 8443)
export const PROBE_PATH = '/api/health'
export const GLOBALPING_API = 'https://api.globalping.io/v1/measurements'
export const DEFAULT_LOCATIONS = [{ magic: 'China', limit: 3 }, { magic: 'World', limit: 3 }]
export const CHINA_ONLY_LOCATIONS = [{ magic: 'China', limit: 4 }]

/** 单个探点算不算「拿到 HTTP 响应」：status=finished 且 2xx~4xx（4xx 也说明网络通了） */
export function isProbeOk(r) {
  const code = Number(r?.statusCode || 0)
  return r?.status === 'finished' && code >= 200 && code < 500
}

/** 汇总探点结果（纯函数）：ok=至少一个探点拿到响应；unreachable=探点都跑完但全失败。 */
export function summarizeProbes(results) {
  const perLocation = {}
  const probes = []
  let anyOk = false
  for (const item of results || []) {
    const loc = item?.probe?.country || item?.probe?.continent || '?'
    const r = item?.result || {}
    const ok = isProbeOk(r)
    if (ok) anyOk = true
    const group = perLocation[loc] || (perLocation[loc] = { ok: 0, fail: 0, sampleFail: '' })
    if (ok) group.ok++
    else {
      group.fail++
      if (!group.sampleFail) group.sampleFail = String(r.rawOutput || r.status || '').replace(/\s+/g, ' ').slice(0, 90)
    }
    probes.push({
      city: item?.probe?.city || '?',
      country: loc,
      asn: item?.probe?.asn ?? null,
      status: r.status || '?',
      statusCode: r.statusCode ?? null,
      ip: r.resolvedAddress || '-',
      totalMs: r?.timings?.total ?? null,
      raw: String(r.rawOutput || '').replace(/\s+/g, ' ').slice(0, 80),
    })
  }
  return { verdict: anyOk ? 'ok' : 'unreachable', anyOk, perLocation, probes }
}

/**
 * 发起一轮外部探点测量并等结果。
 * 返回 { verdict: 'ok' | 'unreachable' | 'undetermined', id, error?, perLocation, probes, anyOk? }
 * 探点服务自身请求失败/测量超时 ⇒ undetermined（未判定，不当作不可达）。
 */
export async function runExternalProbe({
  host = HOST,
  port = PORT,
  path = PROBE_PATH,
  locations = DEFAULT_LOCATIONS,
  pollMs = 3000,
  maxPolls = 12,
} = {}) {
  const body = {
    type: 'http',
    target: host,
    locations,
    measurementOptions: {
      protocol: 'HTTPS',
      port,
      ipVersion: 6,
      request: { method: 'GET', path },
    },
  }
  let id = ''
  try {
    let lastErr = ''
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(GLOBALPING_API, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(20000),
        })
        const text = await res.text()
        let json = null
        try {
          json = JSON.parse(text)
        } catch {}
        id = json?.id || ''
        if (id) break
        lastErr = `探点服务拒绝了请求: ${text.slice(0, 300)}`
        // 429/5xx 属于瞬时故障，退避重试；4xx 参数类拒绝无需重试
        if (res.status < 500 && res.status !== 429) break
      } catch (e) {
        lastErr = `探点服务请求失败: ${String(e?.message || e).slice(0, 200)}`
      }
      if (attempt < 2) await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)))
    }
    if (!id) return { verdict: 'undetermined', id, error: lastErr || '探点服务未返回测量编号' }
  } catch (e) {
    return { verdict: 'undetermined', id, error: '探点服务请求失败: ' + String(e?.message || e).slice(0, 200) }
  }

  let data = null
  for (let i = 0; i < maxPolls; i++) {
    await new Promise((r) => setTimeout(r, pollMs))
    try {
      const res = await fetch(`${GLOBALPING_API}/${id}`, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(20000),
      })
      data = await res.json()
      if (data?.status === 'finished') break
    } catch {
      /* keep polling */
    }
  }
  if (!data || data.status !== 'finished') {
    return { verdict: 'undetermined', id, error: '探点测量超时' }
  }
  return { id, ...summarizeProbes(data.results || []) }
}

async function main() {
  const onlyChina = process.argv.includes('--china')
  const res = await runExternalProbe({ locations: onlyChina ? CHINA_ONLY_LOCATIONS : DEFAULT_LOCATIONS })

  if (res.verdict === 'undetermined') {
    console.error(`${res.error}（未判定）${res.id ? ' id=' + res.id : ''}`)
    process.exit(2)
  }
  for (const p of res.probes) {
    console.log(
      `probe=${p.city},${p.country} asn=${p.asn} status=${p.status} code=${p.statusCode ?? '-'} ip=${p.ip} t=${p.totalMs ?? '-'}ms raw=${p.raw}`,
    )
  }
  console.log('---')
  for (const [loc, g] of Object.entries(res.perLocation)) {
    console.log(`${loc}: ok=${g.ok} fail=${g.fail}${g.sampleFail ? ' 失败样例=' + g.sampleFail : ''}`)
  }
  console.log(
    `结论: ${res.anyOk ? 'fast 直连入口外部可达 ✅' : 'fast 直连入口外部不可达（报文在光猫 IPv6 防火墙/运营商侧被丢弃，需放行 IPv6 入站 TCP ' + PORT + '）❌'}`,
  )
  process.exit(res.anyOk ? 0 : 1)
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main().catch((e) => {
    console.error('异常(未判定):', String(e?.message || e).slice(0, 200))
    process.exit(2)
  })
}