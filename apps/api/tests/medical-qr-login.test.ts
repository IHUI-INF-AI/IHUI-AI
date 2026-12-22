// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  buildMedicalQrSessionPayload,
  classifyMedicalQrPoll,
  extractMedicalAccountLogin,
  extractMedicalQrStart,
} from '../src/services/official-channel/medical-qr-login.js'

describe('medical official qr login', () => {
  it('提取官方二维码图片与业务编号', () => {
    expect(
      extractMedicalQrStart({
        code: 0,
        data: { resBizNo: 'biz-123', data: 'iVBORw0KGgoAAAANSUhEUg==', type: '0' },
      }),
    ).toEqual({ resBizNo: 'biz-123', imageBase64: 'iVBORw0KGgoAAAANSUhEUg==' })
    expect(extractMedicalQrStart({ code: 0, data: { resBizNo: '', data: '' } })).toBeNull()
    expect(extractMedicalQrStart(null)).toBeNull()
  })

  it('归类官方扫码轮询状态', () => {
    expect(classifyMedicalQrPoll({ code: 0, data: { authStatus: '0', prompt: '请扫码' } })).toEqual(
      { status: 'pending', message: '请扫码' },
    )
    expect(
      classifyMedicalQrPoll({ code: 0, data: { authStatus: '2', prompt: '二维码失效' } }),
    ).toEqual({ status: 'expired', message: '二维码失效' })
    expect(
      classifyMedicalQrPoll({
        code: 0,
        data: { authStatus: '1', accessToken: 'access-1', refreshToken: 'refresh-1' },
      }),
    ).toEqual({
      status: 'authorized',
      tokens: { accessToken: 'access-1', refreshToken: 'refresh-1' },
    })
    expect(
      classifyMedicalQrPoll({ code: 0, data: { authStatus: '1', prompt: '已扫码待确认' } }),
    ).toEqual({ status: 'pending', message: '已扫码待确认' })
    expect(classifyMedicalQrPoll({ code: -1, message: '二维码已失效，请刷新' })).toEqual({
      status: 'expired',
      message: '二维码已失效，请刷新',
    })
  })

  it('解析国家医保账号密码登录的票据与失败原因', () => {
    expect(
      extractMedicalAccountLogin({
        code: 0,
        data: { accessToken: 'acc-2', refreshToken: 'ref-2' },
      }),
    ).toEqual({ tokens: { accessToken: 'acc-2', refreshToken: 'ref-2' } })
    expect(
      extractMedicalAccountLogin({ code: 600020, message: '该账号未注册，请先注册', data: null }),
    ).toEqual({ message: '该账号未注册，请先注册' })
    expect(extractMedicalAccountLogin({ code: 0, data: {} })).toEqual({
      message: '医保官方账号登录响应缺少登录票据',
    })
    expect(extractMedicalAccountLogin(null)).toEqual({ message: '医保官方账号登录响应异常' })
  })

  it('构造可直接入池的医保会话载荷并按官方前端编码 Cookie', () => {
    const payload = buildMedicalQrSessionPayload(
      { accessToken: 'a+b/c=', refreshToken: 'r=1&2' },
      { name: '李春川', psnNo: '220100000000000000' },
    )
    expect(payload.channel).toBe('medical')
    expect(payload.accountLabel).toBe('李春川')
    expect(payload.accountKey).toBe('medical:李春川')
    expect(payload.expiresAt).toBeNull()
    const byName = Object.fromEntries(payload.cookies.map((cookie) => [cookie.name, cookie]))
    expect(byName['service-mall-accesstoken']).toMatchObject({
      domain: 'wt.hs.ybj.jl.gov.cn',
      path: '/',
      secure: true,
      sameSite: 'Lax',
      session: true,
      value: encodeURIComponent('a+b/c='),
    })
    expect(byName['service-mall-refreshtoken']?.value).toBe(encodeURIComponent('r=1&2'))
    expect(decodeURIComponent(byName['service-mall-userInfo']?.value ?? '')).toBe(
      JSON.stringify({
        type: 'person',
        userName: '李春川',
        psnNo: '220100000000000000',
      }),
    )
  })

  it('未取到姓名时使用明确的默认账号标签', () => {
    const payload = buildMedicalQrSessionPayload({
      accessToken: 'access',
      refreshToken: 'refresh',
    })
    expect(payload.accountLabel).toBe('医保个人账号')
    expect(payload.accountKey).toBe('medical:医保个人账号')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
