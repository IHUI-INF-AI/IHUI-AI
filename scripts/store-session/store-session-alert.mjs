// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 商店会话掉线告警（2026-12-29 立）。
 *
 * 云端巡检每秒都在跑，但结果只有打开后台才看得到；这里把「掉线」经管理员通知通道
 * (notify-admin-clawbot → admin 的 ClawBot 收件会话)推到人，让李总第一时间知道哪一家掉了，
 * 而不是等下次要发版才发现。
 *
 * 两件事：① 掉线即时提醒（同家 6 小时一次，恢复补一条）；② 会话票到期前预警——
 * 微信公众平台这类没有服务端续期接口的平台，命门就是那几张持久 Cookie 的到期时间，
 * 提前 5 天告诉你，就不会再出现"突然掉、临时找人扫"的场面。
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const API_BASE = (process.env.IHUI_API_BASE || 'https://www.aizhs.top').replace(/\/+$/, '')
// 2027-01-01:改走项目既有 admin 通知出口 scripts/notify-admin-clawbot.mjs（admin 的 ClawBot 总管收件会话，
// 走本机 API /api/im-gateway/send）。原 lark-cli + 固定 open_id 这条路：lark-cli 不在常驻进程 PATH 里，
// 且该 open_id 被飞书判无效（99992361）⇒ 恒投递失败；按「禁止重复开发」复用既有通知通道，不再造第二套。
const NOTIFY_SCRIPT = path.join(ROOT, 'scripts', 'notify-admin-clawbot.mjs')
// 2027-01-02:真实掉线告警在 ClawBot 通道受限（微信主动推送上下文过期/额度用满）时，
// 复用项目既有的品牌告警邮件出口做一次兜底，避免「商店真实掉线」静默丢消息。
// 只兜底掉线（真实故障），恢复/到期提醒不兜底 —— 不把平台额度限制或非故障告知变成邮件噪声。
const EMAIL_FALLBACK_SCRIPT = path.join(ROOT, 'apps', 'api', 'scripts', 'notify-deploy-failure.ts')
const TSX_LOADER = path.join(ROOT, 'apps', 'api', 'node_modules', 'tsx', 'dist', 'loader.mjs')
// 2027-01-01:状态件按仓根定位(不再吃 process.cwd())——从别的目录手工跑时也不会写偏/读空。
const STATE_FILE =
  process.env.IHUI_STORE_ALERT_STATE ||
  path.join(ROOT, '.ihui-agent', 'state', 'store-session-alert.json')
// 本机种子（Cookie 源），只读其中的过期时间，不输出任何 Cookie 值。
// 2027-01-01:与 store-session-renew.mjs / sync-doubao-store-session.py 的种子解析同口径 ——
// 原写死的 D:\BaiduSyncdisk\密钥 在只有 C: 盘的本机永远不存在 ⇒ 到期预警那条腿恒无输入。
function resolveSeedFile() {
  if (process.env.IHUI_STORE_SEED) return process.env.IHUI_STORE_SEED
  if (process.env.IHUI_SECRET_DIR) {
    const p = path.join(process.env.IHUI_SECRET_DIR, 'store-sessions.json')
    if (fs.existsSync(p)) return p
  }
  for (const drive of ['F', 'D', 'E']) {
    const dir = `${drive}:\\BaiduSyncdisk\\密钥`
    if (fs.existsSync(dir)) return path.join(dir, 'store-sessions.json')
  }
  const local = process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Local')
  return path.join(local, 'com.ihui.desktop', 'store-sessions.json')
}
const SEED_FILE = resolveSeedFile()
const RENOTIFY_MS = 6 * 60 * 60 * 1000
const EXPIRY_WARN_MS = 5 * 24 * 60 * 60 * 1000
const EXPIRY_RENOTIFY_MS = 3 * 24 * 60 * 60 * 1000
// 盯全量：云端挂了几家就盯几家（同一轮掉线合并成一条，见 main 里的 downItems）。

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(data, null, 2))
}

function mintToken() {
  // 2027-01-01:与 store-session-cloud-sync.mjs 同口径 —— 身份文件在位才带 --identity-file;
  // 未显式指定身份文件(env 也没有)且默认路径不在本机(本机只有 C: 盘,没有 D:/DevEnv/secrets)时,
  // 回落 mint_e2e_token 默认签法(连库选最高权限用户,AGENTS §0d 同款),不再每轮 ENOENT。
  const explicitIdentity = process.env.IHUI_ADMIN_IDENTITY_FILE
  const identityFile = explicitIdentity || 'D:/DevEnv/secrets/ihui-admin-session.prod.bak.json'
  const args = [path.join(ROOT, 'benchmarks', 'tool-use', 'mint_e2e_token.mjs'), '--print', '--ttl-sec', '300']
  if (fs.existsSync(identityFile)) args.push('--identity-file', identityFile)
  else if (explicitIdentity) throw new Error(`缺少生产管理员身份文件：${identityFile}`)
  const r = spawnSync(process.execPath, args, {
    cwd: ROOT,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 60_000,
  })
  const token = String(r.stdout || '').trim().split(/\s+/).pop()
  if (!token || token.length < 20) throw new Error(`签发生产令牌失败：${String(r.stderr || '').slice(0, 160)}`)
  return token
}

async function fetchRows(token) {
  const res = await fetch(`${API_BASE}/api/admin/store-session/`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20_000),
  })
  if (!res.ok) throw new Error(`读取商店会话失败 HTTP ${res.status}`)
  const body = await res.json()
  const list = body?.data?.systems ?? body?.data ?? body?.systems ?? []
  return Array.isArray(list) ? list : []
}

function sendAdminAlert(text) {
  // 首行当标题，其余当正文：notify-admin-clawbot 会拼成「标题\n\n正文」再推到 admin ClawBot。
  // 正文带换行和中文，落成同目录文本再用 --message-file 传，避免被 shell 拆碎。
  const lines = String(text).split(/\r?\n/)
  const title = (lines.shift() || '').trim() || '商店会话提醒'
  const body = lines.join('\n').trim() || title
  const msgFile = path.join(path.dirname(STATE_FILE), 'store-alert-msg.txt')
  fs.mkdirSync(path.dirname(msgFile), { recursive: true })
  fs.writeFileSync(msgFile, body)
  const r = spawnSync(process.execPath, [NOTIFY_SCRIPT, '--title', title, '--message-file', msgFile], {
    cwd: ROOT,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 60_000,
  })
  const out = String(r.stdout || '')
  const ok = r.status === 0 && (out.includes('[OK]') || out.includes('[SKIP]'))
  if (!ok) {
    const detail = String(r.stderr || out || r.error || '').trim().slice(0, 200)
    throw new Error(`告警投递失败：${detail || `exit=${r.status}`}`)
  }
}

/**
 * 掉线告警的邮件兜底：仅在 ClawBot 投递失败时调用，复用 apps/api 既有品牌告警邮件出口
 * （notify-deploy-failure.ts，自带 --alert-id 去重，同一组掉线平台 6 小时内只寄一封）。
 * 未送达原因原样抛给调用方决定是否保留待重试状态，不在这里吞错。
 */
function sendDownAlertEmail(text, codes) {
  if (!fs.existsSync(EMAIL_FALLBACK_SCRIPT) || !fs.existsSync(TSX_LOADER)) {
    throw new Error('邮件兜底出口缺失（notify-deploy-failure.ts 或 tsx loader 不在位）')
  }
  const lines = String(text).split(/\r?\n/)
  const title = (lines.shift() || '').trim().replace(/^[^\p{L}\p{N}]+/u, '') || '商店会话掉线'
  const body = lines.join('\n').trim() || title
  const msgFile = path.join(path.dirname(STATE_FILE), 'store-alert-msg.txt')
  fs.mkdirSync(path.dirname(msgFile), { recursive: true })
  fs.writeFileSync(msgFile, body)
  const alertId = `store-session-down:${[...new Set(codes)].sort().join(',')}`
  try {
    const r = spawnSync(
      process.execPath,
      [
        '--import',
        pathToFileURL(TSX_LOADER).href,
        EMAIL_FALLBACK_SCRIPT,
        '--title',
        title,
        '--severity',
        'critical',
        '--source',
        'ihui/store-session-watch',
        '--alert-id',
        alertId,
        '--dedupe-hours',
        '6',
        '--message-file',
        msgFile,
        '--strict',
      ],
      { cwd: ROOT, encoding: 'utf8', windowsHide: true, timeout: 90_000, stdio: ['ignore', 'pipe', 'pipe'] },
    )
    if (r.status !== 0) {
      const detail = String(r.stderr || r.stdout || r.error || '').trim().replace(/\s+/g, ' ').slice(0, 200)
      throw new Error(`exit=${r.status}${detail ? ` ${detail}` : ''}`)
    }
  } catch (e) {
    throw new Error(`邮件兜底失败：${String(e).slice(0, 180)}`)
  }
}

/**
 * 单张 Cookie 的 expires → 毫秒时间戳;读不到 / 哨兵值(2038-01-19=2^31-1、9999 年这类
 * 「永不过期」占位)一律返回 0(不算寿命上限)。只读 expires,不碰 Cookie 值。
 */
function cookieExpiryMs(raw) {
  let ms = 0
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) ms = raw > 1e12 ? raw : raw * 1000
  else if (typeof raw === 'string' && raw) {
    const t = Date.parse(raw)
    if (Number.isFinite(t)) ms = t
  }
  const rawNum = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : raw
  if (rawNum === 2147483647 || rawNum === 2147483647000 || ms > Date.UTC(2099, 0, 1)) return 0
  return ms
}

/**
 * 读本机种子，算出每个平台「最晚一张持久 Cookie 的到期时刻」——就是这套会话的寿命上限。
 * 只读 expires，不碰 Cookie 值；文件读不到（只读、被锁、不存在）就当作没有信息。
 */
function loadSessionDeadlines() {
  const deadlines = new Map()
  const seed = readJson(SEED_FILE)
  const systems = seed?.systems
  if (!systems || typeof systems !== 'object') return deadlines
  for (const [code, entry] of Object.entries(systems)) {
    const cookies = Array.isArray(entry?.cookies) ? entry.cookies : []
    let latest = 0
    for (const c of cookies) {
      const ms = cookieExpiryMs(c?.expires)
      if (ms > latest) latest = ms
    }
    if (latest > 0) deadlines.set(code, latest)
  }
  return deadlines
}

/**
 * 2027-01-02:到期预警不再只靠本机种子(种子只覆盖 7 个系统)。云端托管快照里每个平台每张
 * Cookie 都带 expires —— 用 admin 令牌 POST /api/admin/store-session/pull 只取 expires 算
 * 「最晚一张持久 Cookie 的到期时刻」,覆盖云端挂了的全部平台。只读时间戳,绝不记录 Cookie 值;
 * 单家取不到(404/超时/格式不符)就算了,种子能算的照旧算。
 */
async function fetchCloudDeadlines(token, codes) {
  const out = new Map()
  for (const code of codes) {
    try {
      const res = await fetch(`${API_BASE}/api/admin/store-session/pull`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerCode: code }),
        signal: AbortSignal.timeout(15_000),
      })
      if (!res.ok) continue
      const body = await res.json()
      const cookies = body?.data?.snapshot?.cookies
      if (!Array.isArray(cookies)) continue
      let latest = 0
      for (const c of cookies) {
        const ms = cookieExpiryMs(c?.expires)
        if (ms > latest) latest = ms
      }
      if (latest > 0) out.set(code, latest)
    } catch {
      /* 单家取不到不影响其它平台 */
    }
  }
  return out
}

function dayText(ms) {
  const d = new Date(ms + 8 * 3600 * 1000)
  return `${d.getUTCMonth() + 1}月${d.getUTCDate()}日`
}

async function main() {
  const asJson = process.argv.includes('--json')
  const state = readJson(STATE_FILE) || { version: 1, providers: {} }
  if (!state.providers || typeof state.providers !== 'object') state.providers = {}
  const now = Date.now()
  const out = { ok: true, alerts: [], recovered: [], expiring: [], skipped: [] }

  const token = mintToken()
  const rows = await fetchRows(token)
  const byCode = new Map(rows.map((r) => [r?.providerCode, r]))

  // 全量盯：云端有哪家就盯哪家；同一轮的掉线合并成一条消息，避免一次登录多家时刷屏。
  const watched = rows.map((r) => r?.providerCode).filter(Boolean)
  const downItems = []
  for (const code of watched) {
    const row = byCode.get(code)
    const label = row?.label || code
    const health = typeof row?.healthStatus === 'string' ? row.healthStatus : ''
    const healthy = health === 'healthy'
    const down = health === 'down'
    const prev = state.providers[code] || {}
    if (healthy && prev.recoveryPending) {
      // 2027-01-01:上轮恢复通知没送出去(通知通道瞬时不可用,实测遇到过)⇒ 本轮补发,送达才清 pending,
      // 不再像旧版那样一次失败就永久丢掉「已恢复」这条消息。
      try {
        sendAdminAlert(`✅ 商店会话已恢复\n${label} 已重新在线，云端继续自动续期。`)
        state.providers[code] = { ...prev, down: false, recoveredAtMs: now }
        delete state.providers[code].recoveryPending
        delete state.providers[code].recoveryNotifyFailedAtMs
        out.recovered.push(code)
      } catch (e) {
        out.ok = false
        state.providers[code] = {
          ...prev,
          down: false,
          recoveryPending: true,
          recoveryNotifyFailedAtMs: now,
        }
        out.skipped.push(`${code}(恢复通知补发失败:${String(e).slice(0, 80)})`)
      }
      continue
    }
    if (down) {
      const due = !prev.alertedAtMs || now - prev.alertedAtMs > RENOTIFY_MS
      if (!due) {
        // 2027-01-01:静默窗口内也把「当前仍掉线」记进状态件——否则「恢复后又掉线」期间状态件还写着
        // down:false(实测微信公众平台 22:01 恢复后随即再掉线,状态件却停在已恢复),下次真恢复时
        // 因为 prev.down 为假就不会发「已恢复」通知,状态件也不反映实际。
        state.providers[code] = { ...prev, down: true }
        out.skipped.push(code)
        continue
      }
      downItems.push({ code, label, err: row.lastErrorMessage ? `：${row.lastErrorMessage}` : '' })
    } else if (prev.down && healthy) {
      try {
        sendAdminAlert(`✅ 商店会话已恢复\n${label} 已重新在线，云端继续自动续期。`)
        state.providers[code] = { ...prev, down: false, recoveredAtMs: now }
        delete state.providers[code].recoveryPending
        delete state.providers[code].recoveryNotifyFailedAtMs
        out.recovered.push(code)
      } catch (e) {
        out.ok = false
        // 2027-01-01:恢复通知发送失败不再把「已恢复」永久丢掉:down 收敛为 false(不重复判掉线),
        // 同时挂 recoveryPending,下一轮继续补发直到送达(实测 22:01 通知通道瞬时不在线时丢过一条)。
        state.providers[code] = {
          ...prev,
          down: false,
          recoveredAtMs: now,
          recoveryPending: true,
          recoveryNotifyFailedAtMs: now,
        }
        out.skipped.push(`${code}(恢复通知失败:${String(e).slice(0, 80)})`)
      }
    } else if (!down && !healthy) {
      // 平台探活结果未判定（unknown/error 等）不能当成已恢复：既不能发「已恢复」误导消息，
      // 也不能清掉先前 down:true 的记录；原样留痕等下一轮拿到 healthy 再判。
      out.skipped.push(`${code}(健康状态未判定:${health || 'unknown'})`)
    }
  }
  if (downItems.length) {
    const downText = `⚠️ 商店会话掉线（${downItems.length} 家）\n${downItems
      .map((i) => `• ${i.label}${i.err}`)
      .join('\n')}\n云端会自动重试，但需要登录一次才能恢复。`
    try {
      let fallbackNote = ''
      try {
        sendAdminAlert(downText)
      } catch (primaryErr) {
        // ClawBot 通道不可用（典型：微信主动推送上下文过期/额度满）时，真实掉线必须仍有出口：
        // 改走既有品牌告警邮件兜底一次，送达后与 ClawBot 成功同等记账（6 小时静默窗防重复）。
        sendDownAlertEmail(
          downText,
          downItems.map((i) => i.code),
        )
        fallbackNote = `合并掉线通知 ClawBot 不可用(${String(primaryErr).slice(0, 70)})，已走告警邮件兜底`
      }
      for (const item of downItems) {
        state.providers[item.code] = { ...(state.providers[item.code] || {}), alertedAtMs: now, down: true }
        delete state.providers[item.code].recoveryPending
        delete state.providers[item.code].recoveryNotifyFailedAtMs
        out.alerts.push(item.code)
      }
      if (fallbackNote) out.skipped.push(fallbackNote)
    } catch (e) {
      out.ok = false
      out.skipped.push(`合并掉线通知发送失败:${String(e).slice(0, 160)}`)
    }
  }

  // 到期预警：只管还在线的平台。已经掉线的走掉线提醒，不重复啰嗦。
  const deadlines = loadSessionDeadlines()
  // 2027-01-02:云端托管快照的 expires 一并算进来(覆盖全部在册平台,不再只有种子那 7 家);两侧取较晚者。
  try {
    for (const [code, ms] of await fetchCloudDeadlines(token, watched)) {
      const cur = deadlines.get(code) || 0
      if (ms > cur) deadlines.set(code, ms)
    }
  } catch {
    /* 云端快照整体取不到时,种子那部分照旧生效 */
  }
  for (const code of watched) {
    const deadline = deadlines.get(code)
    if (!deadline) continue
    const row = byCode.get(code)
    if (row?.healthStatus === 'down') continue
    if (deadline - now > EXPIRY_WARN_MS) continue
    const prev = state.providers[code] || {}
    if (prev.expiryWarnedAtMs && now - prev.expiryWarnedAtMs < EXPIRY_RENOTIFY_MS) {
      out.skipped.push(`${code}(到期预警已发)`)
      continue
    }
    const label = row?.label || code
    const left = Math.max(0, Math.round((deadline - now) / 86_400_000))
    try {
      sendAdminAlert(
        `⏳ 商店会话快到期\n${label} 这套登录最多到 ${dayText(deadline)}（约 ${left} 天）。\n提前挑一个方便的时候登一次，就不用等它掉线。`,
      )
      state.providers[code] = { ...prev, expiryWarnedAtMs: now }
      out.expiring.push(code)
    } catch (e) {
      out.ok = false
      out.skipped.push(`${code}(到期预警发送失败:${String(e).slice(0, 80)})`)
    }
  }

  writeJson(STATE_FILE, state)
  if (asJson) process.stdout.write(JSON.stringify(out) + '\n')
  else
    process.stdout.write(
      `告警 ${out.alerts.length}｜恢复 ${out.recovered.length}｜到期预警 ${out.expiring.length}｜跳过 ${out.skipped.length}\n`,
    )
}

const isDirectRun = path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)
// 2027-01-01:本机 www.aizhs.top 解析到本机边缘(证书由 IHUI Local Edge Root 签,只进 Windows 根库、
// 不在 Node 内置 CA 里)⇒ 不带 --use-system-ca 时 fetch 恒 SELF_SIGNED_CERT_IN_CHAIN。
// Node 22.15+/24 认这面旗:未带旗时用系统 CA 库重入自身一遍,其余参数/环境原样透传。
if (
  isDirectRun &&
  !process.execArgv.includes('--use-system-ca') &&
  process.allowedNodeEnvironmentFlags.has('--use-system-ca') &&
  process.env.IHUI_STORE_ALERT_REEXEC !== '1'
) {
  const re = spawnSync(
    process.execPath,
    ['--use-system-ca', fileURLToPath(import.meta.url), ...process.argv.slice(2)],
    { stdio: 'inherit', windowsHide: true, env: { ...process.env, IHUI_STORE_ALERT_REEXEC: '1' } },
  )
  process.exit(re.status ?? 1)
}

if (isDirectRun) {
  main().catch((e) => {
    process.stdout.write(JSON.stringify({ ok: false, error: String(e).slice(0, 200) }) + '\n')
    process.exitCode = 1
  })
}

// 2027-01-02:导出纯函数给回归测试(scripts/tests/store-session-alert.test.mjs);main 只在直接运行时跑,
// 导入本模块不会触网、不会写状态件。
export const __test__ = { cookieExpiryMs }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
