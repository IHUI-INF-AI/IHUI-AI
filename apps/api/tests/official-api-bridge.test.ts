// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  findOfficialTarget: vi.fn(async (..._args: any[]): Promise<any> => null),
  evaluate: vi.fn(),
  close: vi.fn(),
  invokeMedicalServerApi: vi.fn(async (..._args: any[]): Promise<any> => null),
  hasMedicalServerSession: vi.fn(async () => false),
}))

vi.mock('../src/services/official-channel/medical-server-api.js', () => ({
  invokeMedicalServerApi: h.invokeMedicalServerApi,
  hasMedicalServerSession: h.hasMedicalServerSession,
}))

vi.mock('../src/services/official-channel/cdp-client.js', () => ({
  findOfficialTarget: h.findOfficialTarget,
  CdpSession: {
    open: vi.fn(async () => ({
      evaluate: h.evaluate,
      close: h.close,
    })),
  },
}))

import {
  invokeOfficialApiRaw,
  officialApiBridgeStatus,
  validateOfficialApiPath,
} from '../src/services/official-channel/official-api-bridge.js'

describe('官方网厅数据接口调用桥', () => {
  beforeEach(() => {
    h.findOfficialTarget.mockReset()
    h.findOfficialTarget.mockResolvedValue(null)
    h.evaluate.mockReset()
    h.close.mockReset()
    h.invokeMedicalServerApi.mockReset()
    h.invokeMedicalServerApi.mockResolvedValue(null)
    h.hasMedicalServerSession.mockReset()
    h.hasMedicalServerSession.mockResolvedValue(false)
  })

  it('只允许官方站内相对路径，拒绝完整网址与特殊字符', () => {
    expect(validateOfficialApiPath('/hsa-pss-pw/web/pw/queryInsPsnList')).toBe(
      '/hsa-pss-pw/web/pw/queryInsPsnList',
    )
    expect(() => validateOfficialApiPath('https://evil.example/api')).toThrow('站内相对路径')
    expect(() => validateOfficialApiPath('//evil.example/api')).toThrow('站内相对路径')
    expect(() => validateOfficialApiPath('/api/a\\b')).toThrow('非法字符')
    expect(() => validateOfficialApiPath('/api/a\nb')).toThrow('非法字符')
    expect(() => validateOfficialApiPath('/api/a b')).toThrow('未允许的字符')
    expect(() => validateOfficialApiPath('/api/{id}')).toThrow('未允许的字符')
    expect(() => validateOfficialApiPath('')).toThrow('不能为空')
  })

  it('找不到官方页面时返回中文可读错误，不发起任何请求', async () => {
    const result = await invokeOfficialApiRaw({
      channel: 'medical',
      path: '/hsa-pss-pw/web/pw/getPsnBasInfoByToken',
      payload: { data: {} },
    })
    expect(result.ok).toBe(false)
    expect(result.transport).toBe('none')
    expect(result.message).toContain('未找到吉林省医疗保障信息平台网上服务大厅页面')
    expect(h.findOfficialTarget).toHaveBeenCalledTimes(1)
  })

  it('路径不合法时直接拒绝，不查找官方页面', async () => {
    const result = await invokeOfficialApiRaw({
      channel: 'medical',
      path: 'https://evil.example/steal',
    })
    expect(result.ok).toBe(false)
    expect(result.message).toContain('站内相对路径')
    expect(h.findOfficialTarget).not.toHaveBeenCalled()
  })

  it('页面返回业务失败时保留错误信息和状态,不把失败当成功', async () => {
    h.findOfficialTarget.mockResolvedValue({
      id: 't1',
      type: 'page',
      url: 'https://wt.hs.ybj.jl.gov.cn:18443/hallPersonal/#/Home',
      title: '首页',
      webSocketDebuggerUrl: 'ws://127.0.0.1:9335/devtools/page/t1',
      port: 9335,
    })
    h.evaluate.mockResolvedValue(
      JSON.stringify({
        ok: false,
        transport: 'page-axios',
        status: 400,
        body: { code: -1, type: 'error', message: '调用目标服务异常' },
      }),
    )
    const result = await invokeOfficialApiRaw({
      channel: 'medical',
      path: '/hsa-pss-pw/web/pw/queryInsPsnList',
      payload: { psnNo: 'TEST_PSN_001' },
    })
    expect(result.ok).toBe(false)
    expect(result.transport).toBe('page-axios')
    expect(result.status).toBe(400)
    expect(result.message).toBe('调用目标服务异常')
    expect(result.code).toBe(-1)
    expect(h.close).toHaveBeenCalledTimes(1)
  })

  it('页面返回成功时解包 data 作为业务数据', async () => {
    h.findOfficialTarget.mockResolvedValue({
      id: 't1',
      type: 'page',
      url: 'https://wt.hs.ybj.jl.gov.cn:18443/hallPersonal/#/Home',
      title: '首页',
      webSocketDebuggerUrl: 'ws://127.0.0.1:9335/devtools/page/t1',
      port: 9335,
    })
    h.evaluate.mockResolvedValue(
      JSON.stringify({
        ok: true,
        transport: 'page-axios',
        status: 200,
        body: { code: 0, type: 'success', message: '成功', data: { psnNo: 'TEST_PSN_001' } },
      }),
    )
    const result = await invokeOfficialApiRaw({
      channel: 'medical',
      path: '/hsa-pss-pw/web/pw/getPsnBasInfoByToken',
      payload: { data: {} },
    })
    expect(result.ok).toBe(true)
    expect(result.transport).toBe('page-axios')
    expect(result.data).toEqual({ psnNo: 'TEST_PSN_001' })
    expect(result.code).toBe(0)
    expect(h.close).toHaveBeenCalledTimes(1)
  })

  it('官方接口在 data 里再包一层信封时继续剥到真正的业务数组', async () => {
    h.findOfficialTarget.mockResolvedValue({
      id: 't1',
      type: 'page',
      url: 'https://wt.hs.ybj.jl.gov.cn:18443/hallPersonal/#/Home',
      title: '首页',
      webSocketDebuggerUrl: 'ws://127.0.0.1:9335/devtools/page/t1',
      port: 9335,
    })
    h.evaluate.mockResolvedValue(
      JSON.stringify({
        ok: true,
        transport: 'page-axios',
        status: 200,
        body: {
          code: 0,
          type: 'success',
          message: '成功',
          data: { code: 0, type: 'success', message: '成功', data: [{ id: 'row-1' }] },
        },
      }),
    )
    const result = await invokeOfficialApiRaw({
      channel: 'medical',
      path: '/hsa-pss-pw/web/pw/queryPsnSpidet',
      payload: { psnNo: 'TEST_PSN_001' },
    })
    expect(result.ok).toBe(true)
    expect(result.data).toEqual([{ id: 'row-1' }])
  })

  it('没有打开医保页面时改由服务端号池直调并解包业务数据', async () => {
    h.invokeMedicalServerApi.mockResolvedValue({
      ok: true,
      transport: 'server-fetch',
      status: 200,
      code: '0',
      message: '成功',
      body: {
        code: 0,
        type: 'success',
        message: '成功',
        data: { code: 0, type: 'success', message: '成功', data: { psnNo: 'TEST_PSN_001' } },
      },
      durationMs: 18,
    })
    const result = await invokeOfficialApiRaw({
      channel: 'medical',
      path: '/hsa-pss-pw/web/pw/getPsnBasInfoByToken',
      payload: { data: {} },
    })
    expect(result.ok).toBe(true)
    expect(result.transport).toBe('server-fetch')
    expect(result.data).toEqual({ psnNo: 'TEST_PSN_001' })
    expect(h.invokeMedicalServerApi).toHaveBeenCalledWith(
      expect.objectContaining({
        path: '/hsa-pss-pw/web/pw/getPsnBasInfoByToken',
        payload: { data: {} },
      }),
    )
  })

  it('服务端医保直调返回失败时保留官方错误原因', async () => {
    h.invokeMedicalServerApi.mockResolvedValue({
      ok: false,
      transport: 'server-fetch',
      status: 200,
      code: '-1',
      message: '登录已过期，请重新登录',
      body: { code: -1, message: '登录已过期，请重新登录' },
      durationMs: 15,
    })
    const result = await invokeOfficialApiRaw({
      channel: 'medical',
      path: '/hsa-pss-pw/web/pw/queryInsPsnList',
      payload: { psnNo: 'TEST_PSN_001' },
    })
    expect(result.ok).toBe(false)
    expect(result.transport).toBe('server-fetch')
    expect(result.message).toBe('登录已过期，请重新登录')
    expect(result.code).toBe('-1')
  })

  it('医保号池会话可用时即使没打开页面也标记医保通道就绪', async () => {
    h.hasMedicalServerSession.mockResolvedValue(true)
    const status = await officialApiBridgeStatus()
    expect(status.medical).toBe(true)
  })

  it('探测各渠道页面就绪状态', async () => {
    h.findOfficialTarget.mockImplementation(async (predicate: (url: string) => boolean) =>
      predicate('https://wt.hs.ybj.jl.gov.cn:18443/hallPersonal/#/Home')
        ? ({ id: 't1' } as never)
        : null,
    )
    const status = await officialApiBridgeStatus()
    expect(status).toEqual({ tax: false, hrss: false, medical: true })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
