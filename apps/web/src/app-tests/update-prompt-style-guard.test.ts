// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const read = (rel: string) => fs.readFileSync(path.resolve(here, rel), 'utf8')

const prompt = read('../components/common/UpdatePrompt.tsx')
const webMini = read('../components/common/UpdateReadyMini.tsx')
const sidebarUserRow = read('../components/sidebar/SidebarUserRow.tsx')
const notice = read('../components/common/UpdateNoticeCard.tsx')
const promptSurface = read('../components/common/prompt-surface.ts')
const floatingBanner = read('../components/layout/FloatingBanner.tsx')
const pwaInstall = read('../components/common/PWAInstallPrompt.tsx')
const dailyCheckIn = read('../components/common/DailyCheckInPrompt.tsx')
const gate = read('../components/common/AppVersionGatePrompt.tsx')
const pwa = read('../components/common/PWAUpdatePrompt.tsx')
const shell = read('../components/layout/GlobalShell.tsx')
const topbar = read('../components/layout/GlobalTopBar.tsx')
const css = read('../../app/globals.css')
const mobileOta = read('../../../mobile-rn/src/components/UpdatePrompt.tsx')
const mobileApk = read('../../../mobile-rn/src/components/ApkUpdatePrompt.tsx')
const mobileCardStyles = read('../../../mobile-rn/src/components/update-card-styles.ts')
const mobileGlow = read('../../../mobile-rn/src/components/update-card-glow.tsx')
const mobileNavbar = read('../../../mobile-rn/src/components/NavBar.tsx')
const mobileApp = read('../../../mobile-rn/App.tsx')
const mobileDrawer = read('../../../mobile-rn/src/components/Drawer.tsx')
const mobileMini = read('../../../mobile-rn/src/components/UpdateReadyMini.tsx')
const miniStore = read('../../../../packages/shared/src/stores/update-mini-store.ts')
const updateSpec = read('../../../../packages/design-tokens/src/update-prompt.ts')

/** 注释里提到某个类名不算使用/不算定义 —— 判据必须去注释后再认。 */
const stripCode = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '')

const promptCode = stripCode(prompt)
const noticeCode = stripCode(notice)
const promptSurfaceCode = stripCode(promptSurface)
const gateCode = stripCode(gate)
const pwaCode = stripCode(pwa)
const shellCode = stripCode(shell)
const topbarCode = stripCode(topbar)
const cssCode = stripCode(css)

/**
 * 桌面更新卡视觉守卫（2026-11-30 跨端收口）。
 *
 * 下载态与就绪态共用同一套卡片骨架（图标 40 / 圆角 12 / 内边距 12 / 动作槽 36 / 4px 进度），
 * 几何与辉光只从 `UPDATE_PROMPT` 取；不再回退到旧版右下角单行胶囊或裸 shadow 类。
 */
describe('桌面更新卡视觉守卫', () => {
  it('不得出现硬编码靛蓝发光（§4 禁止蓝色发光边框）', () => {
    for (const [name, src] of [
      ['globals.css', cssCode],
      ['UpdatePrompt.tsx', promptCode],
    ] as const) {
      expect(src, name).not.toMatch(/rgba?\(\s*129\s*,\s*140\s*,\s*248/)
      expect(src, name).not.toMatch(/#818cf8/i)
    }
  })

  it('发光族类名已整族删除：组件不得引用，样式表不得定义', () => {
    for (const cls of ['update-card-glow', 'update-btn-orbit', 'update-btn-orbit-glow']) {
      expect(promptCode, cls).not.toContain(cls)
      expect(cssCode, cls).not.toContain(cls)
    }
    expect(promptCode).not.toMatch(/className=.*update-orbit-border/)
    expect(cssCode).not.toMatch(/^\.update-orbit-border\s*[,{]/m)
  })

  it('状态色走令牌：不得回退 Tailwind 硬编码 red/green 调色板', () => {
    // 回滚提示与强更提示都必须走 warning 令牌，随主题翻转。
    expect(promptCode).not.toMatch(/\b(?:text|bg|border|from|to)-(?:red|green|emerald)-\d{2,3}\b/)
    expect(promptCode).toContain('text-warning-text')
  })

  it('卡片必须避开桌面自绘顶栏：右下角挂住，不回退顶部横幅', () => {
    expect(promptCode).toContain('fixed inset-x-4 bottom-5 z-[70]')
    expect(promptCode).toContain('sm:right-6')
    expect(promptCode).not.toMatch(/\btop-14\b/)
  })

  it('投影走共享辉光契约，不得回退裸 shadow-card', () => {
    expect(promptCode).toContain('UPDATE_PROMPT.halo')
    expect(promptCode).toContain('boxShadow:')
    expect(promptCode).not.toContain('shadow-card')
    expect(promptSurfaceCode).toContain(
      'rounded-xl border border-line-container bg-card shadow-elevation-lg',
    )
    expect(noticeCode).toContain('FLOATING_PROMPT_SURFACE_CLASS')
    expect(gateCode).toContain('shadow-elevation-xl')
    expect(gateCode).not.toMatch(/["'\s]shadow-elevation-lg\b/)
    for (const [name, src] of [
      ['UpdateNoticeCard', noticeCode],
      ['AppVersionGatePrompt', gateCode],
    ] as const) {
      expect(src, name).not.toMatch(/["'\s]shadow["'\s]/)
    }
  })

  it('全站悬浮提示窗共用唯一表面定义', () => {
    expect(promptSurfaceCode).toContain(
      'rounded-xl border border-line-container bg-card shadow-elevation-lg',
    )
    for (const [name, src] of [
      ['FloatingBanner', floatingBanner],
      ['UpdateNoticeCard', notice],
      ['PWAInstallPrompt', pwaInstall],
      ['DailyCheckInPrompt', dailyCheckIn],
    ] as const) {
      expect(stripCode(src), name).toContain('FLOATING_PROMPT_SURFACE_CLASS')
    }
  })

  it('卡片骨架与动作槽走 UPDATE_PROMPT 共享规格', () => {
    expect(promptCode).toContain('UPDATE_PROMPT.card.radius')
    expect(promptCode).toContain('UPDATE_PROMPT.card.padding')
    expect(promptCode).toContain('UPDATE_PROMPT.icon.size')
    expect(promptCode).toContain('UPDATE_PROMPT.icon.radius')
    expect(promptCode).toContain('UPDATE_PROMPT.progress.height')
    expect(promptCode).toContain('UPDATE_PROMPT.action.height')
    expect(promptCode).toContain('UPDATE_PROMPT.action.radius')
    expect(promptCode).toContain('flex w-full flex-col')
  })

  it('下载进度来自真实 percent，不得出现假倒计时', () => {
    expect(promptCode).toContain('update-download-progress')
    expect(promptCode).toContain('downloadPercent')
    expect(promptCode).toContain('aria-live="polite"')
    expect(promptCode).not.toMatch(/countdown|remainingSeconds/i)
  })

  it('移动端 OTA / APK 共用同一份皮肤与 UPDATE_PROMPT 几何，不再各写一套数字', () => {
    for (const [name, src] of [
      ['UpdatePrompt.tsx', stripCode(mobileOta)],
      ['ApkUpdatePrompt.tsx', stripCode(mobileApk)],
    ] as const) {
      expect(src, name).toContain('UPDATE_CARD_STYLES')
      expect(src, name).toContain('UPDATE_PROMPT.mobile.side')
      // 底部动作行已取消：按钮和左侧提示都收进上半区。
      expect(src, name).not.toContain('styles.footer')
    }
    const skin = stripCode(mobileCardStyles)
    expect(skin).toContain('UPDATE_PROMPT.card.radius')
    expect(skin).toContain('UPDATE_PROMPT.mobile.padding')
    expect(skin).toContain('UPDATE_PROMPT.icon.size')
    // 进度条几何由两张卡直接传给进度条组件（同取 UPDATE_PROMPT.progress）
    for (const [name, src] of [
      ['UpdatePrompt.tsx', stripCode(mobileOta)],
      ['ApkUpdatePrompt.tsx', stripCode(mobileApk)],
    ] as const) {
      expect(src, name).toContain('UPDATE_PROMPT.progress.height')
      expect(src, name).toContain('UPDATE_PROMPT.progress.radius')
    }
    expect(skin).toContain('UPDATE_PROMPT.action.radius')
    expect(skin).not.toContain('height: UPDATE_PROMPT.action.height')
    expect(skin).toContain('UPDATE_PROMPT.notes.radius')
  })

  it('下载/安装过程必须有微弱的辉光呼吸，桌面与移动同取 UPDATE_PROMPT.halo.pulse', () => {
    const spec = stripCode(updateSpec)
    expect(spec).toContain('pulse:')
    expect(spec).toContain('periodMs: 3600')
    expect(spec).toContain('minOpacity: 0.6')
    // 桌面下载态：WAAPI 驱动 boxShadow 呼吸，不能只画一张静止阴影。
    expect(promptCode).toContain('card.animate')
    expect(promptCode).toContain('UPDATE_PROMPT.halo.pulse')
    expect(promptCode).toContain('iterations: Infinity')
    // 移动两卡共用 UpdateCardGlow；过程态才呼吸，静止态保持满强度。
    for (const [name, src] of [
      ['UpdatePrompt.tsx', stripCode(mobileOta)],
      ['ApkUpdatePrompt.tsx', stripCode(mobileApk)],
    ] as const) {
      expect(src, name).toContain('UpdateCardGlow')
    }
    const glow = stripCode(mobileGlow)
    expect(glow).toContain('UPDATE_PROMPT.halo.pulse')
    expect(glow).toContain('AI_INPUT_GLOW_SHADOW')
    expect(glow).toContain('active')
  })

  it('更新重启胶囊跨端统一保留在左侧侧边栏底部用户行内，共用规格与状态', () => {
    const spec = stripCode(updateSpec)
    expect(spec).toContain('mini:')
    expect(spec).toContain("fg: '#2563EB'")
    expect(spec).toContain('later:')
    // Web：顶栏不再挂蓝钮；侧栏用户行右侧嵌统一重启胶囊；卡片「一会再说」把重启回调交给 store。
    expect(topbarCode).not.toContain('update-ready-mini-slot')
    expect(stripCode(sidebarUserRow)).toContain('UpdateReadyMini')
    expect(stripCode(sidebarUserRow)).toContain('flex items-center gap-1')
    expect(stripCode(sidebarUserRow)).toMatch(/<UpdateReadyMini \/>/)
    expect(promptCode).toContain('handleLater')
    expect(promptCode).toContain('showUpdateMini')
    expect(promptCode).toContain('hideUpdateMini')
    expect(promptCode).toContain('UPDATE_PROMPT.later.height')
    expect(promptCode).not.toContain('createPortal')
    expect(stripCode(webMini)).toContain('UPDATE_PROMPT.mini')
    expect(stripCode(webMini)).toContain('useUpdateMini')
    expect(stripCode(webMini)).toContain('RotateCw')
    expect(stripCode(webMini)).toContain("t('readyRestart')")
    expect(stripCode(webMini)).not.toContain('update-ready-mini-row')
    expect(stripCode(webMini)).not.toContain('linear-gradient')
    expect(cssCode).not.toContain('@keyframes ihui-update-mini-shine')
    expect(cssCode).toContain('.update-mini-restart')
    // 移动端：重启胶囊只嵌在左侧抽屉底部用户行内，顶栏与登录页不得挂；共用同一 store。
    const mobileOtaCode = stripCode(mobileOta)
    expect(mobileOtaCode).toContain('showUpdateMini')
    expect(mobileOtaCode).toContain('hideUpdateMini')
    expect(mobileOtaCode).toContain('handleLater')
    expect(mobileOtaCode).toContain("t('appUpdate.later')")
    expect(mobileOtaCode).toContain('dismissOtaPrompt')
    expect(stripCode(mobileDrawer)).toContain('UpdateReadyMini')
    expect(stripCode(mobileDrawer)).toMatch(
      /<View className="flex-row items-center"[\s\S]{0,1400}<UpdateReadyMini \/>/,
    )
    expect(stripCode(mobileMini)).toContain("from '@ihui/shared/stores'")
    expect(stripCode(mobileMini)).toContain('UPDATE_PROMPT.mini')
    expect(stripCode(mobileMini)).toContain('RotateCw')
    expect(stripCode(mobileMini)).toContain('flexDirection')
    expect(stripCode(mobileMini)).not.toContain('LinearGradient')
    expect(stripCode(mobileMini)).not.toContain('Svg')
    expect(stripCode(mobileNavbar)).not.toContain('UpdateReadyMini')
    expect(stripCode(mobileApp)).not.toContain('UpdateReadyMini')
    expect(stripCode(mobileCardStyles)).toContain('UPDATE_PROMPT.later.radius')
    expect(stripCode(mobileCardStyles)).not.toContain('height: UPDATE_PROMPT.later.height')
    expect(spec).toContain('collapseDelayMs: 3000')
    expect(spec).toContain('compactSize: 28')
    expect(stripCode(webMini)).toContain('mini.compactSize')
    expect(stripCode(webMini)).toContain('data-compact')
    expect(stripCode(mobileMini)).toContain("compact ? 'icon-xs' : 'xs'")
    expect(stripCode(mobileMini)).toContain('compact')
    // 跨端共用同一份小钮状态机：3 秒计时在共享 store，抽屉晚打开也直接是图标态。
    const storeCode = stripCode(miniStore)
    expect(storeCode).toContain('useSyncExternalStore')
    expect(storeCode).toContain('showUpdateMini')
    expect(storeCode).toContain('hideUpdateMini')
    expect(storeCode).toContain('collapseDelayMs')
    expect(storeCode).toContain('setTimeout')
    expect(storeCode).toContain('clearTimeout')
    expect(storeCode).toContain('compact: true')
  })

  it('标题按状态取词：ready / rollback 两条键径，不得三元链兜底', () => {
    expect(promptCode).toContain("t('readyTitle')")
    expect(promptCode).toContain("t('readyRollbackTitle')")
    expect(promptCode).not.toMatch(/status === 'error'\s*\?\s*t\('error'\)/)
  })

  it('强更弹窗必须限高 + 正文可滚：长 releaseNotes 不能把按钮顶出视口', () => {
    expect(gateCode).toMatch(/max-h-\[calc\(100vh-2rem\)\]/)
    expect(gateCode).toContain('overflow-y-auto')
    expect(gateCode).toContain('shrink-0 items-center justify-end')
  })

  it('强更弹窗层级必须高于同列 PWA 浮层', () => {
    expect(gateCode).toContain('z-max')
    expect(gateCode).not.toContain('z-modal flex items-center justify-center bg-background/80')
  })
})

/**
 * PWA/通知卡多端统一守卫（2026-11-13 立，保留至今）。
 */
describe('更新提示多端统一（2026-11-13 立）', () => {
  it('web 端 PWA 提示必须顶部挂住（不再是桌面右下角悬浮）', () => {
    expect(shellCode).not.toMatch(/fixed bottom-4 right-4/)
    expect(shellCode).toContain('top-1.5 z-modal')
    expect(shellCode).toContain('FLOATING_BANNER_ANCHOR_STYLE')
  })

  it('顶部横幅滑入/滑出动画必须在 globals.css 单一真相源定义', () => {
    expect(cssCode).toContain('@keyframes ihui-update-banner-in')
    expect(cssCode).toContain('@keyframes ihui-update-banner-out')
    expect(cssCode).toContain('.animate-update-banner-in')
    expect(cssCode).toContain('.animate-update-banner-out')
  })

  it('PWA 提示必须滑入 + 对称滑出，禁止“啪一下消失”', () => {
    expect(pwaCode).toContain('animate-update-banner-in')
    expect(pwaCode).toContain('animate-update-banner-out')
    expect(pwaCode).toContain('onAnimationEnd')
  })

  it('PWA 提示文案仍走 appUpdate 单一真相源', () => {
    expect(pwaCode).toContain("useTranslations('appUpdate')")
  })

  it('退场动画被暂停/禁用时必须有兜底卸载计时，不能永久卡在顶部遮挡页面', () => {
    expect(pwa).toContain('PWA_UPDATE_LEAVE_FALLBACK_MS')
    expect(pwa).toContain('setVisible(false)')
    expect(pwa).toContain('setLeaving(false)')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
