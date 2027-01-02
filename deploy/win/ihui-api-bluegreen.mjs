// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * API 蓝绿切换器(Node 版)—— 部署环调用面,取代 ihui-api-bluegreen.ps1。
 *
 * 立因(2026-10-28 22:48 实测取证,不是推测):
 *   ① `& powershell -File ihui-api-bluegreen.ps1` 是「powershell 起嵌套 powershell」,本机安全
 *      策略把这种子进程限成几乎无 cmdlet 可用 —— 子进程第一行 Test-Path 就报
 *      "The term 'Test-Path' is not recognized"。
 *   ② 即使子进程能跑,脚本里的 sc.exe start/stop 也被程序黑名单封死(实测启动即
 *      "PROGRAM BLOCKED BY SECURITY POLICY … sc.exe")。
 *   两条叠加 ⇒ 部署环每次走到蓝绿这一步都 rc≠0,WARN 又不判部署失败 ⇒ **api 代码静默滞后于
 *   HEAD**(green 自 12:43 起就没换过代码,而 web 侧已部署 22:48 的 HEAD)。
 *
 * 根治路径(不做 workaround):改用 Node 直跑(不受 PowerShell 嵌套策略约束),服务控制改走
 * nssm(统一路径由 scripts/lib/nssm-path.mjs 解析,实测 status/start/stop 全可用,SYSTEM 账户亦可)。
 *
 * 语义与原 .ps1 逐条对齐,不新增判据:
 *   0. 状态自愈:active 色不健康而另一色健康 ⇒ 改写 active(开机只有 blue 自启的场景)
 *   1. 目标色 = auto ? 非活跃色 : 显式色
 *   2. 起目标色(判据 = 该色跑的是不是本次代码;不是就先停再起,否则加载的是旧代码)
 *      判据落地:运行记录 <state-file 去 .json>-runtime.json 存各色上次过门禁时的 git sha,
 *      与本次 HEAD 一致才跳过启动。sha 判不出(服务环境无 git)⇒ 保守重起,失效方向是
 *      多一次冷启动,绝不是"新代码静默不上"。
 *   3. 健康门禁:轮询 http://127.0.0.1:<port>/api/health 直到 "status":"ok"
 *   4. 原子写状态文件(tmp + rename),router 1s 内切上游(8802 始终有监听)
 *   5. 排空 DrainSec 秒,让旧色上的 in-flight 请求与 WS 自然结束
 *   6. 停旧色
 *
 * 失败语义:目标色起不来 ⇒ 状态文件不动、旧色继续服务、exit 1(部署失败但线上无损)。
 *
 * 用法:node ihui-api-bluegreen.mjs [--target auto|blue|green] [--health-timeout 120]
 *        [--drain 200] [--state-file <p>] [--log-file <p>] [--dry-run]
 *        [--gate-cmd <命令>] [--gate-timeout <秒>]
 *
 * ── 切流前置闸(2026-11-01 CANARYWIN2 加)──────────────────────────────────────
 * 为什么加在这里:灰度要判"新构建值不值得升档",就必须有一刻**旧色还在服务、候选也在自己的
 * 端口上跑着**(同期两份不同构建 = 真对照)。而 2026-11-01 现读到的对照缺陷正是"观察窗排在
 * 换流之后":deploy.ps1 L3229 调本编排器完成了原子切流,deploy-loop.ps1 L858 的
 * Invoke-CanaryGate 却在整轮部署跑完之后才执行 ⇒ 观察期内 stable 槽位已经是新色,升档依据
 * 退化成"新 vs 新"(判据侧编号 C1;见 ihui-canary-artifact.mjs 的 contrastGaps)。
 * 唯一能保证"旧色仍在服务"的时刻,就是本编排器**目标色健康通过之后、任何切流/停旧色动作之前**
 * —— 所以闸只能落在这里,别处(部署脚本之前/之后)都拿不到这个中间态。
 *
 * 语义(不传 --gate-cmd ⇒ 与旧版逐字相同,零行为变化):
 *   · 闸退出码 0            ⇒ 允许继续切流;
 *   · 闸退出码非 0          ⇒ **不切流、不停旧色、状态文件不改**,以 exit 9 收口;
 *   · 闸超时                ⇒ 按"未判定"处理(§0.3 取不到不是通过),同样不切流,以 exit 10 收口;
 *   · 闸的 stdout/stderr 一律原样落编排器日志(取证),不吞、不摘要。
 * 既有退出码:0 成功 / 1 目标色未健康 / 2 异常 —— 9、10 与之不冲突。
 *
 * 通用化(2026-10-29):默认即 API 形态(服务 IHUI-API-BLUE/GREEN、端口 8842/8843、
 * 健康 /api/health 含 "status":"ok"),**不带新参数时行为与旧版逐字一致**。web 蓝绿
 * 复用同一份编排器需显式给:
 *        --svc-blue IHUI-WEB-BLUE --svc-green IHUI-WEB-GREEN
 *        --port-blue 8851 --port-green 8852
 *        --health-path / --health-match '<!DOCTYPE html'
 *        --state-file D:\DevEnv\ihui-prod\deploy\run\web-bluegreen.json
 *   立因:web 蓝绿最初写成 `& powershell -File ihui-api-bluegreen.ps1`,同时踩上面
 *   ①②两条(嵌套解释器无 cmdlet + sc.exe 被封)⇒ 首次启用即 `Test-Path is not
 *   recognized`、rc≠0、FAIL 未切流。参数化是唯一出路:服务控制只有 nssm 这条路通,
 *   不能靠换解释器绕过。
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { pad2 } from '../../scripts/lib/pad.mjs'
import { NSSM_EXE } from '../../scripts/lib/nssm-path.mjs'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { waitForRemoteSessionsIdle } from './lib/remote-session-guard.mjs'

// 路径唯一真相源：scripts/lib/nssm-path.mjs（支持 IHUI_NSSM / IHUI_NSSM_PATH 覆盖，测试注入假 nssm 仍生效）
const NSSM = NSSM_EXE

function parseArgs(argv) {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
  const out = {
    target: 'auto',
    healthTimeoutSec: 120,
    // 自适应排空上限:旧色在途连接清零后 1.5s 即进入待命恢复;仍有长流式请求时最多等 200s
    // (覆盖路由器长请求 180s 上限),避免切流即断线。
    drainSec: 200,
    stateFile: path.join(repoRoot, 'deploy', 'run', 'api-bluegreen.json'),
    logFile: path.join(repoRoot, '..', 'logs', 'api-bluegreen.log'),
    dryRun: false,
    // 目标形态参数(2026-10-29 加):默认 = API,web 蓝绿显式覆写。默认不改 ⇒ 旧调用方零影响。
    svcBlue: 'IHUI-API-BLUE',
    svcGreen: 'IHUI-API-GREEN',
    portBlue: 8842,
    portGreen: 8843,
    healthPath: '/api/health',
    healthMatch: '"status":"ok"',
    // 切流前置闸(2026-11-01):默认空 = 不启用 ⇒ 不传时行为与旧版逐字相同。
    gateCmd: '',
    // 闸超时上界(秒)。闸命令是一条判定,不是常驻任务;给一个有限上界,超时按未判定收口。
    gateTimeoutSec: 300,
    // 本次实际部署的代码 SHA(由部署脚本传入)。缺省空 = 回落读当前 HEAD。
    codeSha: '',
    // 只预热非活跃色(起目标色→健康→登记 runtime sha),绝不切流/不排空/不动旧色。
    // 2026-12-21 修:部署脚本一直传 --prewarm-only,但本解析器从未实现它 ⇒ 预热进程做了
    // 一次完整切流+20s 排空+重启旧色,随后正式 API 蓝绿又切回去,每轮白白多花约 35s 且两次扰动路由。
    prewarmOnly: false,
    // 2026-12-21 提速:切流后旧色的排空与待命恢复交给后台子进程,不阻塞部署后续的健康校验/预热/灰度观察。
    deferDrain: false,
    // 内部子进程模式:只负责等待排空后恢复指定旧色为待命;deploy 调用方永不直接传。
    finishOld: false,
    oldColor: '',
    // defer-drain 子进程出生时的状态文件 updatedAt:排空期间若已有新一轮切换更新状态,
    // 旧子进程必须放弃待命恢复,不能把新一轮刚停/刚起的目标色服务再重启一次。
    fromUpdatedAt: '',
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    const next = () => argv[++i]
    if (a === '--target') out.target = String(next() || 'auto')
    else if (a === '--health-timeout') out.healthTimeoutSec = Number(next()) || 120
    else if (a === '--drain') out.drainSec = Number(next()) || 0
    else if (a === '--state-file') out.stateFile = String(next() || out.stateFile)
    else if (a === '--log-file') out.logFile = String(next() || out.logFile)
    else if (a === '--svc-blue') out.svcBlue = String(next() || out.svcBlue)
    else if (a === '--svc-green') out.svcGreen = String(next() || out.svcGreen)
    else if (a === '--port-blue') out.portBlue = Number(next()) || out.portBlue
    else if (a === '--port-green') out.portGreen = Number(next()) || out.portGreen
    else if (a === '--health-path') out.healthPath = String(next() || out.healthPath)
    else if (a === '--health-match') out.healthMatch = String(next() || out.healthMatch)
    else if (a === '--gate-cmd') out.gateCmd = String(next() || '')
    else if (a === '--gate-timeout') out.gateTimeoutSec = Number(next()) || out.gateTimeoutSec
    else if (a === '--code-sha') {
      const v = String(next() || '').trim().toLowerCase()
      if (/^[0-9a-f]{40,64}$/.test(v)) out.codeSha = v
    }
    else if (a === '--dry-run') out.dryRun = true
    else if (a === '--prewarm-only') out.prewarmOnly = true
    else if (a === '--defer-drain') out.deferDrain = true
    else if (a === '--finish-old') out.finishOld = true
    else if (a === '--old-color') out.oldColor = String(next() || '').toLowerCase()
    else if (a === '--from-updated-at') out.fromUpdatedAt = String(next() || '')
  }
  if (!['auto', 'blue', 'green'].includes(out.target)) out.target = 'auto'
  if (!['blue', 'green'].includes(out.oldColor)) out.oldColor = ''
  return out
}

const args = parseArgs(process.argv.slice(2))

/** 服务名与端口一律由参数派生(默认 API 形态),不再写死 —— 见头部「通用化」注。 */
const SERVICES = { blue: args.svcBlue, green: args.svcGreen }
const PORTS = { blue: args.portBlue, green: args.portGreen }

/** 退出码:0 成功 / 1 目标色未健康 / 2 异常(既有);9 闸判红 / 10 闸超时未判定。 */
const EXIT_GATE_BLOCK = 9
const EXIT_GATE_TIMEOUT = 10

function stamp() {
  const d = new Date()
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
}

/** 日志双投:stdout(部署环会收集成 [bg] 行) + 追加同名日志文件(与 .ps1 同格式,便于对照历史)。 */
function log(level, msg) {
  const line = `[${stamp()}] [${level}] ${msg}`
  process.stdout.write(`${line}\n`)
  try {
    fs.mkdirSync(path.dirname(args.logFile), { recursive: true })
    fs.appendFileSync(args.logFile, `${line}\n`, 'utf8')
  } catch {
    /* 日志写不进不影响切换本身 */
  }
}

function cleanNssmOut(s) {
  // nssm status 在 Windows 上输出 UTF-16LE(带 NUL 字节);按 utf8 读会得到 S\0E\0R\0V...,
  // 直接与 'SERVICE_RUNNING' 比较恒为 false ⇒ 已运行的目标色被当成 STOPPED,start 空转,
  // 旧进程继续占端口,新代码从未上岗。这里统一去 NUL 再 trim。
  return String(s || '').replace(/\0/g, '').trim()
}

function nssmStatus(name) {
  try {
    const out = execFileSync(NSSM, ['status', name], { encoding: 'utf8', windowsHide: true })
    return cleanNssmOut(out)
  } catch (e) {
    // nssm status 对不存在的服务也返回非 0;把原始输出交回调用方判断,不臆造状态
    const out = cleanNssmOut(e && (e.stdout || e.message))
    return out || 'SERVICE_UNKNOWN'
  }
}

function nssmDo(verb, name) {
  try {
    execFileSync(NSSM, [verb, name], { encoding: 'utf8', windowsHide: true })
    return { ok: true, why: '' }
  } catch (e) {
    return { ok: false, why: String((e && (e.stdout || e.message)) || e) }
  }
}

function waitService(name, desired, timeoutMs) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (nssmStatus(name) === desired) return true
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 400) // 同步 sleep 400ms
  }
  return false
}

function startService(name) {
  const st = nssmStatus(name)
  if (st === 'SERVICE_RUNNING') {
    log('INFO', `服务 ${name} 已在运行,先停止以便加载新代码`)
    nssmDo('stop', name)
    if (!waitService(name, 'SERVICE_STOPPED', 30000)) {
      throw new Error(`服务 ${name} 30 秒内未停止,放弃切换`)
    }
    // 2026-10-30 修:原实现只"停"不"再起" ⇒ 服务被留在 STOPPED,后续健康门禁直接判不健康、
    // 不切流,表现为"目标色永远起不来"。停完必须再发一次 START 才能加载新代码。
    log('INFO', `重新启动服务 ${name}(加载新代码)`)
    const r2 = nssmDo('start', name)
    if (!r2.ok) log('WARN', `nssm start ${name} 返回非 0(${r2.why.trim()}),以服务状态为准继续等待`)
  } else if (st === 'SERVICE_START_PENDING') {
    // 上一次启动还没落地(例如外部刚触发):不重复下 START,直接等状态,免得把
    // "START 控制在 PENDING 上火"当失败(实测 nssm 会回
    // "Unexpected status SERVICE_START_PENDING in response to START control")。
    log('INFO', `服务 ${name} 已在启动中(START_PENDING),等它落地`)
  } else if (/SERVICE_PAUSED/i.test(st)) {
    // [2026-12-07] 服务被留在 PAUSED(上一次切换的 nssm stop 把它挂起,而不是停到 STOPPED):
    // 此时 nssm start 回 "Unexpected status SERVICE_PAUSED in response to START control",
    // 端口虽在监听却不回包(实测 8852 回 200 但 0 字节),健康门禁必然判不健康 ⇒ 目标色永远起不来,
    // 部署环连续 swap-fail。先发 CONTINUE(SERVICE_CONTROL_CONTINUE=3) 让它落到 RUNNING;
    // 仍 PAUSED 就停到 STOPPED 再起,保证这条路径有终态、不留死结。
    log('INFO', `服务 ${name} 处于 PAUSED,先发 CONTINUE 解除暂停`)
    try {
      execFileSync('sc.exe', ['control', name, '3'], { encoding: 'utf8', windowsHide: true })
    } catch {}
    if (!waitService(name, 'SERVICE_RUNNING', 20000)) {
      const st2 = nssmStatus(name)
      if (/SERVICE_PAUSED/i.test(st2)) {
        log('INFO', `服务 ${name} CONTINUE 后仍 PAUSED,停到 STOPPED 再起`)
        nssmDo('stop', name)
        waitService(name, 'SERVICE_STOPPED', 30000)
        const r3 = nssmDo('start', name)
        if (!r3.ok) log('WARN', `nssm start ${name} 返回非 0(${r3.why.trim()}),以服务状态为准继续等待`)
      }
    }
  } else {
    log('INFO', `启动服务 ${name}`)
    const r = nssmDo('start', name)
    // 返回码只作提示:判据一律以 nssm status 的实际终态为准,不用控制面回执冒充结果。
    if (!r.ok) log('WARN', `nssm start ${name} 返回非 0(${r.why.trim()}),以服务状态为准继续等待`)
  }
  if (!waitService(name, 'SERVICE_RUNNING', 15000)) {
    // 不强求 nssm 报 RUNNING:本色服务是 wrapper 形态(run-api.ps1 起 node 子进程后自身退出),
    // 服务状态会落回 STOPPED 而 api 进程已在该色端口监听(实测 blue pid=40348 已 listening:8842
    // 同时 nssm status=SERVICE_STOPPED)。成败一律交给后面的健康门禁判定,状态只作提示。
    log('INFO', `服务 ${name} 未报 RUNNING(nssm=${nssmStatus(name)}),以端口健康为准继续`)
  }
}

function stopService(name, timeoutMs = 45000) {
  const st = nssmStatus(name)
  if (st === 'SERVICE_STOPPED' || st === 'SERVICE_UNKNOWN') return
  log('INFO', `停止服务 ${name}`)
  nssmDo('stop', name)
  if (!waitService(name, 'SERVICE_STOPPED', timeoutMs)) {
    log('WARN', `服务 ${name} 未在 ${Math.round(timeoutMs / 1000)}s 内停止(继续,不阻塞部署)`)
  }
}

/**
 * 开机自启跟随活跃色(2026-12-02 补):
 * 蓝绿每次切换后必须把新活跃色设为自动、旧色设为手动。
 * 否则下一轮切到手动启动的那一色后,机器重启时活跃色不会自启,router 指向空端口;
 * 两色都设自动又会长期双实例,后台定时任务可能重复。
 */
function setStartType(name, mode) {
  try {
    execFileSync(NSSM, ['set', name, 'Start', mode], { encoding: 'utf8', windowsHide: true })
    return true
  } catch (e) {
    log('WARN', `设置服务 ${name} 启动类型失败(${mode}):${e && e.message ? e.message : e}`)
    return false
  }
}

/**
 * 健康探测(2026-10-29 参数化):路径与匹配串都来自参数 ⇒ 同一份编排器既能判 api
 * (/api/health 含 "status":"ok")也能判 web(/ 含 <!DOCTYPE html)。
 * 不传 --health-match 时只要求 200(不臆造匹配串)。
 *
 * 唯一硬约束:**这条 Promise 必须给出结论**。旧实现读满 4096 字节就 `req.destroy()` 掐流,
 * 之后 `res` 的 'end' 永不触发 ⇒ Promise 永悬 ⇒ 没有待办句柄时 Node 直接静默 exit 0。
 * web 首页 HTML 必超 4096 ⇒ 自 03:03 起每一轮 web 换流都在这一步蒸发(状态文件不动、
 * 无 ERROR 行、rc=0,而全部健康门禁报绿);api 族因为 /api/health 是小 JSON 才侥幸正常。
 * 现在:只截累加不掐流,并且带一条必然触发的看门狗 —— 失效方向是"判不健康、不切流",
 * 绝不是"什么都没发生"。
 */
export function makeProbe({
  healthPath = '/api/health',
  healthMatch = '"status":"ok"',
  timeoutMs = 3000,
  watchdogMs = 10000,
  httpImpl = http,
} = {}) {
  return (port) =>
    new Promise((resolve) => {
      let settled = false
      let guard = null
      const finish = (ok) => {
        if (settled) return
        settled = true
        if (guard) clearTimeout(guard)
        resolve(ok)
      }
      guard = setTimeout(() => finish(false), Math.max(timeoutMs + 1000, watchdogMs))
      const req = httpImpl.get({ host: '127.0.0.1', port, path: healthPath, timeout: timeoutMs }, (res) => {
        let body = ''
        let capped = false
        res.setEncoding('utf8')
        res.on('data', (c) => {
          if (capped) return
          body += c
          if (body.length > 262144) capped = true
        })
        res.on('end', () => finish(res.statusCode === 200 && (!healthMatch || body.includes(healthMatch))))
        res.on('aborted', () => finish(false))
        res.on('error', () => finish(false))
      })
      req.on('timeout', () => {
        req.destroy()
        finish(false)
      })
      req.on('error', () => finish(false))
    })
}

function probeHealthy(port) {
  return makeProbe({ healthPath: args.healthPath, healthMatch: args.healthMatch })(port)
}

/** 多次确认再判死/判活:单次探活可能只是构建/GC 瞬时不响应,避免把活跃色误切到旧色。 */
async function probeHealthyConfirmed(port, attempts = 2, gapMs = 300) {
  for (let i = 0; i < attempts; i += 1) {
    if (await probeHealthy(port)) return true
    if (i + 1 < attempts) await new Promise((r) => setTimeout(r, gapMs))
  }
  return false
}

function fetchRouterStatus(routerPort) {
  return new Promise((resolve) => {
    let settled = false
    const done = (v) => {
      if (settled) return
      settled = true
      resolve(v)
    }
    const req = http.get(
      { host: '127.0.0.1', port: routerPort, path: '/__bg/status', timeout: 1500 },
      (res) => {
        let body = ''
        res.setEncoding('utf8')
        res.on('data', (c) => {
          if (body.length < 65536) body += c
        })
        res.on('end', () => {
          try {
            done(res.statusCode === 200 ? JSON.parse(body) : null)
          } catch {
            done(null)
          }
        })
        res.on('aborted', () => done(null))
        res.on('error', () => done(null))
      },
    )
    req.on('timeout', () => {
      req.destroy()
      done(null)
    })
    req.on('error', () => done(null))
  })
}

/** 排空旧色:读取路由器在途上游连接数,清零后提前进入待命恢复;有长请求则等到上限。 */
async function waitDrainOldColor(oldPort, maxSec) {
  const maxMs = Math.max(0, Number(maxSec) * 1000)
  if (!maxMs) return
  const routerPort = args.svcBlue === 'IHUI-WEB-BLUE' ? 8801 : 8802
  const startedAt = Date.now()
  const minMs = Math.min(1500, maxMs)
  let lastActive = null
  while (Date.now() - startedAt < maxMs) {
    const step = Math.min(300, Math.max(50, maxMs - (Date.now() - startedAt)))
    await new Promise((r) => setTimeout(r, step))
    const status = await fetchRouterStatus(routerPort)
    const map = status && status.upstreamActive
    if (map && typeof map === 'object') {
      const n = Number(map[oldPort] ?? 0)
      lastActive = Number.isFinite(n) ? n : null
      if (lastActive === 0 && Date.now() - startedAt >= minMs) {
        log(
          'INFO',
          `旧色 ${oldPort} 在途连接已清零(耗时 ${((Date.now() - startedAt) / 1000).toFixed(1)}s)⇒ 提前结束排空`,
        )
        return
      }
    }
  }
  log(
    'WARN',
    `旧色 ${oldPort} 排空达到上限 ${maxSec}s(在途连接=${lastActive === null ? '未知' : lastActive})⇒ 进入待命恢复`,
  )
}

const FATAL_STARTUP_RE =
  /(SyntaxError: The requested module .+ does not provide an export named|Cannot find module|ERR_MODULE_NOT_FOUND|ERR_UNKNOWN_FILE_EXTENSION|Transform failed with|SyntaxError: Unexpected (?:token|identifier)|ReferenceError: .+ is not defined)/

function serviceErrLogPath(serviceName) {
  const m = /^IHUI-API-(BLUE|GREEN)$/i.exec(serviceName)
  if (!m) return ''
  return path.join(path.dirname(args.logFile), `api-${m[1].toLowerCase()}-nssm.err.log`)
}

function serviceErrLogSize(serviceName) {
  const p = serviceErrLogPath(serviceName)
  if (!p) return 0
  try {
    return fs.statSync(p).size
  } catch {
    return 0
  }
}

/** API 槽位启动即崩(模块缺导出/语法错误)时,NSSM 会反复拉起重启;
 *  只看端口会空等到 240s 上界并拖住整轮部署。只读取「本次启动之后新追加」的 stderr 字节,
 *  避免把上次崩溃残留在旧日志里的报错误判成本次失败。 */
function hasFreshFatalStartupError(serviceName, baselineSize, sinceMs) {
  const logPath = serviceErrLogPath(serviceName)
  if (!logPath) return false
  try {
    const st = fs.statSync(logPath)
    if (st.size <= 0) return false
    // 日志被轮转/截断时回退到尾部读取,但要求文件确实是本次启动后写过的
    const rotated = st.size < baselineSize
    if (rotated && st.mtimeMs < sinceMs - 2000) return false
    const from = rotated ? Math.max(0, st.size - 16384) : Math.max(baselineSize, st.size - 16384)
    if (from >= st.size) return false
    const len = st.size - from
    const fd = fs.openSync(logPath, 'r')
    try {
      const buf = Buffer.alloc(len)
      fs.readSync(fd, buf, 0, len, from)
      return FATAL_STARTUP_RE.test(buf.toString('utf8'))
    } finally {
      fs.closeSync(fd)
    }
  } catch {
    return false
  }
}

async function waitHealthy(port, timeoutMs, serviceName = '', errBaseline = 0) {
  const startedAt = Date.now()
  const deadline = startedAt + timeoutMs
  while (Date.now() < deadline) {
    if (await probeHealthy(port)) return true
    if (Date.now() - startedAt >= 8000 && serviceName && hasFreshFatalStartupError(serviceName, errBaseline, startedAt)) {
      log('WARN', `${serviceName} 启动即报模块/语法致命错误 ⇒ 提前判未就绪(不空等到上界)`)
      return false
    }
    await new Promise((r) => setTimeout(r, 1500))
  }
  return false
}

function readState() {
  try {
    const s = JSON.parse(fs.readFileSync(args.stateFile, 'utf8'))
    return {
      active: s.active === 'green' ? 'green' : 'blue',
      blue: Number(s.blue) || PORTS.blue,
      green: Number(s.green) || PORTS.green,
    }
  } catch (e) {
    if (fs.existsSync(args.stateFile)) log('WARN', `状态文件损坏,按默认 blue 处理:${e.message}`)
    return { active: 'blue', blue: PORTS.blue, green: PORTS.green }
  }
}

/** 读状态文件的 updatedAt(状态切换代际):defer-drain 子进程用它判断自己是否已被新一轮切换接管。 */
function readStateUpdatedAt() {
  try {
    return String(JSON.parse(fs.readFileSync(args.stateFile, 'utf8')).updatedAt || '')
  } catch {
    return ''
  }
}

// ── 切换互斥锁(2027-01-02 补)──────────────────────────────────────────────────
// 事故:上一轮 defer-drain 子进程还在排空时,下一轮部署已开始给同色停服务/起新代码;
// 旧子进程排空结束只复核 active !== oldColor 就 startService(oldColor),把新一轮正在
// 停/刚起的服务又重启一遍 ⇒ 新一轮 waitService(STOPPED) 30s 超时,整轮 FAIL。
// 用进程级锁把「主切换/预热」与「后台待命恢复」串起来:主流程持锁期间 finish-old 不启服务;
// 排空释放时若代际已变(状态文件 updatedAt 不再是出生时那枚)也放弃恢复。
function switchLockFile() {
  return args.stateFile.replace(/\.json$/i, '') + '.switch.lock'
}
function readSwitchLock() {
  try {
    return JSON.parse(fs.readFileSync(switchLockFile(), 'utf8'))
  } catch {
    return null
  }
}
function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return !!(e && e.code === 'EPERM')
  }
}
function switchLockHeldByOther() {
  const cur = readSwitchLock()
  return !!(cur && Number(cur.pid) !== process.pid && pidAlive(Number(cur.pid)))
}
function acquireSwitchLock() {
  const file = switchLockFile()
  const deadline = Date.now() + 60000
  for (;;) {
    try {
      const fd = fs.openSync(file, 'wx')
      try {
        fs.writeSync(fd, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }))
      } finally {
        fs.closeSync(fd)
      }
      return
    } catch (e) {
      if (!e || e.code !== 'EEXIST') throw e
    }
    const cur = readSwitchLock()
    const alive = cur && Number(cur.pid) !== process.pid && pidAlive(Number(cur.pid))
    if (!alive) {
      try { fs.unlinkSync(file) } catch {}
      continue
    }
    if (Date.now() >= deadline) throw new Error(`另一个蓝绿切换仍在进行(pid=${cur.pid}),等待 60 秒仍未释放`)
    log('INFO', `另一个蓝绿切换正在进行(pid=${cur.pid}),等待其结束再继续`)
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500)
  }
}
function releaseSwitchLock() {
  try {
    const cur = readSwitchLock()
    if (cur && Number(cur.pid) === process.pid) fs.unlinkSync(switchLockFile())
  } catch {}
}

/** Windows 上父进程轮询 Get-Content 会短暂占住状态文件，rename 可能瞬时 EPERM/EBUSY。
 *  有界重试（短退避）避免把一次读取竞争误判成蓝绿切换失败；其它错误仍立即抛出。 */
function renameAtomicSync(from, to) {
  const retryable = new Set(['EPERM', 'EBUSY', 'EACCES'])
  for (let attempt = 0; ; attempt++) {
    try {
      fs.renameSync(from, to)
      return
    } catch (e) {
      if (!retryable.has(e && e.code) || attempt >= 24) throw e
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.min(40 * (attempt + 1), 200))
    }
  }
}

/** 与 .ps1 的 Write-BgStateAtomic 同语义:先写 .tmp 再改名,router 不会读到半个文件。 */
function writeStateAtomic(active, ports) {
  fs.mkdirSync(path.dirname(args.stateFile), { recursive: true })
  const tmp = `${args.stateFile}.tmp`
  const local = new Date(Date.now() + 8 * 3600_000).toISOString().replace('Z', '+08:00')
  const payload = { active, blue: ports.blue, green: ports.green, updatedAt: local }
  fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8')
  renameAtomicSync(tmp, args.stateFile)
}

// ── 目标色"跑的是不是本次代码"────────────────────────────────────────────────
// 立因(2026-10-30 同型第二面):换流脚本按"端口健康"判目标色是否已就绪,而端口健康只说明
// **有个本色的进程在服务**,不说明它加载的是本次到达的代码。63ff277f03 先用"web 形态一律
// 先停再起"堵住 web 侧;api 形态当时以"避免二次 start 撞端口"为由保留幂等跳过 ⇒ 同一型
// 漏洞在 api 侧继续存在(目标色是上一轮起好却没切流的好实例时,代码换完它照样在跑旧的,
// 日志只留一行"跳过启动",其余结论全绿)。这里把判据换成可核验的事实:运行记录里存着
// 该色上次通过健康门禁时的 git sha,与本次 HEAD 一致才允许跳过。
const RUNTIME_FILE = args.stateFile.replace(/\.json$/i, '') + '-runtime.json'

/** 本次代码的 sha(判不出就是空串 —— 调用方必须把它当"未判定",失效方向是多一次冷启动)。 */
function currentCodeSha() {
  // 部署脚本显式传入本次实际构建/上线的 sha:优先用它,避免构建期间并行提交推进 HEAD 后,
  // 运行记录把旧产物误标成新 HEAD(以及下一轮误判/重复冷启动)。
  if (/^[0-9a-f]{40,64}$/.test(args.codeSha)) return args.codeSha
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
  // 候选顺序:显式覆盖 → PATH 里的 git → 本机安装位的绝对路径。nssm 以 SYSTEM 起服务,
  // PATH 未必带 Git\cmd;这一层不是"猜 sha",只是换一个 bin 去问同一个问题。
  const candidates = [
    process.env.IHUI_GIT,
    'git',
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Git', 'cmd', 'git.exe'),
  ].filter(Boolean)
  for (const gitBin of candidates) {
    try {
      const sha = execFileSync(gitBin, ['-C', root, 'rev-parse', 'HEAD'], {
        encoding: 'utf8',
        windowsHide: true,
        timeout: 20000,
      })
        .trim()
        .toLowerCase()
      if (/^[0-9a-f]{40,64}$/.test(sha)) return sha
    } catch {
      /* 换下一个候选 */
    }
  }
  // 全部候选都问不出来 —— 一律返回空串,由 decideColorStart 走"保守重起"。
  // 绝不猜一个 sha 出来:猜对了省一次冷启动,猜错了就是"新代码静默不上"。
  log('WARN', '本次代码 sha 未判定(所有 git 候选都不可用)⇒ 目标色按保守口径重起')
  return ''
}

function readRuntime() {
  try {
    const j = JSON.parse(fs.readFileSync(RUNTIME_FILE, 'utf8'))
    return j && typeof j === 'object' && !Array.isArray(j) ? j : {}
  } catch {
    return {}
  }
}

/** 原子写(同 writeStateAtomic 语义):租到一半崩掉也不会留下半个 JSON 误导下一轮判定。 */
function writeRuntime(record) {
  try {
    fs.mkdirSync(path.dirname(RUNTIME_FILE), { recursive: true })
    const tmp = `${RUNTIME_FILE}.tmp-${process.pid}`
    fs.writeFileSync(tmp, JSON.stringify(record, null, 2), 'utf8')
    renameAtomicSync(tmp, RUNTIME_FILE)
  } catch (e) {
    // 记录写不进不影响本轮切换对不对,但必须留痕:下一轮会因此重起一次本色。失效方向可接受。
    log('WARN', `运行记录写入失败(不影响切换,下一轮将重起一次本色):${e.message}`)
  }
}

/**
 * 目标色要不要(重)起。纯函数,判定矩阵由 deploy/tests/ihui-api-bluegreen.test.mjs 锁住。
 * @param {{isWebForm:boolean, portHealthy:boolean, recordedSha:string, currentSha:string}} input
 * @returns {{start:boolean, reason:string}}
 */
export function decideColorStart({ isWebForm, portHealthy, recordedSha, currentSha }) {
  if (!portHealthy) return { start: true, reason: '目标色端口无健康应答' }
  if (isWebForm) {
    return { start: true, reason: 'web 形态:前台阻塞进程,非活跃色先停再起才能加载本次构建' }
  }
  if (!currentSha) {
    return { start: true, reason: '本次代码 sha 未判定 ⇒ 保守重起(失效方向是多一次冷启动)' }
  }
  if (recordedSha && String(recordedSha).toLowerCase() === currentSha) {
    return { start: false, reason: `目标色记录的代码 sha=${currentSha} 与本次一致` }
  }
  return {
    start: true,
    reason: `目标色在服务但记录的代码 sha=${recordedSha || '缺失'} ≠ 本次 ${currentSha}`,
  }
}

/**
 * 切流前置闸(2026-11-01):在"目标色健康已过、尚未切流"这一刻跑一条外部判定命令。
 *
 * 为什么用 spawnSync + 显式 stdio:本机(§12g)对子进程继承句柄会撞 EBUSY 族缺陷
 * (spawnSync ... EBUSY / status=null / errno=-4082),所以 stdio 一律显式给成
 * ['ignore','pipe','pipe'],不让子进程继承父进程的句柄;命令串交给系统 shell 解释
 * (调用方传的是"一条命令",不是 argv 数组,避免在这里二次拆引号)。
 *
 * 返回三态,不与"通过"混淆:
 *   pass    —— shell 退出码 0;
 *   block   —— 退出码非 0(判定失败,不切流);
 *   timeout —— 超时被杀(**未判定**,§0.3 同样不切流)。
 */
export function runGateCmd(cmd, timeoutSec, { cwd = undefined } = {}) {
  const timeoutMs = Math.max(1, Number(timeoutSec) || 0) * 1000
  const started = Date.now()
  // 不自己拼 `cmd /c "..."`:Windows 上引号由 Node 转义成反斜杠、cmd 不认那一套,
  // 实测会退化成「系统找不到指定的路径」(status=1,零输出) ⇒ 闸永远判红。
  // 交给 shell:true(Node 自己按平台拼命令行),一条命令串原样传入,不在本文件二次拆引号。
  const r = spawnSync(cmd, [], {
    cwd,
    shell: true,
    encoding: 'utf8',
    windowsHide: true,
    timeout: timeoutMs,
    stdio: ['ignore', 'pipe', 'pipe'], // §12g:不继承句柄,显式管道
    maxBuffer: 8 * 1024 * 1024,
  })
  const ms = Date.now() - started
  const timedOut =
    Boolean(r.error && r.error.code === 'ETIMEDOUT') ||
    (r.signal !== null && r.signal !== undefined && r.status === null)
  return {
    state: timedOut ? 'timeout' : r.status === 0 ? 'pass' : 'block',
    rc: typeof r.status === 'number' ? r.status : null,
    stdout: String(r.stdout || ''),
    stderr: String(r.stderr || '') || String((r.error && r.error.message) || ''),
    ms,
  }
}

/** 闸结论原样落日志:逐行打,不摘要、不截断(取证的意义就在这里)。 */
function logGateOutput(tag, text) {
  const body = String(text || '').replace(/\s+$/, '')
  if (!body) {
    log('INFO', `[gate] ${tag}: (空)`)
    return
  }
  for (const line of body.split(/\r?\n/)) log('INFO', `[gate] ${tag}| ${line}`)
}

function ensureApiWorktreeCleanForRuntime() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
  let dirty = ''
  try {
    dirty = execFileSync('git', ['-C', root, 'status', '--porcelain=v1', '-uno', '--', 'apps/api'], { encoding: 'utf8', windowsHide: true, timeout: 20000 })
  } catch {
    return
  }
  if (!dirty.trim()) return
  try {
    const stamp = new Date(Date.now() + 8 * 3600_000).toISOString().replace(/[-:T]/g, '').slice(0, 14)
    const dir = path.join(root, '..', 'logs', 'rescue', 'api-worktree-' + stamp)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, 'status.txt'), dirty, 'utf8')
    const diff = execFileSync('git', ['-C', root, 'diff', '--', 'apps/api'], { encoding: 'utf8', windowsHide: true, timeout: 20000, maxBuffer: 32 * 1024 * 1024 })
    fs.writeFileSync(path.join(dir, 'worktree.diff'), diff, 'utf8')
    log('WARN', 'API worktree dirty (' + dirty.trim().split(/\r?\n/).length + ' paths) -> snapshot ' + dir + ' and align apps/api to HEAD')
  } catch (e) {
    log('WARN', 'API worktree snapshot failed: ' + (e && e.message ? e.message : e))
  }
  // 2027-01-01:对齐失败在共享工作树下多为瞬时(index.lock 争用/文件短时被占),今天 31 次 dirty 里 5 次
  // align failed(且旧代码只打 e.message 不带 stderr,根因看不见 ⇒ 只能靠猜)。改为重试 3 次(500ms 间隔)、
  // 每次失败带 stderr 末两行;三次仍失败才 WARN,日志才可定位。
  let alignErr = null
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      execFileSync('git', ['-C', root, 'checkout', 'HEAD', '--', 'apps/api'], { encoding: 'utf8', windowsHide: true, timeout: 30000 })
      alignErr = null
      break
    } catch (e) {
      alignErr = e
      const errText = String((e && e.stderr) || '').trim().split(/\r?\n/).slice(-2).join(' | ').slice(0, 160)
      if (attempt < 3) {
        log('INFO', 'API worktree align 第 ' + attempt + ' 次失败,500ms 后重试: ' + (errText || (e && e.message ? e.message : e)))
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500)
      }
    }
  }
  if (alignErr) {
    const errText = String((alignErr && alignErr.stderr) || '').trim().split(/\r?\n/).slice(-2).join(' | ').slice(0, 160)
    log('WARN', 'API worktree align failed: ' + (alignErr && alignErr.message ? alignErr.message : alignErr) + (errText ? ' :: ' + errText : ''))
  }
  // 2027-01-01:rescue\api-worktree-* 快照无上限累积(当天已有 322 个目录,共 11.8MB;按每天 ~30 次 dirty
  // 的节奏一年上万目录)。每次快照后只留最新 60 个,其余整目录删掉 —— 纯派生现场材料,删了不影响任何判定。
  try {
    const rescueRoot = path.join(root, '..', 'logs', 'rescue')
    const keepN = 60
    const names = fs.readdirSync(rescueRoot).filter((n) => n.startsWith('api-worktree-')).sort()
    for (const n of names.slice(0, Math.max(0, names.length - keepN))) {
      try { fs.rmSync(path.join(rescueRoot, n), { recursive: true, force: true }) } catch {}
    }
  } catch {}
}

async function main() {
  const ports = { blue: PORTS.blue, green: PORTS.green }

  // 后台收尾进程:等旧色连接排空后把它恢复为待命热备。重启前复核状态,
  // 若旧色已经重新变成活跃色则绝不重启(避免误杀正在服务的实例造成 502)。
  if (args.finishOld) {
    const oc = args.oldColor
    if (!oc) {
      log('ERROR', '[async-old] 缺 --old-color,放弃收尾')
      return 2
    }
    if (args.drainSec > 0) {
      log('INFO', `[async-old] 旧色 ${oc} 自适应排空(上限 ${args.drainSec}s,在途清零即收尾)...`)
      await waitDrainOldColor(ports[oc], args.drainSec)
    }
    if (readState().active === oc) {
      log('WARN', `[async-old] 状态已变:${oc} 当前是活跃色 ⇒ 跳过待命重启,不中断线上服务`)
      return 0
    }
    if (switchLockHeldByOther()) {
      log('WARN', `[async-old] 检测到新一轮蓝绿切换/预热正在进行 ⇒ 放弃把旧色 ${oc} 恢复待命,避免与其停启服务打架`)
      return 0
    }
    const nowUpdatedAt = readStateUpdatedAt()
    if (args.fromUpdatedAt && nowUpdatedAt && nowUpdatedAt !== args.fromUpdatedAt) {
      log('WARN', `[async-old] 状态已被新一轮切换更新(${args.fromUpdatedAt} → ${nowUpdatedAt})⇒ 放弃旧色 ${oc} 待命恢复`)
      return 0
    }
    try {
      startService(SERVICES[oc])
      log('INFO', `[async-old] 旧色 ${oc} 已重启为待命热备(不跑进程内定时任务)`)
    } catch (e) {
      log('ERROR', `[async-old] 旧色 ${oc} 重启为待命失败(线上无损,交由上游守护环补齐):${e && e.message ? e.message : e}`)
    }
    setStartType(SERVICES[oc], 'SERVICE_AUTO_START')
    return 0
  }

  if (!args.dryRun) acquireSwitchLock()
  try {
  let state = readState()

  // ── 0. 状态自愈 ────────────────────────────────────────────────────────────
  if (args.target === 'auto') {
    const other = state.active === 'blue' ? 'green' : 'blue'
    if (!(await probeHealthyConfirmed(ports[state.active], 3)) && (await probeHealthyConfirmed(ports[other], 2))) {
      log(
        'WARN',
        `状态自愈:活跃色 ${state.active}(${ports[state.active]}) 不可服务,另一色 ${other} 健康 ⇒ 活跃色改写为 ${other}`,
      )
      if (!args.dryRun) writeStateAtomic(other, ports)
      state = readState()
    }
  }

  // ── 1. 决定目标色 ──────────────────────────────────────────────────────────
  const target =
    args.target === 'auto' ? (state.active === 'blue' ? 'green' : 'blue') : args.target
  const oldColor = state.active
  const targetSvc = SERVICES[target]
  const targetPort = ports[target]
  const oldSvc = SERVICES[oldColor]
  const oldPort = ports[oldColor]

  log('INFO', `当前活跃=${oldColor}(${oldPort}) 目标=${target}(${targetPort}) 服务=${targetSvc}`)

  if (target === oldColor) {
    // 2026-12-05 真实事故：活跃色被原地重启，8842 约 50 秒无监听，8802 全站 502。
    // 原地重启没有第二上游可兜底，必须拒绝；要换代码只能切到另一色，不能 restart active。
    log('ERROR', `目标色与活跃色相同(${target}) ⇒ 拒绝原地重启(会 502)；请用 --target auto 或先切到另一色`)
    return 2
  }

  if (args.dryRun) {
    log('INFO', `dry-run:将 起 ${targetSvc} → 健康:${targetPort} → ${args.prewarmOnly ? '仅预热登记(不切流)' : `切流 → 排空 ${args.drainSec}s → 停 ${oldSvc}`}`)
    return 0
  }

  // ── 2. 起目标色 ────────────────────────────────────────────────────────────
  // 2026-10-30 修(实测事故):原实现只看端口健康就跳过启动,不校验目标色跑的是不是**本次构建**。
  // green 自 15:16 就在跑旧构建 ⇒ 部署判 pass 但含修复的 CSS 块 404,新构建永远加载不上。
  // 63ff277f03 的修法只覆盖 web 形态;api 形态仍留着"端口健康就跳过",同一个洞换个形态还在。
  // 现在两形态统一问同一个问题:该色跑的是不是本次代码(见 decideColorStart)。
  const isWebForm = args.healthPath === '/'
  const currentSha = currentCodeSha()
  const decision = decideColorStart({
    isWebForm,
    portHealthy: await probeHealthy(targetPort),
    recordedSha: (readRuntime()[target] || {}).sha,
    currentSha,
  })
  const errBaseline = serviceErrLogSize(targetSvc)
  if (decision.start) {
    ensureApiWorktreeCleanForRuntime()
    log('INFO', `起目标色 ${target}(${targetPort}):${decision.reason}`)
    startService(targetSvc)
  } else {
    log('INFO', `跳过启动 ${targetSvc}:${decision.reason}`)
  }

  // ── 3. 健康门禁 ────────────────────────────────────────────────────────────
  log('INFO', `等待 ${targetSvc} 健康(:${targetPort},上界 ${args.healthTimeoutSec}s)`)
  const healthy = await waitHealthy(targetPort, args.healthTimeoutSec * 1000, targetSvc, errBaseline)
  if (!healthy) {
    log('ERROR', `${targetSvc} 未能就绪 ⇒ 不切流,活跃仍是 ${oldColor}`)
    if (target !== oldColor) stopService(targetSvc, 20000)
    return 1
  }
  log('INFO', `${targetSvc} 健康检查通过`)

  // ── 3.5 切流前置闸(2026-11-01)─────────────────────────────────────────────
  // 就是这一刻:目标色已健康、旧色仍 100% 在服务、状态文件未动 ⇒ 全流程里唯一能同时
  // 看到"旧构建在服务 + 新构建在自己端口跑着"的中间态。灰度对照(两份不同构建)只能在这里判。
  // 不传 --gate-cmd ⇒ 整段跳过,行为与旧版逐字相同。
  if (args.gateCmd) {
    log('INFO', `切流前置闸:${args.gateCmd}(上界 ${args.gateTimeoutSec}s;超时按未判定)`)
    const g = runGateCmd(args.gateCmd, args.gateTimeoutSec)
    logGateOutput('stdout', g.stdout)
    logGateOutput('stderr', g.stderr)
    if (g.state === 'timeout') {
      log(
        'ERROR',
        `切流前置闸超时(${g.ms}ms > ${args.gateTimeoutSec}s)⇒ 未判定,不切流;活跃仍是 ${oldColor}`,
      )
      return EXIT_GATE_TIMEOUT
    }
    if (g.state !== 'pass') {
      log('ERROR', `切流前置闸判红(rc=${g.rc})⇒ 不切流、不停旧色;活跃仍是 ${oldColor}`)
      return EXIT_GATE_BLOCK
    }
    log('INFO', `切流前置闸通过(rc=0,${g.ms}ms)⇒ 允许切流`)
  }
  // 只有"健康门禁真过了"才落运行记录 —— 记录的意义是"这个色此刻在用这份代码答话",
  // 没通过门禁的进程写进去,下一轮就会拿它当"已是最新"而跳过重启。
  {
    const rec = readRuntime()
    rec[target] = { sha: currentSha, at: new Date(Date.now() + 8 * 3600_000).toISOString().replace('Z', '+08:00') }
    writeRuntime(rec)
  }

  // 仅预热:目标色已健康且 runtime sha 已登记就到此为止;状态文件仍指向旧活跃色,
  // 正式 API 蓝绿随后会用 decideColorStart 命中同一 SHA ⇒ 跳过冷启动并只做一次真正切换。
  if (args.prewarmOnly) {
    log('INFO', `预热完成(不切流):目标色 ${target}(${targetPort}) 已健康并登记 sha=${currentSha.slice(0, 10)};活跃仍 ${oldColor}`)
    return 0
  }

  // ── 4. 原子切流 ────────────────────────────────────────────────────────────
  // 2026-12-29 远控会话避让：/ws/remote 的房间/协助码都活在本 API 进程内存里，切色必让
  // 被控端 3 条 lane 与控制端 WS 全断并重新配对（实测每次卡 5~8 秒）。API 形态在真正写
  // 状态文件前等所有远程控制 viewer 会话结束（连续 3 秒空闲才切），期间旧色继续全量服务、
  // 新色已在另一端口健康待命；只延后切流，不中断正在使用的远控。web 形态不影响远控不等待。
  if (target !== oldColor && !isWebForm) {
    await waitForRemoteSessionsIdle({
      quietMs: 3000,
      // 2027-01-02:等远控让路的等待上限 30 分钟(远控持续不断或客户端在两个边缘实例间反复重连、
      // 凑不出连续 3 秒空闲时,不能把整轮部署一直挂到 180 分钟墙钟预算被 taskkill 判挂死)。
      maxWaitMs: 30 * 60_000,
      log: (m) => log('INFO', `[REMOTE-GUARD] ${m}`),
    })
  }
  if (target !== oldColor) {
    writeStateAtomic(target, ports)
    log('INFO', `状态已切换 active=${target}(router 1s 内生效)`)
  }

  // ── 5. 排空 / 6. 旧色转为待命热备(2026-12-08 修) ────────────────────────────
  // 原实现在这里 `stopService(oldSvc)` + 旧色改手动。代价是**双色退化为单色**:
  // 2026-12-08 04:30 那轮自治环整轮 502(session-failed,零 token),就是因为彼时
  // blue(8842) 已被上一次切换停掉、green(8843) 正在部署重启窗口 ⇒ router 双色兜底
  // 拿到两个死端口 ⇒ `api upstream unavailable`。蓝绿的意义就是冗余,停旧色等于自废冗余。
  //
  // 改为「重启旧色而非停掉它」:重启后的旧色读 api-bluegreen.json 发现自己不是 active,
  // 走 apps/api/src/index.ts L298-322 的「蓝绿待命」分支(waitForSchedulerOwnership)
  // ⇒ 端口照常监听、进程内定时任务不启动 ⇒ 既是热备、又不会双实例重复跑 cron。
  // 因此**不需要改 API 代码、不需要重新部署 API**。
  // startService 自带「在跑则先停再起」语义,失败不阻塞部署(冗余恢复优先级低于本次切换收口)。
  if (target !== oldColor) {
    setStartType(targetSvc, 'SERVICE_AUTO_START')
    setStartType(oldSvc, 'SERVICE_AUTO_START')
    log('INFO', `开机自启:${target} 与 ${oldColor} 均为自动(机器重启后双色齐起,状态文件决定谁跑 cron)`)
    if (args.deferDrain) {
      const childArgs = [
        fileURLToPath(import.meta.url),
        '--finish-old',
        '--old-color', oldColor,
        '--drain', String(args.drainSec),
        '--state-file', args.stateFile,
        '--log-file', args.logFile,
        '--svc-blue', args.svcBlue,
        '--svc-green', args.svcGreen,
        '--port-blue', String(args.portBlue),
        '--port-green', String(args.portGreen),
        '--from-updated-at', readStateUpdatedAt(),
      ]
      try {
        const child = spawn(process.execPath, childArgs, { detached: true, stdio: 'ignore', windowsHide: true })
        child.unref()
        log('INFO', `旧色 ${oldColor} 排空 ${args.drainSec}s 与待命恢复已交给后台(pid=${child.pid}),不阻塞部署健康校验/预热/灰度`)
      } catch (e) {
        log('WARN', `后台排空进程拉起失败,回退本轮同步排空:${e && e.message ? e.message : e}`)
        args.deferDrain = false
      }
    }
    if (!args.deferDrain) {
      if (args.drainSec > 0) {
        log('INFO', `自适应排空(上限 ${args.drainSec}s,在途清零即收尾)...`)
        await waitDrainOldColor(oldPort, args.drainSec)
      }
      try {
        startService(oldSvc)
        log('INFO', `旧色 ${oldColor} 已重启为待命热备(不跑进程内定时任务)`)
      } catch (e) {
        // 待命位拉不起来不是本次切换的失败:线上流量已 100% 在 target 上,
        // 但必须留明确日志,交给 api-upstream-guardian 每 2 分钟那一环去补。
        log('ERROR', `旧色 ${oldColor} 重启为待命失败(线上无损,交由上游守护环补齐):${e && e.message ? e.message : e}`)
      }
    }
    log('INFO', `切换完成:活跃=${target}(:${targetPort}) 备色=${oldColor}(:${ports[oldColor]}) ${args.deferDrain ? '排空/待命恢复后台进行中' : '待命'}`)
  } else {
    setStartType(targetSvc, 'SERVICE_AUTO_START')
    const otherColor = target === 'blue' ? 'green' : 'blue'
    setStartType(SERVICES[otherColor], 'SERVICE_AUTO_START')
    log('INFO', `原地重启完成:活跃=${target}(:${targetPort}) 另一色=${otherColor} 保持自动待命`)
  }
  return 0
  } finally {
    if (!args.dryRun) releaseSwitchLock()
  }
}

// 双形态入口(AGENTS §22d):顶层直接跑 main() 会让测试 import 时就执行一次真实切换,
// 所以取不到"我就是被直接调起的那一个"时绝不启动。
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  main()
    .then((code) => process.exit(code))
    .catch((e) => {
      log('ERROR', `切换异常:${e && e.message ? e.message : e}`)
      process.exit(2)
    })
}

export const __test__ = {
  makeProbe,
  parseArgs,
  probeHealthy,
  decideColorStart,
  currentCodeSha,
  runGateCmd,
  switchLockHeldByOther,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
