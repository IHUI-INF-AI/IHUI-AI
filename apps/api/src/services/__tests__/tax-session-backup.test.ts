// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  TAX_SESSION_BACKUP_VERSION,
  readAllAccountBackups,
  readTaxSessionBackup,
  sanitizeCredentialsForBackup,
  writeAccountBackup,
  writeTaxSessionBackup,
  type TaxSessionBackupData,
} from '../tax-session-backup.js'

const dirs: string[] = []

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

describe('税局会话独立保活加密备份', () => {
  it('只保留续期必需的 Cookie 与单位信息，不落密码和页面存储', () => {
    const clean = sanitizeCredentialsForBackup({
      loginName: '13800000000',
      password: 'super-secret',
      nsrsbh: '91220100MAE51LM0XE',
      companyName: '示例公司',
      cookies: [{ name: 'tpass_x', value: 'token-value', domain: '.chinatax.gov.cn', path: '/', expires: 2112933425 }],
      localStorage: { xwcj_tpass_token: 'tpass_x' },
    })
    expect(clean.loginName).toBe('')
    expect(clean.password).toBe('')
    expect(clean.localStorage).toBeUndefined()
    expect(clean.cookies?.[0]?.value).toBe('token-value')
    expect(clean.companyName).toBe('示例公司')
  })

  it('AES-GCM 加密落盘、可解密回读，错账号/篡改密文返回 null', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ihui-tax-backup-'))
    dirs.push(dir)
    const file = join(dir, 'session.enc')
    const data: TaxSessionBackupData = {
      version: TAX_SESSION_BACKUP_VERSION,
      accountKey: 'admin',
      updatedAt: new Date().toISOString(),
      lastOkAt: new Date().toISOString(),
      credentials: {
        loginName: '',
        password: '',
        nsrsbh: '91220100MAE51LM0XE',
        cookies: [{ name: 'tpass_x', value: 'token-value', domain: '.chinatax.gov.cn', path: '/' }],
      },
    }
    writeTaxSessionBackup(file, data)
    const raw = readFileSync(file, 'utf8')
    expect(raw).not.toContain('token-value')
    expect(raw).not.toContain('91220100MAE51LM0XE')
    const got = readTaxSessionBackup(file, 'admin')
    expect(got?.credentials.cookies?.[0]?.value).toBe('token-value')
    expect(readTaxSessionBackup(file, 'other-user')).toBeNull()
    writeFileSync(file, raw.replace(/"ciphertext":"[^"]+"/, '"ciphertext":"AAAA"'), 'utf8')
    expect(readTaxSessionBackup(file, 'admin')).toBeNull()
  })

  it('多账号备份目录可分别读写，损坏文件不影响其它账号恢复', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ihui-tax-account-backups-'))
    dirs.push(dir)
    for (const [accountKey, cookieName] of [
      ['admin', 'tpass_admin'],
      ['user:42', 'tpass_user42'],
    ] as const) {
      writeAccountBackup(dir, {
        version: TAX_SESSION_BACKUP_VERSION,
        accountKey,
        updatedAt: new Date().toISOString(),
        lastOkAt: new Date().toISOString(),
        credentials: {
          loginName: '',
          password: '',
          nsrsbh: '',
          cookies: [{ name: cookieName, value: 'value-' + accountKey, domain: '.chinatax.gov.cn', path: '/' }],
        },
      })
    }
    const loaded = readAllAccountBackups(dir)
    expect(loaded.map((x) => x.accountKey).sort()).toEqual(['admin', 'user:42'])
    writeFileSync(join(dir, 'acct-broken.enc'), 'not-a-valid-backup', 'utf8')
    expect(readAllAccountBackups(dir).map((x) => x.accountKey).sort()).toEqual(['admin', 'user:42'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
