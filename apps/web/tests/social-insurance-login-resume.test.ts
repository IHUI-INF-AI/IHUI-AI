// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import {
  arePortalChannelsLoggedIn,
  areUnitPortalChannelsLoggedIn,
  isPreCommitLoginFailure,
  missingPortalChannels,
  neededPortalChannels,
} from '../src/components/social-insurance/official-login-resume'

describe('个人停保官方网厅登录续办判据', () => {
  it('登录/会话失效在提交前可自动续办', () => {
    expect(isPreCommitLoginFailure(new Error('内置浏览器里没有已登录的页面，已拦截'))).toBe(true)
    expect(isPreCommitLoginFailure(new Error('当前是登录页，尚未登录，请先完成扫码登录'))).toBe(true)
    expect(isPreCommitLoginFailure(new Error('【官方网厅登录失效】登录已过期；请重新登录'))).toBe(true)
  })

  it('可能已提交的失败绝不自动续办', () => {
    expect(
      isPreCommitLoginFailure(
        new Error('【提交结果待核实】登录状态查询失败；申请可能已经提交，请先到官方网厅核实办理结果'),
      ),
    ).toBe(false)
    expect(isPreCommitLoginFailure(new Error('官方业务限制：存在欠费，请先补缴'))).toBe(false)
  })

  it('只保留需要官方个人网厅的渠道并去重', () => {
    expect(neededPortalChannels(['hrss', 'medical', 'hrss', 'tax'])).toEqual(['hrss', 'medical'])
    expect(neededPortalChannels(['tax'])).toEqual([])
  })

  it('按登录态识别缺失渠道', () => {
    const session = { channels: { hrss: { loggedIn: true }, medical: { loggedIn: false } } }
    expect(missingPortalChannels(session, ['hrss', 'medical'])).toEqual(['medical'])
    expect(arePortalChannelsLoggedIn(session, ['hrss'])).toBe(true)
    expect(arePortalChannelsLoggedIn(session, ['hrss', 'medical'])).toBe(false)
    expect(arePortalChannelsLoggedIn(null, ['medical'])).toBe(false)
    expect(arePortalChannelsLoggedIn(null, ['tax'])).toBe(true)
  })

  it('单位网厅登录态只认真实登录的单位网厅页面，号池个人会话不算单位已登录', () => {
    const poolOnly = {
      channels: {
        hrss: { loggedIn: false, poolManaged: true },
        medical: { loggedIn: true, poolManaged: true, unitLoggedIn: false },
      },
    }
    expect(areUnitPortalChannelsLoggedIn(poolOnly, ['hrss', 'medical'])).toBe(false)
    expect(areUnitPortalChannelsLoggedIn(poolOnly, ['medical'])).toBe(false)
    const unitReady = {
      channels: {
        hrss: { loggedIn: true, unitLoggedIn: true },
        medical: { loggedIn: true, poolManaged: true, unitLoggedIn: true },
      },
    }
    expect(areUnitPortalChannelsLoggedIn(unitReady, ['hrss', 'medical'])).toBe(true)
    expect(areUnitPortalChannelsLoggedIn(null, ['medical'])).toBe(false)
    expect(areUnitPortalChannelsLoggedIn(null, ['tax'])).toBe(true)
  })
})