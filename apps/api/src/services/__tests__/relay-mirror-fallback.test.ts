// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it, vi } from 'vitest'
import {
  fetchGithubTarballWithMirror,
  githubTarballUrls,
  isNpmRetryableError,
  resolveMirrorSettings,
  shouldFallbackToMirror,
} from '../relay-mirror-fallback.js'

describe('国内镜像回退', () => {
  it('默认关闭，MAGPIE_MIRRORS=on 才启用且可覆盖 npm/GitHub 镜像', () => {
    expect(resolveMirrorSettings({})).toEqual({
      enabled: false,
      npmRegistry: 'https://registry.npmmirror.com',
      githubMirror: 'https://gh-proxy.com',
    })
    expect(
      resolveMirrorSettings({
        MAGPIE_MIRRORS: 'on',
        MAGPIE_NPM_REGISTRY: 'https://registry.example.com/',
        MAGPIE_GITHUB_MIRROR: 'https://gh.example/',
      }),
    ).toEqual({
      enabled: true,
      npmRegistry: 'https://registry.example.com',
      githubMirror: 'https://gh.example',
    })
    expect(githubTarballUrls('a', 'b', resolveMirrorSettings({}))).toEqual({
      official: 'https://api.github.com/repos/a/b/tarball',
      mirror: null,
    })
    expect(
      githubTarballUrls('a', 'b', resolveMirrorSettings({ MAGPIE_MIRRORS: 'on' })).mirror,
    ).toBe('https://gh-proxy.com/https://github.com/a/b/archive/HEAD.tar.gz')
  })

  it('只有 429、5xx、GitHub rate-limit 403 触发回落，404/普通 403 不回落', () => {
    expect(shouldFallbackToMirror(429)).toBe(true)
    expect(shouldFallbackToMirror(500)).toBe(true)
    expect(shouldFallbackToMirror(503)).toBe(true)
    expect(shouldFallbackToMirror(403, new Headers({ 'x-ratelimit-remaining': '0' }))).toBe(true)
    expect(shouldFallbackToMirror(403, {}, 'API rate limit exceeded')).toBe(true)
    expect(
      shouldFallbackToMirror(403, new Headers({ 'x-ratelimit-remaining': '10' }), 'forbidden'),
    ).toBe(false)
    expect(shouldFallbackToMirror(404, {}, 'not found')).toBe(false)
    expect(isNpmRetryableError('npm ERR! code ECONNRESET')).toBe(true)
    expect(isNpmRetryableError('npm ERR! 503 Service Unavailable')).toBe(true)
    expect(isNpmRetryableError('npm ERR! 404 Not Found')).toBe(false)
  })

  it('官方 503/网络错误/限流 403 时回落镜像，404 直接失败，双失败报两边原因', async () => {
    const on = resolveMirrorSettings({ MAGPIE_MIRRORS: 'on' })
    const makeFetch = (official: () => Promise<Response>, mirror: () => Promise<Response>) =>
      vi.fn(async (url: string | URL | Request) =>
        String(url).includes('api.github.com') ? official() : mirror(),
      ) as unknown as typeof fetch

    const fallback = makeFetch(
      async () => new Response('unavailable', { status: 503 }),
      async () => new Response('tarball', { status: 200 }),
    )
    const res = await fetchGithubTarballWithMirror('owner', 'repo', on, fallback)
    expect(res.usedMirror).toBe(true)
    expect(res.url).toBe('https://gh-proxy.com/https://github.com/owner/repo/archive/HEAD.tar.gz')
    expect(fallback).toHaveBeenCalledTimes(2)

    const network = makeFetch(
      async () => {
        throw new Error('fetch failed')
      },
      async () => new Response('tarball', { status: 200 }),
    )
    expect((await fetchGithubTarballWithMirror('owner', 'repo', on, network)).usedMirror).toBe(true)

    const rate = makeFetch(
      async () =>
        new Response('rate limit', {
          status: 403,
          headers: { 'x-ratelimit-remaining': '0' },
        }),
      async () => new Response('tarball', { status: 200 }),
    )
    expect((await fetchGithubTarballWithMirror('owner', 'repo', on, rate)).usedMirror).toBe(true)

    const missing = makeFetch(
      async () => new Response('not found', { status: 404 }),
      async () => new Response('should not call', { status: 200 }),
    )
    await expect(fetchGithubTarballWithMirror('owner', 'repo', on, missing)).rejects.toThrow(
      /HTTP 404/,
    )
    expect(missing).toHaveBeenCalledTimes(1)

    const bothFail = makeFetch(
      async () => new Response('bad gateway', { status: 502 }),
      async () => new Response('mirror down', { status: 500 }),
    )
    await expect(fetchGithubTarballWithMirror('owner', 'repo', on, bothFail)).rejects.toThrow(
      /官方 HTTP 502，镜像 HTTP 500/,
    )

    const off = resolveMirrorSettings({})
    const noMirror = makeFetch(
      async () => new Response('unavailable', { status: 503 }),
      async () => new Response('should not call', { status: 200 }),
    )
    await expect(fetchGithubTarballWithMirror('owner', 'repo', off, noMirror)).rejects.toThrow(
      /HTTP 503/,
    )
    expect(noMirror).toHaveBeenCalledTimes(1)
  })
})
