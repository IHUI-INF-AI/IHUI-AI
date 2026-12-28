// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 税局会话“永久保活”耐久契约（2026-12-18 立，2026-12-18 加固）。
 *
 * 钉死服务端保活不能只靠 API 进程内的一次定时器：
 *   1. API 调度每 1 分钟扫描，并按 next_probe_at 做跨进程原子抢占，蓝绿/独立进程不会重复打税局；
 *   2. 正常续期强制 3~5 分钟内由税局真实确认一次，失效先复验再判定，异常 1 分钟重试；
 *   3. 独立常驻 worker 每 30 秒扫描并写心跳文件，启动器看门狗在进程退出/卡死时自动重拉；
 *   4. 独立 worker 由单独 Windows 服务托管，API 发布、重启或崩溃期间仍持续续期。
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(__dirname, '../../../../..')
const read = (rel: string) => readFileSync(resolve(ROOT, rel), 'utf8')

describe('税局会话永久保活耐久契约', () => {
  it('保活调度每 1 分钟扫描，并对到期行做跨进程原子抢占', () => {
    const job = read('apps/api/src/jobs/tax-session-keepalive.ts')
    expect(job).toContain("cron.schedule('* * * * *'")
    expect(job).toContain('async function claimDueTaxSession')
    expect(job).toContain('lte(taxSessionVault.nextProbeAt, now)')
    expect(job).toContain('.returning({ accountKey: taxSessionVault.accountKey })')
    expect(job).toContain('if (!(await claimDueTaxSession(row.accountKey))) continue')
    expect(job).toContain('pullStuckScheduleNow')
    expect(job).toContain('MAX_PLAN_LOOKAHEAD_MS')
    expect(job).toContain('gt(taxSessionVault.nextProbeAt')
    expect(job).toContain('await pullStuckScheduleNow(now)')
    const worker = read('apps/api/src/workers/tax-session-keepalive-worker.ts')
    expect(worker).toContain('ssoReason: lastSsoReason')
  })

  it('正常续期间隔强制 3~5 分钟，失效先复验再降频，突发异常 1 分钟重试', () => {
    const vault = read('apps/api/src/services/tax-session-vault.ts')
    expect(vault).toContain('Math.max(3, Math.min(5, configuredInterval || 5))')
    expect(vault).toContain('second.reason !== \'session_invalid\'')
    expect(vault).toContain('return result.ok ? okIntervalMinutes')
    expect(vault).toContain("result.state === 'reauth_required'")
    expect(vault).toContain('? 2 : 1')
    expect(vault).not.toContain('? 60 : 1')
    expect(vault).toContain('recoverEtaxSessionViaSso')
    expect(vault).toContain('hasTpassSsoToken(finalCreds ?? creds)')
    expect(vault).toContain('probeTpassSso(finalCreds ?? creds)')
    expect(vault).toContain('mergedSso.changed')
    expect(vault).toContain('host: TAX_TPASS_HOST')
    expect(vault).toContain('cookieValueFingerprint')
    expect(vault).toContain('finalCreds = { ...finalCreds, savedAt: now.toISOString() }')
  })

  it('存在独立常驻保活进程与带看门狗的独立服务启动器', () => {
    const worker = read('apps/api/src/workers/tax-session-keepalive-worker.ts')
    expect(worker).toContain("import 'dotenv/config'")
    expect(worker).toContain('runTaxSessionKeepaliveOnce')
    expect(worker).toContain('closeDbPools')
    expect(worker).toContain("process.on('SIGTERM'")
    expect(worker).toContain("process.on('SIGINT'")
    expect(worker).toContain('const DEFAULT_INTERVAL_MS = 30_000')
    expect(worker).toContain('function writeHeartbeat()')
    expect(worker).toContain('void tick()')
    expect(worker).toContain('TAX_KEEPALIVE_BACKUP_FILE')
    expect(worker).toContain('async function runOfflineFallback')
    expect(worker).toContain('probeTaxCredentials')
    expect(worker).toContain('syncTaxSessionBackupToDb')
    expect(worker).toContain('refreshBackupFromDb')
    expect(worker).toContain('maybeProbeSso')
    expect(worker).toContain('probeTpassSso')
    expect(worker).toContain('const SSO_PROBE_MIN_INTERVAL_MS = 3 * 60_000')
    expect(worker).toContain('号池落后于本地加密备份')
    expect(worker).toContain('listTaxSessionCredentials')
    expect(worker).toContain('readAllAccountBackups')
    expect(worker).toContain('writeAccountBackup')
    expect(worker).toContain('refreshAllAccountBackupsFromDb')
    expect(worker).toContain('pendingDbSyncs')
    expect(worker).toContain('tax-session-keepalive.accounts')
    const vault = read('apps/api/src/services/tax-session-vault.ts')
    expect(vault).toContain('export async function probeTaxCredentials')
    expect(vault).toContain('export async function syncTaxSessionBackupToDb')
    expect(vault).toContain('recoverEtaxSessionViaSso')
    const recovery = read('apps/api/src/services/tax-session-recovery.ts')
    expect(recovery).toContain('recoverEtaxSessionViaSso')
    expect(recovery).toContain('probeTpassSso')
    expect(recovery).toContain('ETAX_OAUTH_CALLBACK')
    expect(recovery).toContain('ETAX_OAUTH_CLIENT_MHZX')
    expect(recovery).toContain('preferredOAuthClients')
    expect(recovery).toContain('mhzx/api/mh/tpass/code')
    expect(recovery).toContain('completeCallbackViaDesktopWebView')
    expect(recovery).toContain('统一认证跳转未回到电子税务局')
    expect(recovery).toContain('completeViaDesktopBrowser')
    const launcher = read('deploy/scripts/prod-bundle/svc/run-tax-keepalive.ps1')
    expect(launcher).toContain('src/workers/tax-session-keepalive-worker.ts')
    expect(launcher).toContain('node_modules\\tsx\\dist\\loader.mjs')
    expect(launcher).toContain('TAX_KEEPALIVE_HEARTBEAT_FILE')
    expect(launcher).toContain('tax-session-keepalive.heartbeat.json')
    expect(launcher).toContain('TAX_KEEPALIVE_BACKUP_FILE')
    expect(launcher).toContain('tax-session-keepalive.session.enc')
    expect(launcher).toContain('$heartbeatStaleSeconds = 180')
    expect(launcher).toContain('$WorkerProcess.Kill($true)')
  })

  it('普通发布只按需重启独立保活服务，不因 web/业务发布打断会话续期', () => {
    const deploy = read('deploy/win/ihui-deploy.ps1')
    expect(deploy).toContain('TaxSessionKeepalive')
    expect(deploy).toContain('$taxKaLauncherChanged')
    expect(deploy).toContain('tax-session-keepalive.heartbeat.json')
    expect(deploy).toContain('LastWriteTimeUtc -gt $taxKaStartedAt')
    expect(deploy).toContain('本次发布不重启（不打断会话续期）')
    expect(deploy).not.toContain('税局独立保活服务已随发布重启并运行中')
  })
})
