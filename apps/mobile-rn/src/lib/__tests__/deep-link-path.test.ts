// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 深链路径解析的回归锁。
 *
 * 立这篇的原因（2026-12-15 真机验收现读）：linking 里 admin/* 与 developer/* 是
 * 一长串静态别名，深链打开不产生路由参数，屏幕上真机看到的是「点直播管理 → 掉进驾驶舱」
 * 这种悄悄错页。pathOfDeepLink 负责把原始 URL 的段还原出来，这里的用例钉住：
 *   ① 三种前缀（ihui:// / https://aizhs.top / localhost）都能剥出同一段；
 *   ② 多段路径不被截断（admin/edu/course/audit 必须整段留着）；
 *   ③ 查询串与锚点不混进结果；
 *   ④ 空串 / 只有 scheme 的脏输入返回 null，不返回 '' 让调用方误判。
 */
import { afterEach, describe, expect, it } from 'vitest'

import {
  __resetDeferredDeepLink,
  deferDeepLinkForAuth,
  pathOfDeepLink,
  subPathOfDeepLink,
  takeDeferredDeepLink,
} from '../deep-link-path'

describe('pathOfDeepLink：从原始 URL 还原路由段', () => {
  it('ihui:// 自定义 scheme：取 scheme 与 host 之后的路由段', () => {
    expect(pathOfDeepLink('ihui://admin/live')).toBe('admin/live')
    expect(pathOfDeepLink('ihui://news')).toBe('news')
  })

  it('https 生产前缀：与自定义 scheme 剥出同一段', () => {
    expect(pathOfDeepLink('https://aizhs.top/admin/live')).toBe('admin/live')
    expect(pathOfDeepLink('https://aizhs.top/developer/billing')).toBe('developer/billing')
  })

  it('本地 loopback 前缀（Expo web 调试地址）同样能剥', () => {
    expect(pathOfDeepLink('http://localhost:8081/news')).toBe('news')
    expect(pathOfDeepLink('http://127.0.0.1:8081/admin/live')).toBe('admin/live')
  })

  it('多段路径整段保留，不许截成一段', () => {
    expect(pathOfDeepLink('ihui://admin/edu/course/audit')).toBe('admin/edu/course/audit')
    expect(pathOfDeepLink('ihui://developer/relay/keys')).toBe('developer/relay/keys')
  })

  it('查询串与锚点不混进路由段', () => {
    expect(pathOfDeepLink('ihui://admin/live?tab=1#top')).toBe('admin/live')
    expect(pathOfDeepLink('https://aizhs.top/developer/billing?page=2')).toBe('developer/billing')
  })

  it('空 / 脏输入返回 null，不返回空串', () => {
    expect(pathOfDeepLink(null)).toBeNull()
    expect(pathOfDeepLink(undefined)).toBeNull()
    expect(pathOfDeepLink('')).toBeNull()
    expect(pathOfDeepLink('   ')).toBeNull()
    expect(pathOfDeepLink('ihui://')).toBeNull()
    expect(pathOfDeepLink('https://aizhs.top/')).toBeNull()
    // 纯相对路径没有 scheme，不归深链管
    expect(pathOfDeepLink('admin/live')).toBeNull()
  })
})

describe('subPathOfDeepLink：取某父段下的子段', () => {
  it('单段与多段都能取到', () => {
    expect(subPathOfDeepLink('admin/live', 'admin')).toBe('live')
    expect(subPathOfDeepLink('admin/edu/course/audit', 'admin')).toBe('edu/course/audit')
  })

  it('不匹配 / 只有父段 / 空输入一律 null', () => {
    expect(subPathOfDeepLink('news', 'admin')).toBeNull()
    expect(subPathOfDeepLink('admin', 'admin')).toBeNull()
    expect(subPathOfDeepLink(null, 'admin')).toBeNull()
    // 前缀相同但不是同一父段（adminx/live 不能当成 admin 的子段）
    expect(subPathOfDeepLink('adminx/live', 'admin')).toBeNull()
  })
})

describe('未登录暂存深链：deferDeepLinkForAuth / takeDeferredDeepLink', () => {
  afterEach(() => {
    __resetDeferredDeepLink()
  })

  it('记下的深链只返回一次，取完即清', () => {
    deferDeepLinkForAuth('ihui://self-media/koubo')
    expect(takeDeferredDeepLink()).toBe('ihui://self-media/koubo')
    expect(takeDeferredDeepLink()).toBeNull()
  })

  it('空白输入不覆盖已记下的深链', () => {
    deferDeepLinkForAuth('ihui://admin/live')
    deferDeepLinkForAuth('   ')
    deferDeepLinkForAuth(null)
    expect(takeDeferredDeepLink()).toBe('ihui://admin/live')
  })

  it('同一会话连着来两条深链，后一条生效', () => {
    deferDeepLinkForAuth('ihui://admin/live')
    deferDeepLinkForAuth('ihui://self-media/wechat')
    expect(takeDeferredDeepLink()).toBe('ihui://self-media/wechat')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
