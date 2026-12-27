// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  applyMagpieUpdatePush,
  downloadMagpieUpdateArtifact,
  fetchMagpieReleaseManifest,
  getMagpieUpdateRestartStatus,
  MagpieUpdateInstallError,
  resetMagpieUpdateInstallForTest,
  shouldRestartWhenIdle,
  type MagpieUpdateFetch,
} from '../src/services/relay-magpie-update-install.js'
import {
  beginGatewayRequest,
  endGatewayRequest,
  resetGatewayConcurrencyForTest,
} from '../src/services/relay-magpie-concurrency.js'
import {
  MagpieUpdateVerifyError,
  signedReleaseMessage,
} from '../src/services/relay-magpie-update-verify.js'

const { publicKey, privateKey } = generateKeyPairSync('ed25519')
const rawPublic = (publicKey.export({ format: 'der', type: 'spki' }) as Buffer)
  .subarray(12)
  .toString('base64')

function sha256(content: string | Buffer): string {
  return createHash('sha256').update(content).digest('hex')
}

function buildRelease(version: string, files: Record<string, string>) {
  const checksums = Object.entries(files)
    .map(([name, content]) => `${sha256(content)}  ${name}`)
    .join('\n')
  const signature = sign(
    null,
    Buffer.from(signedReleaseMessage(version, checksums), 'utf8'),
    privateKey,
  ).toString('base64')
  return { version, checksums, signature }
}

function fakeFetch(
  routes: Record<
    string,
    { status?: number; body?: string | Buffer; headers?: Record<string, string> }
  >,
): MagpieUpdateFetch {
  return async (url) => {
    const hit = routes[url]
    if (!hit) return new Response('not found', { status: 404 })
    return new Response(hit.body ?? '', {
      status: hit.status ?? 200,
      headers: hit.headers,
    })
  }
}

async function waitFor(predicate: () => boolean, timeoutMs = 2000): Promise<void> {
  const started = Date.now()
  while (!predicate()) {
    if (Date.now() - started > timeoutMs) throw new Error('waitFor timeout')
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}

const tempDirs: string[] = []
function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'magpie-update-install-'))
  tempDirs.push(dir)
  return dir
}

describe('Magpie update-push 真实安装执行器（第 243 批）', () => {
  beforeEach(() => {
    resetMagpieUpdateInstallForTest()
    resetGatewayConcurrencyForTest()
  })

  afterEach(() => {
    resetMagpieUpdateInstallForTest()
    resetGatewayConcurrencyForTest()
    for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true })
  })

  it('拉取发布清单要求 HTTPS，并透传 SHA256SUMS 与签名文本', async () => {
    const fetchImpl = fakeFetch({
      'https://releases.example/SHA256SUMS': { body: 'sums-text' },
      'https://releases.example/SHA256SUMS.sig': { body: ' sig-text \n' },
    })
    await expect(
      fetchMagpieReleaseManifest({ baseUrl: 'https://releases.example/', fetchImpl }),
    ).resolves.toEqual({
      baseUrl: 'https://releases.example',
      checksums: 'sums-text',
      signature: 'sig-text',
    })
    await expect(
      fetchMagpieReleaseManifest({ baseUrl: 'http://releases.example', fetchImpl }),
    ).rejects.toMatchObject({ code: 'update_release_base_url_invalid' })
    await expect(fetchMagpieReleaseManifest({ baseUrl: '', fetchImpl })).rejects.toMatchObject({
      code: 'update_release_base_url_invalid',
    })
    const missing = fakeFetch({})
    await expect(
      fetchMagpieReleaseManifest({ baseUrl: 'https://releases.example', fetchImpl: missing }),
    ).rejects.toMatchObject({ code: 'update_manifest_fetch_failed', statusCode: 502 })
  })

  it('流式下载核对 SHA-256，拒绝超限/空文件/不一致并清理半成品', async () => {
    const dir = makeTempDir()
    const body = Buffer.from('release-artifact-bytes')
    const digest = sha256(body)
    const okPath = join(dir, 'ok.tmp')
    await expect(
      downloadMagpieUpdateArtifact({
        url: 'https://releases.example/magpie',
        destPath: okPath,
        expectedSha256: digest,
        fetchImpl: fakeFetch({ 'https://releases.example/magpie': { body } }),
      }),
    ).resolves.toEqual({ bytes: body.length, sha256: digest })
    expect(readFileSync(okPath).equals(body)).toBe(true)

    const badPath = join(dir, 'bad.tmp')
    await expect(
      downloadMagpieUpdateArtifact({
        url: 'https://releases.example/magpie',
        destPath: badPath,
        expectedSha256: digest,
        fetchImpl: fakeFetch({ 'https://releases.example/magpie': { body: 'tampered' } }),
      }),
    ).rejects.toMatchObject({ code: 'update_download_hash_mismatch' })
    expect(existsSync(badPath)).toBe(false)

    const bigPath = join(dir, 'big.tmp')
    await expect(
      downloadMagpieUpdateArtifact({
        url: 'https://releases.example/magpie',
        destPath: bigPath,
        expectedSha256: digest,
        maxBytes: 4,
        fetchImpl: fakeFetch({ 'https://releases.example/magpie': { body } }),
      }),
    ).rejects.toMatchObject({ code: 'update_download_too_large' })
    expect(existsSync(bigPath)).toBe(false)

    const emptyPath = join(dir, 'empty.tmp')
    await expect(
      downloadMagpieUpdateArtifact({
        url: 'https://releases.example/magpie',
        destPath: emptyPath,
        expectedSha256: digest,
        fetchImpl: fakeFetch({ 'https://releases.example/magpie': { body: '' } }),
      }),
    ).rejects.toMatchObject({ code: 'update_download_empty' })
    expect(existsSync(emptyPath)).toBe(false)

    const failPath = join(dir, 'fail.tmp')
    await expect(
      downloadMagpieUpdateArtifact({
        url: 'https://releases.example/magpie',
        destPath: failPath,
        expectedSha256: digest,
        fetchImpl: fakeFetch({ 'https://releases.example/magpie': { status: 500 } }),
      }),
    ).rejects.toMatchObject({ code: 'update_download_failed', statusCode: 502 })
    expect(existsSync(failPath)).toBe(false)

    await expect(
      downloadMagpieUpdateArtifact({
        url: 'http://releases.example/magpie',
        destPath: join(dir, 'plain.tmp'),
        expectedSha256: digest,
        fetchImpl: fakeFetch({}),
      }),
    ).rejects.toMatchObject({ code: 'update_artifact_url_invalid' })
  })

  it('完整执行下载、验签、原子替换并保留旧版本备份', async () => {
    const dir = makeTempDir()
    const file = 'magpie-linux-amd64'
    const target = join(dir, file)
    writeFileSync(target, 'old-binary')
    const release = buildRelease('1.1.0', { [file]: 'new-binary-v1.1.0' })
    const restart = vi.fn()
    const fetchImpl = fakeFetch({
      [`https://releases.example/${file}`]: { body: 'new-binary-v1.1.0' },
    })
    const result = await applyMagpieUpdatePush({
      appDir: dir,
      currentVersion: '1.0.0',
      ...release,
      publicKey: rawPublic,
      file,
      artifactUrl: `https://releases.example/${file}`,
      fetchImpl,
      waitForIdle: false,
      restart,
    })
    expect(result).toMatchObject({
      ok: true,
      code: 'updated',
      version: '1.1.0',
      file,
      sha256: sha256('new-binary-v1.1.0'),
      bytes: 'new-binary-v1.1.0'.length,
      replaced: true,
      backupPath: `${target}.previous`,
      restart: 'requested',
    })
    expect(readFileSync(target, 'utf8')).toBe('new-binary-v1.1.0')
    expect(readFileSync(`${target}.previous`, 'utf8')).toBe('old-binary')
    expect(restart).toHaveBeenCalledTimes(1)
  })

  it('全新安装没有旧文件时也原子落盘且不产生备份', async () => {
    const dir = makeTempDir()
    const file = 'magpie-windows-amd64.exe'
    const release = buildRelease('2.0.0', { [file]: 'fresh-exe' })
    const result = await applyMagpieUpdatePush({
      appDir: dir,
      currentVersion: '1.9.9',
      ...release,
      publicKey: rawPublic,
      file,
      artifactUrl: `https://releases.example/${file}`,
      fetchImpl: fakeFetch({ [`https://releases.example/${file}`]: { body: 'fresh-exe' } }),
      waitForIdle: false,
      restart: () => {},
    })
    expect(result.replaced).toBe(false)
    expect(result.backupPath).toBeNull()
    expect(readFileSync(join(dir, file), 'utf8')).toBe('fresh-exe')
    expect(existsSync(join(dir, `${file}.previous`))).toBe(false)
  })

  it('立即重启失败时明确返回 update_restart_failed，且已落盘的新版本与备份保持可查', async () => {
    const dir = makeTempDir()
    const file = 'magpie-linux-amd64'
    const target = join(dir, file)
    writeFileSync(target, 'old-binary')
    const release = buildRelease('1.1.0', { [file]: 'new-binary' })
    await expect(
      applyMagpieUpdatePush({
        appDir: dir,
        currentVersion: '1.0.0',
        ...release,
        publicKey: rawPublic,
        file,
        artifactUrl: `https://releases.example/${file}`,
        fetchImpl: fakeFetch({ [`https://releases.example/${file}`]: { body: 'new-binary' } }),
        waitForIdle: false,
        restart: () => {
          throw new Error('restart boom')
        },
      }),
    ).rejects.toMatchObject({ code: 'update_restart_failed', statusCode: 500 })
    expect(readFileSync(target, 'utf8')).toBe('new-binary')
    expect(readFileSync(`${target}.previous`, 'utf8')).toBe('old-binary')
  })

  it('拒收旧版本、坏签名、哈希不符与非法目标，旧版本文件保持不动', async () => {
    const dir = makeTempDir()
    const file = 'magpie-linux-amd64'
    const target = join(dir, file)
    writeFileSync(target, 'old-binary')
    const release = buildRelease('1.1.0', { [file]: 'new-binary' })
    const base = {
      appDir: dir,
      publicKey: rawPublic,
      file,
      artifactUrl: `https://releases.example/${file}`,
      fetchImpl: fakeFetch({ [`https://releases.example/${file}`]: { body: 'new-binary' } }),
      waitForIdle: false as const,
      restart: () => {},
    }
    await expect(
      applyMagpieUpdatePush({ ...base, ...release, currentVersion: '1.1.0' }),
    ).rejects.toMatchObject({ code: 'update_version_not_newer' })
    await expect(
      applyMagpieUpdatePush({
        ...base,
        ...release,
        signature: Buffer.alloc(64).toString('base64'),
        currentVersion: '1.0.0',
      }),
    ).rejects.toMatchObject({ code: 'update_signature_invalid' })
    await expect(
      applyMagpieUpdatePush({
        ...base,
        ...release,
        publicKey: '',
        currentVersion: '1.0.0',
      }),
    ).rejects.toMatchObject({ code: 'update_public_key_required' })
    await expect(
      applyMagpieUpdatePush({
        ...base,
        ...release,
        currentVersion: '1.0.0',
        fetchImpl: fakeFetch({ [`https://releases.example/${file}`]: { body: 'tampered' } }),
      }),
    ).rejects.toMatchObject({ code: 'update_download_hash_mismatch' })
    await expect(
      applyMagpieUpdatePush({
        ...base,
        ...release,
        currentVersion: '1.0.0',
        targetPath: 'relative/path/' + file,
      }),
    ).rejects.toMatchObject({ code: 'update_target_invalid' })
    expect(readFileSync(target, 'utf8')).toBe('old-binary')
    expect(existsSync(`${target}.previous`)).toBe(false)
  })

  it('空闲判据：在途/排队不清空或未满阈值都不重启，启动后无请求视为空闲', () => {
    const now = Date.parse('2026-12-22T10:00:00.000Z')
    expect(
      shouldRestartWhenIdle({ active: 0, waiting: 0, lastActivityAt: null }, now, 15_000),
    ).toBe(true)
    expect(
      shouldRestartWhenIdle(
        { active: 0, waiting: 0, lastActivityAt: '2026-12-22T09:59:50.000Z' },
        now,
        15_000,
      ),
    ).toBe(false)
    expect(
      shouldRestartWhenIdle(
        { active: 0, waiting: 0, lastActivityAt: '2026-12-22T09:59:45.000Z' },
        now,
        15_000,
      ),
    ).toBe(true)
    expect(shouldRestartWhenIdle({ active: 1, waiting: 0, lastActivityAt: null }, now, 0)).toBe(
      false,
    )
    expect(shouldRestartWhenIdle({ active: 0, waiting: 1, lastActivityAt: null }, now, 0)).toBe(
      false,
    )
  })

  it('安装后等待在途请求清空与空闲阈值满足才触发重启', async () => {
    const dir = makeTempDir()
    const file = 'magpie-linux-amd64'
    writeFileSync(join(dir, file), 'old-binary')
    const release = buildRelease('1.1.0', { [file]: 'new-binary' })
    const activeId = beginGatewayRequest({ model: 'gpt-test' })
    const restart = vi.fn(() => Promise.resolve())
    const result = await applyMagpieUpdatePush({
      appDir: dir,
      currentVersion: '1.0.0',
      ...release,
      publicKey: rawPublic,
      file,
      artifactUrl: `https://releases.example/${file}`,
      fetchImpl: fakeFetch({ [`https://releases.example/${file}`]: { body: 'new-binary' } }),
      waitForIdle: true,
      idleAfterMs: 5,
      idleTimeoutMs: 2000,
      idlePollMs: 5,
      restart,
    })
    expect(result.restart).toBe('pending_idle')
    expect(result.restartStatus?.state).toBe('waiting')
    expect(readFileSync(join(dir, file), 'utf8')).toBe('new-binary')
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(restart).not.toHaveBeenCalled()
    expect(getMagpieUpdateRestartStatus()?.state).toBe('waiting')

    await expect(
      applyMagpieUpdatePush({
        appDir: dir,
        currentVersion: '1.1.0',
        ...buildRelease('1.2.0', { [file]: 'newer' }),
        publicKey: rawPublic,
        file,
        artifactUrl: `https://releases.example/${file}`,
        fetchImpl: fakeFetch({ [`https://releases.example/${file}`]: { body: 'newer' } }),
      }),
    ).rejects.toMatchObject({ code: 'update_restart_pending', statusCode: 409 })

    endGatewayRequest(activeId)
    await waitFor(() => restart.mock.calls.length === 1)
    await waitFor(() => getMagpieUpdateRestartStatus()?.state === 'restarted')
    expect(restart).toHaveBeenCalledTimes(1)
  })

  it('网关持续忙碌超过等待上限时放弃重启并留下 timeout 状态', async () => {
    const dir = makeTempDir()
    const file = 'magpie-linux-amd64'
    writeFileSync(join(dir, file), 'old-binary')
    const release = buildRelease('1.1.0', { [file]: 'new-binary' })
    const activeId = beginGatewayRequest({ model: 'gpt-test' })
    const restart = vi.fn()
    const result = await applyMagpieUpdatePush({
      appDir: dir,
      currentVersion: '1.0.0',
      ...release,
      publicKey: rawPublic,
      file,
      artifactUrl: `https://releases.example/${file}`,
      fetchImpl: fakeFetch({ [`https://releases.example/${file}`]: { body: 'new-binary' } }),
      waitForIdle: true,
      idleAfterMs: 5,
      idleTimeoutMs: 25,
      idlePollMs: 5,
      restart,
    })
    expect(result.restart).toBe('pending_idle')
    await waitFor(() => getMagpieUpdateRestartStatus()?.state === 'timeout')
    expect(getMagpieUpdateRestartStatus()).toMatchObject({
      state: 'timeout',
      errorCode: 'update_idle_timeout',
    })
    expect(restart).not.toHaveBeenCalled()
    endGatewayRequest(activeId)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(restart).not.toHaveBeenCalled()
  })

  it('校验错误类型携带具名错误码与状态码', async () => {
    const dir = makeTempDir()
    const file = 'magpie-linux-amd64'
    const release = buildRelease('1.1.0', { [file]: 'new-binary' })
    const err = await applyMagpieUpdatePush({
      appDir: dir,
      currentVersion: '1.0.0',
      ...release,
      publicKey: rawPublic,
      file,
      artifactUrl: 'https://releases.example/file',
      fetchImpl: fakeFetch({ 'https://releases.example/file': { body: 'new-binary' } }),
      waitForIdle: false,
      targetPath: 'relative/' + file,
    }).catch((e) => e)
    expect(err).toBeInstanceOf(MagpieUpdateInstallError)
    expect(err).toMatchObject({ code: 'update_target_invalid', statusCode: 400 })
    expect(new MagpieUpdateVerifyError('x', 'demo')).toMatchObject({
      code: 'demo',
      statusCode: 400,
    })
  })
})
