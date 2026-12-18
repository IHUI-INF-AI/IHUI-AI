#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * resume-eo.mjs — 欠费结清后的 EdgeOne 一键恢复器（2026-12-06）
 *
 * 背景：2026-12-03 腾讯云账号欠费 17 元，EdgeOne 站点被平台置为 paused，三个加速域名
 * 全部 offline，www 的 DNS 退回 Cloudflare。补缴欠费后，本器按下面顺序把 EO 拉回：
 *
 *   1) 查余额：仍为负 ⇒ 直接退出，绝不带着欠费去做写操作（平台会 ResourceUnavailable）
 *   2) ModifyZoneStatus Paused=false
 *   3) 轮询站点 ActiveStatus / www DomainStatus=online
 *   4) 轮询 EO 接入点 CNAME 能解析出 A 记录
 *   5) 调 repair-eo-origin.mjs --apply（家宽出口 IP 漂移时把源站改到现测出口，带 G1–G3 闸）
 *   6) 调 edge-switch-guard.mjs --force=eo（只改 Cloudflare 的 www 记录，验证失败自动回滚）
 *
 * 用法：
 *   node ops/edge/resume-eo.mjs            # 真跑
 *   node ops/edge/resume-eo.mjs --dry-run  # 只查余额/状态，不做任何写
 *
 * 退出码：0=已恢复并切回 / 2=欠费或未判定 / 1=写操作失败
 */
import { execFileSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'
import http from 'node:http'
import { resolveCredentials, teoCall } from '../../scripts/repair-eo-origin.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..')
const DOMAIN = 'www.aizhs.top'
const ZONE = 'aizhs.top'
const EO_TARGET = 'www.aizhs.top.eo.dnse0.com'
const GUARD = join(HERE, 'edge-switch-guard.mjs')
const REPAIR = join(ROOT, 'scripts', 'repair-eo-origin.mjs')

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}
function now() {
  return new Date().toISOString()
}
function log(msg) {
  console.log(`[${now()}] ${msg}`)
}

function tcCall(cred, host, service, action, version, payload = {}) {
  const sha = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex')
  const hmac = (k, m) => crypto.createHmac('sha256', k).update(m, 'utf8').digest()
  const ts = Math.floor(Date.now() / 1000)
  const date = new Date(ts * 1000).toISOString().slice(0, 10)
  const body = JSON.stringify(payload)
  const ch = `content-type:application/json; charset=utf-8\nhost:${host}\nx-tc-action:${action.toLowerCase()}\n`
  const sh = 'content-type;host;x-tc-action'
  const cr = ['POST', '/', '', ch, sh, sha(body)].join('\n')
  const scope = `${date}/${service}/tc3_request`
  const sts = ['TC3-HMAC-SHA256', String(ts), scope, sha(cr)].join('\n')
  const k = hmac(hmac(hmac(`TC3${cred.key}`, date), service), 'tc3_request')
  const sig = hmac(k, sts).toString('hex')
  return fetch(`https://${host}`, {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-TC-Action': action,
      'X-TC-Timestamp': String(ts),
      'X-TC-Version': version,
      Authorization: `TC3-HMAC-SHA256 Credential=${cred.id}/${scope}, SignedHeaders=${sh}, Signature=${sig}`,
    },
    body,
  }).then(async (res) => {
    const j = await res.json().catch(() => ({}))
    const r = j.Response || {}
    if (r.Error) throw new Error(`${r.Error.Code}: ${r.Error.Message}`)
    return r
  })
}

async function balanceOf(cred) {
  try {
    const r = await tcCall(cred, 'billing.tencentcloudapi.com', 'billing', 'DescribeAccountBalance', '2018-07-09', {})
    return Number.isFinite(Number(r.Balance)) ? Number(r.Balance) : null
  } catch (e) {
    console.error(`余额查询失败：${e.message}`)
    return null
  }
}

async function dohIps(name) {
  for (const base of ['https://223.5.5.5/resolve', 'https://dns.alidns.com/resolve']) {
    try {
      const res = await fetch(`${base}?name=${encodeURIComponent(name)}&type=A`, { signal: AbortSignal.timeout(6000) })
      const j = await res.json()
      const ips = (j.Answer || []).filter((a) => a.type === 1).map((a) => a.data)
      if (ips.length) return ips
    } catch {
      /* next */
    }
  }
  return []
}

async function localOriginOk() {
  return new Promise((resolveProbe) => {
    const req = http.request(
      { host: '127.0.0.1', port: 8801, path: '/api/health', method: 'GET', timeout: 4000, headers: { Host: DOMAIN } },
      (res) => {
        let body = ''
        res.setEncoding('utf8')
        res.on('data', (d) => {
          body += d
        })
        res.on('end', () => resolveProbe(res.statusCode === 200 && /"status"\s*:\s*"ok"/.test(body)))
      },
    )
    req.on('timeout', () => req.destroy(new Error('timeout')))
    req.on('error', () => resolveProbe(false))
    req.end()
  })
}

async function main() {
  const dryRun = process.argv.includes('--dry-run')
  const cred = resolveCredentials()
  if (!cred) {
    console.error('缺少腾讯云凭据（TENCENT_SMS_* / TENCENT_EO_*）')
    return 2
  }

  const balance = await balanceOf(cred)
  log(`腾讯云余额：${balance === null ? '未取到' : balance.toFixed(2) + ' 元'}`)
  if (balance === null) return 2
  if (balance < 0) {
    console.error(`BLOCKED: 仍欠费 ${Math.abs(balance).toFixed(2)} 元。先结清欠费，再跑本器。`)
    return 2
  }

  const zones = await teoCall(cred, 'DescribeZones', { Limit: 100, Offset: 0 })
  const zone = (zones.data.Zones || []).find((z) => String(z.ZoneName).toLowerCase() === ZONE)
  if (!zone) {
    console.error(`找不到站点 ${ZONE}`)
    return 2
  }
  log(`站点状态：Paused=${zone.Paused} ActiveStatus=${zone.ActiveStatus} Status=${zone.Status}`)
  if (dryRun) {
    log('--dry-run：不写任何东西')
    return 0
  }

  if (zone.Paused) {
    log('调用 ModifyZoneStatus Paused=false ...')
    const r = await teoCall(cred, 'ModifyZoneStatus', { ZoneId: zone.ZoneId, Paused: false })
    if (!r.ok) {
      console.error(`启用失败：${r.error}`)
      return 1
    }
    log('启用请求已受理')
  }

  // 等站点 active
  let active = false
  for (let i = 0; i < 30; i += 1) {
    const z = await teoCall(cred, 'DescribeZones', { Limit: 100, Offset: 0 })
    const cur = (z.data.Zones || []).find((x) => x.ZoneId === zone.ZoneId)
    if (cur && cur.Paused === false) {
      active = true
      log(`站点已解除暂停（ActiveStatus=${cur.ActiveStatus} Status=${cur.Status}）`)
      break
    }
    await sleep(10000)
  }
  if (!active) {
    console.error('站点在 5 分钟内仍未解除暂停')
    return 1
  }

  // 等 www 域名 online + CNAME 可解析
  let online = false
  for (let i = 0; i < 60; i += 1) {
    const d = await teoCall(cred, 'DescribeAccelerationDomains', { ZoneId: zone.ZoneId, Limit: 100, Offset: 0 })
    const www = (d.data.AccelerationDomains || []).find((x) => x.DomainName === DOMAIN)
    const ips = await dohIps(EO_TARGET)
    if (www && www.DomainStatus === 'online' && ips.length) {
      online = true
      log(`加速域名 online，接入点解析：${ips.join(', ')}`)
      break
    }
    if (i % 6 === 0) log(`等待中：DomainStatus=${www?.DomainStatus || '?'} cnameIps=${ips.length}`)
    await sleep(10000)
  }
  if (!online) {
    console.error('加速域名 10 分钟内未 online 或接入点仍不可解析')
    return 1
  }

  if (!(await localOriginOk())) {
    console.error('本机源站 127.0.0.1:8801/api/health 不健康，先修源站再切')
    return 1
  }

  log('同步 EdgeOne 源站到当前公网出口（repair-eo-origin --apply）...')
  try {
    const out = execFileSync(process.execPath, [REPAIR, '--apply'], { windowsHide: true, cwd: ROOT, encoding: 'utf8', timeout: 300000 })
    console.log(out.trim().split(/\r?\n/).slice(-2).join('\n'))
  } catch (e) {
    console.error(`源站同步失败：${String(e?.message || e).slice(0, 200)}`)
    return 1
  }

  log('切换 Cloudflare www 记录到 EdgeOne（edge-switch-guard --force=eo）...')
  try {
    const out = execFileSync(process.execPath, [GUARD, '--force=eo'], { windowsHide: true, cwd: ROOT, encoding: 'utf8', timeout: 300000 })
    console.log(out.trim())
  } catch (e) {
    console.error(`切换失败：${String(e?.message || e).slice(0, 200)}`)
    return 1
  }

  log('完成：EO 已恢复并切回。')
  return 0
}

main()
  .then((c) => process.exit(c))
  .catch((e) => {
    console.error(`FATAL: ${String(e?.message || e).slice(0, 200)}`)
    process.exit(2)
  })
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
