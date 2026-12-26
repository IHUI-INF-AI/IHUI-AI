// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeEach } from 'vitest'
import {
  __test__,
  applyTenantProviderConfig,
  getPlatformConfig,
  validatePlatformConfig,
} from '../third-party-config'

beforeEach(() => {
  __test__.resetTenantProviderConfig()
})

describe('多租户登录运行时配置', () => {
  it('按当前租户覆盖飞书 appId / redirectUri', () => {
    applyTenantProviderConfig([
      {
        platform: 'feishu',
        enabled: true,
        appId: 'cli_tenant_b',
        extra: { redirect_uri: 'https://b.example.com/callback?platform=feishu' },
        source: 'tenant',
      },
    ])
    const config = getPlatformConfig('feishu')
    expect(config.appId).toBe('cli_tenant_b')
    expect(config.redirectUri).toContain('b.example.com')
    expect(config.enabled).toBe(true)
  })

  it('企微 corpId 与 agentId 同时覆盖', () => {
    applyTenantProviderConfig([
      {
        platform: 'wecom',
        enabled: true,
        appId: 'ww_tenant_b',
        extra: { agent_id: '1000042' },
        source: 'tenant',
      },
    ])
    const config = getPlatformConfig('enterpriseWechat')
    expect(config.appId).toBe('ww_tenant_b')
    expect(config.agentId).toBe('1000042')
  })

  it('租户未配置的平台不会被点亮', () => {
    applyTenantProviderConfig([
      { platform: 'dingtalk', enabled: false, appId: '', extra: {}, source: 'none' },
    ])
    expect(getPlatformConfig('dingtalk').enabled).toBe(false)
  })

  it('未知平台忽略，不污染前端配置', () => {
    applyTenantProviderConfig([
      { platform: 'wechat_mp', enabled: true, appId: 'wx_mp', extra: {}, source: 'tenant' },
    ])
    expect(getPlatformConfig('wechat').appId).not.toBe('wx_mp')
  })

  it('登录前置校验认运行时租户配置，不再只看编译期 env', () => {
    applyTenantProviderConfig([
      {
        platform: 'feishu',
        enabled: true,
        appId: 'cli_tenant_b',
        extra: { redirect_uri: 'https://b.example.com/callback?platform=feishu' },
        source: 'tenant',
      },
    ])
    expect(validatePlatformConfig('feishu')).toEqual({ valid: true, missing: [] })

    applyTenantProviderConfig([
      { platform: 'feishu', enabled: false, appId: '', extra: {}, source: 'none' },
    ])
    expect(validatePlatformConfig('feishu').valid).toBe(false)
  })

  it('线上收到 platform_env 的 localhost 回调时纠偏到生产已登记地址，租户自有应用不借平台回调', () => {
    const desc = Object.getOwnPropertyDescriptor(window, 'location')
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, origin: 'https://www.aizhs.top' },
    })
    try {
      applyTenantProviderConfig([
        {
          platform: 'wecom',
          enabled: true,
          appId: 'ww_platform',
          extra: {
            agent_id: '1000014',
            redirect_uri: 'http://localhost:8801/callback?platform=enterpriseWechat',
          },
          source: 'platform_env',
        },
        {
          platform: 'dingtalk',
          enabled: true,
          appId: 'ding_platform',
          extra: { redirect_uri: 'http://localhost:8801/callback?platform=dingtalk' },
          source: 'platform_env',
        },
        {
          platform: 'feishu',
          enabled: true,
          appId: 'cli_tenant_loop',
          extra: { redirect_uri: 'http://localhost:8801/callback?platform=feishu' },
          source: 'tenant',
        },
      ])
      expect(getPlatformConfig('enterpriseWechat').redirectUri).toBe(
        'https://aizhs.top/callback?platform=enterpriseWechat',
      )
      expect(getPlatformConfig('dingtalk').redirectUri).toBe(
        'https://aizhs.top/callback?platform=dingtalk',
      )
      expect(getPlatformConfig('feishu').redirectUri).toBe('')
    } finally {
      if (desc) Object.defineProperty(window, 'location', desc)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
