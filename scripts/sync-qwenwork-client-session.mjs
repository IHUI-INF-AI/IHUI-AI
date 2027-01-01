// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 千问办公(QwenWork CN)本机会话定期回灌(2027-01-01 加固)。
 *
 * 链路:本机千问办公登录态(单一提取器 scripts/lib/qwenwork-auth-extract.mjs →
 * apps/api/scripts/qwenwork-capture.ps1 解 auth-v2.dat/auth.dat)→ stdin JSON →
 * apps/api/scripts/relay-qwenwork-session-sync.ts(tsx,判据复用 decideSync,只写凭证列)。
 * 由登录用户态守护 scripts/pool-local-agent.mjs 每 10 分钟经
 * scripts/relay-account-local-session-sync.mjs 统一调度;也可人工跑:
 *
 *   node scripts/sync-qwenwork-client-session.mjs [--dry-run] [--json]
 *
 * 为什么需要它:千问办公 deviceToken/refresh 共用同一枚轮换 refreshToken,池登记为
 * client-first(票未过期不抢刷)。本机客户端先续期并轮换后,若没有这条回灌腿,池里旧票
 * 就永久失效;此脚本把客户端最新票写回池(池内票更新时不覆盖),保证本机打开客户端
 * 也不会把池票顶废,自动签到续期链路不断。
 *
 * 退出码:0 全部处理完(含 skip/missing)/ 1 落库失败 / 2 未判定(本机没装/未登录/
 * 解密失败/tsx 缺失)。任何输出面都不含凭据明文。
 */
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { parseSyncSessionArgs } from './lib/dash-args.mjs'
import { runSyncTs } from './lib/client-session-sync-runner.mjs'
import { resolveTsxCli } from './lib/tsx-cli.mjs'
import { DB_WRITE_TIMEOUT_MS, stageFailureText } from './lib/sync-stage-timeouts.mjs'
import { extractQwenworkAccounts } from './lib/qwenwork-auth-extract.mjs'
import { asStringTrimmed as str } from './lib/script-utils.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const API_DIR = path.join(ROOT, 'apps', 'api')
const SYNC_TS = path.join(API_DIR, 'scripts', 'relay-qwenwork-session-sync.ts')

/** 捕获结果 → 同步 stdin 载荷(纯函数;只走内存管道,任何输出不回显凭据)。 */
export function buildPayload(extracted) {
  const accounts = (Array.isArray(extracted?.accounts) ? extracted.accounts : [])
    .map((s) => {
      const uid = str(s?.uid)
      const token = str(s?.token)
      if (!uid || !token) return null
      const refreshToken = str(s?.refreshToken)
      const expiresAt = str(s?.expiresAt)
      const refreshTokenExpiresAt = str(s?.refreshTokenExpiresAt)
      return {
        uid,
        token,
        ...(refreshToken ? { refreshToken } : {}),
        ...(expiresAt ? { expiresAt } : {}),
        ...(refreshTokenExpiresAt ? { refreshTokenExpiresAt } : {}),
      }
    })
    .filter(Boolean)
  return {
    providerCode: 'qwenwork',
    accounts,
    meta: extracted?.meta ?? {},
  }
}

async function main(argv) {
  const parsed = parseSyncSessionArgs(argv)
  if (parsed.error) {
    process.stderr.write(`❌ ${parsed.error}\n`)
    return 2
  }
  if (parsed.help) {
    process.stdout.write(
      '用法: node scripts/sync-qwenwork-client-session.mjs [--dry-run] [--json]\n' +
        '读取本机千问办公登录态并回灌号池(客户端为主策略;判据在 apps/api/scripts/relay-qwenwork-session-sync.ts)。\n',
    )
    return 0
  }

  let extracted
  try {
    extracted = await extractQwenworkAccounts()
  } catch (e) {
    process.stderr.write(`❌ 提取失败(未判定): ${e?.message ?? String(e)}\n`)
    return 2
  }
  const payload = buildPayload(extracted)
  process.stderr.write(
    `提取: ${payload.accounts.length} 条可用会话` +
      `(uid=${payload.accounts.map((a) => String(a.uid).slice(0, 8)).join(',') || '-'})` +
      ` 到期=${extracted?.meta?.sessions?.map((s) => s.expiresAt).join(',') || '-'}\n`,
  )
  if (payload.accounts.length === 0) {
    process.stderr.write('❌ 没有可回灌的会话(缺 uid/token)⇒ 未判定\n')
    return 2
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
      `回灌完成: applied=${s.applied} skipped=${s.skipped} missing=${s.missing} failed=${s.failed}${s.dryRun ? '(dry-run 未写)' : ''}\n`,
    )
    for (const r of s.rows ?? []) {
      process.stderr.write(
        `  ${r.uid} ${r.decision}${r.applied ? ' ✓已写' : ''}${r.error ? ` (${r.error})` : ''}\n`,
      )
    }
  }
  return result.code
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

export const __test__ = { buildPayload }
