// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ dir: '' }))

import {
  isOfficialDataApiUrl,
  mergeOfficialApiCatalog,
  normalizeOfficialApiUrl,
  readOfficialApiCatalog,
  recordOfficialApi,
  recordOfficialApiObservation,
  startOfficialApiCapture,
  summarizeRequestPostData,
  summarizeResponseBody,
} from '../src/services/official-channel/official-api-catalog.js'

describe('官方数据接口自动发现', () => {
  beforeEach(async () => {
    h.dir = await mkdtemp(join(tmpdir(), 'ihui-official-api-'))
    process.env.IHUI_OFFICIAL_SESSION_DIR = h.dir
  })

  afterEach(async () => {
    delete process.env.IHUI_OFFICIAL_SESSION_DIR
    if (h.dir) await rm(h.dir, { recursive: true, force: true })
  })

  it('只识别官方域名下的数据接口，静态脚本与样式一律跳过', () => {
    expect(
      isOfficialDataApiUrl(
        'medical',
        'https://wt.hs.ybj.jl.gov.cn:18443/hsa-pss-pw/web/pw/terms/queryPsnClctDetl',
      ),
    ).toBe(true)
    expect(
      isOfficialDataApiUrl(
        'hrss',
        'https://ggfw.jlsi.jl.gov.cn/v1/apigw/none/user/authentication/checklogin?appId=x',
      ),
    ).toBe(true)
    expect(
      isOfficialDataApiUrl(
        'medical',
        'https://wt.hs.ybj.jl.gov.cn:18443/hallPersonal/static/js/chunk-1.js',
      ),
    ).toBe(false)
    expect(isOfficialDataApiUrl('medical', 'https://example.com/api/data')).toBe(false)
    expect(isOfficialDataApiUrl('medical', 'https://wt.hs.ybj.jl.gov.cn:18443/hallPersonal/')).toBe(
      false,
    )
  })

  it('接口地址只保留查询参数名，不把令牌或身份证查询值写进目录', () => {
    const normalized = normalizeOfficialApiUrl(
      'https://ggfw.jlsi.jl.gov.cn/v1/apigw/query?token=secret-token&sfz=220101199001011234&page=2',
    )
    expect(normalized?.queryKeys).toEqual(['page', 'sfz', 'token'])
    expect(JSON.stringify(normalized)).not.toContain('secret-token')
    expect(JSON.stringify(normalized)).not.toContain('220101199001011234')
  })

  it('请求与响应只提取字段名，不落到具体个人数据', () => {
    expect(
      summarizeRequestPostData(
        JSON.stringify({ sfz: '220101199001011234', pageNum: 1, pageSize: 100 }),
      ),
    ).toEqual(['pageNum', 'pageSize', 'sfz'])
    const summary = summarizeResponseBody(
      JSON.stringify({
        code: 200,
        data: {
          total: 56,
          list: [
            { period: '2026-11', amount: 435.43, name: '李春川' },
            { period: '2026-10', amount: 426.14, name: '李春川' },
          ],
        },
      }),
    )
    expect(summary.responseKeys).toContain('data.total')
    expect(summary.responseKeys).toContain('data.list')
    expect(summary.responseArrayPaths).toContain('data.list')
    expect(JSON.stringify(summary)).not.toContain('435.43')
    expect(JSON.stringify(summary)).not.toContain('李春川')
  })

  it('同一接口重复出现时合并次数与字段，并自动写入本地接口目录', async () => {
    const base = {
      channel: 'medical' as const,
      method: 'post',
      url: 'https://wt.hs.ybj.jl.gov.cn:18443/hsa-pss-pw/web/pw/terms/queryPsnClctDetl?t=1',
      status: 200,
      contentType: 'application/json',
    }
    let entries = mergeOfficialApiCatalog([], {
      ...base,
      requestBodyKeys: ['pageNum', 'pageSize'],
      responseKeys: ['data.list'],
      responseArrayPaths: ['data.list'],
    })
    entries = mergeOfficialApiCatalog(entries, {
      ...base,
      url: 'https://wt.hs.ybj.jl.gov.cn:18443/hsa-pss-pw/web/pw/terms/queryPsnClctDetl?t=2',
      requestBodyKeys: ['pageNum'],
      responseKeys: ['data.total'],
    })
    expect(entries).toHaveLength(1)
    expect(entries[0]?.occurrences).toBe(2)
    expect(entries[0]?.method).toBe('POST')
    expect(entries[0]?.queryKeys).toEqual(['t'])
    expect(entries[0]?.requestBodyKeys).toEqual(['pageNum', 'pageSize'])
    expect(entries[0]?.responseKeys).toEqual(['data.list', 'data.total'])

    await recordOfficialApiObservation({
      ...base,
      responseKeys: ['code', 'data.list'],
      responseArrayPaths: ['data.list'],
    })
    const persisted = await readOfficialApiCatalog()
    expect(persisted).toHaveLength(1)
    expect(persisted[0]?.path).toBe('/hsa-pss-pw/web/pw/terms/queryPsnClctDetl')
    expect(persisted[0]?.responseKeys).toContain('data.list')
  })

  it('订阅页面网络事件后自动落盘接口地址与字段名，不保存返回值', async () => {
    const handlers = new Map<string, Array<(params: unknown) => void>>()
    const fakeSession = {
      onEvent: (method: string, handler: (params: unknown) => void) => {
        const list = handlers.get(method) ?? []
        list.push(handler)
        handlers.set(method, list)
        return () => undefined
      },
      send: async (method: string) => {
        if (method === 'Network.getResponseBody') {
          return {
            body: JSON.stringify({
              code: 200,
              data: { list: [{ jfny: '2026-11', jfje: 435.43 }] },
            }),
          }
        }
        return {}
      },
    }
    const emit = (method: string, params: unknown) => {
      for (const handler of handlers.get(method) ?? []) handler(params)
    }
    const capture = await startOfficialApiCapture(
      fakeSession as unknown as Parameters<typeof startOfficialApiCapture>[0],
      'medical',
    )
    emit('Network.requestWillBeSent', {
      requestId: 'req-1',
      type: 'XHR',
      request: {
        url: 'https://wt.hs.ybj.jl.gov.cn:18443/hsa-pss-pw/web/pw/terms/queryPsnClctDetl?t=99',
        method: 'POST',
        postData: JSON.stringify({ pageNum: 1, pageSize: 50 }),
      },
    })
    emit('Network.responseReceived', {
      requestId: 'req-1',
      response: { status: 200, mimeType: 'application/json' },
    })
    emit('Network.loadingFinished', { requestId: 'req-1', encodedDataLength: 1024 })
    await capture.stop()

    const entries = await readOfficialApiCatalog()
    expect(entries).toHaveLength(1)
    expect(entries[0]?.path).toBe('/hsa-pss-pw/web/pw/terms/queryPsnClctDetl')
    expect(entries[0]?.requestBodyKeys).toEqual(['pageNum', 'pageSize'])
    expect(entries[0]?.responseKeys).toEqual(['code', 'data', 'data.list'])
    expect(entries[0]?.responseArrayPaths).toEqual(['data.list'])
    expect(JSON.stringify(entries[0])).not.toContain('435.43')
  })

  it('后台常驻监听直接把真实接口摘要写入目录，非官方地址不入库', async () => {
    await recordOfficialApi('medical', {
      method: 'post',
      url: 'https://wt.hs.ybj.jl.gov.cn:18443/hsa-pss-pw/web/pw/index/queryPsnTrtAcct?x=1',
      status: 200,
      contentType: 'application/json',
      postData: JSON.stringify({ year: '2026' }),
      responseBody: JSON.stringify({ code: 200, data: { list: [{ balance: 1234.56 }] } }),
    })
    await recordOfficialApi('medical', {
      method: 'GET',
      url: 'https://example.com/api/private',
      status: 200,
      responseBody: JSON.stringify({ token: 'should-not-save' }),
    })
    const entries = await readOfficialApiCatalog()
    expect(entries).toHaveLength(1)
    expect(entries[0]?.method).toBe('POST')
    expect(entries[0]?.path).toBe('/hsa-pss-pw/web/pw/index/queryPsnTrtAcct')
    expect(entries[0]?.queryKeys).toEqual(['x'])
    expect(entries[0]?.requestBodyKeys).toEqual(['year'])
    expect(entries[0]?.responseKeys).toEqual(['code', 'data', 'data.list'])
    expect(JSON.stringify(entries[0])).not.toContain('1234.56')
    expect(JSON.stringify(entries[0])).not.toContain('should-not-save')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
