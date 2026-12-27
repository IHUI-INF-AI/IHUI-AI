// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  decodeMedicalCookieToken,
  extractMedicalRefreshPathsFromText,
  extractMedicalRefreshTokens,
  extractMedicalRefreshTokensFromSetCookie,
  isHrssProbeSuccess,
  isMedicalRefreshSuccess,
  isMedicalUnitHallUrl,
  isOfficialSessionKeepaliveLockActive,
  hasMedicalRefreshErrorSignal,
  shouldAcceptMedicalRefreshPayload,
  shouldRetryMedicalRefreshWithWrappedEnvelope,
} from '../src/services/official-channel/official-session-keepalive.js'
import {
  buildMedicalRefreshBody,
  encryptMedicalPayload,
  unwrapMedicalRefreshResponse,
} from '../src/services/official-channel/medical-gateway-crypto.js'
import { buildHrssProbeExpression } from '../src/services/official-channel/official-session-keepalive-scripts.js'
import {
  bestMedicalTokenCookie,
  hashOfficialToken,
  shouldRejectStaleBrowserSave,
} from '../src/services/official-channel/official-session-vault.js'
import {
  shouldRetryMedicalKeepalive,
  shouldTriggerKeepaliveWatchdog,
} from '../src/jobs/official-session-keepalive.js'

describe('官方网厅会话保活解析', () => {
  it('官方改由 Set-Cookie 下发新票据时也能解码提取，兼容 Cookie 名改版', () => {
    const tokens = extractMedicalRefreshTokensFromSetCookie([
      'oldAccessToken=stale; Path=/; Secure',
      'service-mall-refreshtoken=refresh%2B1; Path=/; Domain=.ybj.jl.gov.cn; HttpOnly; Secure',
      'service-mall-accesstoken=access%2F2; Path=/; Secure',
      'other=ignored; Path=/',
    ])
    expect(tokens).toMatchObject({ accessToken: 'access/2', refreshToken: 'refresh+1' })
    const renamed = extractMedicalRefreshTokensFromSetCookie([
      'new_refresh_token=refresh%2B2; Path=/; Secure',
      'authAccessToken=access%2F3; Path=/; Secure',
    ])
    expect(renamed).toMatchObject({
      accessToken: 'access/3',
      refreshToken: 'refresh+2',
      accessTokenCookieName: 'authAccessToken',
      refreshTokenCookieName: 'new_refresh_token',
    })
    expect(extractMedicalRefreshTokensFromSetCookie([])).toEqual({
      accessToken: '',
      refreshToken: '',
    })
  })

  it('医保单位网厅与个人网厅地址分开识别，单位业务页不参与个人网厅保活', () => {
    expect(isMedicalUnitHallUrl('https://wt.hs.ybj.jl.gov.cn:18443/hallUnit/#/insu-psn-redc')).toBe(
      true,
    )
    expect(isMedicalUnitHallUrl('https://wt.hs.ybj.jl.gov.cn:18443/hallUnit/#/Home')).toBe(true)
    expect(isMedicalUnitHallUrl('https://wt.hs.ybj.jl.gov.cn:18443/hallPersonal/#/index')).toBe(
      false,
    )
    expect(isMedicalUnitHallUrl('https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/#/personLogin')).toBe(
      false,
    )
  })

  it('旧页面防覆盖与刷新时间保留统一按票据语义识别 Cookie，兼容改版后的 Cookie 名', () => {
    const cookies = [
      { name: 'oldAccessToken', value: 'stale-access' },
      { name: 'service-mall-refreshtoken', value: 'old-refresh' },
      { name: 'newRefreshToken', value: 'new-refresh' },
      { name: 'authAccessToken', value: 'new-access' },
    ]
    expect(bestMedicalTokenCookie(cookies, 'refresh')?.value).toBe('new-refresh')
    expect(bestMedicalTokenCookie(cookies, 'access')?.value).toBe('new-access')
    expect(
      bestMedicalTokenCookie(cookies, 'refresh', (cookie) => cookie.value !== 'new-refresh')?.value,
    ).toBe('old-refresh')
    expect(bestMedicalTokenCookie([], 'refresh')).toBeNull()
  })

  it('刷新接口路径改版时能从官方前端脚本里提取新的刷新路径', () => {
    const bundle = `
      P_USC_PATH:"/hsa-pss-pw/web/pw/forward",
      d=function(e){return n["a"].post("".concat(a,"/login/refresh"),{data:e})},
      const c="/hsa-pss-pw/static/refresh-icon.png";
      const e="/other/api/token/refreshToken";
    `
    const paths = extractMedicalRefreshPathsFromText(bundle)
    expect(paths[0]).toBe('/hsa-pss-pw/web/pw/forward/login/refresh')
    expect(paths).toContain('/login/refresh')
    expect(paths).toContain('/other/api/token/refreshToken')
    expect(paths.some((item) => item.endsWith('.png'))).toBe(false)
  })

  it('续期成功但号池未写盘时必须安排快速重试，避免已轮换票据丢失', () => {
    expect(
      shouldRetryMedicalKeepalive({
        channel: 'medical',
        action: 'refreshed',
        ok: true,
        saved: false,
      }),
    ).toBe(true)
    expect(
      shouldRetryMedicalKeepalive({
        channel: 'medical',
        action: 'refreshed',
        ok: true,
        saved: true,
      }),
    ).toBe(false)
    expect(
      shouldRetryMedicalKeepalive({
        channel: 'medical',
        action: 'refresh-failed',
        ok: false,
      }),
    ).toBe(true)
    expect(
      shouldRetryMedicalKeepalive({
        channel: 'medical',
        action: 'skipped',
        ok: false,
      }),
    ).toBe(false)
    expect(
      shouldRetryMedicalKeepalive({
        channel: 'hrss',
        action: 'refreshed',
        ok: true,
        saved: false,
      }),
    ).toBe(false)
  })

  it('保活轮次漏跑超过 15 分钟或启动 5 分钟仍无记录时由看门狗补跑', () => {
    const nowMs = 1_800_000_000_000
    expect(
      shouldTriggerKeepaliveWatchdog({
        nowMs,
        lastRunAtMs: nowMs - 16 * 60_000,
        startedAtMs: nowMs - 60 * 60_000,
      }),
    ).toBe(true)
    expect(
      shouldTriggerKeepaliveWatchdog({
        nowMs,
        lastRunAtMs: nowMs - 5 * 60_000,
        startedAtMs: nowMs - 60 * 60_000,
      }),
    ).toBe(false)
    expect(
      shouldTriggerKeepaliveWatchdog({
        nowMs,
        lastRunAtMs: null,
        startedAtMs: nowMs - 6 * 60_000,
      }),
    ).toBe(true)
    expect(
      shouldTriggerKeepaliveWatchdog({
        nowMs,
        lastRunAtMs: null,
        startedAtMs: nowMs - 60_000,
      }),
    ).toBe(false)
  })

  it('从医保刷新响应中提取新票据，兼容嵌套与大小写字段', () => {
    expect(
      extractMedicalRefreshTokens({
        code: 0,
        data: { accessToken: 'new-access', refreshToken: 'new-refresh' },
      }),
    ).toEqual({ accessToken: 'new-access', refreshToken: 'new-refresh' })

    expect(
      extractMedicalRefreshTokens({
        data: { tokenInfo: { accesstoken: 'lower-access', refreshtoken: 'lower-refresh' } },
      }),
    ).toEqual({ accessToken: 'lower-access', refreshToken: 'lower-refresh' })

    expect(
      extractMedicalRefreshTokens({
        data: {
          oldAccessToken: 'stale-access',
          newAccessToken: 'new-access-2',
          authRefreshToken: 'new-refresh-2',
        },
      }),
    ).toEqual({ accessToken: 'new-access-2', refreshToken: 'new-refresh-2' })
    expect(
      extractMedicalRefreshTokens({
        data: {
          accessToken: 'std-access',
          newRefreshToken: 'preferred-refresh',
        },
      }),
    ).toEqual({ accessToken: 'std-access', refreshToken: 'preferred-refresh' })
  })

  it('忽略空值与超长异常值，避免把错误信息当票据', () => {
    expect(
      extractMedicalRefreshTokens({
        data: {
          accessToken: '',
          refreshToken: 'x'.repeat(5000),
          message: '登录已过期',
        },
      }),
    ).toEqual({ accessToken: '', refreshToken: '' })
  })

  it('医保刷新成功只认成功码，错误信封一律判失败', () => {
    expect(isMedicalRefreshSuccess({ code: 0, data: {} })).toBe(true)
    expect(isMedicalRefreshSuccess({ code: '0000', data: {} })).toBe(true)
    expect(isMedicalRefreshSuccess({ code: 163396, type: 'error', message: '登录已过期' })).toBe(
      false,
    )
    expect(isMedicalRefreshSuccess({ code: 0, type: 'error', message: '失败' })).toBe(false)
    expect(isMedicalRefreshSuccess({ success: true })).toBe(true)
    expect(isMedicalRefreshSuccess(null)).toBe(false)
    expect(isMedicalRefreshSuccess({ code: 0, message: '登录已过期' })).toBe(false)
  })

  it('成功码改版时只要未报错且下发了新票据就继续接受，明确失败仍拒绝', () => {
    expect(hasMedicalRefreshErrorSignal({ code: 163396, message: '登录已过期，请重新登录' })).toBe(
      true,
    )
    expect(hasMedicalRefreshErrorSignal({ code: 9, message: '账号已在其他设备登录' })).toBe(true)
    expect(hasMedicalRefreshErrorSignal({ code: 0, message: '成功' })).toBe(false)
    expect(shouldAcceptMedicalRefreshPayload(false, false, true)).toBe(true)
    expect(shouldAcceptMedicalRefreshPayload(false, true, true)).toBe(false)
    expect(shouldAcceptMedicalRefreshPayload(false, false, false)).toBe(false)
    expect(shouldAcceptMedicalRefreshPayload(true, false, false)).toBe(true)
  })

  it('医保访问票据按 URL 编码解码后再发给官方刷新接口', () => {
    expect(decodeMedicalCookieToken('!T2aDf%2Babc%3D')).toBe('!T2aDf+abc=')
    expect(decodeMedicalCookieToken('plain-token-123')).toBe('plain-token-123')
    expect(decodeMedicalCookieToken('bad%value')).toBe('bad%value')
    expect(decodeMedicalCookieToken('')).toBe('')
  })

  it('人社探活成功按 resultData.code 判定，登录过期(0)一律判失败', () => {
    expect(isHrssProbeSuccess({ code: '1', resultData: { code: '1', message: '认证通过' } })).toBe(
      true,
    )
    expect(
      isHrssProbeSuccess({ code: '1', resultData: { code: '0', message: '登录已过期' } }),
    ).toBe(false)
    expect(isHrssProbeSuccess({ code: 200 })).toBe(true)
    expect(isHrssProbeSuccess({ success: true })).toBe(true)
    expect(isHrssProbeSuccess({ code: '-1', message: '登录已过期' })).toBe(false)
    expect(isHrssProbeSuccess(undefined)).toBe(false)
  })

  it('人社页内探活必须再调用用户信息接口，getH5Url 通过但登录态失效时判失败', async () => {
    const runProbe = async (userResponse: Record<string, unknown>) => {
      const calls: string[] = []
      const base = {
        sendRequest(
          path: string,
          _payload: unknown,
          ok: (value: Record<string, unknown>) => void,
          _fail: (value: Record<string, unknown>) => void,
        ) {
          calls.push(path)
          if (path === '/api/page/getH5Url.do') {
            ok({ code: '1', resultData: { code: '1', message: '认证通过' } })
            return
          }
          if (path === '/api/user/getUserInfo.do') {
            ok(userResponse)
            return
          }
          ok({ code: '-1', message: 'unexpected path' })
        },
      }
      const doc = {
        querySelector: () => ({ __vue__: { Base: base } }),
        body: { firstElementChild: null },
      }
      const fn = new Function('document', 'window', `return ${buildHrssProbeExpression(1000)}`)
      return { result: await fn(doc, {}), calls }
    }

    const expired = await runProbe({ code: '1', resultData: { data: null } })
    expect(expired.result.ok).toBe(false)
    expect(expired.calls).toEqual(['/api/page/getH5Url.do', '/api/user/getUserInfo.do'])

    const alive = await runProbe({
      code: '1',
      resultData: { data: { currentUser: { name: '测试' } } },
    })
    expect(alive.result.ok).toBe(true)
    expect(alive.calls).toEqual(['/api/page/getH5Url.do', '/api/user/getUserInfo.do'])
  })

  it('保活文件锁存在时自动入池应避让，避免旧页面 Cookie 覆盖刚刷新的号池', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'ihui-keepalive-lock-'))
    const previous = process.env.IHUI_OFFICIAL_SESSION_DIR
    process.env.IHUI_OFFICIAL_SESSION_DIR = dir
    try {
      expect(await isOfficialSessionKeepaliveLockActive()).toBe(false)
      await writeFile(join(dir, '.keepalive.lock'), '{}', 'utf8')
      expect(await isOfficialSessionKeepaliveLockActive()).toBe(true)
    } finally {
      if (previous === undefined) delete process.env.IHUI_OFFICIAL_SESSION_DIR
      else process.env.IHUI_OFFICIAL_SESSION_DIR = previous
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('刷新请求默认用裸信封，并保留外层 data 包裹的重试变体', () => {
    const bare = JSON.parse(buildMedicalRefreshBody('refresh-token', 1_700_000_000_000).body)
    expect(bare.encData).toBeTruthy()
    expect(bare.data).toBeUndefined()
    const wrapped = JSON.parse(
      buildMedicalRefreshBody('refresh-token', 1_700_000_000_000, { wrapInData: true }).body,
    )
    expect(wrapped.data?.encData).toBeTruthy()
    expect(wrapped.encData).toBeUndefined()
  })

  it('只在明确的协议或网关异常时切换到外层 data 信封重试，登录过期不重复消耗票据', () => {
    expect(
      shouldRetryMedicalRefreshWithWrappedEnvelope({
        ok: false,
        code: '-1',
        message: '调用目标服务异常',
      }),
    ).toBe(true)
    expect(
      shouldRetryMedicalRefreshWithWrappedEnvelope({
        ok: false,
        code: 'decrypt-error',
        message: '医保刷新响应解密失败',
      }),
    ).toBe(true)
    expect(
      shouldRetryMedicalRefreshWithWrappedEnvelope({
        ok: false,
        code: '163396',
        message: '登录已过期',
      }),
    ).toBe(false)
    expect(shouldRetryMedicalRefreshWithWrappedEnvelope({ ok: true })).toBe(false)
  })

  it('兼容多层加密信封并提取刷新后的新票据', () => {
    const inner = encryptMedicalPayload({
      code: 0,
      data: { accessToken: 'next-access', refreshToken: 'next-refresh' },
    })
    const unwrapped = unwrapMedicalRefreshResponse({ code: 0, data: { encData: inner } })
    expect(unwrapped).toMatchObject({ code: 0 })
    expect(extractMedicalRefreshTokens(unwrapped)).toEqual({
      accessToken: 'next-access',
      refreshToken: 'next-refresh',
    })
  })

  it('服务端换票后旧页面还没同步时，拒绝自动入池用旧刷新票据覆盖号池', () => {
    const refreshedAt = '2026-12-23T03:00:00.000Z'
    const refreshedMs = Date.parse(refreshedAt)
    expect(
      shouldRejectStaleBrowserSave({
        pageTimeOriginMs: refreshedMs - 60_000,
        refreshedAt,
        incomingRefreshToken: 'old-refresh',
        vaultRefreshToken: 'new-refresh',
      }),
    ).toBe(true)
    expect(
      shouldRejectStaleBrowserSave({
        pageTimeOriginMs: refreshedMs + 60_000,
        refreshedAt,
        incomingRefreshToken: 'newer-refresh',
        vaultRefreshToken: 'new-refresh',
      }),
    ).toBe(false)
    expect(
      shouldRejectStaleBrowserSave({
        pageTimeOriginMs: refreshedMs - 60_000,
        refreshedAt,
        incomingRefreshToken: 'same-refresh',
        vaultRefreshToken: 'same-refresh',
      }),
    ).toBe(false)
    expect(
      shouldRejectStaleBrowserSave({
        pageTimeOriginMs: refreshedMs - 60_000,
        refreshedAt: null,
        incomingRefreshToken: 'old-refresh',
        vaultRefreshToken: 'new-refresh',
      }),
    ).toBe(false)
    // 即使旧页面在续期后被重新加载过，只要拿的是已轮换掉的旧刷新票据，也不能覆盖号池
    expect(
      shouldRejectStaleBrowserSave({
        pageTimeOriginMs: refreshedMs + 60_000,
        refreshedAt,
        incomingRefreshToken: 'old-refresh',
        vaultRefreshToken: 'new-refresh',
        supersededRefreshTokenHashes: [hashOfficialToken('old-refresh')],
      }),
    ).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
