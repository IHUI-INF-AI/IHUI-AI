// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { describe, expect, it, vi } from 'vitest'
import {
  RemoteMagpieError,
  discoverRemoteMagpieModels,
  normalizeRemoteMagpieRoot,
} from '../src/services/relay-magpie-remote.js'
import type { ensureSafeFetchUrl, safeFetch } from '../src/utils/ssrf-guard.js'

describe('Remote magpie 地址规范化与模型探测', () => {
  it('规范化地址：允许 LAN http、剥掉尾部 /v1，公网 http 与带凭据地址拒绝', () => {
    expect(normalizeRemoteMagpieRoot('http://192.168.1.20:3425')).toBe('http://192.168.1.20:3425')
    expect(normalizeRemoteMagpieRoot('https://magpie.example.com/v1/')).toBe(
      'https://magpie.example.com',
    )
    expect(normalizeRemoteMagpieRoot('http://127.0.0.1:3425/v1')).toBe('http://127.0.0.1:3425')
    expect(() => normalizeRemoteMagpieRoot('http://magpie.example.com')).toThrow(RemoteMagpieError)
    expect(() => normalizeRemoteMagpieRoot('')).toThrow('缺少远程 Magpie 地址')
    expect(() => normalizeRemoteMagpieRoot('https://u:p@magpie.example.com')).toThrow(
      '不能包含用户名或密码',
    )
    expect(() => normalizeRemoteMagpieRoot('https://magpie.example.com?x=1')).toThrow(
      '不能包含查询参数或片段',
    )
    expect(() => normalizeRemoteMagpieRoot('ftp://magpie.example.com')).toThrow('只支持 http/https')
  })

  it('探测 /v1/models：携带 Bearer、走允许局域网的安全校验并解析模型', async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            data: [
              { id: 'claude-sonnet-5', name: 'Claude Sonnet 5' },
              { id: 'gpt-5.5' },
              { id: 'claude-sonnet-5' },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    )
    const ensureSafe = vi.fn(async () => undefined)
    const result = await discoverRemoteMagpieModels(
      { rootUrl: 'http://192.168.1.20:3425/v1', apiKey: 'sk-magpie-secret' },
      {
        fetcher: fetcher as unknown as typeof safeFetch,
        ensureSafe: ensureSafe as unknown as typeof ensureSafeFetchUrl,
      },
    )
    expect(result).toEqual({
      rootUrl: 'http://192.168.1.20:3425',
      baseUrl: 'http://192.168.1.20:3425/v1',
      models: [{ id: 'claude-sonnet-5', name: 'Claude Sonnet 5' }, { id: 'gpt-5.5' }],
    })
    expect(ensureSafe).toHaveBeenCalledWith('http://192.168.1.20:3425/v1/models', {
      allowPrivate: true,
      allowCustomPort: true,
    })
    const [url, init, opts] = fetcher.mock.calls[0] as unknown as [
      string,
      RequestInit,
      Record<string, unknown>,
    ]
    expect(url).toBe('http://192.168.1.20:3425/v1/models')
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer sk-magpie-secret')
    expect(opts).toEqual({ allowPrivate: true, allowCustomPort: true })
  })

  it('探测失败：缺 Key、HTTP 非 2xx、非法 JSON、空模型列表均明确报错', async () => {
    const deps = {
      ensureSafe: vi.fn(async () => undefined) as unknown as typeof ensureSafeFetchUrl,
    }
    await expect(
      discoverRemoteMagpieModels({ rootUrl: 'https://magpie.example.com', apiKey: ' ' }, deps),
    ).rejects.toMatchObject({ statusCode: 400, code: 'remote_magpie_key_required' })

    await expect(
      discoverRemoteMagpieModels(
        { rootUrl: 'https://magpie.example.com', apiKey: 'k' },
        {
          ...deps,
          fetcher: (async () =>
            new Response('denied', { status: 401 })) as unknown as typeof safeFetch,
        },
      ),
    ).rejects.toMatchObject({ statusCode: 502, code: 'remote_magpie_unreachable' })

    await expect(
      discoverRemoteMagpieModels(
        { rootUrl: 'https://magpie.example.com', apiKey: 'k' },
        {
          ...deps,
          fetcher: (async () =>
            new Response('not-json', { status: 200 })) as unknown as typeof safeFetch,
        },
      ),
    ).rejects.toMatchObject({ statusCode: 502, code: 'remote_magpie_invalid_response' })

    await expect(
      discoverRemoteMagpieModels(
        { rootUrl: 'https://magpie.example.com', apiKey: 'k' },
        {
          ...deps,
          fetcher: (async () =>
            new Response(JSON.stringify({ data: [] }), {
              status: 200,
            })) as unknown as typeof safeFetch,
        },
      ),
    ).rejects.toMatchObject({ statusCode: 502, code: 'remote_magpie_no_models' })

    await expect(
      discoverRemoteMagpieModels(
        { rootUrl: 'https://magpie.example.com', apiKey: 'k' },
        {
          ensureSafe: vi.fn(async () => {
            throw new Error('SSRF blocked')
          }) as unknown as typeof ensureSafeFetchUrl,
        },
      ),
    ).rejects.toMatchObject({ statusCode: 502, code: 'remote_magpie_unreachable' })
  })
})
