#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 应用商店后台「续期」统一入口(2026-12-29 立)。
 *
 * 立因:商店后台的会话有效期由平台服务端决定，单纯"保存 Cookie + 定时探活"必然掉线：
 *   - 华为 AGC：访问令牌约 1 小时，必须显式调 refreshAccessToken 才顺延(需 x-hd-date + x-hd-csrf)；
 *   - 荣耀：页面靠 /portal/auth/csrf 拿新 csrfToken，不调用就没有新令牌；
 *   - 应用宝：页面靠 current_user_info 接口维持会话上下文。
 * 本脚本用"页面自己的接口 + 浏览器同款请求头"把这三家做到服务端纯 HTTP 续期/保活，
 * 只处理明确验证过的平台；OPPO(接口需页面 JS 签名)与微信公众平台(票据过期需扫码)
 * 不在这里假装能续，交给产品内置浏览器的定时静默刷新与掉线告警。
 *
 * 用法:
 *   node scripts/store-session/store-session-renew.mjs [--json] [--seed <path>] [--provider huawei-agc] [--dry-run]
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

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
const normDomain = (d) => String(d || '').trim().replace(/^\./, '').toLowerCase()
// 只处理非 ASCII 字符：整体 encodeURIComponent 会破坏华为 authInfo(JSON 里带引号与花括号)等值。
const safeValue = (v) => String(v ?? '').replace(/[^\x20-\x7E]/g, (ch) => encodeURIComponent(ch))

function buildJar(cookies) {
  return (cookies || [])
    .filter((c) => c && c.name)
    .map((c) => ({ name: c.name, value: safeValue(c.value), domain: normDomain(c.domain), path: c.path || '/' }))
}

function cookieHeader(jar, url) {
  const host = new URL(url).hostname.toLowerCase()
  return jar
    .filter((c) => host === c.domain || host.endsWith('.' + c.domain))
    .map((c) => `${c.name}=${c.value}`)
    .join('; ')
}

function cookieValue(jar, name) {
  const hit = jar.find((c) => c.name === name && c.value)
  return hit ? hit.value : undefined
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
    const dm = /;\s*domain=([^;]+)/i.exec(sc)
    const domain = dm ? normDomain(dm[1]) : host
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

function readCsrfFromUserdata(jar) {
  const raw = cookieValue(jar, 'developer_userdata')
  if (!raw) return undefined
  for (const decode of [(v) => decodeURIComponent(v), (v) => v]) {
    try {
      const parsed = JSON.parse(decode(raw))
      if (parsed && parsed.csrftoken) return String(parsed.csrftoken)
    } catch {
      /* 换下一种解码方式 */
    }
  }
  return undefined
}

// ── 华为 AGC：显式令牌续期 ────────────────────────────────────────────────
async function renewHuawei(jar) {
  const url = 'https://svc-drcn.developer.huawei.com/codeserver/oauth2/v1/refreshAccessToken'
  const csrf = cookieValue(jar, 'csrfToken') || readCsrfFromUserdata(jar)
  if (!csrf) return { ok: false, detail: '缺少 csrfToken/developer_userdata' }
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      cookie: cookieHeader(jar, url),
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
    body = { returnCode: '-', description: text.slice(0, 100) }
  }
  const changed = absorbSetCookies(jar, url, res.headers.getSetCookie ? res.headers.getSetCookie() : [])
  const ok = res.status === 200 && String(body.returnCode) === '0'
  return {
    ok,
    changed,
    detail: ok ? `expire=${body.expireTime ?? '-'} cookieExpire=${body.cookieExpireTime ?? '-'}` : `${body.returnCode ?? res.status} ${body.description ?? ''}`.trim(),
  }
}

// ── 荣耀：页面自己的 csrf 接口，拿到新令牌即说明会话被服务端认可 ─────────────
async function renewHonor(jar) {
  const url = 'https://developer.honor.com/portal/auth/csrf?withSite=true'
  const res = await fetch(url, {
    headers: {
      cookie: cookieHeader(jar, url),
      'user-agent': UA,
      accept: 'application/json, text/plain, */*',
      referer: 'https://developer.honor.com/cn/manageCenter/overview',
      origin: 'https://developer.honor.com',
      'x-requested-with': 'XMLHttpRequest',
    },
    signal: AbortSignal.timeout(15000),
  })
  const text = await res.text()
  let body = {}
  try {
    body = JSON.parse(text)
  } catch {
    body = {}
  }
  const changed = absorbSetCookies(jar, url, res.headers.getSetCookie ? res.headers.getSetCookie() : [])
  const token = body?.data?.csrfToken
  const ok = res.status === 200 && String(body.code) === '200' && !!token
  return { ok, changed, detail: ok ? `csrf=${String(token).slice(0, 12)}…` : `${body.code ?? res.status} ${body.msg ?? ''}`.trim() }
}

// ── 应用宝：页面自己的用户信息接口，返回公司名即会话有效 ────────────────────
async function renewYyb(jar) {
  const url =
    'https://app.open.qq.com/api/xy/runtime/env/prod/manage/datasource/collection/request/open/home/current_user_info/request'
  const res = await fetch(url, {
    headers: {
      cookie: cookieHeader(jar, url),
      'user-agent': UA,
      accept: 'application/json, text/plain, */*',
      referer: 'https://app.open.qq.com/p/home',
      origin: 'https://app.open.qq.com',
      'x-requested-with': 'XMLHttpRequest',
    },
    signal: AbortSignal.timeout(15000),
  })
  const text = await res.text()
  let body = {}
  try {
    body = JSON.parse(text)
  } catch {
    body = {}
  }
  const changed = absorbSetCookies(jar, url, res.headers.getSetCookie ? res.headers.getSetCookie() : [])
  const ok = res.status === 200 && Number(body.ret) === 0 && !!body?.data?.userId
  return { ok, changed, detail: ok ? `user=${body.data.name ?? body.data.userId}` : `ret=${body.ret ?? res.status}` }
}

// ── OPPO：check-login 接口即页面自身的登录态检查 ───────────────────────────
// 注意：这一家对请求头极其敏感——Referer 必须是站点根（带路径）、或额外加 Origin /
// X-Requested-With，都会被判成"未登录/登录超过有效期"。必须与云端探针同款头。
async function renewOppo(jar) {
  const url = 'https://open.oppomobile.com/user/index/check-login.json'
  const res = await fetch(url, {
    headers: {
      cookie: cookieHeader(jar, url),
      'user-agent': UA,
      accept: 'application/json, text/plain, */*',
      'accept-language': 'zh-CN,zh;q=0.9',
      referer: 'https://open.oppomobile.com/',
    },
    signal: AbortSignal.timeout(15000),
  })
  const text = await res.text()
  let body = {}
  try {
    body = JSON.parse(text)
  } catch {
    body = {}
  }
  const changed = absorbSetCookies(jar, url, res.headers.getSetCookie ? res.headers.getSetCookie() : [])
  const ok = res.status === 200 && Number(body.errno) === 0
  return { ok, changed, detail: ok ? 'errno=0' : `errno=${body.errno ?? res.status} ${body?.data?.message ?? ''}`.trim() }
}

const HANDLERS = {
  'huawei-agc': renewHuawei,
  'oppo-store': renewOppo,
  'honor-store': renewHonor,
  'yyb-store': renewYyb,
}

// 续期归属云端（服务端 store-session-vault.ts 有对应实现、并会把新 Cookie 落库）：
// 本机再刷一次就等于抢同一张一次性令牌，必须闭嘴。与 store-session-cloud-sync.mjs 的
// CLOUD_AUTHORITATIVE 同一口径，改一处必须两处同步。
// 应用宝不在内：云端还没落地它的续期分支，它的唯一归属方是本机（本机续 + 照常回推）。
const CLOUD_OWNED = new Set([
  'huawei-agc',
  'oppo-store',
  'honor-store',
  'kuaishou-open',
  'yyb-store',
  'alipay-open',
  'app-store-connect',
  'samsung',
])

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

function resolvePython() {
  // 2027-01-01:原候选把 venv 写死在 C:/IHUI-AI(旧布局,本机不存在)⇒ 只剩 PATH 上的
  // `python`。pool-local-agent 的 PATH 里那是 WindowsApps 应用执行别名(本机无商店 Python,
  // 一跑就失败)或别的解释器,采集腿 08:55/09:11 两次挂在 exit=3221225477(0xC0000005)。
  // 现按仓库相对位置找真 venv(与 pool-local-agent.runPythonScript 同口径),不再依赖 PATH。
  const repoVenv = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '..',
    '..',
    'apps',
    'ai-service',
    '.venv',
    'Scripts',
    'python.exe',
  )
  const cands = [process.env.IHUI_PYTHON, repoVenv, 'python'].filter(Boolean)
  for (const c of cands) {
    try {
      if (c === 'python' || fs.existsSync(c)) return c
    } catch {
      /* 忽略探测异常 */
    }
  }
  return 'python'
}

// 采集会把豆包浏览器里的 Cookie 覆盖进种子；如果浏览器那份已经半死，覆盖后会把
// 云端原本还能用的会话一起带坏。所以采集前先留一份内存快照，续期失败就回滚重试一次。
async function main() {
  const argv = process.argv.slice(2)
  const asJson = argv.includes('--json')
  const dryRun = argv.includes('--dry-run')
  const withCollect = argv.includes('--collect')
  const seedArgIdx = argv.indexOf('--seed')
  const seedPath = resolveSeed(seedArgIdx >= 0 ? argv[seedArgIdx + 1] : undefined)
  const onlyIdx = argv.indexOf('--provider')
  const only = onlyIdx >= 0 ? argv[onlyIdx + 1] : undefined

  const out = { ok: false, seedPath, providers: [] }
  if (!fs.existsSync(seedPath)) {
    out.error = '本机种子不存在'
    emit(out, asJson)
    return
  }

  let beforeText = null
  if (withCollect) {
    try {
      beforeText = fs.readFileSync(seedPath, 'utf8')
    } catch {
      beforeText = null
    }
    const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\//, '')), '..', '..')
    const scriptPath = path.join(repoRoot, 'scripts', 'store-session', 'sync-doubao-store-session.py')
    const py = spawnSync(resolvePython(), [scriptPath], { cwd: repoRoot, encoding: 'utf8', windowsHide: true, timeout: 90_000 })
    out.collect = { ok: py.status === 0, exit: py.status ?? '-', err: String(py.stderr || '').replace(/\s+/g, ' ').slice(0, 200) }
  }

  let rootObj
  try {
    rootObj = JSON.parse(fs.readFileSync(seedPath, 'utf8'))
  } catch (e) {
    out.error = `种子解析失败：${String(e).slice(0, 100)}`
    emit(out, asJson)
    return
  }
  let prevSystems = {}
  if (beforeText) {
    try {
      prevSystems = JSON.parse(beforeText)?.systems ?? {}
    } catch {
      prevSystems = {}
    }
  }

  const systems = rootObj?.systems && typeof rootObj.systems === 'object' ? rootObj.systems : {}
  const forceRenew = argv.includes('--force-renew')
  const targets = (only ? [only] : Object.keys(HANDLERS)).filter((code) => HANDLERS[code])
  for (const code of targets) {
    const slot = systems[code]
    const entry = { provider: code, ok: false }
    // 2026-12-29 李总定案的核心口径：这四家的续期权归云端，本机不许再动。
    // 以前本机和云端各刷一条链，谁拿旧值回推谁就把对方顶死——这才是"总掉线"的真凶。
    // 本机只负责从浏览器采集种子；救援时才用 --provider <code> --force-renew 显式出手。
    if (CLOUD_OWNED.has(code) && !forceRenew && !only) {
      entry.skipped = '云端自持'
      entry.detail = '续期由云端唯一负责，本机跳过（救援请用 --provider 指定 + --force-renew）'
      out.providers.push(entry)
      continue
    }
    if (!slot || !Array.isArray(slot.cookies) || !slot.cookies.length) {
      entry.detail = '种子内无该平台 Cookie'
      out.providers.push(entry)
      continue
    }
    const jar = buildJar(slot.cookies)
    try {
      let r = await HANDLERS[code](jar)
      entry.ok = r.ok
      entry.detail = r.detail
      entry.cookieChanged = r.changed > 0
      // 采集后首次续期失败，且种子上一版是另一组值 → 回滚重试，避免被半死 Cookie 覆盖。
      const prev = prevSystems[code]
      if (!r.ok && prev && Array.isArray(prev.cookies) && prev.cookies.length) {
        const prevValues = new Map(prev.cookies.map((c) => [`${c.name}@${normDomain(c.domain)}`, c.value]))
        const differs = slot.cookies.some((c) => prevValues.get(`${c.name}@${normDomain(c.domain)}`) !== c.value)
        if (differs) {
          const prevJar = buildJar(prev.cookies)
          const r2 = await HANDLERS[code](prevJar)
          if (r2.ok) {
            entry.ok = true
            entry.detail = `${r2.detail}（已回滚到采集前的 Cookie）`
            entry.restored = true
            entry.cookieChanged = true
            r = { ...r2, changed: 1 }
            slot.cookies = prev.cookies
            slot.cookieDomain = prev.cookieDomain ?? slot.cookieDomain
            prevJar.length = 0
          }
        }
      }
      if (entry.ok && (r.changed > 0 || entry.restored) && !dryRun) {
        const byKey = new Map(jar.map((c) => [`${c.name}@${c.domain}`, c.value]))
        for (const c of slot.cookies) {
          const key = `${c.name}@${normDomain(c.domain)}`
          if (byKey.has(key)) c.value = byKey.get(key)
        }
        slot.savedAt = Math.floor(Date.now() / 1000)
        writeSeed(seedPath, rootObj)
        entry.seedWritten = true
      }
    } catch (e) {
      entry.detail = `异常：${String(e).slice(0, 140)}`
    }
    out.providers.push(entry)
  }
  // 全员跳过（都归云端续期）是正常态，不能判失败，否则守护会天天报红。
  out.ok =
    out.providers.some((p) => p.ok) ||
    (out.providers.length > 0 && out.providers.every((p) => p.ok || p.skipped))
  if (!out.ok && out.providers.length) out.error = '所有平台续期均失败'
  emit(out, asJson)
}

function emit(out, asJson) {
  if (asJson) {
    process.stdout.write(JSON.stringify(out) + '\n')
  } else {
    if (out.collect) process.stdout.write(`collect\t${out.collect.ok ? 'ok' : 'fail'}\texit=${out.collect.exit}\n`)
    for (const p of out.providers) {
      const state = p.ok ? 'ok' : p.skipped ? 'skip' : 'fail'
      process.stdout.write(
        `${p.provider}\t${state}\t${p.detail ?? ''}${p.seedWritten ? '\t(已回写种子)' : ''}\n`,
      )
    }
    if (out.error) process.stdout.write(`error\t${out.error}\n`)
  }
  process.exitCode = out.ok ? 0 : 1
}

main()

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
