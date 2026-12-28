// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 客户端会话回灌腿的存续哨兵(2026-10-31 立;2026-12-29 改读自有守护进程)。
 *
 * 判机器状态 ⇒ **刻意不进提交链**(§12e:提交者结构上满足不了,挂成提交门即恒红)。
 * 唯一调度器 = `scripts/git-guardian.mjs` 的 `auditQoderSessionSyncTask()` /
 * `auditWorkbuddySessionSyncTask()`。
 *
 * 2026-12-29 起本机不再依赖 Windows 计划任务:两条回灌腿统一由登录用户态自有守护
 * `scripts/pool-local-agent.mjs` 每 10 分钟调度(状态落 `.ihui-agent/state/pool-local-agent.json`)。
 * 本尺子改读该守护的锁/心跳/最近一轮 session-sync 明细,仍按三态 ok / breach / unjudged
 * 输出(应用未运行/无登录态属未判定,不冒红)。旧计划任务 XML 纯函数仅保留给历史镜像测试。
 *
 * 用法:`node scripts/check-qoder-session-sync-task.mjs [--json] [--task <legacy-name>]`
 * 退出码:0 ok / 1 breach / 2 unjudged。
 */
import { pathToFileURL } from 'node:url'
import { readLocalAgentSnapshot } from './pool-local-agent.mjs'

/** 旧任务名(仅用于从 --task 识别 qoder / workbuddy;不再查询 Windows 计划任务) */
const DEFAULT_TASK_NAME = 'IHUI-Qoder-Session-Sync'
/** 每轮写入的 ASCII 分隔标记(定位"最后一轮"区段;无时间成分,避免区域格式) */
const RUN_MARKER = '=== RUN ==='
/** 日志新鲜度容差:默认按 3 个周期;周期解析不到时用 30 分钟 */

/** 解析计划任务 XML(ASCII 标签,与编码无关;中文描述不参与判读)。 */
function parseTaskXml(xml) {
  const text = String(xml ?? '')
  const enabledRaw = /<Enabled>(true|false)<\/Enabled>/i.exec(text)?.[1]
  const intervalRaw = /<Interval>PT(\d+)M<\/Interval>/i.exec(text)?.[1]
  // 不能只吃字母:真实值是 InteractiveToken / S4U / ServiceAccount(S4U 含数字,
  // 只写 [A-Za-z]+ 会把 "S4U" 截成 "S" 再匹配失败 ⇒ 误判 unjudged 放过配置漂移)
  const logonType = /<LogonType>([^<]*)<\/LogonType>/i.exec(text)?.[1] ?? ''
  const argsRaw = /<Arguments>([^<]*)<\/Arguments>/i.exec(text)?.[1] ?? ''
  const wrapperPath = /([A-Za-z]:\\[^"<>]*?\.vbs)/i.exec(argsRaw.replace(/&quot;/g, '"'))?.[1] ?? ''
  const startBoundaryRaw = /<StartBoundary>([^<]*)<\/StartBoundary>/i.exec(text)?.[1] ?? ''
  const startBoundaryMs = startBoundaryRaw ? Date.parse(startBoundaryRaw) : NaN
  return {
    // 任务 XML 省略 <Enabled> 时 Windows 语义为"启用"(实测本机任务即无该字段,
    // 只有被禁用才会显式写 false)。缺失若判未判定,这把尺子会永久 unjudged。
    enabled: enabledRaw === undefined ? true : enabledRaw === 'true',
    enabledExplicit: enabledRaw !== undefined,
    intervalMinutes: intervalRaw === undefined ? null : Number(intervalRaw),
    logonType,
    wrapperPath,
    startBoundaryMs: Number.isFinite(startBoundaryMs) ? startBoundaryMs : null,
  }
}

/**
 * 取最后一轮的区段:优先按 RUN_MARKER 切;旧格式(无标记)退到最后 20 行。
 * `hasMarker=false` 时 verdict 只作参考(见 judgeDims 的 legacy 说明)。
 */
function splitLastRun(text) {
  const raw = String(text ?? '')
  const idx = raw.lastIndexOf(RUN_MARKER)
  if (idx >= 0) return { hasMarker: true, segment: raw.slice(idx + RUN_MARKER.length) }
  return { hasMarker: false, segment: raw.split(/\r?\n/).slice(-20).join('\n') }
}

/** 段内最后一个可解析的 JSON 汇总行(回灌脚本的 --json 产出)。 */
function parseLastJson(segment) {
  const lines = String(segment ?? '').split(/\r?\n/)
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const t = lines[i].trim()
    if (!t.startsWith('{')) continue
    try {
      return JSON.parse(t)
    } catch {
      /* 不是汇总行,继续往前找 */
    }
  }
  return null
}

/** 段内是否出现明确的失败标记(捕获失败/写库失败)。 */
function hasFailureMark(segment) {
  return /❌|"ok":false|"failed":[1-9]/.test(String(segment ?? ''))
}

/**
 * 判据主体(纯函数,镜像测试直接调)。入参全部由调用方现读,不做第二份取值。
 * @returns {Record<string,{verdict:'ok'|'breach'|'unjudged',reason?:string,reading?:string}>}
 */
function judgeDims({
  taskQuery,
  xml,
  wrapperExists,
  logStat,
  segment,
  hasMarker,
  now = Date.now(),
  /**
   * 倒数第二段(区分"单轮瞬时失败"与"连续失败")。
   * 不传(测试/无历史)⇒ 退化为旧行为:最后一轮报错即 breach(§报警前先自愈)。
   * 传了且上一段健康 ⇒ 单轮瞬时失败(机器饱和被 SIGTERM / 并发改文件短暂缺失,下一轮自愈重试即恢复)⇒ unjudged 不喊人;
   * 传了且上一段也失败 ⇒ 连续失败(真故障,qoder 号要掉)⇒ breach。
   */
  prevSegment = null,
}) {
  const dims = {}
  const task = parseTaskXml(xml)
  const intervalMinutes =
    Number.isFinite(task.intervalMinutes) && task.intervalMinutes > 0 ? task.intervalMinutes : 10
  const staleMs = Math.max(intervalMinutes * 3, 20) * 60 * 1000

  if (!taskQuery?.ok) {
    if (taskQuery?.error === 'not-found') {
      dims.task_registered = {
        verdict: 'breach',
        reason: '计划任务不存在',
        reading: `schtasks query rc!=0`,
      }
    } else {
      dims.task_registered = {
        verdict: 'unjudged',
        reason: `计划任务查询取不到输入:${String(taskQuery?.error ?? '未知')}`,
      }
    }
  } else if (task.enabled === false) {
    dims.task_registered = { verdict: 'breach', reason: '计划任务被禁用', reading: 'Enabled=false' }
  } else {
    dims.task_registered = {
      verdict: 'ok',
      reading: `interval=${intervalMinutes}m${task.enabledExplicit ? '' : ';enabled=default'}`,
    }
  }

  if (!task.wrapperPath) {
    dims.task_wrapper = { verdict: 'breach', reason: '任务 action 未指向隐藏包装脚本' }
  } else if (!wrapperExists) {
    dims.task_wrapper = {
      verdict: 'breach',
      reason: 'action 指向的 VBS 包装不存在(幽灵任务)',
      reading: task.wrapperPath,
    }
  } else {
    dims.task_wrapper = { verdict: 'ok', reading: task.wrapperPath }
  }

  if (!task.logonType) {
    dims.task_identity = { verdict: 'unjudged', reason: '任务 XML 未给出 LogonType' }
  } else if (task.logonType !== 'InteractiveToken') {
    dims.task_identity = {
      verdict: 'breach',
      reason: `LogonType=${task.logonType};DPAPI 只在交互登录会话可用,S4U/ServiceAccount 读不到 Qoder 凭据`,
    }
  } else {
    dims.task_identity = { verdict: 'ok', reading: task.logonType }
  }

  const ageMs = logStat?.exists ? now - logStat.mtimeMs : null
  const registeredForMs =
    task.startBoundaryMs === null ? null : now - task.startBoundaryMs
  if (ageMs === null) {
    // 任务注册已超过 3 个周期仍无日志 ⇒ 不是"刚装",是"从未跑成功";判红比永远 unjudged 有用。
    if (registeredForMs !== null && registeredForMs > staleMs) {
      dims.log_fresh = {
        verdict: 'breach',
        reason: '任务注册超过 3 个周期仍无日志(从未跑成功或日志路径漂移)',
        reading: `registered=${Math.round(registeredForMs / 60000)}m`,
      }
    } else {
      dims.log_fresh = {
        verdict: 'unjudged',
        reason: '日志文件不存在(刚注册尚未产出,未判定)',
      }
    }
  } else if (ageMs > staleMs) {
    dims.log_fresh = {
      verdict: 'breach',
      reason: '回灌任务停摆(日志超过 3 个周期未更新)',
      reading: `age=${Math.round(ageMs / 60000)}m > ${Math.round(staleMs / 60000)}m`,
    }
  } else {
    dims.log_fresh = { verdict: 'ok', reading: `age=${Math.round(ageMs / 60000)}m` }
  }

  const summary = parseLastJson(segment)
  if (hasFailureMark(segment)) {
    // §报警前先自愈:同步任务每几分钟自跑即重试。单轮瞬时失败(机器饱和被 SIGTERM /
    // 并发改文件短暂缺失)下一轮即恢复,不应占人通道;只有连续失败才是真故障(qoder 号要掉)。
    const hasPrev = Boolean(prevSegment) && prevSegment.trim().length > 0
    const prevFailed = hasPrev && hasFailureMark(prevSegment)
    if (prevFailed) {
      dims.log_verdict = {
        verdict: 'breach',
        reason: '连续两轮回灌报错(非瞬时,真故障)',
        reading: String(segment).trim().split(/\r?\n/).slice(-1)[0]?.slice(0, 200) ?? '',
      }
    } else if (hasPrev) {
      dims.log_verdict = {
        verdict: 'unjudged',
        reason:
          '最后一轮回灌报错,但上一轮成功 ⇒ 单轮瞬时失败,待下一轮确认(下一轮仍失败才视为真故障)',
        reading: String(segment).trim().split(/\r?\n/).slice(-1)[0]?.slice(0, 200) ?? '',
      }
    } else {
      dims.log_verdict = {
        verdict: 'breach',
        reason: '最后一轮回灌报错(无历史段可确认是否瞬时)',
        reading: String(segment).trim().split(/\r?\n/).slice(-1)[0]?.slice(0, 200) ?? '',
      }
    }
  } else if (!summary) {
    dims.log_verdict = {
      verdict: 'unjudged',
      reason: hasMarker ? '最后一轮尚未产出汇总行(可能正在运行)' : '旧格式日志无汇总行可判',
    }
  } else if (summary.ok === false || Number(summary.failed) > 0) {
    dims.log_verdict = {
      verdict: 'breach',
      reason: '最后一轮汇总判失败',
      reading: `ok=${summary.ok} failed=${summary.failed} imported=${summary.imported}`,
    }
  } else {
    dims.log_verdict = {
      verdict: 'ok',
      reading: `total=${summary.total} applied=${summary.applied} skipped=${summary.skipped} imported=${summary.imported ?? '-'}`,
    }
  }

  return dims
}

/** 总体三态:breach > unjudged > ok。 */
function judgeOverall(dims) {
  const values = Object.values(dims ?? {}).map((d) => d?.verdict)
  if (values.includes('breach')) return 'breach'
  if (values.includes('unjudged')) return 'unjudged'
  return 'ok'
}

/**
 * 自有守护进程口径(2026-12-29 起,替代 Windows 计划任务):
 * 检查本地 pool-local-agent 是否存活、心跳是否新鲜、最近一轮会话回灌是否跑过、
 * 以及 qoder / workbuddy 这条腿的最近结果。未判定(应用未运行/没有登录态)不冒红。
 */
function judgeDaemonDims({ snapshot, kind = 'qoder', now = Date.now() } = {}) {
  const dims = {}
  const hbAge = snapshot?.heartbeatAgeMs
  if (!snapshot?.alive) {
    dims.daemon_running = {
      verdict: 'breach',
      reason: '自有守护进程 pool-local-agent 未运行(登录自启应已拉起)',
    }
  } else if (!Number.isFinite(hbAge)) {
    dims.daemon_running = { verdict: 'unjudged', reason: '守护心跳时间不可解析' }
  } else if (hbAge > 3 * 60 * 1000) {
    dims.daemon_running = {
      verdict: 'breach',
      reason: '自有守护心跳超过 3 分钟未刷新',
      reading: `age=${Math.round(hbAge / 1000)}s`,
    }
  } else {
    dims.daemon_running = {
      verdict: 'ok',
      reading: `pid=${snapshot.pid};heartbeatAge=${Math.round(hbAge / 1000)}s`,
    }
  }

  const session = snapshot?.state?.legs?.['session-sync']
  if (!session?.at) {
    dims.session_fresh = { verdict: 'unjudged', reason: '尚未产出会话回灌记录' }
  } else {
    const age = now - Date.parse(session.at)
    if (!Number.isFinite(age)) {
      dims.session_fresh = { verdict: 'unjudged', reason: '会话回灌时间不可解析' }
    } else if (age > 30 * 60 * 1000) {
      dims.session_fresh = {
        verdict: 'breach',
        reason: '会话回灌超过 3 个周期(30 分钟)未运行',
        reading: `age=${Math.round(age / 60000)}m`,
      }
    } else if (session.status === 'failed' || session.status === 'timeout') {
      dims.session_fresh = {
        verdict: 'breach',
        reason: `最近一轮会话回灌 ${session.status}`,
        reading: `exit=${session.exitCode ?? '-'}`,
      }
    } else {
      dims.session_fresh = {
        verdict: 'ok',
        reading: `at=${session.at};status=${session.status}`,
      }
    }
  }

  const results = Array.isArray(session?.legs)
    ? session.legs
    : Array.isArray(session?.summary?.results)
      ? session.summary.results
      : []
  const item = results.find((r) => r?.leg === kind)
  if (!item) {
    dims.leg_state = { verdict: 'unjudged', reason: `最近一轮会话回灌没有 ${kind} 腿明细` }
  } else if (item.status === 'ok') {
    dims.leg_state = { verdict: 'ok', reading: String(item.detail ?? '').slice(0, 140) }
  } else if (item.status === 'unjudged') {
    dims.leg_state = {
      verdict: 'unjudged',
      reason: String(item.detail ?? '未判定').slice(0, 180),
    }
  } else {
    dims.leg_state = {
      verdict: 'breach',
      reason: `${kind} 会话回灌腿状态=${item.status}`,
      reading: String(item.detail ?? '').slice(0, 180),
    }
  }
  return dims
}

/** 取 `--flag value`(命令行优先;取不到返回 null,由上层回落到 env/默认)。 */
function argValue(argv, flag) {
  const i = argv.indexOf(flag)
  if (i < 0 || i + 1 >= argv.length) return null
  const v = String(argv[i + 1] ?? '').trim()
  return v && !v.startsWith('--') ? v : null
}

async function main(argv) {
  const json = argv.includes('--json')
  // 命令行 > env > 默认:同一把尺子被 qoder / workbuddy 两条腿共用,判据零分叉
  const taskName =
    argValue(argv, '--task') || process.env.IHUI_QODER_SYNC_TASK || DEFAULT_TASK_NAME
  const kind = /workbuddy/i.test(taskName) ? 'workbuddy' : 'qoder'
  const now = Date.now()
  const snapshot = readLocalAgentSnapshot({ nowMs: now })
  const dims = judgeDaemonDims({ snapshot, kind, now })
  const overall = judgeOverall(dims)
  const out = {
    ok: overall === 'ok',
    overall,
    task: {
      name: taskName,
      retired: true,
      scheduler: 'pool-local-agent',
      kind,
    },
    dims,
    checkedAt: new Date(now).toISOString(),
  }
  if (json) {
    process.stdout.write(`${JSON.stringify(out)}\n`)
  } else {
    process.stdout.write(`${kind} 会话回灌腿存续(自有守护):${overall}\n`)
    for (const [k, d] of Object.entries(dims)) {
      const extra = [d.reason, d.reading].filter(Boolean).join(' | ')
      process.stdout.write(`  ${k}: ${d.verdict}${extra ? ` (${extra})` : ''}\n`)
    }
  }
  return overall === 'ok' ? 0 : overall === 'breach' ? 1 : 2
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  main(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((e) => {
      process.stderr.write(`❌ ${e?.message ?? e}\n`)
      process.exit(2)
    })
}

export const __test__ = {
  parseTaskXml,
  splitLastRun,
  parseLastJson,
  hasFailureMark,
  judgeDims,
  judgeOverall,
  judgeDaemonDims,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
