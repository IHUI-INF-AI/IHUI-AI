// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, it, expect } from 'vitest'
import { resolveOAuthRedirectUri, resolveWechatRedirectUri } from '../third-party-config'

describe('resolveWechatRedirectUri 微信扫码回调地址纠偏', () => {
  it('线上 origin 收到遗留 localhost 配置时,纠偏到已登记的 aizhs.top 回调', () => {
    expect(
      resolveWechatRedirectUri(
        'http://localhost:8801/callback?platform=wechat',
        'https://fast.aizhs.top:8443',
      ),
    ).toBe('https://aizhs.top/callback?platform=wechat')
    expect(
      resolveWechatRedirectUri(
        'http://localhost:8801/callback?platform=wechat',
        'https://www.aizhs.top',
      ),
    ).toBe('https://aizhs.top/callback?platform=wechat')
  })

  it('线上已配置正确回调时原样使用', () => {
    expect(
      resolveWechatRedirectUri(
        'https://aizhs.top/callback?platform=wechat',
        'https://fast.aizhs.top:8443',
      ),
    ).toBe('https://aizhs.top/callback?platform=wechat')
  })

  it('本机开发保留 localhost 回调或按当前 origin 回退', () => {
    expect(
      resolveWechatRedirectUri(
        'http://localhost:8801/callback?platform=wechat',
        'http://localhost:8801',
      ),
    ).toBe('http://localhost:8801/callback?platform=wechat')
    expect(resolveWechatRedirectUri('', 'http://localhost:8801')).toBe(
      'http://localhost:8801/callback?platform=wechat',
    )
  })
})

describe('resolveOAuthRedirectUri 第三方扫码回调地址统一纠偏（2026-12-26）', () => {
  it('线上 origin 下企业微信/钉钉/飞书遗留 localhost 配置均纠偏到生产已登记回调', () => {
    for (const origin of ['https://www.aizhs.top', 'https://fast.aizhs.top:8443']) {
      expect(
        resolveOAuthRedirectUri(
          'enterpriseWechat',
          'http://localhost:8801/callback?platform=enterpriseWechat',
          origin,
        ),
      ).toBe('https://aizhs.top/callback?platform=enterpriseWechat')
      expect(
        resolveOAuthRedirectUri(
          'dingtalk',
          'http://localhost:8801/callback?platform=dingtalk',
          origin,
        ),
      ).toBe('https://aizhs.top/callback?platform=dingtalk')
      expect(
        resolveOAuthRedirectUri('feishu', 'http://localhost:8801/callback?platform=feishu', origin),
      ).toBe('https://bsm.aizhs.top/callback?platform=feishu')
    }
  })

  it('线上已配置正确的自定义回调时原样使用', () => {
    expect(
      resolveOAuthRedirectUri(
        'dingtalk',
        'https://tenant.example.com/callback?platform=dingtalk',
        'https://www.aizhs.top',
      ),
    ).toBe('https://tenant.example.com/callback?platform=dingtalk')
  })

  it('本机开发保留 localhost 配置，不误纠偏到线上地址', () => {
    expect(
      resolveOAuthRedirectUri(
        'enterpriseWechat',
        'http://localhost:8801/callback?platform=enterpriseWechat',
        'http://localhost:8801',
      ),
    ).toBe('http://localhost:8801/callback?platform=enterpriseWechat')
    expect(resolveOAuthRedirectUri('feishu', '', 'http://localhost:8801')).toBe(
      'http://localhost:8801/callback?platform=feishu',
    )
  })
})