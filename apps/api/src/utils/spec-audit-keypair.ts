// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成式 UI 审计的 Ed25519 验签密钥（第三十二轮）。
 *
 * HMAC 是共享密钥：能验签的人也能重签，且公开验签必须把密钥交出去。
 * 这里补一对非对称密钥，私钥只在 API 进程里用来签事件/导出包，公钥可公开；
 * 公开验签/离线 CLI 只需要公钥，不用接触 HMAC secret。
 *
 * 私钥默认放 apps/api/.audit-keys/ed25519-private.pem（0600），可用
 * GEN_UI_AUDIT_KEY_DIR 改目录，或 GEN_UI_AUDIT_ED25519_PRIVATE_KEY 直接注入 PEM。
 * 私钥文件仍在本机，不是 HSM/KMS；能拿整个文件系统的人仍可替换密钥。
 */
import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign as cryptoSign,
  verify as cryptoVerify,
  type KeyObject,
} from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const PUBLIC_SIGNATURE_PREFIX = 'ed25519:'

interface AuditKeyPair {
  privateKey: KeyObject
  publicKey: KeyObject
  publicKeyPem: string
  keyId: string
}

let cached: AuditKeyPair | null = null

function keyDir(): string {
  return process.env.GEN_UI_AUDIT_KEY_DIR?.trim() || join(process.cwd(), '.audit-keys')
}

function keyIdOf(publicKey: KeyObject): string {
  const der = publicKey.export({ type: 'spki', format: 'der' })
  return createHash('sha256').update(der).digest('hex').slice(0, 16)
}

function loadKeyPair(): AuditKeyPair {
  const injected = process.env.GEN_UI_AUDIT_ED25519_PRIVATE_KEY?.trim()
  if (injected) {
    const privateKey = injected.includes('BEGIN')
      ? createPrivateKey(injected)
      : createPrivateKey({
          key: Buffer.from(injected, 'base64'),
          format: 'der',
          type: 'pkcs8',
        })
    const publicKey = createPublicKey(privateKey)
    return {
      privateKey,
      publicKey,
      publicKeyPem: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
      keyId: keyIdOf(publicKey),
    }
  }

  const dir = keyDir()
  const privatePath = join(dir, 'ed25519-private.pem')
  const publicPath = join(dir, 'ed25519-public.pem')
  let privateKey: KeyObject
  let publicKey: KeyObject
  try {
    privateKey = createPrivateKey(readFileSync(privatePath, 'utf8'))
    publicKey = createPublicKey(readFileSync(publicPath, 'utf8'))
  } catch {
    mkdirSync(dir, { recursive: true })
    const pair = generateKeyPairSync('ed25519')
    privateKey = pair.privateKey
    publicKey = pair.publicKey
    writeFileSync(privatePath, privateKey.export({ type: 'pkcs8', format: 'pem' }), {
      encoding: 'utf8',
      mode: 0o600,
    })
    writeFileSync(publicPath, publicKey.export({ type: 'spki', format: 'pem' }), {
      encoding: 'utf8',
      mode: 0o644,
    })
  }

  return {
    privateKey,
    publicKey,
    publicKeyPem: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    keyId: keyIdOf(publicKey),
  }
}

function getKeyPair(): AuditKeyPair {
  if (!cached) cached = loadKeyPair()
  return cached
}

export interface AuditPublicKeyInfo {
  algorithm: 'ed25519'
  keyId: string
  publicKeyPem: string
}

export function getAuditPublicKeyInfo(): AuditPublicKeyInfo {
  const pair = getKeyPair()
  return { algorithm: 'ed25519', keyId: pair.keyId, publicKeyPem: pair.publicKeyPem }
}

export function signEd25519(hash: string): string | null {
  try {
    const pair = getKeyPair()
    const signature = cryptoSign(null, Buffer.from(hash, 'utf8'), pair.privateKey)
    return `${PUBLIC_SIGNATURE_PREFIX}${signature.toString('base64url')}`
  } catch {
    return null
  }
}

export function verifyEd25519(hash: string, signature: string | null | undefined): boolean {
  if (!signature || !signature.startsWith(PUBLIC_SIGNATURE_PREFIX)) return false
  try {
    const pair = getKeyPair()
    const raw = Buffer.from(signature.slice(PUBLIC_SIGNATURE_PREFIX.length), 'base64url')
    return cryptoVerify(null, Buffer.from(hash, 'utf8'), pair.publicKey, raw)
  } catch {
    return false
  }
}

export function verifyEd25519WithKey(
  hash: string,
  signature: string | null | undefined,
  publicKeyPem: string,
): boolean {
  if (!signature || !signature.startsWith(PUBLIC_SIGNATURE_PREFIX)) return false
  try {
    const raw = Buffer.from(signature.slice(PUBLIC_SIGNATURE_PREFIX.length), 'base64url')
    return cryptoVerify(null, Buffer.from(hash, 'utf8'), createPublicKey(publicKeyPem), raw)
  } catch {
    return false
  }
}

export function auditPublicSignaturePrefix(): string {
  return PUBLIC_SIGNATURE_PREFIX
}

/** 测试用：清掉进程内缓存，让下次读取新的 GEN_UI_AUDIT_KEY_DIR */
export function resetAuditKeyPairCache(): void {
  cached = null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
