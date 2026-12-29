#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 华为 AGC 会话纯服务端续期(2026-12-29 立)。
 *
 * 立因:AGC 控制台的网页会话约 1 小时就过期，之前只能靠人工在浏览器里刷新页面触发
 * 页面 JS 调 `/codeserver/oauth2/v1/refreshAccessToken` 续命。实测该接口纯 HTTP 可调，
 * 但必须同时带 `x-hd-date`(格式 `20261229T073000Z`) 与 `x-hd-csrf`(取 Cookie `csrfToken`)，
 * 缺任一即返回 90910008/90910011。补齐后返回 returnCode=0，并下发新的 authInfo/authdata，
 * 会话有效期滑动延长(cookieExpireTime 约 30 天)。因此无需浏览器即可持续保活。
 *
 * 行为:读本机种子 → 续期 huawei-agc → Cookie 有变化才回写种子(保留其余字段与只读属性)。
 * 只处理华为，其它平台不碰。不打印任何 Cookie 值。
 *
 * 用法:
 *   node scripts/store-session/huawei-session-refresh.mjs [--json] [--seed <path>] [--dry-run]
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'

const PROVIDER = 'huawei-agc'
const REFRESH_URL = 'https://svc-drcn.developer.huawei.com/codeserver/oauth2/v1/refreshAccessToken'
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

function resolveSeed(argSeed) {
  if (argSeed) return argSeed
  if (process.env.IHUI_SECRET_DIR && fs.existsSync(process.env.IHUI_SECRET_DIR)) {
    return path.join(process.env.IHUI_SECRET_DIR, 'store-sessions.json')
  }
  for (const drive of ['F', 'D', 'E']) {
    const dir = `${drive}:\\BaiduSyncdisk\\密钥`
    if (fs.existsSync(dir)) return path.join(dir, 'store-sessions.json')
  }
  return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'com.ihui.desktop', 'store-sessions.json')
}

const hdDate = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')

function normDomain(domain) {
  return String(domain || '').trim().replace(/^\./, '').toLowerCase()
}

function buildJar(cookies) {
  return (cookies || [])
    .filter((c) => c && c.name)
    .map((c) => ({ name: c.name, value: c.value, domain: normDomain(c.domain), path: c.path || '/' }))
}

function cookieHeader(jar, url) {
  const host = new URL(url).hostname.toLowerCase()
  return jar
    .filter((c) => host === c.domain || host.endsWith('.' + c.domain))
    .map((c) => `${c.name}=${c.value}`)
    .join('; ')
}

function readCsrf(jar) {
  const direct = jar.find((c) => c.name === 'csrfToken' && c.value)
  if (direct) return direct.value
  const raw = jar.find((c) => c.name === 'developer_userdata' && c.value)
  if (!raw) return undefined
  for (const decode of [(v) => decodeURIComponent(v), (v) => v]) {
    try {
      const parsed = JSON.parse(decode(raw.value))
      if (parsed && parsed.csrftoken) return String(parsed.csrftoken)
    } catch {
      /* 换下一种解码方式 */
    }
  }
  return undefined
}

function absorbSetCookies(jar, url, setCookies) {
  const host = new URL(url).hostname.toLowerCase()
  let changed = 0
  for (const sc of setCookies || []) {
    const first = String(sc).split(';')[0]
    const eq = first.indexOf('=')
    if (eq < 0) continue
    const name = first.slice(0, eq).trim()
    if (!name) continue
    let value = first.slice(eq + 1).trim()
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1)
    const domainMatch = /;\s*domain=([^;]+)/i.exec(sc)
    const domain = domainMatch ? normDomain(domainMatch[1]) : host
    const hit = jar.find((c) => c.name === name && c.domain === domain)
    if (hit) {
      if (hit.value !== value) changed += 1
      hit.value = value
    } else {
      jar.push({ name, value, domain, path: '/' })
      changed += 1
    }
  }
  return changed
}

async function refreshOnce(jar) {
  const csrf = readCsrf(jar)
  if (!csrf) return { ok: false, error: '缺少 csrfToken/developer_userdata，无法续期' }
  const res = await fetch(REFRESH_URL, {
    method: 'POST',
    headers: {
      cookie: cookieHeader(jar, REFRESH_URL),
      'user-agent': UA,
      'content-type': 'application/json',
      accept: 'application/json',
      'x-hd-date': hdDate(),
      'x-hd-csrf': csrf,
    },
    body: '{}',
    signal: AbortSignal.timeout(15000),
  })
  const text = await res.text()
  let body = {}
  try {
    body = JSON.parse(text)
  } catch {
    body = { returnCode: '-', description: text.slice(0, 120) }
  }
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : []
  const changed = absorbSetCookies(jar, REFRESH_URL, setCookies)
  const ok = res.status === 200 && String(body.returnCode) === '0'
  return {
    ok,
    status: res.status,
    returnCode: body.returnCode,
    description: body.description,
    expireTime: body.expireTime,
    cookieExpireTime: body.cookieExpireTime,
    sessionExpired: body.sessionExpired,
    changedCookies: changed,
  }
}

function writeSeed(seedPath, rootObj) {
  const stat = fs.statSync(seedPath)
  const wasReadonly = (stat.mode & 0o200) === 0
  if (wasReadonly) fs.chmodSync(seedPath, stat.mode | 0o200)
  try {
    fs.writeFileSync(seedPath, JSON.stringify(rootObj, null, 2), 'utf8')
  } finally {
    if (wasReadonly) fs.chmodSync(seedPath, stat.mode & ~0o200)
  }
}

async function main() {
  const argv = process.argv.slice(2)
  const asJson = argv.includes('--json')
  const dryRun = argv.includes('--dry-run')
  const seedArgIdx = argv.indexOf('--seed')
  const seedPath = resolveSeed(seedArgIdx >= 0 ? argv[seedArgIdx + 1] : undefined)

  const result = { ok: false, provider: PROVIDER, seedPath }
  if (!fs.existsSync(seedPath)) {
    result.error = '本机种子不存在'
  } else {
    let rootObj
    try {
      rootObj = JSON.parse(fs.readFileSync(seedPath, 'utf8'))
    } catch (e) {
      result.error = `种子解析失败：${String(e).slice(0, 120)}`
    }
    const slot = rootObj && rootObj.systems ? rootObj.systems[PROVIDER] : undefined
    if (!result.error && (!slot || !Array.isArray(slot.cookies) || !slot.cookies.length)) {
      result.error = '种子中没有 huawei-agc Cookie'
    }
    if (!result.error) {
      const before = slot.cookies.map((c) => `${c.name}=${c.value}`).join('|')
      const jar = buildJar(slot.cookies)
      try {
        const r = await refreshOnce(jar)
        Object.assign(result, { ok: r.ok, status: r.status, returnCode: r.returnCode, description: r.description,
          expireTime: r.expireTime, cookieExpireTime: r.cookieExpireTime, sessionExpired: r.sessionExpired })
        if (!r.ok) result.error = `续期失败：${r.description || r.status}`
        const changed = r.changedCookies > 0
        result.cookieChanged = changed
        if (r.ok && changed && !dryRun) {
          // 把刷新后的 Cookie 值按 name+domain 覆盖回种子，保留 path/secure/httpOnly/expires 等原始字段。
          const byKey = new Map(jar.map((c) => [`${c.name}@${c.domain}`, c.value]))
          for (const c of slot.cookies) {
            const key = `${c.name}@${normDomain(c.domain)}`
            if (byKey.has(key)) c.value = byKey.get(key)
          }
          const after = slot.cookies.map((c) => `${c.name}=${c.value}`).join('|')
          if (after !== before) {
            slot.savedAt = Math.floor(Date.now() / 1000)
            writeSeed(seedPath, rootObj)
            result.seedWritten = true
          }
        }
      } catch (e) {
        result.error = `续期异常：${String(e).slice(0, 160)}`
      }
    }
  }

  if (asJson) {
    process.stdout.write(JSON.stringify(result) + '\n')
  } else if (result.ok) {
    process.stdout.write(
      `华为会话续期成功（cookieExpireTime=${result.cookieExpireTime || '-'}，Cookie ${result.cookieChanged ? '已更新并回写种子' : '无变化'}）\n`,
    )
  } else {
    process.stdout.write(`华为会话续期失败：${result.error || 'unknown'}\n`)
  }
  process.exitCode = result.ok ? 0 : 1
}

main()
