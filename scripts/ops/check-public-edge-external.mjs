#!/usr/bin/env node
/**
 * 公网直连入口(fast.aizhs.top:8443)「外部真实可达性」核验（零成本，匿名公共探点）。
 *
 * 2026-12-22 现况：联通家宽 PPPoE WAN 已确认拿到真实公网 IPv4(175.17.194.178)，
 * 光猫端口转发 TCP 8443/8801/443 已放行；fast.aizhs.top 同时发布 A + AAAA（TTL 60，
 * Cloudflare DNS only），由 5 秒级双栈同步进程自动跟随 WAN 地址变化。
 * 本脚本同时验证 IPv4 与 IPv6 两条公网路径：任一条单独失败都算「部分降级」，
 * 两条都失败才判「不可达」；探点服务自身失败一律判「未判定」，不制造误报。
 *
 * 同一份探点逻辑同时供 scripts/ops/watch-public-edge-external.mjs 定时巡检 import 复用，
 * 平台口径只此一份（改探点/判据只改这里）。
 *
 * 用法：
 *   node scripts/ops/check-public-edge-external.mjs            # 国内 + 海外探点，IPv4+IPv6 双栈
 *   node scripts/ops/check-public-edge-external.mjs --china    # 只用国内探点
 *   node scripts/ops/check-public-edge-external.mjs --ipv4-only / --ipv6-only  # 单独排查某一栈
 * 退出码：0 = 双栈/所测栈可达；1 = 不可达或部分降级；2 = 探点服务本身没跑通（未判定）。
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
 * 发起一轮单栈外部探点测量并等结果。
 * ipVersion: 4 | 6（默认 6，保留旧调用兼容）。
 * 返回 { verdict: 'ok' | 'unreachable' | 'undetermined', ipVersion, id, error?, perLocation, probes, anyOk? }
 * 探点服务自身请求失败/测量超时 ⇒ undetermined（未判定，不当作不可达）。
 */
export async function runExternalProbe({
  host = HOST,
  port = PORT,
  path = PROBE_PATH,
  locations = DEFAULT_LOCATIONS,
  pollMs = 3000,
  maxPolls = 12,
  ipVersion = 6,
} = {}) {
  const body = {
    type: 'http',
    target: host,
    locations,
    measurementOptions: {
      protocol: 'HTTPS',
      port,
      ipVersion,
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
    if (!id) return { verdict: 'undetermined', ipVersion, id, error: lastErr || '探点服务未返回测量编号' }
  } catch (e) {
    return { verdict: 'undetermined', ipVersion, id, error: '探点服务请求失败: ' + String(e?.message || e).slice(0, 200) }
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
    return { verdict: 'undetermined', ipVersion, id, error: '探点测量超时' }
  }
  return { ipVersion, id, ...summarizeProbes(data.results || []) }
}

/**
 * 双栈外部探点（IPv4 + IPv6 并发）。
 * 判定口径：
 *  - 两栈都 ok → ok
 *  - 任一栈不可达（含一栈不可达+另一栈未判定）→ degraded（确有一栈真实故障，按真实故障告警）
 *  - 两栈都不可达 → unreachable
 *  - 其余（只有一栈 ok、另一栈未判定；或两栈都未判定）→ ok 或 undetermined，绝不凭未判定告警
 */
export async function runDualStackProbe(opts = {}) {
  const [v4, v6] = await Promise.all([
    runExternalProbe({ ...opts, ipVersion: 4 }),
    runExternalProbe({ ...opts, ipVersion: 6 }),
  ])
  const families = { 4: v4, 6: v6 }
  let verdict = 'undetermined'
  if (v4.verdict === 'ok' && v6.verdict === 'ok') verdict = 'ok'
  else if (v4.verdict === 'unreachable' && v6.verdict === 'unreachable') verdict = 'unreachable'
  else if (v4.verdict === 'unreachable' || v6.verdict === 'unreachable') verdict = 'degraded'
  else if (v4.verdict === 'ok' || v6.verdict === 'ok') verdict = 'ok'
  const probes = [
    ...(v4.probes || []).map((p) => ({ ...p, ipVersion: 4, family: 'v4' })),
    ...(v6.probes || []).map((p) => ({ ...p, ipVersion: 6, family: 'v6' })),
  ]
  const error = [v4.error && `IPv4: ${v4.error}`, v6.error && `IPv6: ${v6.error}`].filter(Boolean).join('；')
  return {
    verdict,
    anyOk: v4.verdict === 'ok' || v6.verdict === 'ok',
    families,
    probes,
    v4Verdict: v4.verdict,
    v6Verdict: v6.verdict,
    ...(error ? { error } : {}),
  }
}

function printFamily(label, res) {
  console.log(`=== ${label}：${res.verdict}${res.error ? '（' + res.error + '）' : ''} ===`)
  for (const p of res.probes || []) {
    console.log(
      `  probe=${p.city},${p.country} asn=${p.asn} status=${p.status} code=${p.statusCode ?? '-'} ip=${p.ip} t=${p.totalMs ?? '-'}ms raw=${p.raw}`,
    )
  }
  for (const [loc, g] of Object.entries(res.perLocation || {})) {
    console.log(`  ${loc}: ok=${g.ok} fail=${g.fail}${g.sampleFail ? ' 失败样例=' + g.sampleFail : ''}`)
  }
}

async function main() {
  const onlyChina = process.argv.includes('--china')
  const locations = onlyChina ? CHINA_ONLY_LOCATIONS : DEFAULT_LOCATIONS
  const onlyV4 = process.argv.includes('--ipv4-only')
  const onlyV6 = process.argv.includes('--ipv6-only')

  if (onlyV4 || onlyV6) {
    const ipVersion = onlyV4 ? 4 : 6
    const res = await runExternalProbe({ locations, ipVersion })
    if (res.verdict === 'undetermined') {
      console.error(`${res.error}（未判定）${res.id ? ' id=' + res.id : ''}`)
      process.exit(2)
    }
    printFamily(`IPv${ipVersion}`, res)
    console.log(`结论: IPv${ipVersion} ${res.anyOk ? '可达 ✅' : '不可达 ❌'}`)
    process.exit(res.anyOk ? 0 : 1)
  }

  const res = await runDualStackProbe({ locations })
  printFamily('IPv4', res.families[4])
  printFamily('IPv6', res.families[6])
  console.log('---')
  const v4Label = res.v4Verdict === 'ok' ? '✅' : res.v4Verdict === 'undetermined' ? '❔' : '❌'
  const v6Label = res.v6Verdict === 'ok' ? '✅' : res.v6Verdict === 'undetermined' ? '❔' : '❌'
  console.log(`结论: 双栈直连入口 IPv4${v4Label} / IPv6${v6Label} → ${res.verdict}${res.error ? '（' + res.error + '）' : ''}`)
  if (res.verdict === 'undetermined') process.exit(2)
  process.exit(res.verdict === 'ok' ? 0 : 1)
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main().catch((e) => {
    console.error('异常(未判定):', String(e?.message || e).slice(0, 200))
    process.exit(2)
  })
}