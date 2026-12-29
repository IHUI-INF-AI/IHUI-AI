// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  MagpieUpdateVerifyError,
  compareReleaseVersions,
  inspectMagpieUpdateInstall,
  normalizeEd25519PublicKey,
  parseSha256Sums,
  signedReleaseMessage,
  verifyDownloadedSha256,
  verifyReleaseSignature,
  verifySha256Digest,
  verifySignedRelease,
  verifyUpdatePush,
} from '../src/services/relay-magpie-update-verify.js'

const { publicKey, privateKey } = generateKeyPairSync('ed25519')
const pemPublic = String(publicKey.export({ format: 'pem', type: 'spki' }))
const rawPublic = (publicKey.export({ format: 'der', type: 'spki' }) as Buffer)
  .subarray(12)
  .toString('base64')

function signText(text: string): string {
  return sign(null, Buffer.from(text, 'utf8'), privateKey).toString('base64')
}

function buildRelease(version: string, files: Record<string, string>) {
  const checksums = Object.entries(files)
    .map(([name, content]) => `${createHash('sha256').update(content).digest('hex')}  ${name}`)
    .join('\n')
  return {
    version,
    checksums,
    signature: signText(signedReleaseMessage(version, checksums)),
    publicKey: rawPublic,
  }
}

describe('Magpie 签名更新包校验（第 197 批）', () => {
  it('解析 SHA256SUMS 并拒绝非法行、重复文件名与路径穿越', () => {
    const hash = 'a'.repeat(64)
    expect(
      parseSha256Sums(`${hash}  magpie-linux-amd64\n${'B'.repeat(64)} *magpie-mac.zip\n`),
    ).toEqual([
      { file: 'magpie-linux-amd64', sha256: hash },
      { file: 'magpie-mac.zip', sha256: 'b'.repeat(64) },
    ])
    expect(() => parseSha256Sums('')).toThrow(MagpieUpdateVerifyError)
    expect(() => parseSha256Sums('not-a-hash  file')).toThrow(/无法解析/)
    expect(() => parseSha256Sums(`${hash}  ../evil`)).toThrow(/文件名不合法/)
    expect(() => parseSha256Sums(`${hash}  dir/file`)).toThrow(/文件名不合法/)
    expect(() => parseSha256Sums(`${hash}  same\n${hash}  same`)).toThrow(/重复/)
  })

  it('Ed25519 公钥同时接受 PEM 与 32 字节裸公钥，并拒绝其他格式', () => {
    expect(normalizeEd25519PublicKey(pemPublic).asymmetricKeyType).toBe('ed25519')
    expect(normalizeEd25519PublicKey(rawPublic).asymmetricKeyType).toBe('ed25519')
    expect(() => normalizeEd25519PublicKey('')).toThrow(/缺少更新验签公钥/)
    expect(() => normalizeEd25519PublicKey('abc')).toThrow(/32 字节/)
  })

  it('签名绑定版本号：同一个清单换版本号立即验签失败', () => {
    const release = buildRelease('0.1.4100', { 'magpie-linux': 'binary-v2' })
    expect(
      verifyReleaseSignature(
        signedReleaseMessage('0.1.4100', release.checksums),
        release.signature,
        release.publicKey,
      ),
    ).toBe(true)
    expect(
      verifyReleaseSignature(
        signedReleaseMessage('0.1.4101', release.checksums),
        release.signature,
        release.publicKey,
      ),
    ).toBe(false)
    expect(verifyReleaseSignature('x', 'not-base64', release.publicKey)).toBe(false)
    expect(verifyReleaseSignature('x', '', release.publicKey)).toBe(false)
  })

  it('签名清单校验返回全部条目，并可指定必须存在且带正确 sha256 的文件', () => {
    const release = buildRelease('0.1.4100', {
      'magpie-linux': 'binary-v2',
      'magpie-windows.exe': 'exe-v2',
    })
    const verified = verifySignedRelease({ ...release, file: 'magpie-linux' })
    expect(verified.ok).toBe(true)
    expect(verified.files).toBe(2)
    expect(verified.selected?.sha256).toBe(createHash('sha256').update('binary-v2').digest('hex'))
    expect(() => verifySignedRelease({ ...release, version: '' })).toThrow(/缺少发布版本号/)
    expect(() => verifySignedRelease({ ...release, file: 'missing-file' })).toThrow(
      /不存在目标文件/,
    )
    expect(() =>
      verifySignedRelease({ ...release, signature: Buffer.alloc(64).toString('base64') }),
    ).toThrow(/签名校验失败/)
  })

  it('版本比较支持前导 v、三段数字，并拒绝非法版本号', () => {
    expect(compareReleaseVersions('0.1.4100', '0.1.4099')).toBeGreaterThan(0)
    expect(compareReleaseVersions('v1.28.9', '1.29.0')).toBeLessThan(0)
    expect(compareReleaseVersions('1.28.6', 'v1.28.6')).toBe(0)
    expect(compareReleaseVersions('1.28.6-beta.1', '1.28.6')).toBe(0)
    expect(() => compareReleaseVersions('1.28', '1.28.6')).toThrow(/版本号格式不合法/)
    expect(() => compareReleaseVersions('latest', '1.28.6')).toThrow(/版本号格式不合法/)
  })

  it('推送更新要求版本更新且文件在签名清单内，成功返回该文件 sha256', () => {
    const release = buildRelease('0.1.4100', { 'magpie-linux': 'binary-v2' })
    const result = verifyUpdatePush({
      ...release,
      currentVersion: '0.1.4099',
      file: 'magpie-linux',
    })
    expect(result).toEqual({
      ok: true,
      version: '0.1.4100',
      file: 'magpie-linux',
      sha256: createHash('sha256').update('binary-v2').digest('hex'),
      files: 1,
    })
    expect(() =>
      verifyUpdatePush({ ...release, currentVersion: '0.1.4100', file: 'magpie-linux' }),
    ).toThrow(/不高于当前版本/)
    expect(() =>
      verifyUpdatePush({ ...release, currentVersion: '0.1.4101', file: 'magpie-linux' }),
    ).toThrow(/不高于当前版本/)
    expect(() =>
      verifyUpdatePush({ ...release, currentVersion: '', file: 'magpie-linux' }),
    ).toThrow(/缺少当前版本号/)
    expect(() => verifyUpdatePush({ ...release, currentVersion: '0.1.4099', file: '' })).toThrow(
      /缺少要安装的文件名/,
    )
  })

  it('下载字节 SHA-256 核对严格匹配，非法期望值判失败', () => {
    const bytes = Buffer.from('downloaded-release-bytes')
    const digest = createHash('sha256').update(bytes).digest('hex')
    expect(verifyDownloadedSha256(bytes, digest)).toBe(true)
    expect(verifyDownloadedSha256(bytes, digest.toUpperCase())).toBe(true)
    expect(verifyDownloadedSha256(bytes, 'f'.repeat(64))).toBe(false)
    expect(verifyDownloadedSha256(bytes, 'not-a-hash')).toBe(false)
    expect(verifySha256Digest(digest, digest.toUpperCase())).toBe(true)
    expect(verifySha256Digest(digest, 'f'.repeat(64))).toBe(false)
    expect(verifySha256Digest('not-a-hash', digest)).toBe(false)
  })

  it('安装形态检测：容器/包管理器/源码树/不可写分别拒绝，发布目录可写才允许', () => {
    const cleanEnv = {} as NodeJS.ProcessEnv
    expect(
      inspectMagpieUpdateInstall({
        env: { KUBERNETES_SERVICE_HOST: '10.0.0.1' } as NodeJS.ProcessEnv,
        appDir: '/opt/magpie',
        hasFile: () => false,
        canWrite: () => true,
      }),
    ).toEqual({ supported: false, mode: 'container', why: 'container' })
    expect(
      inspectMagpieUpdateInstall({
        env: {
          MAGPIE_PACKAGE_MANAGER: 'brew',
          MAGPIE_UPDATE_COMMAND: 'brew upgrade magpie',
        } as NodeJS.ProcessEnv,
        appDir: '/opt/magpie',
        hasFile: () => false,
        canWrite: () => true,
      }),
    ).toEqual({
      supported: false,
      mode: 'package',
      why: 'package',
      manager: 'brew',
      command: 'brew upgrade magpie',
    })
    expect(
      inspectMagpieUpdateInstall({
        env: cleanEnv,
        appDir: '/opt/magpie',
        hasFile: (p) => p.endsWith('.git'),
        canWrite: () => true,
      }),
    ).toEqual({ supported: false, mode: 'source', why: 'source' })
    expect(
      inspectMagpieUpdateInstall({
        env: cleanEnv,
        appDir: '/opt/magpie',
        hasFile: () => false,
        canWrite: () => false,
      }),
    ).toEqual({ supported: false, mode: 'not-writable', why: 'not-writable' })
    expect(
      inspectMagpieUpdateInstall({
        env: cleanEnv,
        appDir: '/opt/magpie',
        hasFile: () => false,
        canWrite: () => true,
      }),
    ).toEqual({ supported: true, mode: 'release' })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
