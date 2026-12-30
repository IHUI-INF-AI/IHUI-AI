// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 千问办公(QwenWork CN)本机会话提取器(2026-12-30 装车)。
 *
 * 分工(§0.6 单一真相源,本模块零映射):
 *   - 捕获 = apps/api/scripts/qwenwork-capture.ps1(DPAPI 解 Local State 密钥 →
 *     AES-256-GCM 解 auth-v2.dat / auth.dat → {sessions:[…]});
 *   - 归一 = 服务端 normalizeForeignAccountShape / recognizeImportShape;
 *   - 映射 = 服务端 mapQwenworkImport(token/refreshToken/uid/endpoints 落 secretsEnc)。
 * 本模块只做:spawn pwsh 跑捕获脚本 → 校验输出形状 → 组 {providerCode,accounts,meta}
 * 交给编排器(relay-account-pool.mjs)stdin 进落库器。raw session 直通,不抄第二份映射。
 *
 * 安全:令牌不打印、不落盘;meta 摘要只有 uid/名称掩码/到期/指纹/套餐名(与 trae/
 * workbuddy/qoder 抽取器同口径);任何错误信息不含凭据明文。
 *
 * 退出语义(§0.3):取不到输入 = throw(带 code),由编排器落 exit 2「未判定」并点名原因;
 * 绝不静默返回空数组冒绿。
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { cstr, fingerprintOf } from './auth-entry-fields.mjs'

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
/** 捕获脚本单一源(apps/api/scripts/qwenwork-capture.ps1);IHUI_QWENWORK_CAPTURE_PS1 可覆盖(跨机取证用) */
export const CAPTURE_PS1_DEFAULT = path.resolve(
  SCRIPT_DIR,
  '..',
  '..',
  'apps',
  'api',
  'scripts',
  'qwenwork-capture.ps1',
)

function maskLabel(v) {
  const s = cstr(v)
  if (!s) return ''
  if (s.includes('@')) {
    const [local, domain] = s.split('@')
    return `${local.slice(0, 2)}***@${domain}`
  }
  if (/^1[3-9]\d{9}$/.test(s)) return `${s.slice(0, 3)}****${s.slice(-2)}`
  if (s.length <= 2) return '*'.repeat(s.length)
  return `${s.slice(0, 1)}***${s.slice(-1)}`
}

function summarizeSession(s) {
  const rec = s ?? {}
  return {
    uid: cstr(rec.uid) || '(缺)',
    name: maskLabel(rec.name) || '(未知号)',
    planName: cstr(rec.planName) || '-',
    planSubscribed: rec.planSubscribed === true,
    expiresAt: cstr(rec.expiresAt) || '-',
    hasRefresh: cstr(rec.refreshToken) !== '',
    tokenFingerprint: rec.token ? fingerprintOf(rec.token) : '-',
    tokenLength: cstr(rec.token).length,
    sourceFile: cstr(rec.sourceFile) || '-',
    hasEndpoints: Boolean(rec.endpoints && typeof rec.endpoints === 'object'),
  }
}

/** 校验捕获脚本 stdout 形状并抽出会话数组;形状不对 ⇒ throw(未判定,不猜)。 */
function parseCaptureOutput(stdout) {
  let parsed
  try {
    parsed = JSON.parse(String(stdout ?? '').trim())
  } catch {
    throw Object.assign(new Error('捕获脚本输出不是合法 JSON(未判定)'), {
      code: 'QWENWORK_BAD_OUTPUT',
    })
  }
  const sessions = parsed && typeof parsed === 'object' ? parsed.sessions : null
  if (!Array.isArray(sessions)) {
    throw Object.assign(new Error('捕获脚本输出缺 sessions[](未判定)'), {
      code: 'QWENWORK_BAD_OUTPUT',
    })
  }
  return sessions
}

function pickImportableSessions(sessions) {
  const valid = []
  let skipped = 0
  for (const s of Array.isArray(sessions) ? sessions : []) {
    const rec = s ?? {}
    if (cstr(rec.uid) === '' || cstr(rec.token) === '') {
      skipped++
      continue
    }
    valid.push(rec)
  }
  return { valid, skipped }
}

/**
 * 提取本机千问办公会话 → 编排器 payload。pwsh 缺失/捕获失败/输出畸形一律 throw 带 code,
 * 编排器据此 exit 2;绝不静默返回空。
 * @param {{ps1Path?: string, pwshBin?: string}} [opts] ps1Path/pwshBin 仅供测试注入
 */
export async function extractQwenworkAccounts(opts = {}) {
  const ps1 = opts.ps1Path ?? process.env.IHUI_QWENWORK_CAPTURE_PS1 ?? CAPTURE_PS1_DEFAULT
  if (!fs.existsSync(ps1)) {
    throw Object.assign(new Error(`捕获脚本不存在: ${ps1}(仓不完整或被误删)`), {
      code: 'QWENWORK_PS1_MISSING',
    })
  }
  const r = spawnSync(
    opts.pwshBin ?? 'pwsh',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', ps1],
    {
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    },
  )
  if (r.error) {
    const enoent = r.error.code === 'ENOENT'
    throw Object.assign(
      new Error(
        enoent
          ? '本机没有 pwsh(PowerShell 7+):捕获脚本依赖 pwsh 运行;请安装 pwsh 后重跑'
          : `捕获脚本启动失败: ${r.error.message}`,
      ),
      { code: enoent ? 'QWENWORK_PWSH_MISSING' : 'QWENWORK_CAPTURE_SPAWN_FAILED' },
    )
  }
  if (r.status !== 0) {
    const why =
      (r.stderr ?? '').trim().split('\n').slice(-2).join('; ').slice(0, 300) || `exit ${r.status}`
    throw Object.assign(
      new Error(
        `本机千问办公捕获失败(${why})。请确认:① 本机已登录千问办公客户端(%APPDATA%\\QwenWorkCN 存在);` +
          '② 以登录千问办公的同一 Windows 用户运行(DPAPI 限制)。',
      ),
      { code: 'QWENWORK_CAPTURE_FAILED' },
    )
  }
  const { valid, skipped } = pickImportableSessions(parseCaptureOutput(r.stdout))
  if (valid.length === 0) {
    throw Object.assign(
      new Error(`捕获到 0 条可导入会话(跳过 ${skipped} 条;登录态缺失或缺 uid/token ⇒ 未判定)`),
      { code: 'QWENWORK_NO_SESSIONS' },
    )
  }
  return {
    providerCode: 'qwenwork',
    accounts: valid.map((s) => ({ ...s })),
    meta: { count: valid.length, skipped, sessions: valid.map(summarizeSession) },
  }
}

export const __test__ = {
  summarizeSession,
  parseCaptureOutput,
  pickImportableSessions,
  maskLabel,
  fingerprintOf,
  CAPTURE_PS1_DEFAULT,
}