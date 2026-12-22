// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * 「全部功能」页必须继续作为长尾入口的唯一收口页存在:
 * 首页只留九宫格高频入口,若该页/路由被删,订单、学习等低频功能会重新无处可去。
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const SCREEN = readFileSync(
  resolve(ROOT, 'apps/mobile-rn/src/screens/ProfileAllFunctionsScreen.tsx'),
  'utf8',
)
const NAVIGATOR = readFileSync(
  resolve(ROOT, 'apps/mobile-rn/src/navigation/RootNavigator.tsx'),
  'utf8',
)
const MENU = readFileSync(resolve(ROOT, 'apps/mobile-rn/src/screens/profileMenuData.ts'), 'utf8')

describe('「全部功能」页与路由', () => {
  it('只读 profileMenuData 的菜单全集,并提供搜索与折叠', () => {
    expect(SCREEN).toMatch(/from '\.\/profileMenuData'/)
    expect(SCREEN).toMatch(/MENU_SECTIONS/)
    expect(SCREEN).toMatch(/profile\.searchFunctions/)
    expect(SCREEN).toMatch(/profile\.noFunctionsFound/)
    expect(SCREEN).toMatch(/setExpanded/)
  })

  it('RootStack 注册了 ProfileAllFunctions', () => {
    expect(NAVIGATOR).toMatch(/ProfileAllFunctions: undefined/)
    expect(NAVIGATOR).toMatch(/name="ProfileAllFunctions"/)
  })

  it('「OPC 公司」入口落到原生 CompanyMain，且不与既有「我的公司」撞名', () => {
    expect(MENU).toMatch(/key: 'CompanyHub'/)
    expect(MENU).toMatch(/labelText: 'OPC 公司'/)
    expect(MENU).toMatch(/titleText: '公司'/)
    expect(SCREEN).toMatch(/key === 'CompanyHub'/)
    expect(SCREEN).toMatch(/navigate\('Main', \{ screen: 'CompanyMain' \}\)/)
    expect(MENU).toMatch(/key: 'AiMain'/)
    // AiMain 已是根栈直挂路由,走统一 navigate(key),不再需要单独特判分支。
    expect(SCREEN).not.toMatch(/key === 'AiMain'/)
    expect(SCREEN).toMatch(/navigation\.navigate\(key as never\)/)
    expect(MENU).not.toContain("key: 'Agent'")
    expect(SCREEN).toMatch(/item\.labelText \?\? t\(item\.labelKey\)/)
    expect(SCREEN).toMatch(/section\.titleText \?\? t\(section\.titleKey\)/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
