// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Qoder 客户端会话定期回灌(2026-10-28 立;2027-01-01 改为可选回灌源)。
 *
 * 链路:本机 Qoder 登录态(apps/api/scripts/qoder-capture.ps1 解密 auth.v1.dat)→
 * stdin JSON → apps/api/scripts/relay-qoder-session-sync.ts(tsx,判据 + 只写凭证列)。
 * 由 apps/api/src/workers/relay-account-pool-worker.ts 的 `qoder-session-sync` 定时任务
 * 每 10 分钟派发;也可人工跑:
 *
 *   node scripts/sync-qoder-client-session.mjs [--dry-run] [--json]
 *
 * 为什么需要它:Qoder 的 deviceToken/refresh 会轮换 refreshToken,池与客户端共用同一枚
 * rt —— 客户端轮换后池内旧票就永久失效(刷新失败 3 次即被摘除)。回灌把客户端新票
 * 同步进池,与 Trae 自 2026-10-24 起的形态一致。
 *
 * 2027-01-01 起续期权归号池刷新器(见 relay-account-pool-scheduler.ts 的 renewalPolicyOf
 * 注释):本机 Qoder 客户端**降级为可选回灌源** —— 客户端不在位(无数据目录/无登录态)时
 * 直接跳过并 exit 0,不再按「未判定」报错(那会让存活哨兵把「客户端不在」误报成故障)。
 * 客户端在时照旧回灌新票并写心跳。
 *
 * 判据(同票不写 / 池内更新不写 / 客户端更新才写)在 ts 脚本内,本文件只做提取与编排,
 * 不复制第二份规则(§0.6)。退出码:0 全部处理完(含跳过)/ 1 落库失败 / 2 未判定
 * (pwsh/tsx 缺失、捕获脚本异常等非「客户端不在位」的失败)。
 *
 * 安全:令牌只在两个进程的管道里流动,任何输出都不含凭据明文。
 */
import { parseSyncSessionArgs } from './lib/dash-args.mjs'
import { runSyncTs } from './lib/client-session-sync-runner.mjs'
import { resolveTsxCli } from './lib/tsx-cli.mjs'
import {
  CAPTURE_TIMEOUT_MS,
  DB_WRITE_TIMEOUT_MS,
  stageFailureText,
} from './lib/sync-stage-timeouts.mjs'
import { listProductPids } from './lib/trae-client-process.mjs'
import { __test__ as traeSyncTest } from './sync-trae-client-session.mjs'
import path from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { asStringTrimmed as str } from './lib/script-utils.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const API_DIR = path.join(ROOT, 'apps', 'api')
const SYNC_TS = path.join(API_DIR, 'scripts', 'relay-qoder-session-sync.ts')
const CAPTURE_PS1 = path.join(API_DIR, 'scripts', 'qoder-capture.ps1')

// 参数解析走 scripts/lib/dash-args.mjs(单一真相源,2026-12-15 三族 20 份副本收成一份)
const parseArgs = parseSyncSessionArgs

/**
 * 本机 Qoder 客户端进程镜像名(2026-11-05 现读 = `Qoder CN.exe` ⇒ 国内版;国际版按
 * `Qoder.exe` 一并探测,免得换版后心跳静默断供)。tasklist 解析判据单源 =
 * scripts/lib/trae-client-process.listProductPids,本层只给清单、不写第二份解析(§0.6)。
 */
const QODER_PRODUCTS = Object.freeze(['Qoder CN', 'Qoder'])

/**
 * 客户端此刻在不在跑 —— 三态绝不并桶(§0.3):true = 任一产品在跑;false = 都不在;
 * null = 探测失败(未知)。未知与 true 同向处理(照样写心跳):代价不对称 ——
 * 误判「没在跑」会让池把「客户端正在自己续期」读成「客户端已静默」,对登记了
 * 永久保活的号即接管续票,当场把机主正在用的 Qoder 顶下线,而这条号掉线后要手机
 * 验证码才能登回来(不可逆)。判据与 Trae 腿同一型(见 sync-trae-client-session.mjs)。
 */
function probeQoderClientActive(env = process.env) {
  let unknown = false
  for (const product of QODER_PRODUCTS) {
    const pids = listProductPids(product, env)
    if (pids === null) {
      unknown = true
      continue
    }
    if (pids.length > 0) return true
  }
  return unknown ? null : false
}

/** 捕获结果 → 同步脚本的 stdin 载荷(纯函数,测试锁形状;凭据与账号身份键只走管道面,不进输出)。 */
export function buildPayload(sessions, meta, heartbeatAt = null) {
  const accounts = (Array.isArray(sessions) ? sessions : [])
    .map((s) => {
      const uid = str(s?.uid)
      const token = str(s?.accessToken)
      if (!uid || !token) return null
      const refreshToken = str(s?.refreshToken)
      const expiresAt = str(s?.expiresAt)
      const refreshExpiresAt = str(s?.refreshTokenExpiresAt)
      const deviceId = str(s?.deviceId)
      const machineId = str(s?.machineId)
      const machineToken = str(s?.machineToken)
      const machineCode = str(s?.machineCode)
      const machineType = str(s?.machineType)
      const version = str(s?.version)
      // 身份键族:missing 自动入池时交 importAccounts 的统一名判据(O66 手机号优先);
      // 仅随 stdin 走内存管道,任何输出面不回显(2026-10-30)
      const phone = str(s?.phone)
      const nickname = str(s?.nickname)
      return {
        uid,
        token,
        ...(refreshToken ? { refreshToken } : {}),
        ...(expiresAt ? { expiresAt } : {}),
        ...(refreshExpiresAt ? { refreshTokenExpiresAt: refreshExpiresAt } : {}),
        ...(deviceId ? { deviceId } : {}),
        ...(machineId ? { machineId } : {}),
        // Cosy-* 设备头族:缺了 refresh 会被上游拒(2026-10-23 真机实证)
        ...(machineToken ? { machineToken } : {}),
        ...(machineCode ? { machineCode } : {}),
        ...(machineType ? { machineType } : {}),
        ...(version ? { version } : {}),
        ...(phone ? { phone } : {}),
        ...(nickname ? { nickname } : {}),
      }
    })
    .filter(Boolean)
  return {
    providerCode: 'qoder',
    accounts,
    meta: meta ?? {},
    // 客户端心跳时刻(三态折算单源 = Trae 腿 heartbeatOf);不写 = 让池侧心跳自然过期,
    // 由调度面按 TTL 判「客户端静默」⇒ 永久保活号才被池接管续期。
    ...(heartbeatAt ? { clientActiveAt: heartbeatAt } : {}),
  }
}

/**
 * 「本机 Qoder 客户端不在位」判据(纯函数,测试直接 import)。
 * 只认 qoder-capture.ps1 明确吐出的「没有客户端/没有可用登录态」三类文案;
 * 其它失败(pwsh 缺失、脚本语法/运行时错误、超时)仍走「未判定」,不拿这个兜底吞掉真故障。
 */
export function clientAbsentReasonOf(text) {
  const t = String(text ?? '')
  // PowerShell 的 $ErrorActionPreference='Stop' 会把 Write-Error 变成终止错误 ⇒ exit code 常是 1 而不是脚本里的 2
  if (/未找到 Qoder 数据目录/.test(t)) return '本机无 Qoder 客户端数据目录(未安装或未登录)'
  if (/未解出任何 Qoder 会话/.test(t)) return '本机 Qoder 无可回灌会话(登录态缺失或解密失败)'
  if (/APPDATA 未设置/.test(t)) return '当前会话缺少 APPDATA(非交互会话,读不到 Qoder 数据目录)'
  return null
}

/** 跑 qoder-capture.ps1(pwsh 7+),stdout 即 { sessions:[…] } */
function captureSessions() {
  const r = spawnSync(
    'pwsh',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', CAPTURE_PS1],
    {
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      // §12g:不吃 stdin ⇒ 首通道 ignore;要回读 JSON ⇒ stdout 管道
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      timeout: CAPTURE_TIMEOUT_MS,
    },
  )
  if (r.error || r.status !== 0) {
    // 「超时」必须是一等读数,不能靠信号反推:spawnSync 的 ETIMEDOUT / killed 就是本方窗口到点。
    // 原形态 `r.error.message` 只剩一句 `spawnSync pwsh ETIMEDOUT`,不带窗口值,读的人无法判断
    // 是该调窗口还是该修 pwsh 环境(两件事的修法完全不同)。
    const timedOut = r.error?.code === 'ETIMEDOUT' || r.error?.killed === true
    const rawStderr = String(r.stderr ?? '')
    const tail = rawStderr.trim().slice(0, 200)
    const why = timedOut
      ? stageFailureText({
          timedOut,
          signal: r.signal,
          code: r.status,
          stderr: tail,
          limitMs: CAPTURE_TIMEOUT_MS,
        })
      : `${r.error?.message ?? `exit ${r.status}`}${tail ? `: ${tail}` : ''}`
    // 2027-01-01:本机客户端只是可选回灌源 —— 「客户端不在位」是跳过,不是未判定。
    const absent = timedOut
      ? null
      : clientAbsentReasonOf(`${rawStderr}\n${String(r.stdout ?? '')}`)
    return { sessions: null, error: `本机捕获失败(未判定): ${why}`, absent }
  }
  try {
    const parsed = JSON.parse(String(r.stdout ?? '').trim())
    const sessions = parsed?.sessions
    if (!Array.isArray(sessions)) return { sessions: null, error: '捕获输出缺 sessions[]' }
    return { sessions, error: null }
  } catch (e) {
    return {
      sessions: null,
      error: `捕获输出不是合法 JSON: ${e instanceof Error ? e.message : String(e)}`,
    }
  }
}

async function main(argv) {
  const parsed = parseArgs(argv)
  if (parsed.error) {
    process.stderr.write(`❌ ${parsed.error}\n`)
    return 2
  }
  if (parsed.help) {
    process.stdout.write(
      '用法: node scripts/sync-qoder-client-session.mjs [--dry-run] [--json]\n' +
        '读取本机 Qoder 登录态并回灌号池(可选回灌源;本机无客户端时跳过 exit 0;判据在 apps/api/scripts/relay-qoder-session-sync.ts)。\n',
    )
    return 0
  }

  const captured = captureSessions()
  if (captured.error) {
    if (captured.absent) {
      // 2027-01-01:本机 Qoder 客户端降为可选回灌源 —— 不在位 = 跳过(exit 0),不是未判定;
      // qoder 号的续期已由号池刷新器自己承担,不缺这一路回灌。
      process.stderr.write(`⏭ 跳过回灌(可选回灌源不在位): ${captured.absent}\n`)
      if (parsed.json) {
        process.stdout.write(`${JSON.stringify({ ok: true, skipped: true, reason: captured.absent })}\n`)
      }
      return 0
    }
    process.stderr.write(`❌ 提取失败(未判定): ${captured.error}\n`)
    return 2
  }
  // 心跳在捕获之后、落库之前取:探测的是「本轮跑起来时客户端在不在」,与票是否变化无关
  const heartbeatAt = traeSyncTest.heartbeatOf(probeQoderClientActive(), new Date().toISOString())
  const payload = buildPayload(
    captured.sessions,
    {
      count: captured.sessions.length,
      editions: captured.sessions.map((s) => str(s?.edition)).filter(Boolean),
    },
    heartbeatAt,
  )
  process.stderr.write(
    `提取: ${payload.accounts.length} 条可用会话` +
      `(uid=${payload.accounts.map((a) => String(a.uid).slice(0, 8)).join(',') || '-'}) ` +
      `客户端心跳=${heartbeatAt ?? '未写(客户端未在跑)'}\n`,
  )
  if (payload.accounts.length === 0) {
    // 捕获到了会话对象但缺 uid/token ⇒ 没有可回灌的票,同属「可选源无可用会话」⇒ 跳过,不报未判定
    const reason = '本机 Qoder 会话缺 uid/token,无可回灌账号'
    process.stderr.write(`⏭ 跳过回灌(可选回灌源无可用会话): ${reason}\n`)
    if (parsed.json) {
      process.stdout.write(`${JSON.stringify({ ok: true, skipped: true, reason })}\n`)
    }
    return 0
  }

  const result = await runSyncTs(
      {
        root: ROOT,
        apiDir: API_DIR,
        syncTs: SYNC_TS,
        spawn,
        resolveTsxCli,
        timeoutMs: DB_WRITE_TIMEOUT_MS,
        failureText: stageFailureText,
      },
    JSON.stringify(payload),
    parsed.dryRun,
  )
  if (result.error) {
    process.stderr.write(`❌ 同步失败(未判定): ${result.error}\n`)
    return 2
  }
  if (parsed.json && result.json) {
    process.stdout.write(`${JSON.stringify(result.json)}\n`)
  } else if (result.json) {
    const s = result.json
    process.stderr.write(
      `回灌完成: applied=${s.applied} skipped=${s.skipped} missing=${s.missing} imported=${s.imported ?? 0} 心跳=${s.heartbeat ?? 0} failed=${s.failed}${s.dryRun ? '(dry-run 未写)' : ''}\n`,
    )
    for (const r of s.rows ?? []) {
      process.stderr.write(
        `  ${r.uid} ${r.decision}${r.applied ? ' ✓已写' : ''}${r.error ? ` (${r.error})` : ''}\n`,
      )
    }
  }
  return result.code
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((e) => {
      process.stderr.write(`❌ ${e instanceof Error ? e.message : String(e)}\n`)
      process.exit(2)
    })
}

export const __test__ = {
  parseArgs,
  buildPayload,
  probeQoderClientActive,
  clientAbsentReasonOf,
  QODER_PRODUCTS,
  // 心跳折算与 Trae 腿必须是**同一个函数引用**(§0.6):测试拿引用相等钉它,
  // 谁在这儿另写一份三态折算就会被判红
  heartbeatOf: traeSyncTest.heartbeatOf,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
