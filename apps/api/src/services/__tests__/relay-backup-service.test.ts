type RequestInfo = Parameters<typeof fetch>[0]
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'
import {
  MASKED_SECRET,
  RELAY_BACKUP_PAYLOAD_SCHEMA,
  backupChecksum,
  decryptBackupEnvelope,
  encryptBackupPayload,
  isEncryptedBackupEnvelope,
  maskBackupConfig,
  readRemoteBackupContentForTest,
  validateBackupPayload,
  writeRemoteBackupContentForTest,
} from '../relay-backup-service.js'

const FAST_ITERATIONS = 10_000

describe('信封加密(PBKDF2 + AES-256-GCM)', () => {
  it('加密再解密还原原文;同一输入两次加密密文不同(随机盐/IV)', () => {
    const payload = {
      schema: RELAY_BACKUP_PAYLOAD_SCHEMA,
      version: 1,
      routingGroups: [{ slug: 'coder' }],
    }
    const a = encryptBackupPayload(payload, 's3cret-pass', FAST_ITERATIONS)
    const b = encryptBackupPayload(payload, 's3cret-pass', FAST_ITERATIONS)
    expect(a.ciphertext).not.toBe(b.ciphertext)
    expect(a.kdf.salt).not.toBe(b.kdf.salt)
    expect(isEncryptedBackupEnvelope(a)).toBe(true)
    expect(decryptBackupEnvelope(a, 's3cret-pass')).toEqual(payload)
    expect(backupChecksum(a)).toHaveLength(64)
  })

  it('口令错误 / 密文被改 → 解密失败', () => {
    const envelope = encryptBackupPayload({ ok: true }, 'right-pass', FAST_ITERATIONS)
    expect(() => decryptBackupEnvelope(envelope, 'wrong-pass')).toThrow('BACKUP_DECRYPT_FAILED')
    const tampered = {
      ...envelope,
      ciphertext: Buffer.from('tampered-content').toString('base64'),
    }
    expect(() => decryptBackupEnvelope(tampered, 'right-pass')).toThrow('BACKUP_DECRYPT_FAILED')
  })

  it('口令少于 6 位与非法信封被拒', () => {
    expect(() => encryptBackupPayload({}, '12345')).toThrow('BACKUP_PASSPHRASE_TOO_SHORT')
    expect(() => decryptBackupEnvelope({ format: 'nope' }, 's3cret-pass')).toThrow(
      'BACKUP_INVALID_ENVELOPE',
    )
    expect(isEncryptedBackupEnvelope(null)).toBe(false)
  })
})

describe('备份内容校验与敏感字段掩码', () => {
  it('validateBackupPayload 归一字段并补齐默认值', () => {
    const payload = validateBackupPayload({
      schema: RELAY_BACKUP_PAYLOAD_SCHEMA,
      version: 1,
      routingGroups: [
        {
          slug: 'coder',
          strategy: 'order',
          members: [{ model: 'claude-opus-5-5' }, { model: 'gpt-5.1', weight: 3, priority: 2 }],
        },
      ],
      hiddenAutoGroups: ['deepseek-v3', 123],
    })
    expect(payload.routingGroups[0]?.stays).toBe('auto')
    expect(payload.routingGroups[0]?.enabled).toBe(true)
    expect(payload.routingGroups[0]?.rules).toEqual([])
    expect(payload.routingGroups[0]?.members[0]).toEqual({
      model: 'claude-opus-5-5',
      weight: 1,
      priority: 0,
      enabled: true,
    })
    expect(payload.hiddenAutoGroups).toEqual(['deepseek-v3'])
  })

  it('结构不对直接拒绝', () => {
    expect(() => validateBackupPayload({ schema: 'other' })).toThrow('BACKUP_INVALID_PAYLOAD')
    expect(() =>
      validateBackupPayload({ schema: RELAY_BACKUP_PAYLOAD_SCHEMA, routingGroups: [{}] }),
    ).toThrow('BACKUP_INVALID_PAYLOAD')
  })

  it('maskBackupConfig 只遮密钥类字段', () => {
    const masked = maskBackupConfig({
      url: 'https://dav.example.com',
      password: 'pw',
      token: 'ghp_xxx',
      passphrase: 'backup-pass',
      bucket: 'b',
    })
    expect(masked['url']).toBe('https://dav.example.com')
    expect(masked['bucket']).toBe('b')
    expect(masked['password']).toBe(MASKED_SECRET)
    expect(masked['token']).toBe(MASKED_SECRET)
    expect(masked['passphrase']).toBe(MASKED_SECRET)
  })
})

describe('远端存储协议(注入假 fetch)', () => {
  it('WebDAV:PUT 带 Basic 认证到指定路径,GET 读回原文', async () => {
    const calls: Array<{ url: string; init: RequestInit | undefined }> = []
    const fakeFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init })
      if (init?.method === 'PUT') return new Response('', { status: 201 })
      return new Response('{"format":"ihui-relay-backup"}', { status: 200 })
    }) as unknown as typeof fetch
    const config = {
      url: 'https://dav.example.com/backups/',
      path: 'nested/relay.enc.json',
      username: 'u',
      password: 'p',
    }
    await writeRemoteBackupContentForTest('webdav', config, '{"a":1}', fakeFetch)
    expect(calls[0]?.url).toBe('https://dav.example.com/backups/nested/relay.enc.json')
    expect(calls[0]?.init?.method).toBe('PUT')
    expect((calls[0]?.init?.headers as Record<string, string>)['authorization']).toMatch(/^Basic /)
    const got = await readRemoteBackupContentForTest('webdav', config, fakeFetch)
    expect(got).toBe('{"format":"ihui-relay-backup"}')
  })

  it('WebDAV:GET 404 视为远端还没有备份', async () => {
    const fakeFetch = vi.fn(
      async () => new Response('', { status: 404 }),
    ) as unknown as typeof fetch
    const got = await readRemoteBackupContentForTest(
      'webdav',
      { url: 'https://dav.example.com', path: 'x.json' },
      fakeFetch,
    )
    expect(got).toBeNull()
  })

  it('S3:PUT 走 SigV4 签名头,GET 404 返回 null', async () => {
    const seen: Array<{ headers: Record<string, string>; url: string }> = []
    const fakeFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      seen.push({ url: String(input), headers: (init?.headers ?? {}) as Record<string, string> })
      return new Response('', { status: init?.method === 'PUT' ? 200 : 404 })
    }) as unknown as typeof fetch
    const config = {
      endpoint: 'https://s3.us-east-1.example.com',
      region: 'us-east-1',
      bucket: 'my-bucket',
      key: 'backup/relay.enc.json',
      accessKeyId: 'AKIAEXAMPLE',
      secretAccessKey: 'secret',
    }
    await writeRemoteBackupContentForTest('s3', config, '{"a":1}', fakeFetch)
    expect(seen[0]?.url).toBe('https://s3.us-east-1.example.com/my-bucket/backup/relay.enc.json')
    expect(seen[0]?.headers['authorization']).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIAEXAMPLE\//)
    expect(seen[0]?.headers['x-amz-content-sha256']).toHaveLength(64)
    const got = await readRemoteBackupContentForTest('s3', config, fakeFetch)
    expect(got).toBeNull()
  })

  it('Azure Blob:PUT 带 SAS 与 BlockBlob 头', async () => {
    const fakeFetch = vi.fn(
      async () => new Response('', { status: 201 }),
    ) as unknown as typeof fetch
    const config = {
      account: 'myacct',
      container: 'cfg',
      blob: 'relay.enc.json',
      sasToken: '?sv=2022&sig=abc',
    }
    await writeRemoteBackupContentForTest('azure', config, '{"a":1}', fakeFetch)
    const call = (fakeFetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ]
    expect(call[0]).toBe('https://myacct.blob.core.windows.net/cfg/relay.enc.json?sv=2022&sig=abc')
    expect((call[1].headers as Record<string, string>)['x-ms-blob-type']).toBe('BlockBlob')
  })

  it('GitHub:先 GET 取 sha 再 PUT(base64 内容 + sha)', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = []
    const fakeFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const reqInit = init ?? {}
      calls.push({ url, init: reqInit })
      if (reqInit.method === 'GET') {
        return new Response(JSON.stringify({ sha: 'old-sha' }), { status: 200 })
      }
      return new Response(JSON.stringify({ content: { sha: 'new' } }), { status: 200 })
    }) as unknown as typeof fetch
    const config = {
      token: 'ghp_x',
      owner: 'ihui',
      repo: 'cfg',
      path: 'relay/backup.enc.json',
      branch: 'main',
    }
    await writeRemoteBackupContentForTest('github', config, '{"a":1}', fakeFetch)
    const put = calls.find((c) => c.init.method === 'PUT')
    expect(put?.url).toBe('https://api.github.com/repos/ihui/cfg/contents/relay/backup.enc.json')
    const body = JSON.parse(String(put?.init.body)) as Record<string, unknown>
    expect(body['sha']).toBe('old-sha')
    expect(body['branch']).toBe('main')
    expect(Buffer.from(String(body['content']), 'base64').toString('utf8')).toBe('{"a":1}')
  })

  it('GitHub:GET 远端文件解 base64 返回原文', async () => {
    const content = Buffer.from('{"hello":"world"}', 'utf8').toString('base64')
    const fakeFetch = vi.fn(
      async () => new Response(JSON.stringify({ content, encoding: 'base64' }), { status: 200 }),
    ) as unknown as typeof fetch
    const got = await readRemoteBackupContentForTest(
      'github',
      { token: 't', owner: 'o', repo: 'r', path: 'p.json' },
      fakeFetch,
    )
    expect(got).toBe('{"hello":"world"}')
  })

  it('未配置远端存储或缺少必填项时报对应错误', async () => {
    const fakeFetch = vi.fn() as unknown as typeof fetch
    await expect(writeRemoteBackupContentForTest('none', {}, '{}', fakeFetch)).rejects.toThrow(
      'BACKUP_PROVIDER_NOT_CONFIGURED',
    )
    await expect(writeRemoteBackupContentForTest('webdav', {}, '{}', fakeFetch)).rejects.toThrow(
      'BACKUP_CONFIG_MISSING:url',
    )
    await expect(
      writeRemoteBackupContentForTest('github', { token: 't' }, '{}', fakeFetch),
    ).rejects.toThrow('BACKUP_CONFIG_MISSING:owner')
  })
})
