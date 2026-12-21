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
 *  - 因此，直连快线要对外网设备生效，需要先在光猫侧放行 IPv6 入站（关闭 IPv6 防火墙或
 *    放行 TCP 8443），再用本脚本复验。
 *
 * 用法：
 *   node scripts/ops/check-public-edge-external.mjs            # 国内 + 海外各 3 个探点
 *   node scripts/ops/check-public-edge-external.mjs --china    # 只用国内探点
 * 退出码：0 = 至少一个探点成功拿到 HTTP 响应；1 = 全部不可达；2 = 探点服务本身没跑通（未判定）。
 */
import process from 'node:process'

const HOST = 'fast.aizhs.top'
const PORT = Number(process.env.IHUI_EDGE_EXTERNAL_PORT || 8443)
const PATH = '/api/health'
const onlyChina = process.argv.includes('--china')
const locations = onlyChina ? [{ magic: 'China', limit: 4 }] : [{ magic: 'China', limit: 3 }, { magic: 'World', limit: 3 }]

const api = 'https://api.globalping.io/v1/measurements'

async function main() {
  const body = {
    type: 'http',
    target: HOST,
    locations,
    measurementOptions: {
      protocol: 'HTTPS',
      port: PORT,
      ipVersion: 6,
      request: { method: 'GET', path: PATH },
    },
  }
  let id = ''
  try {
    const res = await fetch(api, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    })
    const json = await res.json()
    id = json?.id || ''
    if (!id) {
      console.error('探点服务拒绝了请求:', JSON.stringify(json).slice(0, 300))
      process.exit(2)
    }
  } catch (e) {
    console.error('探点服务请求失败(未判定):', String(e?.message || e).slice(0, 200))
    process.exit(2)
  }

  let data = null
  for (let i = 0; i < 12; i++) {
    await new Promise((r) => setTimeout(r, 3000))
    try {
      const res = await fetch(`${api}/${id}`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20000) })
      data = await res.json()
      if (data?.status === 'finished') break
    } catch {
      /* keep polling */
    }
  }
  if (!data || data.status !== 'finished') {
    console.error('探点测量超时(未判定), id=', id)
    process.exit(2)
  }

  const perLocation = {}
  let anyOk = false
  for (const item of data.results || []) {
    const loc = item?.probe?.country || item?.probe?.continent || '?'
    const r = item?.result || {}
    const ok = r.status === 'finished' && Number(r.statusCode || 0) >= 200 && Number(r.statusCode || 0) < 500
    if (ok) anyOk = true
    const group = perLocation[loc] || (perLocation[loc] = { ok: 0, fail: 0, sampleFail: '' })
    if (ok) group.ok++
    else {
      group.fail++
      if (!group.sampleFail) group.sampleFail = String(r.rawOutput || r.status || '').replace(/\s+/g, ' ').slice(0, 90)
    }
    const raw = String(r.rawOutput || '').replace(/\s+/g, ' ').slice(0, 80)
    console.log(
      `probe=${item?.probe?.city},${loc} asn=${item?.probe?.asn} status=${r.status} code=${r.statusCode || '-'} ip=${r.resolvedAddress || '-'} t=${r?.timings?.total ?? '-'}ms raw=${raw}`,
    )
  }
  console.log('---')
  for (const [loc, g] of Object.entries(perLocation)) {
    console.log(`${loc}: ok=${g.ok} fail=${g.fail}${g.sampleFail ? ' 失败样例=' + g.sampleFail : ''}`)
  }
  console.log(`结论: ${anyOk ? 'fast 直连入口外部可达 ✅' : 'fast 直连入口外部不可达（报文在光猫 IPv6 防火墙/运营商侧被丢弃，需放行 IPv6 入站 TCP ' + PORT + '）❌'}`)
  process.exit(anyOk ? 0 : 1)
}

main().catch((e) => {
  console.error('异常(未判定):', String(e?.message || e).slice(0, 200))
  process.exit(2)
})