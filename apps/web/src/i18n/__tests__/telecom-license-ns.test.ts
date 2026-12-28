// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import routeNsMap from '../route-ns-map.json'
import { pickHomeMessages, sliceRouteMessages } from '../route-messages'

describe('telecomLicense 首屏词库路由映射', () => {
  it('首页以及加载页脚/售卖页公示弹层的路由都预载 telecomLicense 命名空间', () => {
    const routes = Object.entries(routeNsMap as Record<string, string[]>)
      .filter(([, namespaces]) => namespaces.includes('businessLicense'))
      .map(([route]) => route)

    expect(routes).toContain('/')
    for (const route of routes) {
      expect(
        (routeNsMap as Record<string, string[]>)[route],
        `${route} 路由缺少 telecomLicense 命名空间，增值电信许可证弹层会显示「文案暂不可用」`,
      ).toContain('telecomLicense')
    }
  })
  it('首页裁剪与任意页面切片都带上 telecomLicense（页脚入口不落「文案暂不可用」）', () => {
    const sample = { telecomLicense: { link: '增值电信业务经营许可证' }, other: { x: '1' } }
    const home = pickHomeMessages(sample, {})
    expect(home.telecomLicense).toBeDefined()
    const sliced = sliceRouteMessages('/pricing', sample)
    expect(sliced?.messages.telecomLicense).toBeDefined()
  })
})

describe('softwareCopyright 首屏词库路由映射', () => {
  it('首页裁剪与任意页面切片都带上 softwareCopyright（页脚入口不落「文案暂不可用」）', () => {
    const sample = { softwareCopyright: { link: '软件著作权登记证书' }, other: { x: '1' } }
    const home = pickHomeMessages(sample, {})
    expect(home.softwareCopyright).toBeDefined()
    const sliced = sliceRouteMessages('/pricing', sample)
    expect(sliced?.messages.softwareCopyright).toBeDefined()
  })
})
