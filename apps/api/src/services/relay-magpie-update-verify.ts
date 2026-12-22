// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie 签名更新包校验（对标参考文档「Signed releases」与 `update-push` 校验语义）。
 *
 * 发布签名约定：
 * - `SHA256SUMS` 每行 `<64位sha256>  <文件名>`；
 * - 签名文本 = `magpie release <version>\n` + 原始 `SHA256SUMS` 文本；
 * - `SHA256SUMS.sig` 为 Ed25519 签名的 base64；公钥可为 PEM 或 32 字节裸公钥 base64；
 * - 推送更新还要求版本严格新于当前版本，且目标文件存在于签名清单中。
 * 本服务只做纯校验（不落盘、不执行重启），任何失败显式返回具名错误码，绝不把未验过当通过。
 */
import { accessSync, constants, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { createHash, createPublicKey, timingSafeEqual, verify, type KeyObject } from 'node:crypto'

export class MagpieUpdateVerifyError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode = 400,
  ) {
    super(message)
    this.name = 'MagpieUpdateVerifyError'
  }
}

const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex')

/** 接受 PEM 公钥或 32 字节裸 Ed25519 公钥（base64/base64url）；其余显式拒绝。 */
export function normalizeEd25519PublicKey(raw: string): KeyObject {
  const input = String(raw ?? '').trim()
  if (!input) {
    throw new MagpieUpdateVerifyError('缺少更新验签公钥', 'update_public_key_required')
  }
  try {
    if (input.includes('BEGIN PUBLIC KEY')) {
      const key = createPublicKey(input)
      if (key.asymmetricKeyType !== 'ed25519') {
        throw new MagpieUpdateVerifyError('更新验签公钥必须是 Ed25519', 'update_public_key_invalid')
      }
      return key
    }
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/')
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4))
    const bytes = Buffer.from(normalized + pad, 'base64')
    if (bytes.length !== 32) {
      throw new MagpieUpdateVerifyError('Ed25519 裸公钥必须是 32 字节', 'update_public_key_invalid')
    }
    return createPublicKey({
      key: Buffer.concat([ED25519_SPKI_PREFIX, bytes]),
      format: 'der',
      type: 'spki',
    })
  } catch (err) {
    if (err instanceof MagpieUpdateVerifyError) throw err
    throw new MagpieUpdateVerifyError('更新验签公钥无法解析', 'update_public_key_invalid')
  }
}

interface Sha256SumEntry {
  file: string
  sha256: string
}

/** 解析 SHA256SUMS：允许空行，任何非空非法行/重复文件名都拒绝。 */
export function parseSha256Sums(text: string): Sha256SumEntry[] {
  const raw = String(text ?? '').replace(/\r\n/g, '\n')
  if (!raw.trim()) {
    throw new MagpieUpdateVerifyError('SHA256SUMS 为空', 'update_checksums_invalid')
  }
  const entries: Sha256SumEntry[] = []
  const seen = new Set<string>()
  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const match = /^([a-fA-F0-9]{64})\s+\*?(.+)$/.exec(trimmed)
    if (!match) {
      throw new MagpieUpdateVerifyError(
        `SHA256SUMS 存在无法解析的行：${trimmed.slice(0, 80)}`,
        'update_checksums_invalid',
      )
    }
    const sha256 = match[1]!.toLowerCase()
    const file = match[2]!.trim()
    if (!file || file.includes('..') || /[\\/]/.test(file) || seen.has(file)) {
      throw new MagpieUpdateVerifyError('SHA256SUMS 文件名不合法或重复', 'update_checksums_invalid')
    }
    seen.add(file)
    entries.push({ file, sha256 })
  }
  if (entries.length === 0) {
    throw new MagpieUpdateVerifyError('SHA256SUMS 没有有效条目', 'update_checksums_invalid')
  }
  return entries
}

/** 发布签名覆盖的精确文本：`magpie release <version>\n` + 原始 SHA256SUMS。 */
export function signedReleaseMessage(version: string, checksums: string): string {
  return `magpie release ${String(version ?? '').trim()}\n${String(checksums ?? '')}`
}

/** Ed25519 验签：失败或签名不是合法 base64 一律返回 false。 */
export function verifyReleaseSignature(
  message: string,
  signatureBase64: string,
  publicKey: string,
): boolean {
  const sigRaw = String(signatureBase64 ?? '').trim()
  if (!sigRaw) return false
  let sig: Buffer
  try {
    sig = Buffer.from(sigRaw, 'base64')
  } catch {
    return false
  }
  if (sig.length !== 64) return false
  const key = normalizeEd25519PublicKey(publicKey)
  try {
    return verify(null, Buffer.from(message, 'utf8'), key, sig)
  } catch {
    return false
  }
}

interface VerifySignedReleaseInput {
  version: string
  checksums: string
  signature: string
  publicKey: string
  /** 可选：要求签名清单里必须存在该文件 */
  file?: string
}

interface VerifySignedReleaseResult {
  ok: true
  version: string
  files: number
  entries: Sha256SumEntry[]
  selected?: Sha256SumEntry
}

/** 验证签名清单本身；指定 file 时同时确认文件已在签名清单内。 */
export function verifySignedRelease(input: VerifySignedReleaseInput): VerifySignedReleaseResult {
  const version = String(input.version ?? '').trim()
  if (!version) {
    throw new MagpieUpdateVerifyError('缺少发布版本号', 'update_version_required')
  }
  const entries = parseSha256Sums(input.checksums)
  const message = signedReleaseMessage(version, input.checksums)
  if (!verifyReleaseSignature(message, input.signature, input.publicKey)) {
    throw new MagpieUpdateVerifyError('发布清单签名校验失败', 'update_signature_invalid')
  }
  const wanted = String(input.file ?? '').trim()
  let selected: Sha256SumEntry | undefined
  if (wanted) {
    selected = entries.find((e) => e.file === wanted)
    if (!selected) {
      throw new MagpieUpdateVerifyError(
        `签名清单中不存在目标文件：${wanted}`,
        'update_file_not_in_checksums',
      )
    }
  }
  return {
    ok: true,
    version,
    files: entries.length,
    entries,
    ...(selected ? { selected } : {}),
  }
}

/** 解析并比较三段版本号（允许前导 v 与预发布后缀），返回负数/0/正数。 */
export function compareReleaseVersions(a: string, b: string): number {
  const parse = (value: string): [number, number, number] => {
    const m = /^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/.exec(String(value ?? '').trim())
    if (!m) {
      throw new MagpieUpdateVerifyError(`版本号格式不合法：${value}`, 'update_version_invalid')
    }
    return [Number(m[1]), Number(m[2]), Number(m[3])]
  }
  const av = parse(a)
  const bv = parse(b)
  for (let i = 0; i < 3; i++) {
    if (av[i]! !== bv[i]!) return av[i]! - bv[i]!
  }
  return 0
}

interface VerifyUpdatePushInput extends VerifySignedReleaseInput {
  currentVersion: string
}

interface VerifyUpdatePushResult {
  ok: true
  version: string
  file: string
  sha256: string
  files: number
}

/** 校验推送更新：版本必须严格新于当前版本 + 签名清单有效 + 目标文件在清单内。 */
export function verifyUpdatePush(input: VerifyUpdatePushInput): VerifyUpdatePushResult {
  const current = String(input.currentVersion ?? '').trim()
  if (!current) {
    throw new MagpieUpdateVerifyError('缺少当前版本号', 'update_current_version_required')
  }
  const file = String(input.file ?? '').trim()
  if (!file) {
    throw new MagpieUpdateVerifyError('缺少要安装的文件名', 'update_file_required')
  }
  if (compareReleaseVersions(input.version, current) <= 0) {
    throw new MagpieUpdateVerifyError(
      `推送版本 ${input.version} 不高于当前版本 ${current}`,
      'update_version_not_newer',
    )
  }
  const verified = verifySignedRelease({ ...input, file })
  return {
    ok: true,
    version: verified.version,
    file,
    sha256: verified.selected!.sha256,
    files: verified.files,
  }
}

/** 规范化 SHA-256 十六进制摘要；非法格式返回空串。 */
export function normalizeSha256Hex(value: string): string {
  const normalized = String(value ?? '')
    .trim()
    .toLowerCase()
  return /^[a-f0-9]{64}$/.test(normalized) ? normalized : ''
}

/** 比较两个 SHA-256 十六进制摘要（大小写不敏感、定长比较），非法摘要判失败。 */
export function verifySha256Digest(actualSha256: string, expectedSha256: string): boolean {
  const expected = normalizeSha256Hex(expectedSha256)
  const actual = normalizeSha256Hex(actualSha256)
  if (!expected || !actual) return false
  return timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex'))
}

/** 校验已下载字节流的 SHA-256 是否与签名清单一致（大小写不敏感）。 */
export function verifyDownloadedSha256(bytes: Uint8Array, expectedSha256: string): boolean {
  const expected = normalizeSha256Hex(expectedSha256)
  if (!expected) return false
  const actual = createHash('sha256').update(bytes).digest('hex')
  return verifySha256Digest(actual, expected)
}

interface MagpieUpdateInstallInspection {
  supported: boolean
  mode: 'source' | 'container' | 'package' | 'not-writable' | 'release'
  why?: 'source' | 'container' | 'package' | 'not-writable'
  manager?: string
  command?: string
}

interface InspectUpdateInstallOptions {
  env?: NodeJS.ProcessEnv
  appDir?: string
  hasFile?: (path: string) => boolean
  canWrite?: (dir: string) => boolean
}

/**
 * 判断当前进程所在安装形态（对标参考文档 update-push 拒绝语义）：
 * 容器、包管理器安装、源码树、安装目录不可写都明确拒绝并给出 why；
 * 只有发布包且目录可写才返回 supported:true（实际下载/替换/重启由打包端完成）。
 */
export function inspectMagpieUpdateInstall(
  opts: InspectUpdateInstallOptions = {},
): MagpieUpdateInstallInspection {
  const env = opts.env ?? process.env
  const appDir = opts.appDir ?? process.cwd()
  const hasFile = opts.hasFile ?? ((p: string) => existsSync(p))
  const canWrite =
    opts.canWrite ??
    ((dir: string) => {
      try {
        accessSync(dir, constants.W_OK)
        return true
      } catch {
        return false
      }
    })

  const container =
    Boolean(env.KUBERNETES_SERVICE_HOST) ||
    hasFile('/.dockerenv') ||
    hasFile('/run/.containerenv') ||
    String(env.MAGPIE_INSTALL_MODE ?? '').trim() === 'container'
  if (container) return { supported: false, mode: 'container', why: 'container' }

  const manager = String(env.MAGPIE_PACKAGE_MANAGER ?? '').trim()
  if (manager || String(env.MAGPIE_INSTALL_MODE ?? '').trim() === 'package') {
    const finalManager = manager || 'system'
    return {
      supported: false,
      mode: 'package',
      why: 'package',
      manager: finalManager,
      command: String(env.MAGPIE_UPDATE_COMMAND ?? '').trim() || `${finalManager} upgrade`,
    }
  }

  let source =
    String(env.MAGPIE_INSTALL_MODE ?? '').trim() === 'source' ||
    String(env.MAGPIE_SOURCE_BUILD ?? '').trim() === '1'
  if (!source) {
    let cursor = resolve(appDir)
    for (let depth = 0; depth < 6; depth++) {
      if (hasFile(join(cursor, '.git')) || hasFile(join(cursor, 'pnpm-workspace.yaml'))) {
        source = true
        break
      }
      const parent = dirname(cursor)
      if (parent === cursor) break
      cursor = parent
    }
  }
  if (source) return { supported: false, mode: 'source', why: 'source' }

  if (!canWrite(appDir)) return { supported: false, mode: 'not-writable', why: 'not-writable' }
  return { supported: true, mode: 'release' }
}

export const __test__ = {
  normalizeEd25519PublicKey,
  parseSha256Sums,
  signedReleaseMessage,
  verifyReleaseSignature,
  compareReleaseVersions,
  verifyDownloadedSha256,
  verifySha256Digest,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
