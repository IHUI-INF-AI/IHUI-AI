// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 设置页「小程序」入口唯一真相源（Web 卡片与 API 跳转共用）。
 * 已发布平台：微信、支付宝、抖音；AppID 均为公开标识，不放任何密钥。
 */
export const MINIAPP_PLATFORMS = [
  {
    id: 'wechat',
    appId: 'wx27028e276ffdbc5d',
    qrSrc: '/images/common/miniapp-qr.png',
  },
  {
    id: 'alipay',
    appId: '2021006179680080',
    qrSrc: '/images/common/miniapp-alipay-qr.svg?v=1',
  },
  {
    id: 'douyin',
    appId: 'ttf3ce85736d84f66c01',
    qrSrc: '/images/common/miniapp-douyin-qr.svg?v=1',
  },
] as const

export type MiniappPlatform = (typeof MINIAPP_PLATFORMS)[number]
export type MiniappPlatformId = MiniappPlatform['id']

export function findMiniappPlatform(value: string | null | undefined): MiniappPlatform | undefined {
  if (!value) return undefined
  return MINIAPP_PLATFORMS.find((item) => item.id === value)
}

export function buildAlipayMiniappScheme(appId: string): string {
  return `alipays://platformapi/startapp?appId=${encodeURIComponent(appId)}`
}

/** 支付宝官方外部浏览器跳转页：HTTPS 页面内再唤起支付宝，避免直接暴露自定义协议被拦截。 */
export function buildAlipayMiniappWebUrl(appId: string): string {
  const scheme = buildAlipayMiniappScheme(appId)
  return `https://render.alipay.com/p/s/i/?scheme=${encodeURIComponent(scheme)}`
}

/** 抖音小程序端内 scheme；桌面端由系统协议唤起抖音，手机扫码/点击均可进入小程序首页。 */
export function buildDouyinMiniappScheme(appId: string): string {
  return `snssdk1128://microapp?version=v2&app_id=${encodeURIComponent(appId)}&scene=021002&version_type=current`
}

/** 前端点击入口：微信走服务端现生成 URL Link；支付宝走官方 HTTPS 跳转页；抖音走端内 scheme。 */
export function getMiniappOpenHref(platform: MiniappPlatform): string {
  if (platform.id === 'wechat') {
    return '/api/public/miniapp/open?platform=wechat'
  }
  if (platform.id === 'alipay') {
    return '/api/public/miniapp/open?platform=alipay'
  }
  return buildDouyinMiniappScheme(platform.appId)
}
