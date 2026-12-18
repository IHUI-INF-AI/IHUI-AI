// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 税局会话独立保活的本地加密备份（2026-12-18 加固）。
 *
 * 立因：独立保活进程此前每轮都要先从数据库读号池凭据。数据库维护/崩溃/重启若超过
 * 税局会话空闲超时，保活就会因为「读不到 Cookie」而中断，会话照样被税局清掉。
 * 本模块把最新 Cookie 以现有 AES-256-GCM 凭据密钥加密落到本机运行目录：
 *   - 只在独立保活进程使用，不暴露任何解密出口；
 *   - 只存续期必需的 Cookie 与单位信息，不落账号密码与页面 localStorage；
 *   - 数据库不可用时，保活进程用这份密文继续调用税局接口滑动续期，数据库恢复后再回写。
 */
import { createHash } from 'node:crypto'
import { chmodSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { decryptJSON, encryptJSON, type EncryptedPayload } from '../utils/crypto.js'
import type { TaxCookie } from './tax-session-renewal.js'
import type { TaxCredentials } from './tax-session-vault.js'

export const TAX_SESSION_BACKUP_VERSION = 1

export interface TaxSessionBackupData {
  version: number
  accountKey: string
  updatedAt: string
  lastOkAt: string | null
  credentials: TaxCredentials
}

/** 只保留续期探针必需的登录态材料，不把账号密码/页面存储写进备份。 */
export function sanitizeCredentialsForBackup(creds: TaxCredentials): TaxCredentials {
  const cookies: TaxCookie[] = (creds.cookies ?? [])
    .filter((c) => c && typeof c.name === 'string' && c.name.trim() && typeof c.value === 'string')
    .map((c) => ({
      name: c.name,
      value: c.value,
      ...(c.domain ? { domain: c.domain } : {}),
      ...(c.path ? { path: c.path } : {}),
      ...(typeof c.expires === 'number' && Number.isFinite(c.expires) && c.expires > 0
        ? { expires: c.expires }
        : {}),
    }))
  return {
    loginName: '',
    password: '',
    nsrsbh: creds.nsrsbh ?? '',
    ...(creds.djxh ? { djxh: creds.djxh } : {}),
    ...(creds.companyName ? { companyName: creds.companyName } : {}),
    ...(creds.loginPerson ? { loginPerson: creds.loginPerson } : {}),
    ...(creds.identityType ? { identityType: creds.identityType } : {}),
    ...(creds.bureauName ? { bureauName: creds.bureauName } : {}),
    ...(creds.token ? { token: creds.token } : {}),
    cookies,
    ...(creds.savedAt ? { savedAt: creds.savedAt } : {}),
  }
}

export function writeTaxSessionBackup(file: string, data: TaxSessionBackupData): void {
  mkdirSync(dirname(file), { recursive: true })
  const payload = JSON.stringify(encryptJSON(data))
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, payload, { encoding: 'utf8', mode: 0o600 })
  renameSync(tmp, file)
  try {
    chmodSync(file, 0o600)
  } catch {
    // Windows 不完整支持 POSIX mode，文件目录 ACL 与 AES-GCM 密文仍保护内容
  }
}

export function readTaxSessionBackup(file: string, accountKey?: string): TaxSessionBackupData | null {
  try {
    const raw = readFileSync(file, 'utf8')
    const enc = JSON.parse(raw) as EncryptedPayload
    if (!enc || typeof enc !== 'object' || !enc.ciphertext || !enc.iv || !enc.tag) return null
    const data = decryptJSON(enc) as TaxSessionBackupData
    if (!data || data.version !== TAX_SESSION_BACKUP_VERSION) return null
    if (accountKey && data.accountKey !== accountKey) return null
    if (!data.credentials || !Array.isArray(data.credentials.cookies) || !data.credentials.cookies.length) {
      return null
    }
    return data
  } catch {
    return null
  }
}

/** 多账号离线备份目录内文件名：只暴露账号键的哈希，不把用户标识直接写进文件名。 */
export function accountBackupFileName(accountKey: string): string {
  return `acct-${createHash('sha256').update(accountKey).digest('hex').slice(0, 24)}.enc`
}

/** 为单个账号写入客户专属加密备份（用于数据库不可用时继续维持该账号会话）。 */
export function writeAccountBackup(dir: string, data: TaxSessionBackupData): string {
  mkdirSync(dir, { recursive: true })
  const file = join(dir, accountBackupFileName(data.accountKey))
  writeTaxSessionBackup(file, data)
  return file
}

/** 读取目录下所有可解密且结构完整的账号备份；损坏或无法解密的文件直接跳过。 */
export function readAllAccountBackups(dir: string): TaxSessionBackupData[] {
  try {
    const out: TaxSessionBackupData[] = []
    for (const name of readdirSync(dir)) {
      if (!name.endsWith('.enc')) continue
      const item = readTaxSessionBackup(join(dir, name))
      if (item && accountBackupFileName(item.accountKey) === name) out.push(item)
    }
    return out
  } catch {
    return []
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
