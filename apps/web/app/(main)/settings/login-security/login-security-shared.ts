// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


export const REMEMBER_DAYS = 30

/* ============ MFA 类型 ============ */

export interface MfaStatusData {
  enabled: boolean
  enabledAt: string | null
  backupCodesRemaining: number
}

export interface MfaSetupData {
  secret: string
  qrUri: string
  qrDataUrl: string
}

/* ============ Passkey 类型 ============ */

/**
 * 后端 /api/auth/passkey/register/options 返回的选项 JSON 形态。
 * @simplewebauthn/server 生成的 options 中 challenge / user.id /
 * excludeCredentials[].id 均为 base64url 字符串,navigator.credentials.create
 * 需要 BufferSource,故前端需在传入前转换。
 */
export interface PasskeyRegistrationOptionsJSON {
  rp?: { name?: string; id?: string }
  user?: { id: string; name?: string; displayName?: string }
  challenge: string
  pubKeyCredParams?: Array<{ type: string; alg: number }>
  timeout?: number
  attestation?: string
  excludeCredentials?: Array<{ id: string; type: string; transports?: string[] }>
  authenticatorSelection?: {
    authenticatorAttachment?: string
    residentKey?: string
    requireResidentKey?: boolean
    userVerification?: string
  }
  extensions?: Record<string, unknown>
}

export interface PasskeyRegisterOptionsData {
  options: PasskeyRegistrationOptionsJSON
  challengeId: string
}

/** navigator.credentials.create 结果的 JSON 可序列化形态(转发给 register/verify)。 */
export interface SerializedRegistrationCredential {
  id: string
  rawId: string
  type: string
  response: {
    clientDataJSON: string
    attestationObject: string
    transports: string[]
  }
  clientExtensionResults: AuthenticationExtensionsClientOutputs
}

export interface PasskeyRegisterVerifyData {
  verified: boolean
  credentialId: string
}

/** GET /api/auth/passkey/credentials 返回的展示项(服务端只回以下字段)。 */
export interface PasskeyCredentialItem {
  id: string
  name: string | null
  deviceType: string | null
  createdAt: string
  lastUsedAt: string | null
}

/* ============ WebAuthn 编码辅助 ============ */

/** base64url 字符串 → Uint8Array(challenge / credentialId 等需在 create 前转换)。 */
export function base64urlToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
  const binary = atob(padded)
  const bytes = new Uint8Array(new ArrayBuffer(binary.length))
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** Uint8Array → base64url 字符串(create 结果序列化时用)。 */
export function uint8ArrayToBase64url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** 后端 JSON 选项 → navigator.credentials.create 所需的 PublicKeyCredentialCreationOptions。 */
export function toPublicKeyCredentialCreationOptions(
  json: PasskeyRegistrationOptionsJSON,
): PublicKeyCredentialCreationOptions {
  const options: PublicKeyCredentialCreationOptions = {
    rp: (json.rp ?? { name: '', id: window.location.hostname }) as PublicKeyCredentialRpEntity,
    user: {
      id: base64urlToUint8Array(json.user?.id ?? ''),
      name: json.user?.name ?? '',
      displayName: json.user?.displayName ?? '',
    },
    challenge: base64urlToUint8Array(json.challenge),
    pubKeyCredParams: (json.pubKeyCredParams ?? []) as PublicKeyCredentialParameters[],
    excludeCredentials: (json.excludeCredentials ?? []).map((c) => ({
      type: 'public-key' as const,
      id: base64urlToUint8Array(c.id),
      ...(c.transports ? { transports: c.transports as AuthenticatorTransport[] } : {}),
    })),
  }
  if (json.timeout !== undefined) options.timeout = json.timeout
  if (json.attestation) options.attestation = json.attestation as AttestationConveyancePreference
  if (json.authenticatorSelection) {
    options.authenticatorSelection = json.authenticatorSelection as AuthenticatorSelectionCriteria
  }
  if (json.extensions) options.extensions = json.extensions as AuthenticationExtensionsClientInputs
  return options
}

/** 将 create 返回的 PublicKeyCredential 序列化为后端可解析的 JSON 形态。 */
export function serializeRegistrationCredential(
  cred: PublicKeyCredential,
): SerializedRegistrationCredential {
  const att = cred.response as AuthenticatorAttestationResponse
  return {
    id: cred.id,
    rawId: uint8ArrayToBase64url(new Uint8Array(cred.rawId)),
    type: cred.type,
    response: {
      clientDataJSON: uint8ArrayToBase64url(new Uint8Array(att.clientDataJSON)),
      attestationObject: uint8ArrayToBase64url(new Uint8Array(att.attestationObject)),
      transports: typeof att.getTransports === 'function' ? att.getTransports() : [],
    },
    clientExtensionResults: cred.getClientExtensionResults(),
  }
}

/** 时间展示:ISO → 本地可读格式。 */
export function formatDateTime(value: string): string {
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString()
}

/**
 * 通行密钥展示名:注册时给后端一个能认出设备的标签,
 * 否则多条凭证在列表里全是"未命名设备",丢设备时根本不知道该删哪条。
 * 只用 UA 里的大类信息(平台 + 浏览器),不采集任何指纹级细节。
 */
export function guessDeviceLabel(): string {
  if (typeof navigator === 'undefined') return ''
  const ua = navigator.userAgent
  const platform = /Windows|Macintosh|Linux|Android|iPhone|iPad/i.exec(ua)?.[0] ?? ''
  const browser = /Edg|Chrome|Firefox|Safari/i.exec(ua)?.[0] ?? ''
  return [platform, browser].filter(Boolean).join(' · ').slice(0, 100)
}
