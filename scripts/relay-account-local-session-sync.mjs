#!/usr/bin/env node
/**
 * 本地登录用户态「客户端会话回灌」批处理入口(2026-12-28 立)。
 *
 * 立因:本地与生产 API 服务都以 SYSTEM / LocalSystem 运行,结构上读不到交互用户的
 * APPDATA / DPAPI 与客户端进程,7 条 session-sync 回灌腿在服务进程里每 10 分钟必然失败。
 * 本脚本由登录用户态自有守护进程 scripts/pool-local-agent.mjs 在进程内每 10 分钟调度,
 * 不再依赖 Windows 计划任务。它顺序调用 7 个既有的 sync-*-client-session.mjs(含豆包
 * 全 Profile,不重写任何提取/落库逻辑),把本机客户端最新凭据写回本地号池;随后自有
 * 守护进程每 2 分钟复用 relay-account-pool-sync.mjs 把变化收敛到生产库。
 *
 * 2026-12-30 恢复:WorkBuddy 经 client-first(本机客户端续期、池侧按 activeUid 只让当前登录号)
 * + 镜像 pull/push 双向收敛重新接回本腿;其余号仍由池侧正常续期。
 *
 * 退出码:0 全部成功或未判定(exit 2 是「本机没装/没登录该客户端」的常态) / 1 存在失败。
 *
 * 用法:
 *   node scripts/relay-account-local-session-sync.mjs [--log] [--json]
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { runProcess } from './relay-account-pool.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const LOG_FILE = path.join(ROOT, '.tmp', 'client-session-sync.log')

/**
 * 与用户态回灌批次同源(9 条;WorkBuddy 2026-12-30 恢复为 client-first 双向收敛,CodeArts 2026-12-31 接入,
 * 千问办公 2027-01-01 接入:本机客户端轮换 refreshToken 后回灌,池内更新时不覆盖)。
 *
 * MiniMax 已改由生产侧 `minimax_token_broker` 唯一续期(真实约 30 分钟有效寿命,提前 15 分钟换票)。
 * 本机 mcode auth.json 是旧会话槽位,expiresAtMs 是上游展示的 12 小时假寿命,mtime 更旧却会被
 * decideSync 判成 client-newer;2026-12-31 实测它每 10 分钟把旧票写回本地再经 pool-sync 覆盖生产,
 * 冲掉 broker 刚换出的新票。现从用户态回灌腿移除 MiniMax,不再参与轮换竞争。
 */
const LEGS = [
  { name: 'trae', script: 'sync-trae-client-session.mjs', args: [] },
  { name: 'qoder', script: 'sync-qoder-client-session.mjs', args: [] },
  { name: 'workbuddy', script: 'sync-workbuddy-client-session.mjs', args: [] },
  { name: 'loomy', script: 'sync-loomy-client-session.mjs', args: [] },
  { name: 'zcode', script: 'sync-zcode-client-session.mjs', args: [] },
  { name: 'raccoon', script: 'sync-raccoon-client-session.mjs', args: [] },
  // CodeArts 桌面端 state.vscdb → DPAPI/AES-GCM 解密,回灌 STS 票+refresh_token+DPoP/PKCE
  { name: 'codearts', script: 'sync-codearts-client-session.mjs', args: [] },
  // 豆包桌面按多 Profile 并存,Default 常为空壳;必须全 Profile 扫描才能取到活会话
  { name: 'doubao', script: 'sync-doubao-client-session.mjs', args: ['--all-profiles'] },
  // 千问办公:auth-v2.dat/auth.dat → DPAPI/AES-GCM 提取,池内票更新时不覆盖
  { name: 'qwenwork', script: 'sync-qwenwork-client-session.mjs', args: [] },
]

function parseArgs(argv) {
  const options = { log: false, json: false }
  for (const arg of argv) {
    if (arg === '--log') options.log = true
    else if (arg === '--json') options.json = true
    else if (arg === '--help' || arg === '-h') options.help = true
    else return { options: null, error: `未知参数: ${arg}` }
  }
  return { options, error: null }
}

function tailLine(text) {
  const lines = String(text ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((l) => !l.includes('ExperimentalWarning') && !l.includes('--trace-warnings'))
  return (lines[lines.length - 1] ?? '').slice(0, 240)
}

function appendLog(text) {
  try {
    fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true })
    const stamped = text
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => `[${new Date().toISOString()}] ${line}`)
      .join('\n')
    fs.appendFileSync(LOG_FILE, `${stamped}\n`, 'utf8')
  } catch {
    /* 日志写失败不影响主流程 */
  }
}

async function main(argv) {
  const parsed = parseArgs(argv)
  if (parsed.error) {
    process.stderr.write(`❌ ${parsed.error}\n`)
    return 2
  }
  const options = parsed.options
  if (options.help) {
    process.stdout.write(
      '用法: node scripts/relay-account-local-session-sync.mjs [--log] [--json]\n' +
        '  由自有守护进程 scripts/pool-local-agent.mjs 每 10 分钟调度,顺序回灌 9 条客户端会话腿(含 CodeArts、千问办公;MiniMax 由生产 broker 单写)。\n',
    )
    return 0
  }
  const results = []
  for (const leg of LEGS) {
    const scriptPath = path.join(ROOT, 'scripts', leg.script)
    if (!fs.existsSync(scriptPath)) {
      results.push({ leg: leg.name, code: 2, status: 'missing', detail: `脚本不存在: ${leg.script}` })
      continue
    }
    const r = await runProcess(process.execPath, [scriptPath, ...leg.args], {})
    const status = r.code === 0 ? 'ok' : r.code === 2 ? 'unjudged' : 'failed'
    results.push({
      leg: leg.name,
      code: r.code,
      status,
      detail: tailLine(r.stdout) || tailLine(r.error),
    })
  }
  const failed = results.filter((r) => r.status === 'failed').length
  const exitCode = failed > 0 ? 1 : 0
  const summary = { at: new Date().toISOString(), exitCode, results }
  if (options.json) process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`)
  else {
    for (const r of results) {
      process.stdout.write(`  [${r.status}] ${r.leg} 退出码=${r.code}${r.detail ? ` · ${r.detail}` : ''}\n`)
    }
  }
  if (options.log) {
    const lines = [
      `client-session-sync 轮次 legs=${results.length} 失败=${failed} 退出码=${exitCode}`,
      ...results.map((r) => `[${r.status}] ${r.leg} 退出码=${r.code}${r.detail ? ` · ${r.detail}` : ''}`),
    ]
    appendLog(lines.join('\n'))
  }
  return exitCode
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirectRun) {
  main(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((e) => {
      process.stderr.write(`❌ ${e instanceof Error ? e.message : String(e)}\n`)
      process.exit(2)
    })
}

export const __test__ = { parseArgs, LEGS }