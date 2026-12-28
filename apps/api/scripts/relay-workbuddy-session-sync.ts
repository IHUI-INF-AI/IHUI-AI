// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * WorkBuddy 会话模板回灌落库(2026-10-28 立)—— 「登录本机」重封配方的写入端。
 *
 * 立因:WorkBuddy 本机登录态是明文 JSON + 字段级 $wbEncrypted 信封(AES-256-GCM),密钥只能
 * 从运行中的主进程(9229 inspector)现取、跨重启稳定 ⇒ 一键切号必须拿"整份会话树(凭证剔除)
 * + 密封字段路径 + edition"在本机重封。号池只有票 ⇒ 本脚本把本机当前登录号的模板回灌进
 * 池内对应行的 secretsEnc,供 relay-local-login.ts 组装 payload。
 *
 * 与 relay-trae-session-sync.ts 的三点不同:
 * 1. 本脚本自取数(动态 import scripts/lib/workbuddy-auth-extract.mjs),没有 stdin 编排上游;
 * 2. **只合并写 secretsEnc 的 sessionTemplate/sealedPaths/edition 三键**,不动
 *    token/refreshToken/credVersion(WorkBuddy 的票以池内为准,客户端票不回灌);
 * 3. 池内没有该 uid ⇒ 不建行(切号只对已导入的号有意义,建行会灌进无票幽灵号)。
 *    目标行选择(2026-11-01 根治):候选按 (provider, uid) 不带 owner 过滤拉齐,交
 *    `chooseSyncTargetRow` 判 —— 运营池优先、运营池无行而个人池恰一行则写该行、多行拒写点名。
 *    此前只查运营池行 ⇒ 本机号落在个人池时恒"池内没有该 uid",模板永不回灌。
 *
 * 退出码:0 写入(或 dry-run 判定可写)/ 1 DB 失败 / 2 未判定(无客户端/进程歧义/无模板/池内无行)。
 * 任何输出面零凭据:只报 uid/edition/键计数/文件路径。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { spawn } from 'node:child_process'
import { resolve as resolvePath, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const API_DIR = resolvePath(SCRIPT_DIR, '..')
const REPO_ROOT = resolvePath(API_DIR, '..', '..')

// .env 必须早于服务模块导入(它们在建连/加密时读环境)
import { config } from 'dotenv'
config({ path: resolvePath(API_DIR, '.env') })

const { and, eq } = await import('drizzle-orm')
const { aiRelayAccountPool } = await import('@ihui/database')
const { encryptField, decryptField } = await import('../src/utils/crypto.js')
const { db } = await import('../src/db/index.js')
// 目标行选择判据单源(与 trae/qoder 腿共用):运营池优先,运营池无行时认个人池唯一行
const { chooseSyncTargetRow } = await import('../src/services/relay-session-sync-target.js')
// 客户端新票采纳 = 凭据已恢复:复用调度器换票成功统一补丁,清掉旧判死/拒收台账
const { refreshSuccessExtraMetadataPatch } = await import(
  '../src/services/relay-account-pool-scheduler.js'
)

/** 未判定:环境/数据没就绪 ⇒ 不写库、不算失败(退出码 2) */
class UndeterminedError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UndeterminedError'
  }
}

interface WorkbuddyTemplatePayload {
  uid: string
  edition: string
  name: string
  sessionTemplate: Record<string, unknown>
  sealedPaths: string[]
  authFile: string
  accessToken: string
  refreshToken: string
  tokenExpiresAt: string | null
  refreshExpiresAt: string | null
  lastRefreshAt: string | null
}

interface WorkbuddySyncSummary {
  ok: boolean
  dryRun: boolean
  providerCode: 'workbuddy'
  uid: string
  edition: string
  templateKeys: number
  sealedPaths: number
  authFile: string
  applied: boolean
  tokenAction?: 'adopted-client' | 'pushed-pool-to-client' | 'push-failed' | 'unchanged'
  error?: string
}

/** 只保留非空字符串路径(提取器契约:sealedPaths = 原文件里 $wbEncrypted 字段路径) */
function parseSealedPaths(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((p): p is string => typeof p === 'string' && p !== '')
    : []
}

/** 合并语义:base=既有解密对象(坏密文→{} 以本次重建),只覆盖模板三键,其余键原样保留 */
function mergeWorkbuddyTemplate(
  base: Record<string, unknown>,
  tpl: WorkbuddyTemplatePayload,
): Record<string, unknown> {
  return {
    ...base,
    sessionTemplate: tpl.sessionTemplate,
    sealedPaths: tpl.sealedPaths,
    edition: tpl.edition,
  }
}

/** 池内票比客户端新时,把池票热写回客户端登录文件(经既有镜像桥 → local-login.applyWorkbuddy)。
 *  凭据只经 stdin/stdout 管道,不落日志;失败返回原因供下轮重试。 */
function pushWorkbuddyPoolTokenToClient(input: {
  tpl: WorkbuddyTemplatePayload
  rowName: string | null
  poolToken: string
  poolRefreshToken: string
  tokenExpiresAt: Date | null
  refreshExpiresAt: Date | null
}): Promise<{ ok: boolean; message?: string }> {
  const bridge = resolvePath(REPO_ROOT, 'scripts', 'client-session-mirror-bridge.mjs')
  const payload = {
    provider: 'workbuddy',
    uid: input.tpl.uid,
    name: input.rowName ?? input.tpl.name,
    token: input.poolToken,
    refreshToken: input.poolRefreshToken,
    expiresAt: input.tokenExpiresAt ? input.tokenExpiresAt.toISOString() : '',
    refreshExpiresAt: input.refreshExpiresAt ? input.refreshExpiresAt.toISOString() : '',
    secrets: { edition: input.tpl.edition, authFile: input.tpl.authFile },
    cookies: [],
    target: '',
  }
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [bridge], {
      cwd: REPO_ROOT,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 90_000,
    })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (d) => (stdout += String(d)))
    child.stderr.on('data', (d) => (stderr += String(d)))
    child.on('error', (e) => resolve({ ok: false, message: e.message.slice(0, 200) }))
    child.on('close', (code) => {
      let parsed: { ok?: boolean; message?: string } | null = null
      try {
        parsed = JSON.parse(stdout.trim().split(/\r?\n/).filter(Boolean).pop() ?? '')
      } catch {
        /* 非 JSON 按失败处理 */
      }
      if (code === 0 && parsed?.ok) resolve({ ok: true })
      else resolve({ ok: false, message: (parsed?.message ?? stderr).slice(0, 200) })
    })
    child.stdin.end(JSON.stringify({ op: 'push', provider: 'workbuddy', payload }))
  })
}

/** 提取本机登录号模板;提取器抛错(未运行/进程歧义/会话缺失等)一律转未判定 */
async function collectTemplate(): Promise<WorkbuddyTemplatePayload> {
  const extractorPath = resolvePath(REPO_ROOT, 'scripts', 'lib', 'workbuddy-auth-extract.mjs')
  let extracted: { meta?: Record<string, unknown>; accounts?: Array<Record<string, unknown>> }
  try {
    const mod = (await import(pathToFileURL(extractorPath).href)) as {
      extractWorkbuddyAccount: () => Promise<{
        meta?: Record<string, unknown>
        accounts?: Array<Record<string, unknown>>
      }>
    }
    extracted = await mod.extractWorkbuddyAccount()
  } catch (e) {
    throw new UndeterminedError(
      `提取本机 WorkBuddy 会话失败(未判定):${errorMessage(e)}`,
    )
  }
  const meta = extracted?.meta ?? {}
  const uid = typeof meta.templateUid === 'string' ? meta.templateUid.trim() : ''
  if (!uid) throw new UndeterminedError('提取器未回报 meta.templateUid(未判定)')
  const stored = meta.sessionTemplate
  const sessionTemplate =
    stored && typeof stored === 'object' && !Array.isArray(stored)
      ? (stored as Record<string, unknown>)
      : null
  const sealedPaths = parseSealedPaths(meta.sealedPaths)
  if (!sessionTemplate || Object.keys(sessionTemplate).length === 0 || sealedPaths.length === 0) {
    throw new UndeterminedError('本机会话里没有可回灌的模板/密封字段路径(未判定)')
  }
  const edition =
    typeof meta.edition === 'string' && meta.edition.trim() ? meta.edition.trim() : 'workbuddy'
  const account = Array.isArray(extracted?.accounts) ? extracted.accounts[0] ?? {} : {}
  const accessToken = typeof account.token === 'string' ? account.token : ''
  const refreshToken = typeof account.refreshToken === 'string' ? account.refreshToken : ''
  if (!accessToken || !refreshToken) {
    throw new UndeterminedError('本机会话里没有完整 accessToken/refreshToken(未判定)')
  }
  return {
    uid,
    edition,
    name: typeof meta.name === 'string' ? meta.name : '',
    sessionTemplate,
    sealedPaths,
    authFile: typeof meta.authFile === 'string' ? meta.authFile : '',
    accessToken,
    refreshToken,
    tokenExpiresAt: typeof meta.tokenExpiresAt === 'string' ? meta.tokenExpiresAt : null,
    refreshExpiresAt: typeof meta.refreshExpiresAt === 'string' ? meta.refreshExpiresAt : null,
    lastRefreshAt: typeof meta.lastRefreshAt === 'string' ? meta.lastRefreshAt : null,
  }
}

async function runSync(dryRun: boolean): Promise<WorkbuddySyncSummary> {
  const tpl = await collectTemplate()
  // 候选不带 owner 过滤:本机号可能已归属某个用户个人池(2026-11-01 实测本机 uid 只有
  // 个人池一行)。仍沿用"池内没有就报未判定、不建行"的口径 —— 建行会灌进无票幽灵号。
  const candidates = await db
    .select()
    .from(aiRelayAccountPool)
    .where(
      and(eq(aiRelayAccountPool.providerCode, 'workbuddy'), eq(aiRelayAccountPool.uid, tpl.uid)),
    )
  const target = chooseSyncTargetRow(candidates)
  if (target.kind === 'ambiguous') {
    throw new UndeterminedError(
      `该 workbuddy 号同 uid ${target.count} 行且无运营池行(归属未判定,拒写不猜)`,
    )
  }
  if (target.kind === 'none') {
    throw new UndeterminedError(`池内没有该 workbuddy 号 uid=${tpl.uid}(未导入?不建行、不写库)`)
  }
  const row = target.row
  let base: Record<string, unknown> = {}
  if (row.secretsEnc) {
    try {
      const parsed = JSON.parse(decryptField(row.secretsEnc))
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        base = parsed as Record<string, unknown>
      }
    } catch {
      /* 坏密文/密钥轮换 ⇒ 以本次重建 */
    }
  }
  const secrets = mergeWorkbuddyTemplate(base, tpl)
  const summary: WorkbuddySyncSummary = {
    ok: true,
    dryRun,
    providerCode: 'workbuddy',
    uid: tpl.uid,
    edition: tpl.edition,
    templateKeys: Object.keys(tpl.sessionTemplate).length,
    sealedPaths: tpl.sealedPaths.length,
    authFile: tpl.authFile,
    applied: false,
    tokenAction: 'unchanged',
  }
  // 客户端/池内双副本凭据仲裁:过期更晚的一方胜(不依赖墙钟),保证两边最终收敛到同一枚票。
  let poolToken = ''
  let poolRefreshToken = ''
  try {
    if (row.tokenEnc) poolToken = decryptField(row.tokenEnc)
    if (row.refreshTokenEnc) poolRefreshToken = decryptField(row.refreshTokenEnc)
  } catch {
    /* 解不开池密文 ⇒ 视为无票,采纳客户端 */
  }
  const clientExpMs = tpl.tokenExpiresAt ? Date.parse(tpl.tokenExpiresAt) : NaN
  const poolExpMs = row.tokenExpiresAt ? row.tokenExpiresAt.getTime() : NaN
  const differs = poolToken !== tpl.accessToken
  const hasClientExp = Number.isFinite(clientExpMs) && clientExpMs > 0
  const hasPoolExp = Number.isFinite(poolExpMs) && poolExpMs > 0
  const clientNewer = differs && hasClientExp && (!hasPoolExp || clientExpMs > poolExpMs)
  const poolNewer =
    differs && !clientNewer && hasPoolExp && Boolean(poolToken) && (!hasClientExp || poolExpMs > clientExpMs)
  const templateChanged = JSON.stringify(base) !== JSON.stringify(secrets)
  // 同一枚票只缺刷新令牌到期时间时也要补:客户端刷新过/回灌过,但池内该列可能因旧导入或
  // 对端缺字段被写成 NULL;不补的话 7 天提前续期窗口看不到真实 RT 到期时刻,跨端还会反复缺字段。
  const clientRefMsRaw = tpl.refreshExpiresAt ? Date.parse(tpl.refreshExpiresAt) : NaN
  const poolRefMsRaw = row.refreshExpiresAt ? row.refreshExpiresAt.getTime() : NaN
  const clientRefExp = Number.isFinite(clientRefMsRaw) && clientRefMsRaw > 0 ? new Date(clientRefMsRaw) : null
  const needsRefreshExpBackfill =
    !differs &&
    clientRefExp !== null &&
    (!Number.isFinite(poolRefMsRaw) || Math.floor(clientRefMsRaw / 1000) > Math.floor(poolRefMsRaw / 1000))

  if (clientNewer) {
    summary.tokenAction = 'adopted-client'
    if (dryRun) {
      summary.error = 'dry-run 未写'
      return summary
    }
    const now = new Date()
    const clientTouchedAt =
      tpl.lastRefreshAt && Number.isFinite(Date.parse(tpl.lastRefreshAt))
        ? new Date(tpl.lastRefreshAt)
        : now
    const clientRefExp =
      tpl.refreshExpiresAt && Number.isFinite(Date.parse(tpl.refreshExpiresAt))
        ? new Date(tpl.refreshExpiresAt)
        : null
    await db
      .update(aiRelayAccountPool)
      .set({
        secretsEnc: encryptField(JSON.stringify(secrets)),
        tokenEnc: encryptField(tpl.accessToken),
        refreshTokenEnc: encryptField(tpl.refreshToken),
        tokenExpiresAt: new Date(clientExpMs),
        ...(clientRefExp ? { refreshExpiresAt: clientRefExp } : {}),
        // 本机客户端成功续出了新票 ⇒ 此前因 refresh 失败被停用/摘除的状态一并自愈
        isEnabled: true,
        healthStatus: 'unknown',
        tempUnschedulable: false,
        lastErrorMessage: null,
        credVersion: (row.credVersion ?? 0) + 1,
        // 新票进池必须同时清掉旧失败计数与判死/拒收台账;否则重新登录后的号会带着
        // 旧 refreshFailureCount=3 与 keepalive 拒收标记,下一次巡检仍按死号处理。
        refreshFailureCount: 0,
        consecutiveFailures: 0,
        extraMetadata: refreshSuccessExtraMetadataPatch(),
        lastRefreshAt: clientTouchedAt,
        updatedAt: now,
      })
      .where(eq(aiRelayAccountPool.id, row.id))
    summary.applied = true
    return summary
  }

  if (poolNewer) {
    if (dryRun) {
      summary.error = 'dry-run 未写'
      return summary
    }
    const pushed = await pushWorkbuddyPoolTokenToClient({
      tpl,
      rowName: (row.name as string | null) ?? null,
      poolToken,
      poolRefreshToken,
      tokenExpiresAt: row.tokenExpiresAt ?? null,
      refreshExpiresAt: row.refreshExpiresAt ?? null,
    })
    summary.tokenAction = pushed.ok ? 'pushed-pool-to-client' : 'push-failed'
    if (!pushed.ok && pushed.message) summary.error = `写回客户端失败:${pushed.message}`
  }

  if (!templateChanged && !poolNewer && !needsRefreshExpBackfill) {
    return summary
  }
  if (dryRun) {
    summary.error = 'dry-run 未写'
    return summary
  }
  if (templateChanged || needsRefreshExpBackfill) {
    await db
      .update(aiRelayAccountPool)
      .set({
        ...(templateChanged ? { secretsEnc: encryptField(JSON.stringify(secrets)) } : {}),
        ...(needsRefreshExpBackfill && clientRefExp ? { refreshExpiresAt: clientRefExp } : {}),
        updatedAt: new Date(),
      })
      .where(eq(aiRelayAccountPool.id, row.id))
    summary.applied = true
  }
  return summary
}

function parseArgs(argv: string[]): { dryRun: boolean; json: boolean; error: string | null } {
  const options = { dryRun: false, json: false, error: null as string | null }
  for (const a of argv) {
    if (a === '--dry-run') options.dryRun = true
    else if (a === '--json') options.json = true
    else if (a === '--')
      continue // pnpm 透传的裸分隔符,不是参数
    else options.error = `未知参数: ${a}`
  }
  return options
}

async function main(argv: string[]): Promise<number> {
  const options = parseArgs(argv)
  if (options.error) {
    process.stderr.write(`❌ ${options.error}\n`)
    return 2
  }
  let summary: WorkbuddySyncSummary
  try {
    summary = await runSync(options.dryRun)
  } catch (e) {
    if (e instanceof UndeterminedError) {
      process.stderr.write(`❌ ${e.message}\n`)
      return 2
    }
    process.stderr.write(`❌ 落库失败:${errorMessage(e)}\n`)
    return 1
  }
  if (options.json) {
    process.stdout.write(`${JSON.stringify(summary)}\n`)
  } else {
    process.stderr.write(
      `回灌完成: uid=${summary.uid} edition=${summary.edition} templateKeys=${summary.templateKeys} sealedPaths=${summary.sealedPaths}${summary.applied ? ' ✓已写' : ''}${summary.dryRun ? '(dry-run 未写)' : ''}\n`,
    )
  }
  return 0
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((e) => {
      process.stderr.write(`❌ ${errorMessage(e)}\n`)
      process.exit(2)
    })
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠