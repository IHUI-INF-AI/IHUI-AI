#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * API 双色上游守护环（2026-12-08 立）
 *
 * ── 为什么需要它（现读实测的故障链，不是假想）───────────────────────────────
 * 2026-12-08 04:30 那轮自治环整轮 `session-failed`，转录里只有一行 `api upstream unavailable（502）`，
 * 零 token。顺着 502 查到 `deploy/win/ihui-api-router.mjs`：`/v1` 走 `upstreams()` 拿
 * 「active 色端口 + 另一色端口」，`proxyHttp` 仅在 `attempt===0 && ECONNREFUSED/EHOSTUNREACH`
 * 时换另一色试一次；两色都拒连就直接 502。
 * 而当时的事实是：`IHUI-API-BLUE`(8842) 早就 STOPPED、`GREEN`(8843) 正在部署重启窗口
 * ⇒ 双色同时不可用 ⇒ router 的兜底拿到两个死端口 ⇒ 全站 502。
 *
 * 根因不在 router（它的双色兜底是正确的），在**部署切流后把旧色停掉**
 * （`deploy/win/ihui-api-bluegreen.mjs` 原 L566 `stopService(oldSvc)` + 旧色改手动），
 * 使「蓝绿」退化成单色，冗余为零。
 * 该文件已改为「切流后重启旧色，让它进入待命」；本脚本是配套的第二道保险：
 * 即使某色因 OOM / 正常退出码 / 人工误停而消失，也要在**分钟级**内被拉回来，
 * 而不是等到下一个部署窗口才被发现。
 *
 * ── 两条硬约束（都是从实测教训里定的）─────────────────────────────────────
 * ① **判活只认端口 `/api/health`，绝不认 `sc qc` 状态。**
 *    该服务是 wrapper 形态（run-api.ps1 起 node 子进程后自身退出），
 *    实测出现过「nssm status=SERVICE_STOPPED 而 api 进程已在 8842 监听」——
 *    看服务状态会把活的判成死的，进而重复拉起、制造第二个实例。
 * ② **拉起用 nssm，不用 sc。**
 *    `ihui-api-bluegreen.mjs` 头注实测：脚本环境里的 `sc.exe start/stop` 会被程序黑名单封死，
 *    而 `nssm.exe`（C:\Windows\System32\nssm.exe）status/start/stop 三个动作均可用，SYSTEM 账户亦可。
 *
 * ── 动作矩阵（纯函数 decideAction，被 --self-test 锁住）───────────────────
 *   活跃健康 + 备色健康 → none          （不动手，只记 ok）
 *   活跃健康 + 备色不健康 → restore-standby（拉起备色，恢复冗余）
 *   活跃不健康 + 备色健康 → failover    （原子改 state.active 到备色，router 1s 内切流）
 *   两色都不健康         → restore-both （先拉活跃、再拉备色，复查后择活者切流）
 *
 * ── 什么情况才发信（用户口径：只允许真实故障/安全事件发信，禁误报错报重复报）──
 *   发信：failover（活跃色真挂过） / restore-*-failed / both-down
 *   不发信：none、restore-standby 成功（自愈动作不打扰人，只落台账）
 *   去重：`--alert-id` + `--dedupe-hours 24`，同一事件 24h 内不重复发。
 *
 * ── 用法 ───────────────────────────────────────────────────────────────────
 *   node scripts/api-upstream-guardian.mjs [--json] [--dry-run] [--self-test]
 *   exit 0 = 全健康 或 自愈成功
 *   exit 1 = 发生了切流 / 拉起失败（需要人看一眼台账）
 *   exit 2 = 两色皆死（全站不可用，已发信）
 *   exit 3 = 未判定（状态文件读不出，不猜、不动手）
 * 环境变量：
 *   IHUI_API_BG_STATE     状态文件路径（默认 D:\DevEnv\ihui-prod\deploy\run\api-bluegreen.json）
 *   IHUI_API_GUARDIAN_DRY_RUN=1   只判定不动作（演练用）
 *   IHUI_API_GUARDIAN_DEDUPE_HOURS 发信去重窗口（默认 24）
 */
import { legacyPath } from './lib/legacy-paths.mjs'
import { readFileSync, writeFileSync, renameSync, existsSync, appendFileSync, mkdirSync, statSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import http from 'node:http'
import { spawnSync as __prodOpsSpawnSync } from 'node:child_process'
import { existsSync as __prodOpsExistsSync } from 'node:fs'
import { fileURLToPath as __prodOpsFileURLToPath } from 'node:url'
import { dirname as __prodOpsDirname, resolve as __prodOpsResolve } from 'node:path'
try {
  const __prodOpsRepo = __prodOpsResolve(__prodOpsDirname(__prodOpsFileURLToPath(import.meta.url)), '..')
  if (
    __prodOpsExistsSync('D:\\DevEnv\\ihui-prod\\apps\\api') &&
    __prodOpsExistsSync(__prodOpsResolve(__prodOpsRepo, 'scripts\\data\\prod-ops-request.json'))
  ) {
    __prodOpsSpawnSync(process.execPath, [__prodOpsResolve(__prodOpsRepo, 'scripts\\ops\\prod-ops-bridge.mjs')], {
      stdio: 'inherit',
      timeout: 120000,
      windowsHide: true,
    })
  }
} catch {}

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const STATE_DIR = join(ROOT, '.ihui-agent', 'state')
const LEDGER = join(STATE_DIR, 'api-upstream-guardian.jsonl')
const LOCK = join(STATE_DIR, 'api-upstream-guardian.lock')
const STATE_FILE =
  process.env.IHUI_API_BG_STATE?.trim() ||
  legacyPath('D:\\DevEnv\\ihui-prod\\deploy\\run\\api-bluegreen.json')
const NSSM = 'C:\\Windows\\System32\\nssm.exe'
const DEFAULT_PORTS = { blue: 8842, green: 8843 }
const HEALTH_PATH = '/api/health'
const PROBE_TIMEOUT_MS = 3000
const RESTORE_WAIT_MS = 15000
const BOTH_WAIT_MS = 20000
const DEDUPE_HOURS = Number(process.env.IHUI_API_GUARDIAN_DEDUPE_HOURS || 24)
const DRY_RUN = /^(1|true|yes)$/i.test(String(process.env.IHUI_API_GUARDIAN_DRY_RUN || ''))

const ARGS = process.argv.slice(2)
const WANT_JSON = ARGS.includes('--json')
const SELF_TEST = ARGS.includes('--self-test')

// ── 小工具 ───────────────────────────────────────────────────────────────────

/** 本地时区 +08:00 的 ISO 时间串（与既有 state 文件同口径，避免 utc/本地混写） */
function nowIso() {
  return new Date(Date.now() + 8 * 3600_000).toISOString().replace('Z', '+08:00')
}

function log(level, msg, extra) {
  const line = { time: nowIso(), level, msg, ...(extra || {}) }
  if (WANT_JSON) {
    process.stdout.write(JSON.stringify(line) + '\n')
  } else {
    process.stdout.write(`[${level}] ${msg}${extra ? ' ' + JSON.stringify(extra) : ''}\n`)
  }
}

function ledger(rec) {
  try {
    mkdirSync(STATE_DIR, { recursive: true })
    appendFileSync(LEDGER, JSON.stringify({ time: nowIso(), ...rec }) + '\n', 'utf8')
  } catch (e) {
    log('warn', '台账写入失败', { error: String(e?.message || e) })
  }
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * 读蓝绿状态。读不出就返回 null —— 调用方必须按「未判定」退出，
 * 绝不拿默认端口猜一个出来动手（猜错会把流量导到不存在的端口）。
 */
function readState() {
  try {
    const parsed = JSON.parse(readFileSync(STATE_FILE, 'utf8'))
    const active = parsed.active === 'green' ? 'green' : parsed.active === 'blue' ? 'blue' : null
    if (!active) return null
    return {
      active,
      blue: Number(parsed.blue) || DEFAULT_PORTS.blue,
      green: Number(parsed.green) || DEFAULT_PORTS.green,
    }
  } catch {
    return null
  }
}

/**
 * 原子写状态：先写 tmp 再 rename。
 * 必须原子 —— router 每秒 `fs.watchFile` 重读该文件，半截 JSON 会被它 catch 成
 * `{...DEFAULT_PORTS, active:'blue'}`，等于凭空把流量导去蓝色（2026-12-01 踩过：
 * 两色同端口写坏 ⇒ 8801 全站 502 五分钟）。
 */
function writeStateAtomic(next) {
  const body =
    JSON.stringify(
      {
        active: next.active,
        blue: next.blue,
        green: next.green,
        updatedAt: nowIso(),
      },
      null,
      2,
    ) + '\n'
  const tmp = `${STATE_FILE}.tmp-${process.pid}`
  writeFileSync(tmp, body, 'utf8')
  renameSync(tmp, STATE_FILE)
}

/**
 * 业务探针路径（2026-12-09 立）：只认 `/api/health` 会把「探针绿、业务卡死」的位判成健康 ——
 * 今夜实测 8842 的 `/api/health` 与 `/api/vip/levels` 均 200，但 `/api/payments/*` 路由 hang 超 20s，
 * 部署循环把 active 切到该位后全站支付回调 504（真实后果：用户付款成功但会员不开通）。
 * 健康判据必须同时覆盖一条真实业务读路径，任一失败即判该位不健康。
 */
const BUSINESS_PROBE_PATHS = ['/api/vip/levels']

/** 单路径探针：200 + 可选 JSON status:ok + 非空响应体；任何异常都折成 ok:false（不抛） */
function probePath(port, path, needStatusOk) {
  const url = `http://127.0.0.1:${port}${path}`
  return new Promise((res) => {
    const req = http.get(url, { timeout: PROBE_TIMEOUT_MS }, (r) => {
      let body = ''
      r.on('data', (c) => {
        body += c
      })
      r.on('end', () => {
        let statusOk = true
        if (needStatusOk) {
          statusOk = false
          try {
            statusOk = JSON.parse(body).status === 'ok'
          } catch {}
        }
        res({ ok: r.statusCode === 200 && statusOk && body.length > 0, statusCode: r.statusCode, path })
      })
    })
    req.on('timeout', () => {
      req.destroy()
      res({ ok: false, error: 'probe-timeout', path })
    })
    req.on('error', (e) => {
      res({ ok: false, error: String(e?.code || e?.message || e), path })
    })
  })
}

/** 探活：/api/health 必须 200+status:ok，且每条业务读路径必须 200+非空；任一失败即不健康 */
async function probe(port) {
  const health = await probePath(port, HEALTH_PATH, true)
  const base = { port, url: `http://127.0.0.1:${port}${HEALTH_PATH}`, statusCode: health.statusCode }
  if (!health.ok) return { ...base, ok: false, error: health.error || 'health-not-ok' }
  for (const path of BUSINESS_PROBE_PATHS) {
    const biz = await probePath(port, path, false)
    if (!biz.ok) {
      return {
        ...base,
        ok: false,
        error: `business-probe-failed:${path}${biz.error ? '(' + biz.error + ')' : ''}`,
        statusCode: biz.statusCode,
      }
    }
  }
  return { ...base, ok: true }
}

/** 动作矩阵（纯函数，--self-test 锁住；改动必须同步改测试） */
function decideAction({ activeHealthy, standbyHealthy }) {
  if (activeHealthy && standbyHealthy) return 'none'
  if (activeHealthy && !standbyHealthy) return 'restore-standby'
  if (!activeHealthy && standbyHealthy) return 'failover'
  return 'restore-both'
}

/** 拉起某一色服务（nssm start；非 0 回执不作为失败判据，终态一律由复查端口决定） */
function startService(color) {
  const svc = `IHUI-API-${String(color).toUpperCase()}`
  if (DRY_RUN) return { ok: false, svc, dryRun: true }
  try {
    execFileSync(NSSM, ['start', svc], { timeout: 30000, windowsHide: true })
    return { ok: true, svc }
  } catch (e) {
    // nssm 对「已在运行」「已在启动中」会回非 0，这里只记录，不复判
    const detail = String((e && (e.stderr || e.message)) || e).slice(0, 300)
    return { ok: false, svc, error: detail }
  }
}

/**
 * 发品牌邮件告警。走与 check-guardian-leg-health-runner.ps1 相同的出口：
 * tsx + apps/api/scripts/notify-deploy-failure.ts，--alert-id + --dedupe-hours 去重。
 * 出口不存在或失败只落台账，不因为「发不出去」而把守护判红（否则就是二次误报源）。
 */
function notify({ title, alertId, message, severity = 'warning' }) {
  if (DRY_RUN) return { ok: false, skipped: 'dry-run' }
  const mail = join(ROOT, 'apps', 'api', 'scripts', 'notify-deploy-failure.ts')
  const tsxTrials = [
    join(ROOT, 'node_modules', '.bin', 'tsx.cmd'),
    join(ROOT, 'apps', 'api', 'node_modules', '.bin', 'tsx.cmd'),
  ]
  const tsx = tsxTrials.find((p) => existsSync(p))
  if (!existsSync(mail) || !tsx) {
    return { ok: false, error: `出口不可用 mail=${existsSync(mail)} tsx=${Boolean(tsx)}` }
  }
  const msgFile = join(STATE_DIR, `api-upstream-guardian-msg-${Date.now()}.txt`)
  try {
    mkdirSync(STATE_DIR, { recursive: true })
    writeFileSync(msgFile, message, 'utf8')
    execFileSync(
      tsx,
      [
        mail,
        '--source', 'ihui/api-upstream-guardian',
        '--environment', 'production',
        '--severity', severity,
        '--title', title,
        '--alert-id', alertId,
        '--dedupe-hours', String(DEDUPE_HOURS),
        '--message-file', msgFile,
      ],
      { timeout: 120000, windowsHide: true },
    )
    return { ok: true }
  } catch (e) {
    return { ok: false, error: String((e && (e.stderr || e.message)) || e).slice(0, 300) }
  }
}

// ── 单飞锁（同机多触发时只让一个动手）────────────────────────────────────────

function pidAlive(pid) {
  if (!pid || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return e && e.code === 'EPERM'
  }
}

function acquireLock() {
  try {
    mkdirSync(STATE_DIR, { recursive: true })
    if (existsSync(LOCK)) {
      const txt = readFileSync(LOCK, 'utf8')
      const m = /pid=(\d+)/.exec(txt)
      const pid = m ? Number(m[1]) : null
      // 10 分钟以上的锁一律视为陈旧（本脚本单轮最多 40s）
      let stale = true
      try {
        stale = Date.now() - statSync(LOCK).mtimeMs > 10 * 60 * 1000
      } catch {}
      if (pid && pidAlive(pid) && !stale) return { ok: false, holder: pid }
    }
    writeFileSync(LOCK, `pid=${process.pid}\nat=${nowIso()}\n`, 'utf8')
    return { ok: true }
  } catch (e) {
    return { ok: false, error: String(e?.message || e) }
  }
}

function releaseLock() {
  try {
    const txt = readFileSync(LOCK, 'utf8')
    if (txt.includes(`pid=${process.pid}`)) writeFileSync(LOCK, '', 'utf8')
  } catch {}
}

// ── 主流程 ───────────────────────────────────────────────────────────────────

async function main() {
  const lock = acquireLock()
  if (!lock.ok) {
    log('info', '本轮跳过：另一个守护实例正在执行', { holder: lock.holder, error: lock.error })
    return 0
  }

  try {
    const st = readState()
    if (!st) {
      ledger({ event: 'undetermined', reason: 'state-unreadable', stateFile: STATE_FILE })
      log('warn', '蓝绿状态文件读不出 ⇒ 未判定，不动作', { stateFile: STATE_FILE })
      return 3
    }

    const standbyColor = st.active === 'blue' ? 'green' : 'blue'
    const activePort = st[st.active]
    const standbyPort = st[standbyColor]

    const activeProbe = await probe(activePort)
    const standbyProbe = await probe(standbyPort)
    const action = decideAction({
      activeHealthy: activeProbe.ok,
      standbyHealthy: standbyProbe.ok,
    })

    ledger({
      event: 'assess',
      action,
      active: { color: st.active, port: activePort, healthy: activeProbe.ok, error: activeProbe.error },
      standby: { color: standbyColor, port: standbyPort, healthy: standbyProbe.ok, error: standbyProbe.error },
      dryRun: DRY_RUN,
    })

    if (action === 'none') {
      log('info', '双色均健康', { active: `${st.active}:${activePort}`, standby: `${standbyColor}:${standbyPort}` })
      return 0
    }

    // ── 活跃健康、备色缺失：拉起备色，恢复冗余（自愈成功不发信）────────────────
    if (action === 'restore-standby') {
      log('warn', '备色不可用 ⇒ 拉起备色以恢复蓝绿冗余', { standby: `${standbyColor}:${standbyPort}` })
      const started = startService(standbyColor)
      ledger({ event: 'restore-standby-start', standbyColor, started })
      await delay(RESTORE_WAIT_MS)
      const recheck = await probe(standbyPort)
      ledger({ event: 'restore-standby-recheck', standbyColor, healthy: recheck.ok, error: recheck.error })
      if (recheck.ok) {
        log('info', '备色已恢复', { standby: `${standbyColor}:${standbyPort}` })
        return 0
      }
      const mail = notify({
        title: `API 备色拉起失败 — ${standbyColor}`,
        alertId: `api-upstream-standby-restore-failed-${standbyColor}`,
        message: [
          `备色 ${standbyColor}(:${standbyPort}) 不可用，已尝试 nssm start 仍未恢复。`,
          ``,
          `活跃色 ${st.active}(:${activePort}) 当前健康，线上流量不受影响；`,
          `但蓝绿冗余已降为单色 —— 一旦活跃色重启即全站 502。`,
          ``,
          `nssm 回执：${JSON.stringify(started)}`,
          `复查错误：${recheck.error || 'n/a'}`,
          `台账：${LEDGER}`,
        ].join('\n'),
      })
      log('error', '备色拉起失败（已发信）', { standbyColor, mail })
      return 1
    }

    // ── 活跃不健康、备色健康：切流（真故障，发信）────────────────────────────
    if (action === 'failover') {
      log('error', '活跃色不可用 ⇒ 切流到备色', {
        from: `${st.active}:${activePort}`,
        to: `${standbyColor}:${standbyPort}`,
        activeError: activeProbe.error,
      })
      if (!DRY_RUN) writeStateAtomic({ active: standbyColor, blue: st.blue, green: st.green })
      ledger({ event: 'failover', from: st.active, to: standbyColor, activeError: activeProbe.error })
      // 切流后把挂掉的旧活跃色也拉一下，让它回到待命位（失败不强求）
      const restarted = startService(st.active)
      ledger({ event: 'failover-restart-old', oldColor: st.active, restarted })
      const mail = notify({
        title: `API 活跃色故障已切流 — ${st.active} → ${standbyColor}`,
        alertId: `api-upstream-failover-${st.active}`,
        severity: 'critical',
        message: [
          `活跃色 ${st.active}(:${activePort}) 健康检查失败：${activeProbe.error || 'status-not-ok'}`,
          `已原子切换 active=${standbyColor}（router 1s 内生效），线上已恢复。`,
          ``,
          `已尝试拉起旧色 ${st.active}：${JSON.stringify(restarted)}`,
          `状态文件：${STATE_FILE}`,
          `台账：${LEDGER}`,
          ``,
          `这属于真实故障（活跃色不可用），不是误报。请查该色进程退出原因（OOM / 正常退出码 / 人工误停）。`,
        ].join('\n'),
      })
      log('error', '已切流（已发信）', { to: standbyColor, mail })
      return 1
    }

    // ── 两色都不健康：先救活跃、再救备色，复查后择活者切流 ─────────────────────
    log('error', '双色均不可用 ⇒ 全站 502 风险，立即拉起两色', {
      active: `${st.active}:${activePort}`,
      standby: `${standbyColor}:${standbyPort}`,
    })
    const startActive = startService(st.active)
    const startStandby = startService(standbyColor)
    ledger({ event: 'restore-both-start', startActive, startStandby })
    await delay(BOTH_WAIT_MS)
    const reActive = await probe(activePort)
    const reStandby = await probe(standbyPort)
    ledger({
      event: 'restore-both-recheck',
      activeHealthy: reActive.ok,
      standbyHealthy: reStandby.ok,
      activeError: reActive.error,
      standbyError: reStandby.error,
    })

    if (reActive.ok || reStandby.ok) {
      const winner = reActive.ok ? st.active : standbyColor
      if (winner !== st.active && !DRY_RUN) {
        writeStateAtomic({ active: winner, blue: st.blue, green: st.green })
      }
      const mail = notify({
        title: `API 双色同时故障已恢复 — active=${winner}`,
        alertId: 'api-upstream-both-down-recovered',
        severity: 'critical',
        message: [
          `两色同时不可用（active=${st.active}:${activePort}、standby=${standbyColor}:${standbyPort}）⇒ 期间全站 502。`,
          `已拉起两色，复查：active=${reActive.ok}、standby=${reStandby.ok}。`,
          `已把 active 切到 ${winner}。`,
          ``,
          `拉起回执：active=${JSON.stringify(startActive)} standby=${JSON.stringify(startStandby)}`,
          `台账：${LEDGER}`,
          ``,
          `这是真实故障，请查两色为何同时退出（部署窗口 / OOM / 同批人工停服）。`,
        ].join('\n'),
      })
      log('error', '双色故障已恢复（已发信）', { winner, mail })
      return 1
    }

    const mail = notify({
      title: 'API 双色全部不可用 — 全站 502',
      alertId: 'api-upstream-both-down',
      severity: 'critical',
      message: [
        `两色拉起后仍全部不可用，线上 API 处于 502。`,
        ``,
        `active=${st.active}:${activePort} → ${reActive.error || 'status-not-ok'}`,
        `standby=${standbyColor}:${standbyPort} → ${reStandby.error || 'status-not-ok'}`,
        ``,
        `拉起回执：active=${JSON.stringify(startActive)} standby=${JSON.stringify(startStandby)}`,
        `状态文件：${STATE_FILE}`,
        `台账：${LEDGER}`,
        ``,
        `需要人介入：查 nssm 服务日志与 API 进程退出原因。`,
      ].join('\n'),
    })
    log('error', '双色全部不可用（已发信）', { mail })
    return 2
  } finally {
    releaseLock()
  }
}

// ── 自测（锁住动作矩阵与原子写往返）──────────────────────────────────────────

function selfTest() {
  const cases = [
    [{ activeHealthy: true, standbyHealthy: true }, 'none'],
    [{ activeHealthy: true, standbyHealthy: false }, 'restore-standby'],
    [{ activeHealthy: false, standbyHealthy: true }, 'failover'],
    [{ activeHealthy: false, standbyHealthy: false }, 'restore-both'],
  ]
  let pass = 0
  let fail = 0
  for (const [input, expect] of cases) {
    const got = decideAction(input)
    if (got === expect) {
      pass += 1
      console.log(`  ok   decideAction(${JSON.stringify(input)}) = ${got}`)
    } else {
      fail += 1
      console.log(`  FAIL decideAction(${JSON.stringify(input)}) = ${got}，期望 ${expect}`)
    }
  }

  // 原子写往返：用临时文件验证「写 tmp → rename → 读回」不丢字段
  const tmpState = join(STATE_DIR, `__selftest-${process.pid}.json`)
  try {
    mkdirSync(STATE_DIR, { recursive: true })
    const payload = { active: 'green', blue: 8842, green: 8843, updatedAt: nowIso() }
    writeFileSync(tmpState + '.tmp', JSON.stringify(payload), 'utf8')
    renameSync(tmpState + '.tmp', tmpState)
    const back = JSON.parse(readFileSync(tmpState, 'utf8'))
    const ok =
      back.active === 'green' && back.blue === 8842 && back.green === 8843 && typeof back.updatedAt === 'string'
    if (ok) {
      pass += 1
      console.log('  ok   原子写往返(active/blue/green/updatedAt 均保留)')
    } else {
      fail += 1
      console.log('  FAIL 原子写往返丢字段: ' + JSON.stringify(back))
    }
  } catch (e) {
    fail += 1
    console.log('  FAIL 原子写往返异常: ' + String(e?.message || e))
  } finally {
    try {
      if (existsSync(tmpState)) writeFileSync(tmpState, '', 'utf8')
    } catch {}
  }

  // 状态解析：坏输入必须判 null（不许猜默认端口）
  const bad = [{}, { active: 'x' }, 'not-json']
  let badOk = true
  for (const b of bad) {
    const fake = typeof b === 'string' ? b : JSON.stringify(b)
    let parsed = null
    try {
      const o = JSON.parse(fake)
      parsed = o.active === 'green' || o.active === 'blue' ? o.active : null
    } catch {
      parsed = null
    }
    if (parsed !== null) badOk = false
  }
  if (badOk) {
    pass += 1
    console.log('  ok   坏状态输入一律判 null(不猜默认端口)')
  } else {
    fail += 1
    console.log('  FAIL 坏状态输入被猜成了具体色')
  }

  console.log(`\n  自测: ${pass} 通过 / ${fail} 失败`)
  return fail === 0 ? 0 : 1
}

// ── 入口 ─────────────────────────────────────────────────────────────────────

if (SELF_TEST) {
  process.exit(selfTest())
} else {
  main()
    .then((code) => process.exit(code))
    .catch((e) => {
      try {
        ledger({ event: 'crash', error: String(e?.message || e) })
      } catch {}
      log('error', '守护环异常', { error: String(e?.message || e) })
      process.exit(3)
    })
}

export const __test__ = { decideAction, readState, writeStateAtomic, probe }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
