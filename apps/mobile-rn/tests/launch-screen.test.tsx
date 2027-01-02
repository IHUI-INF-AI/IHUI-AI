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

import { LaunchScreen, resolveLaunchLocale } from '../src/components/LaunchScreen'
import { I18nProvider } from '../src/i18n'

const ROOT = join(__dirname, '..')

afterEach(() => {
  env.dark = false
})

describe('LaunchScreen(品牌启动屏)', () => {
  it('亮档:克劳德式极简锁定,画布取与原生开屏同值的纸白', () => {
    const { container, getByText } = render(<LaunchScreen locale="zh" />)
    const root = container.firstElementChild as HTMLElement
    expect(root).toBeTruthy()
    // #F5F5F5 —— 与 app.json splash.backgroundColor、withSplash.cjs SPLASH_COLOR 同值
    expect(root.style.backgroundColor).toBe('rgb(245, 245, 245)')
    // 渐变上下两端都必须同值:淡出到登录页时不能露第二张纸
    expect(
      Array.from(container.querySelectorAll('stop')).map((node) =>
        (node.getAttribute('stop-color') ?? '').toUpperCase(),
      ),
    ).toEqual(['#F5F5F5', '#F5F5F5'])
    expect(getByText('智汇')).toBeTruthy()
    expect(getByText('AI')).toBeTruthy()
    expect(getByText('一个入口，调度所有智能体')).toBeTruthy()
    // 十三版只留单色飘带 + 字标 + 一行小字:不得再出现圆/椭圆/圆角铭牌
    expect(container.querySelector('circle')).toBeNull()
    expect(container.querySelector('ellipse')).toBeNull()
    const plaque = Array.from(container.querySelectorAll('rect')).find(
      (node) => Number(node.getAttribute('rx')) >= 16,
    )
    expect(plaque).toBeUndefined()
    // 品牌图标是一条整路径:亮档 fill 必须直接取墨黑,且不得回潮渐变
    const mark = Array.from(container.querySelectorAll('svg')).find(
      (node) => node.getAttribute('viewBox') === '0 95 640 450',
    )
    expect(mark).toBeTruthy()
    expect(mark?.querySelector('defs, linearGradient, lineargradient')).toBeNull()
    expect(mark?.querySelector('path')?.getAttribute('fill')).toBe('#161616')
    // 页面最底部必须有品牌脚注,不能只剩一条发丝线
    expect(getByText('IHUI AI')).toBeTruthy()
    expect(getByText('AI超级应用')).toBeTruthy()
  })

  it('字标与全部启动屏文字统一用 HarmonyOS Sans SC,光学校正按该字体墨迹计算', () => {
    const source = readFileSync(join(ROOT, 'src/components/LaunchScreen.tsx'), 'utf8')
    expect(source).not.toMatch(/Songti SC|Times New Roman|Platform\.select\(/)
    expect(source.match(/fontFamily: RN_FONT_FAMILIES\.sans/g)?.length ?? 0).toBeGreaterThanOrEqual(5)
    expect(source).toContain('Math.round(wordmarkSize * 1.26)')
    expect(source).toContain('Math.round(wordmarkSize * 0.13)')
  })

  it('暗档:画布换成与原生开屏、登录页同值的页底深灰', () => {
    env.dark = true
    const { container, getByText } = render(<LaunchScreen locale="zh" />)
    const root = container.firstElementChild as HTMLElement
    // #242424 —— 与 app.json splash.dark.backgroundColor、withSplash.cjs SPLASH_COLOR_DARK、
    // 登录页/主应用 surface.bg 同值;否则启动屏淡出后会「黑一下再灰一下」
    expect(root.style.backgroundColor).toBe('rgb(36, 36, 36)')
    // 渐变上下两端都必须同值:淡出到登录页时不能露第二张纸
    expect(
      Array.from(container.querySelectorAll('stop')).map((node) =>
        (node.getAttribute('stop-color') ?? '').toUpperCase(),
      ),
    ).toEqual(['#242424', '#242424'])
    const darkMark = Array.from(container.querySelectorAll('svg')).find(
      (node) => node.getAttribute('viewBox') === '0 95 640 450',
    )
    expect(darkMark).toBeTruthy()
    expect(darkMark?.querySelector('path')?.getAttribute('fill')).toBe('#F2EEE7')
    expect(getByText('智汇')).toBeTruthy()
    expect(getByText('IHUI AI')).toBeTruthy()
  })

  it('英文环境自动切全英文文案,底部脚注跟着换', () => {
    const { getByText } = render(<LaunchScreen locale="en" />)
    expect(getByText('IHUI')).toBeTruthy()
    expect(getByText('AI')).toBeTruthy()
    expect(getByText('One entry. Every agent.')).toBeTruthy()
    expect(getByText('AI Super App')).toBeTruthy()
  })

  it('App 内语言已选英文时,启动屏跟 Provider 走而不是固守系统中文', () => {
    const { getByText, queryByText } = render(
      <I18nProvider initialLocale="en">
        <LaunchScreen />
      </I18nProvider>,
    )
    expect(getByText('IHUI')).toBeTruthy()
    expect(getByText('One entry. Every agent.')).toBeTruthy()
    expect(getByText('AI Super App')).toBeTruthy()
    expect(queryByText('智汇')).toBeNull()
  })

  it.each([
    ['zh-CN', 'zh'],
    ['zh-TW', 'zh'],
    ['zh-Hant-HK', 'zh'],
    ['en-US', 'en'],
    ['ja-JP', 'en'],
    ['ko-KR', 'en'],
    ['', 'en'],
  ])('设备语言 %s 判定为 %s', (locale, expected) => {
    expect(resolveLaunchLocale(locale)).toBe(expected)
  })

  it('旧启动态已整体删除,三道等待共用同一个启动屏', () => {
    const app = readFileSync(join(ROOT, 'App.tsx'), 'utf8')
    const rootNavigator = readFileSync(join(ROOT, 'src/navigation/RootNavigator.tsx'), 'utf8')

    // 字体门 + 导航器共用启动屏;App.tsx 只保留最外层那一个 fullBleed 实例
    // (2026-12-12 单实例收口:AppInner 的第二份覆盖层已删除,避免两份换树空窗)
    expect(app).not.toMatch(/BootScreen|ActivityIndicator/)
    expect(app.match(/^\s*<LaunchScreen(?:\s+fullBleed)?\s*\/>$/gm)?.length ?? 0).toBe(1)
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
    // 首启隐私判定未出结果前不得撤启动屏,否则导航已就绪但弹窗还没挂 ⇒ 闪空白纸面
    expect(app).toContain('!ready || !navReady || !privacyResolved')
    expect(app).toContain('setPrivacyResolved(true)')
    // RN Modal 是独立原生窗口,会盖住品牌屏;必须在品牌屏开始淡出的同一刻再挂隐私弹窗
    expect(app).toContain('privacyVisible && privacyGateOpen')
    // 地板从挂载起算,冷启动 JS 初始化不会把品牌屏时间耗光
    expect(app).toContain('if (!launchHold) return')
    expect(app).toContain('const MIN_LAUNCH_HOLD_MS = 2200')
    // 导航器自就绪门;历史「转圈 + 加载中」不得回潮
    expect(rootNavigator).not.toContain("t('about.loading')")
    expect(rootNavigator).toContain('return <LaunchScreen />')
    // 原生开屏的状态栏图标明暗必须由主题 bool 决定:亮档纸白配白图标 = 看不见
    // (2026-12-12 模拟器冷启 v_005 帧实测),不能只靠 JS 首帧的 setStyle 兜底
    const splashPlugin = readFileSync(join(ROOT, 'plugins/withSplash.cjs'), 'utf8')
    expect(splashPlugin).toContain('android:windowLightStatusBar')
    expect(splashPlugin).toContain('splash_status_bar_light')
    // 2026-12-13 机主定案:原生层只留纯色,不再画品牌标;Android 12+ 的 icon 用透明 shape。
    // 一旦有人把 bitmap/品牌图加回原生 windowBackground,这里直接拦红。
    expect(splashPlugin).not.toContain('<bitmap')
    expect(splashPlugin).toContain('splashscreen_transparent')
    // Android 15 edge-to-edge 下主题属性不可靠,MainActivity 拿到 window 后必须再落一次
    const statusBarPlugin = readFileSync(join(ROOT, 'plugins/withSplashStatusBar.cjs'), 'utf8')
    expect(statusBarPlugin).toContain('WindowCompat.getInsetsController')
    expect(statusBarPlugin).toContain('isAppearanceLightStatusBars')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
