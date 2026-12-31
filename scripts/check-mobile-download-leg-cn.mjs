#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * check-mobile-download-leg-cn.mjs — Gitee 国内腿运行态门(2026-11-04 立)
 *
 * 为什么要有这道门:客户端 apk-download-legs.ts 只在「国内腿真的能吐出字节、且
 * Content-Range 总长与站点主腿相等」时才选国内腿。Gitee 固定 tag 上的 APK 附件
 * 一旦过期、被删、或是同名旧包,探针会静默淘汰国内腿,用户又回到
 * `www.aizhs.top` → Cloudflare LAX 的几十 KB/s。而原有
 * check-mobile-download-leg.mjs 只探站点主腿,资产为空时它照样全绿 ——
 * 这正是「门恒绿」的第二种成因:夹具与实现同错。
 *
 * 本门只回答一件事:两条腿 + 旧兼容别名现在是不是同一枚够大的包(2026-12-23 起旧别名纳入)。
 *   - 两条腿都用 `Range: bytes=0-0` 真探(不是 HEAD 猜),跟随 302 到最终实物;
 *   - Content-Range 的 `/<total>` 是权威总长,量不到就落 undetermined;
 *   - 任一腿量不到 / 非 200-206 / 网络异常 ⇒ exit 2(未判定),绝不折算成绿;
 *   - 任一腿 < minApkBytes ⇒ exit 1;
 *   - 两腿总长不等 ⇒ exit 1(与 desktop-feed-live.ts 的「冒名旧包」防线同源);
 *   - 全等 ⇒ exit 0。
 *
 * 用法:
 *   node scripts/check-mobile-download-leg-cn.mjs --self-test   # 纯函数夹具,不触网
 *   node scripts/check-mobile-download-leg-cn.mjs               # 探两条腿
 *   node scripts/check-mobile-download-leg-cn.mjs --json         # 机器可读
 *
 * 发布侧:publish-mobile-apk-gitee.py 负责把官网签名 APK 传到固定 tag,
 * 由 .github/workflows/mobile-download-leg.yml 的 workflow_dispatch 手动触发。
 */
import { readFileSync } from 'node:fs'
import https from 'node:https'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

// 2026-12-23:单源路径必须复用 lib 的单一真相源常量。
// 此前脚本手写上级目录拼接(基准目录其实是 scripts/)⇒ 拼成 <repo>/data/mobile-download-leg.json
// (不存在),CI 每日 "Probe CN leg byte parity" 恒 exit 2 ENOENT,把整条每日门拖红。
import { MOBILE_DOWNLOAD_LEG_CONFIG_PATH } from './lib/mobile-download-leg.mjs'
const EXIT = Object.freeze({ ok: 0, fail: 1, undetermined: 2 })
const PROBE_TIMEOUT_MS = 15_000

/** `bytes 0-0/87559925` → 87559925;认不出一律 null(未判定,不是 0)。 */
export function parseTotalFromContentRange(value) {
  const m = /\/\s*(\d+)\s*$/.exec(String(value ?? ''))
  if (!m) return null
  const n = Number(m[1])
  return Number.isFinite(n) && n > 0 ? n : null
}

/** 旧兼容地址(www + legacySiteLegUrlPrefix + latestKey)由单源字段拼出;缺任一字段返回空串(门判未判定)。 */
function legacySiteLegUrlOf(cfg) {
  const base = String(cfg?.legacySiteLegPublicBase || '').trim().replace(/\/+$/, '')
  const prefix = String(cfg?.legacySiteLegUrlPrefix || '').trim().replace(/^\/+|\/+$/g, '')
  const key = String(cfg?.latestKey || '').trim()
  if (!base || !prefix || !key) return ''
  return `${base}/${prefix}/${key}`
}

/**
 * 旧别名地址(Cloudflare 边缘 302 → 国内腿)也必须落回当前这枚包。
 * 2026-12-23 真实事故:Cloudflare 动态重定向规则 apk-cn-leg-to-gitee 还指着已删除的老 Gitee 仓,
 * 旧链接 302 到 403;当时主腿与国内腿两条探针全绿,旧别名死了没人知道。故把旧别名纳入同一道运行态门。
 */
function judgeLegacyAliasParity(legacyBytes, siteBytes, minBytes) {
  if (legacyBytes === null || siteBytes === null) {
    return {
      state: 'undetermined',
      reason: `旧别名或主腿量不到总长(legacy=${legacyBytes} / site=${siteBytes})⇒ 未判定`,
    }
  }
  if (legacyBytes < minBytes || siteBytes < minBytes) {
    return {
      state: 'fail',
      reason: `旧别名或主腿低于体积下限 ${minBytes}B(legacy=${legacyBytes} / site=${siteBytes})`,
    }
  }
  if (legacyBytes !== siteBytes) {
    return {
      state: 'fail',
      reason: `旧别名不是当前这枚包(legacy=${legacyBytes}B / site=${siteBytes}B)⇒ 旧链接会拿到旧包/坏链`,
    }
  }
  return { state: 'ok', reason: `三条腿同为 ${legacyBytes}B(含旧别名)` }
}

/**
 * 纯判据。三态刻意分开:量不到 ≠ 相等,体积不等 ≠ 可降级放行。
 * 把任何一条改松,都会让「国内腿其实是空的」重新变成全绿。
 */
export function judgeCnLegParity(cnBytes, siteBytes, minBytes) {
  if (cnBytes === null || siteBytes === null) {
    return {
      state: 'undetermined',
      reason: `至少一条腿量不到总长(cn=${cnBytes} / site=${siteBytes})⇒ 未判定`,
    }
  }
  if (cnBytes < minBytes || siteBytes < minBytes) {
    return {
      state: 'fail',
      reason: `低于体积下限 ${minBytes}B(cn=${cnBytes} / site=${siteBytes})`,
    }
  }
  if (cnBytes !== siteBytes) {
    return {
      state: 'fail',
      reason: `两条腿不是同一枚包(cn=${cnBytes}B / site=${siteBytes}B)⇒ 拒绝国内腿`,
    }
  }
  return { state: 'ok', reason: `两条腿同为 ${cnBytes}B` }
}

/** 真探一条腿;读完响应头立刻 cancel body,绝不把 85MB 拉进内存。 */
async function probeTotal(url, fetchImpl = globalThis.fetch, timeoutMs = PROBE_TIMEOUT_MS) {
  if (typeof fetchImpl !== 'function') return null
  try {
    const res = await fetchImpl(url, {
      headers: { Range: 'bytes=0-0' },
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (res.status !== 200 && res.status !== 206) {
      console.log(`[probe] ${url} -> HTTP ${res.status}`)
      await res.body?.cancel().catch(() => {})
      return null
    }
    const total = parseTotalFromContentRange(res.headers.get('content-range'))
    await res.body?.cancel().catch(() => {})
    if (total !== null) return total
    // 退回 200 全文时 Content-Length 就是总长;仍然量不到就保持未判定。
    const len = Number(res.headers.get('content-length'))
    return Number.isFinite(len) && len > 0 ? len : null
  } catch (e) {
    console.log(`[probe] ${url} -> 网络异常: ${e?.message ?? e}`)
    return null
  }
}

/**
 * 旧别名必须绕开本机 hosts(生产机把 www.aizhs.top 指到 127.0.0.1 IHUI-LOCAL-EDGE),
 * 先用 AliDNS DoH 取真实公网 A 记录,再直连该 IP,SNI/Host 仍写 www.aizhs.top,
 * 这样验到的是 Cloudflare 边缘规则本身,而不是本机加速器。
 */
async function resolvePublicA(hostname, timeoutMs = PROBE_TIMEOUT_MS) {
  const res = await fetch(`https://223.5.5.5/resolve?name=${encodeURIComponent(hostname)}&type=A`, {
    signal: AbortSignal.timeout(Math.min(timeoutMs, 8000)),
  })
  if (!res.ok) throw new Error(`DoH HTTP ${res.status}`)
  const json = await res.json()
  const ip = (Array.isArray(json?.Answer) ? json.Answer : []).find((a) => Number(a?.type) === 1)?.data
  if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(String(ip || ''))) throw new Error('DoH 未返回 A 记录')
  return String(ip)
}

function probeTotalViaResolvedEdge(url, timeoutMs = PROBE_TIMEOUT_MS) {
  return new Promise((resolve) => {
    let u
    try { u = new URL(url) } catch { resolve(null); return }
    resolvePublicA(u.hostname, timeoutMs).then((ip) => {
      const req = https.request(
        {
          host: ip,
          port: Number(u.port) || 443,
          servername: u.hostname,
          path: `${u.pathname}${u.search}`,
          method: 'GET',
          headers: { Host: u.host, Range: 'bytes=0-0', 'User-Agent': 'ihui-mobile-download-leg-gate' },
          timeout: timeoutMs,
        },
        (res) => {
          const status = res.statusCode || 0
          if ([301, 302, 303, 307, 308].includes(status)) {
            const location = res.headers.location
            res.resume()
            res.destroy()
            if (!location) {
              console.log(`[probe-public-edge] ${url} -> HTTP ${status} 无 Location`)
              resolve(null)
              return
            }
            let nextUrl = null
            try { nextUrl = new URL(String(location), u).toString() } catch {}
            if (!nextUrl) {
              console.log(`[probe-public-edge] ${url} -> 非法 Location: ${location}`)
              resolve(null)
              return
            }
            console.log(`[probe-public-edge] ${url} -> HTTP ${status} -> ${nextUrl}`)
            probeTotal(nextUrl, globalThis.fetch, timeoutMs).then(resolve)
            return
          }
          if (status !== 200 && status !== 206) {
            console.log(`[probe-public-edge] ${url} -> HTTP ${status}`)
            res.resume()
            res.destroy()
            resolve(null)
            return
          }
          const total = parseTotalFromContentRange(res.headers['content-range'])
          const len = Number(res.headers['content-length'])
          res.resume()
          res.destroy()
          resolve(total !== null ? total : Number.isFinite(len) && len > 0 ? len : null)
        },
      )
      req.on('timeout', () => {
        console.log(`[probe-public-edge] ${url} -> 超时`)
        req.destroy()
        resolve(null)
      })
      req.on('error', (e) => {
        console.log(`[probe-public-edge] ${url} -> 网络异常: ${e?.message ?? e}`)
        resolve(null)
      })
      req.end()
    }).catch((e) => {
      console.log(`[probe-public-edge] ${url} -> 解析失败: ${e?.message ?? e}`)
      resolve(null)
    })
  })
}

function selfTest() {
  assert.equal(parseTotalFromContentRange('bytes 0-0/87559925'), 87559925)
  assert.equal(parseTotalFromContentRange('bytes 0-0/*'), null)
  assert.equal(parseTotalFromContentRange(null), null)
  assert.equal(judgeCnLegParity(null, 87559925, 52428800).state, 'undetermined', '量不到不许绿')
  assert.equal(judgeCnLegParity(87559925, null, 52428800).state, 'undetermined', '量不到不许绿')
  assert.equal(judgeCnLegParity(10, 10, 52428800).state, 'fail', '低于下限必须硬失败')
  assert.equal(judgeCnLegParity(87559925, 87559924, 52428800).state, 'fail', '体积不等必须硬失败')
  assert.equal(judgeCnLegParity(87559925, 87559925, 52428800).state, 'ok', '全等才绿')
  assert.equal(
    legacySiteLegUrlOf({ legacySiteLegPublicBase: 'https://www.aizhs.top', legacySiteLegUrlPrefix: '/remote-images/download', latestKey: 'ihui-ai-latest.apk' }),
    'https://www.aizhs.top/remote-images/download/ihui-ai-latest.apk',
  )
  assert.equal(legacySiteLegUrlOf({}), '', '单源缺旧别名字段不许猜 URL')
  assert.equal(judgeLegacyAliasParity(null, 87559925, 52428800).state, 'undetermined', '旧别名量不到不许绿')
  assert.equal(judgeLegacyAliasParity(10, 10, 52428800).state, 'fail', '旧别名低于下限必须硬失败')
  assert.equal(judgeLegacyAliasParity(87559924, 87559925, 52428800).state, 'fail', '旧别名体积不等必须硬失败')
  assert.equal(judgeLegacyAliasParity(87559925, 87559925, 52428800).state, 'ok', '旧别名与主腿全等才绿')
  console.log('[self-test] Content-Range 解析 / 三态判据 / 体积对账 / 旧别名对账 —— 全过')
}

async function main(argv = process.argv.slice(2)) {
  if (argv.includes('--self-test')) {
    selfTest()
    return EXIT.ok
  }
  const json = argv.includes('--json')
  let cfg
  try {
    cfg = JSON.parse(readFileSync(MOBILE_DOWNLOAD_LEG_CONFIG_PATH, 'utf8'))
  } catch (e) {
    console.log(`单源读取失败: ${e?.message ?? e}`)
    return EXIT.undetermined
  }
  const { cnLegUrl, downloadUrl, minApkBytes } = cfg
  const legacyUrl = legacySiteLegUrlOf(cfg)
  if (!cnLegUrl) {
    console.log('[cn-leg] retired: Gitee 国内腿已彻底弃用，无需探测（站点主腿由 check-mobile-download-leg.mjs 校验）')
    return EXIT.ok
  }
  if (!downloadUrl || !minApkBytes || !legacyUrl) {
    console.log('单源缺 downloadUrl / minApkBytes / 旧别名字段 ⇒ 未判定')
    return EXIT.undetermined
  }
  const [cnBytes, siteBytes, legacyBytes] = await Promise.all([
    probeTotal(cnLegUrl),
    probeTotal(downloadUrl),
    probeTotalViaResolvedEdge(legacyUrl),
  ])
  const min = Number(minApkBytes)
  const baseVerdict = judgeCnLegParity(cnBytes, siteBytes, min)
  const verdict = baseVerdict.state === 'ok'
    ? judgeLegacyAliasParity(legacyBytes, siteBytes, min)
    : baseVerdict
  const out = { cnLegUrl, downloadUrl, legacyUrl, cnBytes, siteBytes, legacyBytes, minApkBytes, ...verdict }
  if (json) console.log(JSON.stringify(out, null, 2))
  else console.log(`[cn-leg] ${verdict.state}: ${verdict.reason}`)
  return EXIT[verdict.state]
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exit(await main())
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
