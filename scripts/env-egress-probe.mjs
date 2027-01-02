// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// env-egress-probe.mjs — 出口探测（2026-12-16 补回仓库；2027-01-02 修复默认探测目标与超时）
// 用途：确认本机到公网/自家域名的出口是否通、耗时多少，给运维排障与巡检用。
// 用法：node scripts/env-egress-probe.mjs [url ...]
//   缺省只探生产自有域名健康接口 https://api.aizhs.top/api/health（唯一判定任务成败的目标）。
//   不再把公网出口 IP 查询站算进缺省成败：api.ipify.org 对本机恒 ECONNRESET（见 check-egress-ip-drift 备注），
//   ipv4.icanhazip.com 也实测 20 秒超时随机失败 ⇒ 任一外站抖动都会让计划任务 exit 1，
//   调度体检随之报「任务失效」误报；要查出口 IP 请显式传 URL（或看 check-egress-ip-drift）。
//   超时 20 秒：api.aizhs.top 经公网边缘回源实测 7~15 秒，原 8 秒超时会随机判失败。
// 退出码：全部通 0；任一不通 1；无网络/参数错 2。
// 兼容计划任务沿用的开关参数(--json 等),只把真正像 URL 的参数当作探测目标
const urls = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const targets = urls.length ? urls : ['https://api.aizhs.top/api/health']
const PROBE_TIMEOUT_MS = Math.max(1000, Number(process.env.IHUI_EGRESS_PROBE_TIMEOUT_MS) || 20000)

// 本机 hosts 把 www/api.aizhs.top 指到 127.0.0.1 的本机边缘(自签证书);
// 与 warm-prod-cache.mjs 同口径:仅当目标解析全为回环地址时,本只读探测才放宽证书校验。
async function isLoopbackTarget(url) {
  try {
    const { lookup } = await import('node:dns/promises')
    const addrs = await lookup(new URL(url).hostname, { all: true })
    return (
      addrs.length > 0 &&
      addrs.every((a) => a.address === '127.0.0.1' || a.address === '::1' || a.address.startsWith('127.'))
    )
  } catch {
    return false
  }
}

async function probe(url) {
  const started = Date.now()
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), PROBE_TIMEOUT_MS)
  const prevTls = process.env.NODE_TLS_REJECT_UNAUTHORIZED
  let insecure = false
  try {
    insecure = await isLoopbackTarget(url)
    if (insecure) process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
    const res = await fetch(url, { signal: ctl.signal, redirect: 'manual' })
    const body = (await res.text()).slice(0, 160).replace(/\s+/g, ' ')
    return { url, ok: res.status < 400, status: res.status, ms: Date.now() - started, body }
  } catch (err) {
    return { url, ok: false, status: 0, ms: Date.now() - started, body: String(err && err.message ? err.message : err) }
  } finally {
    if (insecure) {
      if (prevTls === undefined) delete process.env.NODE_TLS_REJECT_UNAUTHORIZED
      else process.env.NODE_TLS_REJECT_UNAUTHORIZED = prevTls
    }
    clearTimeout(timer)
  }
}

let failed = 0
for (const url of targets) {
  let r = await probe(url)
  // 瞬时抖动(边缘回源/部署切流重启)重试到最多 3 次，每次隔 1.5 秒；全部不通才计失败
  for (let attempt = 2; !r.ok && attempt <= 3; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    r = await probe(url)
  }
  if (!r.ok) failed += 1
  console.log(`${r.ok ? 'OK  ' : 'FAIL'} ${String(r.status).padEnd(3)} ${String(r.ms).padStart(5)}ms  ${r.url}  ${r.body}`)
}
process.exit(failed ? 1 : 0)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
