// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成式 UI 审计导出包的离线验签 CLI（第三十二轮）。
 *
 * 不连 API、不读数据库、不需要 HMAC secret：
 *   node_modules/.bin/tsx scripts/verify-gen-ui-audit-export.ts \
 *     --package ./gen-ui-audit-all.json --public-key ./.audit-keys/ed25519-public.pem
 *
 * 校验：结构 / total / exportHash / Ed25519 publicSignature。
 * 老包没有 publicSignature 时只能报“需要 HMAC 密钥”，不假装能公开验。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { createHash, createPublicKey, verify as cryptoVerify } from 'node:crypto'
import { readFile } from 'node:fs/promises'

const PUBLIC_SIGNATURE_PREFIX = 'ed25519:'
const DEFAULT_PUBLIC_KEY = '.audit-keys/ed25519-public.pem'

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item)).join(',')}]`
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
      .join(',')}}`
  }
  return JSON.stringify(value)
}

function keyIdOf(publicKeyPem: string): string {
  const der = createPublicKey(publicKeyPem).export({ type: 'spki', format: 'der' })
  return createHash('sha256').update(der).digest('hex').slice(0, 16)
}

function verifyPublicSignature(hash: string, signature: string, publicKeyPem: string): boolean {
  if (!signature.startsWith(PUBLIC_SIGNATURE_PREFIX)) return false
  const raw = Buffer.from(signature.slice(PUBLIC_SIGNATURE_PREFIX.length), 'base64url')
  return cryptoVerify(null, Buffer.from(hash, 'utf8'), createPublicKey(publicKeyPem), raw)
}

interface PackageShape {
  exportedAt?: unknown
  totalEvents?: unknown
  pages?: unknown
  exportHash?: unknown
  exportSignature?: unknown
  publicSignature?: unknown
  publicKeyId?: unknown
}

export interface CliVerification {
  valid: boolean
  reason: string
  computedHash: string | null
  keyId: string | null
}

export async function verifyExportFile(
  packagePath: string,
  publicKeyPath = DEFAULT_PUBLIC_KEY,
): Promise<CliVerification> {
  let raw: string
  try {
    raw = await readFile(packagePath, 'utf8')
  } catch (error) {
    return {
      valid: false,
      reason: `package_unreadable: ${errorMessage(error)}`,
      computedHash: null,
      keyId: null,
    }
  }

  let input: unknown
  try {
    input = JSON.parse(raw)
  } catch {
    return { valid: false, reason: 'json_invalid', computedHash: null, keyId: null }
  }
  if (!input || typeof input !== 'object') {
    return { valid: false, reason: 'package_invalid', computedHash: null, keyId: null }
  }

  const pkg = input as PackageShape
  if (typeof pkg.exportedAt !== 'string' || Number.isNaN(Date.parse(pkg.exportedAt))) {
    return { valid: false, reason: 'exported_at_invalid', computedHash: null, keyId: null }
  }
  if (!Number.isInteger(pkg.totalEvents) || (pkg.totalEvents as number) < 0) {
    return { valid: false, reason: 'total_events_invalid', computedHash: null, keyId: null }
  }
  if (!Array.isArray(pkg.pages)) {
    return { valid: false, reason: 'pages_invalid', computedHash: null, keyId: null }
  }

  let total = 0
  for (const page of pkg.pages as Array<
    Partial<{ specId: string; total: number; events: unknown[] }>
  >) {
    if (!page || typeof page.specId !== 'string' || !Array.isArray(page.events)) {
      return { valid: false, reason: 'page_invalid', computedHash: null, keyId: null }
    }
    if (!Number.isInteger(page.total) || page.total !== page.events.length) {
      return { valid: false, reason: 'page_total_mismatch', computedHash: null, keyId: null }
    }
    total += page.total
  }
  if (total !== pkg.totalEvents) {
    return { valid: false, reason: 'total_mismatch', computedHash: null, keyId: null }
  }

  const computedHash = createHash('sha256')
    .update(
      stableStringify({
        exportedAt: pkg.exportedAt,
        totalEvents: pkg.totalEvents,
        pages: pkg.pages,
      }),
    )
    .digest('hex')
  if (pkg.exportHash !== computedHash) {
    return { valid: false, reason: 'hash_mismatch', computedHash, keyId: null }
  }
  if (typeof pkg.publicSignature !== 'string' || !pkg.publicSignature) {
    return {
      valid: false,
      reason: 'public_signature_missing（老包只有 HMAC，需要服务端密钥）',
      computedHash,
      keyId: null,
    }
  }

  let publicKeyPem: string
  try {
    publicKeyPem = await readFile(publicKeyPath, 'utf8')
  } catch {
    return { valid: false, reason: 'public_key_unreadable', computedHash, keyId: null }
  }
  const keyId = keyIdOf(publicKeyPem)
  if (typeof pkg.publicKeyId === 'string' && pkg.publicKeyId !== keyId) {
    return { valid: false, reason: 'public_key_id_mismatch', computedHash, keyId }
  }
  if (!verifyPublicSignature(computedHash, pkg.publicSignature, publicKeyPem)) {
    return { valid: false, reason: 'public_signature_invalid', computedHash, keyId }
  }
  return { valid: true, reason: 'ok', computedHash, keyId }
}

function readArg(args: string[], name: string): string | undefined {
  const index = args.findIndex((arg) => arg === name)
  return index >= 0 ? args[index + 1] : undefined
}

async function main(): Promise<void> {
  const args = process.argv.slice(2)
  const packagePath = readArg(args, '--package') ?? args.find((arg) => !arg.startsWith('--'))
  if (!packagePath) {
    console.error('用法：verify-gen-ui-audit-export --package <导出 JSON> [--public-key <PEM>]')
    process.exit(2)
  }
  const publicKeyPath = readArg(args, '--public-key') ?? DEFAULT_PUBLIC_KEY
  const result = await verifyExportFile(packagePath, publicKeyPath)
  console.log(JSON.stringify(result, null, 2))
  process.exit(result.valid ? 0 : 1)
}

const invokedDirectly =
  process.argv[1]?.replace(/\\/g, '/').endsWith('verify-gen-ui-audit-export.ts') ?? false
if (invokedDirectly) {
  main().catch((error) => {
    console.error('[verify-gen-ui-audit-export] 失败:', error)
    process.exit(1)
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
