// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment node
/**
 * OTA 防回退锁(2026-11-29 立,李总:「以后不要再出现回退的问题」)。
 *
 * 这不是行为测试,而是把三条曾被合并/历史快照冲掉的承诺钉在源码上:
 *  ① 原生启动阶段不抢先下载:app.config.js 的 checkOnLaunch 必须是 NEVER,
 *    否则 JS 读条卡还没挂载,更新已经在后台下完(慢网时甚至完全没有反馈)。
 *  ② 就绪态只能出现「立即重启」:UpdatePrompt.tsx 不得再引用 appUpdate.action,
 *    且 restartNow 必须同时覆盖普通横幅与强制阻塞层。
 *  ③ 下载完保留一拍 downloading,让 0% 读条至少画出来;APK 自动拉起靠进程级版本锁,
 *    不得退回 AsyncStorage 的 12 小时节流。
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function read(rel: string): string {
  return readFileSync(join(ROOT, rel), 'utf8')
}

describe('OTA 更新链路防回退锁', () => {
  it('app.config.js 关闭原生启动抢先下载(checkOnLaunch=NEVER)', () => {
    const config = read('app.config.js')
    expect(config).toMatch(/checkOnLaunch:\s*'NEVER'/)
    expect(config).not.toMatch(/checkOnLaunch:\s*'ALWAYS'/)
  })

  it('UpdatePrompt 就绪态只用 restartNow,不得回退到 appUpdate.action', () => {
    const prompt = read('src/components/UpdatePrompt.tsx')
    expect(prompt).not.toContain('appUpdate.action')
    expect(prompt.match(/appUpdate\.restartNow/g)?.length ?? 0).toBeGreaterThanOrEqual(2)
  })

  it('下载完成后保留 300ms downloading,让读条可见', () => {
    const ota = read('src/lib/ota-update.ts')
    expect(ota).toMatch(/fetchUpdateAsync\(\)[\s\S]{0,500}setTimeout\(resolve, 300\)/)
  })

  it('APK 自动拉起按进程内版本锁,不退回 AsyncStorage 节流', () => {
    const autoInstall = read('src/lib/auto-install.ts')
    expect(autoInstall).toContain('autoStartedVersion')
    expect(autoInstall).not.toMatch(/12\s*\*\s*60\s*\*\s*60/)
  })

  it('移动端点“一会再说”后重启胶囊只嵌在左侧抽屉底部用户行内，顶栏与登录页不得挂', () => {
    const prompt = read('src/components/UpdatePrompt.tsx')
    const drawer = read('src/components/Drawer.tsx')
    const mini = read('src/components/UpdateReadyMini.tsx')
    const navbar = read('src/components/NavBar.tsx')
    const app = read('App.tsx')
    expect(prompt).toContain('showUpdateMini')
    expect(prompt).toContain('hideUpdateMini')
    expect(prompt).toContain('handleLater')
    expect(prompt).toContain('onPress={handleLater}')
    expect(prompt).toContain("t('appUpdate.later')")
    expect(prompt).toContain('dismissOtaPrompt')
    expect(drawer).toContain('UpdateReadyMini')
    expect(drawer).toMatch(
      /isLoggedIn\s*\?\s*\([\s\S]{0,400}<View className="flex-row items-center"[\s\S]{0,1600}<UpdateReadyMini \/>/,
    )
    expect(mini).toContain("from '@ihui/shared/stores'")
    expect(mini).toContain('UPDATE_PROMPT.mini')
    expect(mini).toContain('compact')
    expect(mini).toContain("compact ? 'icon-xs' : 'xs'")
    expect(mini).toContain('RotateCw')
    expect(mini).toContain('flexDirection')
    expect(mini).not.toContain('LinearGradient')
    // 2026-12-18 真机实拍：Button 收到 pressedStyle 会退化成函数式 style，与 NativeWind className
    // 叠加后静态高度被丢弃，盒子塌成 0 高导致与用户行重叠、图标不居中。
    expect(mini).not.toMatch(/\bpressedStyle\s*=/)
    expect(navbar).not.toContain('UpdateReadyMini')
    expect(app).not.toContain('UpdateReadyMini')
  })

  it('更新卡与 AI 输入框共用紫辉光,并保留收回/发散呼吸', () => {
    const prompt = read('src/components/UpdatePrompt.tsx')
    const glow = read('src/components/update-card-glow.tsx')
    expect(prompt).toContain('UpdateCardGlow')
    expect(glow).toContain('AI_INPUT_GLOW_SHADOW')
    expect(glow).toContain('pulse.minScale')
    expect(glow).toContain('pulse.maxScale')
    expect(prompt).not.toContain('otaGlowRing')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
