// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 品牌启动屏(2026-12-11 重构)的落地取证:
//   ① 组件真的能渲染(品牌飘带 / 字标 / 副题 / 无障碍标签齐全);
//   ② 亮暗两档画布取色与原生开屏逐值一致,否则原生图撤下接 JS 首帧会闪一条色差;
//   ③ 历史三套启动态(BootScreen / 转圈+加载中 / 登录前转圈)已删除,
//      字体门、认证门、导航器三道等待都改用同一个 <LaunchScreen />。
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'

const env = vi.hoisted(() => ({ dark: false }))
vi.mock('../src/context/ThemeContext', () => ({
  useTheme: () => ({ resolvedTheme: env.dark ? 'dark' : 'light' }),
}))

import { LaunchScreen } from '../src/components/LaunchScreen'

const ROOT = join(__dirname, '..')

afterEach(() => {
  env.dark = false
})

describe('LaunchScreen(品牌启动屏)', () => {
  it('亮档:品牌字标 / 副题在位,画布取与原生开屏同值的纸白', () => {
    const { container, getByText } = render(<LaunchScreen />)
    const root = container.firstElementChild as HTMLElement
    expect(root).toBeTruthy()
    // #F5F5F5 —— 与 app.json splash.backgroundColor、withSplash.cjs SPLASH_COLOR 同值
    expect(root.style.backgroundColor).toBe('rgb(245, 245, 245)')
    expect(getByText('智汇 AI')).toBeTruthy()
    expect(getByText('IHUI INF · AI SUPER APP')).toBeTruthy()
    expect(getByText('© 2026 IHUI AI')).toBeTruthy()
  })

  it('暗档:画布换成与原生开屏同值的墨黑', () => {
    env.dark = true
    const { container } = render(<LaunchScreen />)
    const root = container.firstElementChild as HTMLElement
    // #0A0A0C —— 与 app.json splash.dark.backgroundColor、withSplash.cjs SPLASH_COLOR_DARK 同值
    expect(root.style.backgroundColor).toBe('rgb(10, 10, 12)')
  })

  it('旧启动态已整体删除,三道等待共用同一个启动屏', () => {
    const app = readFileSync(join(ROOT, 'App.tsx'), 'utf8')
    const rootNavigator = readFileSync(join(ROOT, 'src/navigation/RootNavigator.tsx'), 'utf8')

    // 字体门 + 认证/导航覆盖层(按"整行就是该标签"计数,注释里提到的名字不算)
    expect(app).not.toMatch(/BootScreen|ActivityIndicator/)
    expect(app.match(/^\s*<LaunchScreen(?:\s+fullBleed)?\s*\/>$/gm)?.length ?? 0).toBe(2)
    // 状态栏图标明暗必须跟已解析主题走:auto 在浅色档首帧会先给白图标,纸白屏上闪白字
    expect(app).toContain("<StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />")
    expect(app).not.toContain('<StatusBar style="auto" />')
    // 组件 effect 晚于首帧,模块求值阶段必须先落一次原生 barStyle
    expect(app).toContain("StatusBar.setStyle?.(currentRnTheme() === 'dark' ? 'light' : 'dark')")
    // 覆盖层必须挂在 SafeAreaView 之外(盖住状态栏带),且用 fullBleed 关掉 inset 补偿
    const safeAreaClose = app.indexOf('</SafeAreaView>')
    const fullBleed = app.indexOf('<LaunchScreen fullBleed />')
    expect(safeAreaClose).toBeGreaterThan(0)
    expect(fullBleed).toBeGreaterThan(safeAreaClose)
    // 导航器自就绪门;历史「转圈 + 加载中」不得回潮
    expect(rootNavigator).not.toContain("t('about.loading')")
    expect(rootNavigator).toContain('return <LaunchScreen />')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
