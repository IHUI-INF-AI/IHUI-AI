// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
// @ts-expect-error 无类型 JS 扫描器;与生产构建前置守门共用同一份实现
import { scanAlphaBlurGlow, scanAlphaStructuralBlocks, scanAlphaVarBackgrounds, scanApiArtifactFlatBackdrops, scanArbitraryAlphaUtilityBackgrounds, scanCanvasAlphaFills, scanCssAlphaBackgrounds, scanEmbeddedAlphaBackgrounds, scanLargeFilterBlur, scanNoGlass, scanSemanticAlphaGradientStops, scanStaticAlphaBackgrounds, scanSurfaceAlpha } from '../../../../scripts/lib/no-glass-scan.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..', '..', '..', '..')

/**
 * 结构面实底守卫(2026-12-05 立,2026-12-31 并入统一去玻璃判据)。
 *
 * 只允许交互态与遮罩使用 alpha;`bg-card` / `bg-background` / `bg-popover` /
 * `bg-shell-panel` / `bg-master-*` 等结构面一律锁成实底,防止重新出现“浅玻璃”。
 * 覆盖全部产品面(Web / 共享组件 / 浏览器扩展 / RN / 小程序 / 桌面内嵌页),
 * 扫描口径由 scripts/lib/no-glass-scan.mjs 的 scanSurfaceAlpha 单一维护。
 */
describe('结构面不允许半透明玻璃底', () => {
  it('全部产品面结构面只允许实底,alpha 仅限交互态与遮罩', () => {
    const violations = scanSurfaceAlpha(repoRoot)
    expect(violations, `结构面仍带半透明底:\n${violations.join('\n')}`).toEqual([])
  }, 180000)

  it('结构面 CSS 令牌定义本身也不允许透明取值', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-token-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/app'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/app/fixture.css'),
        [
          ':root { --color-card: #ffffff; --color-background: var(--custom-bg); }',
          'html.dark { --color-shell-panel: color-mix(in srgb, #1a1a1a 94%, transparent); }',
          '.ok { --color-sidebar: rgba(0, 0, 0, 0.88); --panel: rgba(21, 26, 36, 0.92); }',
          '.bad-soft { --panel-soft: rgba(255, 255, 255, 0.04); }',
        ].join('\n'),
      )
      const tokenViolations = scanSurfaceAlpha(fixture).filter((item: string) =>
        item.includes('结构面令牌半透明'),
      )
      expect(tokenViolations).toEqual([
        'apps/web/app/fixture.css:2 [结构面令牌半透明] --color-shell-panel: color-mix(in srgb, #1a1a1a 94%, transparent)',
        'apps/web/app/fixture.css:3 [结构面令牌半透明] --color-sidebar: rgba(0, 0, 0, 0.88)',
        'apps/web/app/fixture.css:3 [结构面令牌半透明] --panel: rgba(21, 26, 36, 0.92)',
        'apps/web/app/fixture.css:4 [结构面令牌半透明] --panel-soft: rgba(255, 255, 255, 0.04)',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('浮层/提示标签的直接 rgba 与 color-mix 近实心底必须改为实色', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-floating-'))
    try {
      mkdirSync(path.join(fixture, 'apps/api/src'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/api/src/fixture.ts'),
        [
          'const css = `',
          '.tip{background:rgba(18,20,24,.94)}',
          '.badge{background:color-mix(in srgb,var(--x) 94%,transparent)}',
          '.mask{position:fixed;inset:0;background:rgba(0,0,0,.9)}',
          '`',
        ].join('\n'),
      )
      const floatingViolations = scanSurfaceAlpha(fixture).filter((item: string) =>
        item.includes('浮层背景近实心半透明'),
      )
      expect(floatingViolations).toEqual([
        'apps/api/src/fixture.ts:2 [浮层背景近实心半透明] background:rgba(18,20,24,.94)',
        'apps/api/src/fixture.ts:3 [浮层背景近实心半透明] background:color-mix(in srgb,var(--x) 94%,transparent)',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('三元表达式、变量底色、withAlpha 与静态浅底标签禁止近实心半透明,遮罩与交互态豁免', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-near-deep-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/app'), { recursive: true })
      mkdirSync(path.join(fixture, 'apps/mobile-rn/src'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/app/fixture.tsx'),
        [
          'export const a = <div style={{ backgroundColor: warn ? "rgba(69,26,3,0.92)" : "rgba(7,10,15,0.92)" }} />',
          "const tooltipBg = isDark ? 'rgba(15,23,42,0.95)' : 'rgba(255,255,255,0.97)'",
          "const slashStyle = { background: 'rgb(0 0 0 / 90%)' }",
          "const hexStyle = { backgroundColor: '#0f172af2' }",
          'const tag = <span className="absolute left-3 top-3 bg-white/90" />',
          'const okHover = <span className="hover:bg-white/90" />',
          'const okOverlay = <div className="fixed inset-0 bg-black/90" />',
          'const okCover = <button className="absolute inset-0 bg-black/90" />',
        ].join('\n'),
      )
      writeFileSync(
        path.join(fixture, 'apps/mobile-rn/src/fixture.ts'),
        [
          'const panelStyle = { backgroundColor: withAlpha(tokens.surface.light, 0.9) }',
          '// 豁免类别：示意图装饰色，非结构面背景',
          "const demoBg = 'rgba(10,20,30,0.92)'",
        ].join('\n'),
      )
      const deepViolations = scanSurfaceAlpha(fixture).filter(
        (item: string) =>
          item.includes('浮层背景近实心半透明') ||
          item.includes('近实心变量底色') ||
          item.includes('近实心浅底标签'),
      )
      expect(deepViolations).toEqual([
        'apps/web/app/fixture.tsx:1 [浮层背景近实心半透明] backgroundColor:warn ? "rgba(69,26,3,0.92)" : "rgba(7,10,15,0.92)"',
        "apps/web/app/fixture.tsx:3 [浮层背景近实心半透明] background:'rgb(0 0 0 / 90%)'",
        "apps/web/app/fixture.tsx:4 [浮层背景近实心半透明] backgroundColor:'#0f172af2'",
        'apps/mobile-rn/src/fixture.ts:1 [浮层背景近实心半透明] backgroundColor:withAlpha(tokens.surface.light, 0.9)',
        "apps/web/app/fixture.tsx:2 [近实心变量底色] tooltipBg:isDark ? 'rgba(15,23,42,0.95)' : 'rgba(255,255,255,0.97)'",
        'apps/web/app/fixture.tsx:5 [近实心浅底标签] bg-white/90',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('带 TS 类型标注的常量、多层渐变、彩色/语义近实心类与新增扫描面同属硬门', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-typed-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/app'), { recursive: true })
      mkdirSync(path.join(fixture, 'apps/mobile-rn'), { recursive: true })
      mkdirSync(path.join(fixture, 'apps/desktop/src-tauri/resources'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/app/fixture.tsx'),
        [
          "const HEADER_BG: Record<string, string> = { connecting: 'rgba(8,10,14,0.86)' }",
          'const tag = <span className="bg-red-500/95 bg-muted/90 bg-master-soft/80 dark:bg-emerald-700/80" />',
          'const ok = <span className="hover:bg-cta/90 active:bg-accent/80" />',
          'const orb = `.orb {',
          '  background:',
          '    radial-gradient(circle, rgba(255,255,255,.55) 0%, transparent 42%),',
          '    linear-gradient(145deg, rgba(60,68,84,.95), #12141a);',
          '}`',
          'const modern = `.x { background: oklch(0.2 0 0 / 0.9); }`',
          'const mix = `.m { background: color-mix(in srgb, var(--x), transparent 15%); }`',
          'const varmix = `.v { background: rgb(' + 'var(--x) / 0.9); }`',
        ].join('\n'),
      )
      writeFileSync(
        path.join(fixture, 'apps/desktop/src-tauri/resources/fixture.js'),
        "el.style.cssText = 'background: rgba(12,14,18,0.94)'",
      )
      writeFileSync(
        path.join(fixture, 'apps/mobile-rn/global.css'),
        '.x { background: color-mix(in srgb, var(--x) 92%, transparent); }',
      )
      const all = scanSurfaceAlpha(fixture)
      expect(all).toEqual(
        expect.arrayContaining([
          "apps/web/app/fixture.tsx:1 [近实心变量底色] HEADER_BG:{ connecting: 'rgba(8,10,14,0.86)' }",
          'apps/web/app/fixture.tsx:2 [近实心浅底标签] bg-red-500/95',
          'apps/web/app/fixture.tsx:2 [近实心浅底标签] bg-muted/90',
          'apps/web/app/fixture.tsx:2 [近实心浅底标签] bg-master-soft/80',
          'apps/web/app/fixture.tsx:2 [近实心浅底标签] dark:bg-emerald-700/80',
          "apps/desktop/src-tauri/resources/fixture.js:1 [浮层背景近实心半透明] background:rgba(12,14,18,0.94)'",
          'apps/mobile-rn/global.css:1 [浮层背景近实心半透明] background:color-mix(in srgb, var(--x) 92%, transparent)',
        ]),
      )
      const joined = all.join('\n')
      expect(joined).toContain(
        'apps/web/app/fixture.tsx:5 [浮层背景近实心半透明] background:radial-gradient(circle',
      )
      expect(joined).toContain(
        'apps/web/app/fixture.tsx:9 [浮层背景近实心半透明] background:oklch(0.2 0 0 / 0.9)',
      )
      expect(joined).toContain(
        'apps/web/app/fixture.tsx:10 [浮层背景近实心半透明] background:color-mix(in srgb, var(--x), transparent 15%)',
      )
      expect(joined).toContain(
        'apps/web/app/fixture.tsx:11 [浮层背景近实心半透明] background:rgb(' + 'var(--x) / 0.9)',
      )
      expect(joined).not.toContain('hover:bg-cta/90')
      expect(joined).not.toContain('active:bg-accent/80')
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('方括号任意近实心类、Canvas 矩形填充、RN 根文件与鸿蒙源码同属硬门', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-arbitrary-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/app'), { recursive: true })
      mkdirSync(path.join(fixture, 'apps/mobile-rn/harmony/entry'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/app/fixture.tsx'),
        [
          'const a = <span className="bg-[rgba(0,0,0,0.92)]" />',
          'const b = <span className="bg-[#ffffffeb]" />',
          'const c = <span className="bg-[rgb(0_0_0_/_0.9)]" />',
          'const d = <span className="bg-[color-mix(in_srgb,var(--x)_92%,transparent)]" />',
          'const okSolid = <span className="bg-[#07111f]" />',
          'const okHover = <span className="hover:bg-[rgba(0,0,0,0.92)]" />',
        ].join('\n'),
      )
      writeFileSync(
        path.join(fixture, 'apps/web/app/fixture-canvas.ts'),
        [
          "ctx.fillStyle = 'rgba(255,255,255,0.82)'",
          'ctx.fillRect(0, 0, 10, 10)',
          "ctx.fillStyle = 'rgba(255,255,255,0.86)'",
          "ctx.fillText('page', 0, 0)",
        ].join('\n'),
      )
      writeFileSync(
        path.join(fixture, 'apps/mobile-rn/App.tsx'),
        "const s = { backgroundColor: 'rgba(10,10,10,0.92)' }",
      )
      writeFileSync(
        path.join(fixture, 'apps/mobile-rn/harmony/entry/Index.ets'),
        ['Column() {', '  Text("ok")', '}', '.backgroundBlurStyle(BlurStyle.Thick)'].join('\n'),
      )
      const surface = scanSurfaceAlpha(fixture)
      expect(surface).toEqual(
        expect.arrayContaining([
          'apps/web/app/fixture.tsx:1 [近实心浅底标签] bg-[rgba(0,0,0,0.92)]',
          'apps/web/app/fixture.tsx:2 [近实心浅底标签] bg-[#ffffffeb]',
          'apps/web/app/fixture.tsx:3 [近实心浅底标签] bg-[rgb(0_0_0_/_0.9)]',
          'apps/web/app/fixture.tsx:4 [近实心浅底标签] bg-[color-mix(in_srgb,var(--x)_92%,transparent)]',
          'apps/web/app/fixture-canvas.ts:1 [Canvas 近实心表面填充] fillStyle:rgba(255,255,255,0.82)',
          "apps/mobile-rn/App.tsx:1 [浮层背景近实心半透明] backgroundColor:'rgba(10,10,10,0.92)'",
        ]),
      )
      const joined = surface.join('\n')
      expect(joined).not.toContain('bg-[#07111f]')
      expect(joined).not.toContain('hover:bg-[rgba(0,0,0,0.92)]')
      expect(joined).not.toContain('fillStyle:rgba(255,255,255,0.86)')
      const rules = scanNoGlass(fixture)
      expect(rules.join('\n')).toContain(
        'apps/mobile-rn/harmony/entry/Index.ets:4 [原生背景模糊 API]',
      )
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('近实心白色/黑色透明档令牌间接用作背景时同样必须改实色,文字色不误伤', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-alpha-token-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/app'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/app/fixture.tsx'),
        [
          'const a = <View style={{ backgroundColor: rnCssLight.white98 }} />',
          'const b = <span className="bg-[var(--color-black-90)]" />',
          'const c = <span className="bg-white-95" />',
          'const d = <span className="bg-(--color-white-95)" />',
          'const okHover = <span className="hover:bg-white-90" />',
          'const okFadedToken = <span className="bg-white-95/40" />',
          'const okText = <span className="text-[var(--color-white-98)]" />',
          'const okSolid = <View style={{ backgroundColor: rnCssLight.surfaceLight }} />',
          'const okMask = <div className="fixed inset-0 bg-[var(--color-black-90)]" />',
          '// 豁免类别：装饰底色，非结构面背景',
          'const okDeco = { backgroundColor: rnCssLight.white90 }',
        ].join('\n'),
      )
      const tokenViolations = scanSurfaceAlpha(fixture).filter((item: string) =>
        item.includes('近实心透明档底色'),
      )
      expect(tokenViolations).toEqual([
        'apps/web/app/fixture.tsx:2 [近实心透明档底色] bg-[var(--color-black-90)]',
        'apps/web/app/fixture.tsx:3 [近实心透明档底色] bg-white-95',
        'apps/web/app/fixture.tsx:4 [近实心透明档底色] bg-(--color-white-95)',
        'apps/web/app/fixture.tsx:1 [近实心透明档底色] backgroundColor:rnCssLight.white98',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('渐变停靠点近实心透明类与方括号色值同样是假底,悬停遮罩与豁免标注除外', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-gradient-stop-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/app'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/app/fixture.tsx'),
        [
          'const a = <section className="rounded-xl bg-gradient-to-b from-card/95 via-background to-background" />',
          'const b = <span className="via-[rgba(0,0,0,0.92)]" />',
          'const c = <span className="from-white-95 via-[var(--color-black-90)]" />',
          'const d = <span className="from-(--color-white-90)" />',
          'const okHover = <span className="hover:from-card/95" />',
          'const okFadedToken = <span className="from-white-95/40" />',
          'const okGroupHover = <span className="from-black/80 group-hover:opacity-100" />',
          'const okOverlay = <div className="fixed inset-0 from-black/90" />',
          '/* 豁免类别：图表数据条渐变，非结构面背景 */',
          'const okChart = <span className="from-info/30 to-info/85" />',
          'const okSolid = <span className="from-violet-50 to-background" />',
        ].join('\n'),
      )
      const gradientViolations = scanSurfaceAlpha(fixture).filter((item: string) =>
        item.includes('近实心渐变底色'),
      )
      expect(gradientViolations).toEqual([
        'apps/web/app/fixture.tsx:1 [近实心渐变底色] from-card/95',
        'apps/web/app/fixture.tsx:2 [近实心渐变底色] via-[rgba(0,0,0,0.92)]',
        'apps/web/app/fixture.tsx:3 [近实心渐变底色] from-white-95',
        'apps/web/app/fixture.tsx:3 [近实心渐变底色] via-[var(--color-black-90)]',
        'apps/web/app/fixture.tsx:4 [近实心渐变底色] from-(--color-white-90)',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('吸顶/吸底元素会盖住滚动内容,必须使用实色背景,悬停态与豁免标注除外', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-sticky-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/app'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/app/fixture.tsx'),
        [
          'const okSolid = <thead className="sticky top-0 bg-muted" />',
          'const badSlash = <thead className="sticky top-0 bg-muted/50" />',
          'const badSplit = <div className={cn("bg-card/70", active && "sticky bottom-0")} />',
          'const badArbitrary = <div className="sticky top-0 bg-white/[0.06]" />',
          'const okHover = <div className="sticky top-0 hover:bg-muted/50" />',
          'const okOverlay = <div className="fixed inset-0 bg-black/40" />',
          '/* 豁免类别：测试用悬停装饰,非吸顶结构面 */',
          'const okAnnotated = <div className="sticky top-0 bg-muted/30" />',
          'const bracketAlpha = <span className="bg-card/[0.65]" />',
        ].join('\n'),
      )
      const surface = scanSurfaceAlpha(fixture)
      expect(surface.filter((item: string) => item.includes('吸顶半透明底'))).toEqual([
        'apps/web/app/fixture.tsx:2 [吸顶半透明底] bg-muted/50',
        'apps/web/app/fixture.tsx:3 [吸顶半透明底] bg-card/70',
        'apps/web/app/fixture.tsx:4 [吸顶半透明底] bg-white/[0.06]',
      ])
      expect(surface.filter((item: string) => item.includes('结构面半透明底'))).toEqual([
        'apps/web/app/fixture.tsx:3 [结构面半透明底] bg-card/70',
        'apps/web/app/fixture.tsx:9 [结构面半透明底] bg-card/[0.65]',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('结构语义标签、共享 Card/表格原语与静态 CSS 结构容器同样必须使用实色背景', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-semantic-struct-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/app'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/app/fixture.tsx'),
        [
          'export const okSolid = <Card className="bg-muted" />',
          'export const badCard = <Card className="bg-primary/5" />',
          'export const badSection = <section className="rounded-xl bg-muted/40" />',
          'export const badThead = <thead className="bg-muted/50" />',
          'export const badRole = <div role="tablist" className="bg-muted/40" />',
          'export const badWhite = <aside className="bg-white/[0.035]" />',
          'export const badTint = <Card className="bg-emerald-500/5" />',
          'export const okHover = <Card className="hover:bg-primary/5" />',
          'export const okOverlay = <div role="dialog" className="fixed inset-0 bg-black/40" />',
          'export const okScroll = <DropdownMenuContent className="[&::-webkit-scrollbar-thumb]:bg-muted-foreground/30" />',
          'export const okNested = <div className="rounded-md bg-muted/30 p-2" />',
          '/* 豁免类别：测试装饰性提示,非结构面背景 */',
          'export const okAnnotated = <Card className="bg-muted/40" />',
        ].join('\n'),
      )
      writeFileSync(
        path.join(fixture, 'apps/web/app/fixture.css'),
        [
          '.good-box { background: #ffffff; border: 1px solid rgba(255,255,255,0.1); }',
          '.card { background: linear-gradient(180deg, rgba(255,255,255,.035), rgba(255,255,255,0)); }',
          'details { background: rgba(255,255,255,.02); }',
          '.card:hover { background: rgba(255,255,255,.1); }',
          '.card::before { background: rgba(255,255,255,.1); }',
          'nav a.bg-cta { background: color-mix(in srgb, var(--ink-vermilion) 7%, transparent); }',
        ].join('\n'),
      )
      const all = scanSurfaceAlpha(fixture)
      expect(all.filter((item: string) => item.includes('[结构语义半透明底]'))).toEqual([
        'apps/web/app/fixture.tsx:2 [结构语义半透明底] bg-primary/5',
        'apps/web/app/fixture.tsx:3 [结构语义半透明底] bg-muted/40',
        'apps/web/app/fixture.tsx:4 [结构语义半透明底] bg-muted/50',
        'apps/web/app/fixture.tsx:5 [结构语义半透明底] bg-muted/40',
        'apps/web/app/fixture.tsx:6 [结构语义半透明底] bg-white/[0.035]',
        'apps/web/app/fixture.tsx:7 [结构语义半透明底] bg-emerald-500/5',
      ])
      expect(all.filter((item: string) => item.includes('[CSS 结构面半透明底]'))).toEqual([
        'apps/web/app/fixture.css:2 [CSS 结构面半透明底] .card { background:linear-gradient(180deg, rgba(255,255,255,.035), rgba(255,255,255,0)) }',
        'apps/web/app/fixture.css:3 [CSS 结构面半透明底] details { background:rgba(255,255,255,.02) }',
        'apps/web/app/fixture.css:6 [CSS 结构面半透明底] nav a.bg-cta { background:color-mix(in srgb, var(--ink-vermilion) 7%, transparent) }',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('表单错误提示与表格斑马纹等低透明度 CSS 表面同样锁实色', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-low-alpha-css-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/app'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/app/fixture.css'),
        [
          '.form-error { background: color-mix(in srgb, var(--color-destructive) 10%, transparent); }',
          "html[data-table-zebra='true'] table tbody tr:nth-child(even) { background: rgba(0, 0, 0, 0.06); }",
          '.form-error-box { background: color-mix(in srgb, var(--color-destructive) 10%, transparent); }',
        ].join('\n'),
      )
      const cssViolations = scanSurfaceAlpha(fixture).filter((item: string) =>
        item.includes('[CSS 结构面半透明底]'),
      )
      expect(cssViolations).toHaveLength(3)
      expect(cssViolations[0]).toContain('apps/web/app/fixture.css:1 [CSS 结构面半透明底] .form-error ')
      expect(cssViolations[0]).toContain('color-mix(in srgb, var(--color-destructive) 10%, transparent)')
      expect(cssViolations[1]).toContain('tbody tr:nth-child(even)')
      expect(cssViolations[2]).toContain('.form-error-box')
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('内容引擎渲染器的内联扁平 rgba 背景纳入扫描,渐变装饰线放行', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-ai-service-'))
    try {
      mkdirSync(path.join(fixture, 'apps/ai-service/app/skills/content_engine/lib'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/ai-service/app/skills/content_engine/lib/fixture.py'),
        [
          '<span style="background:rgba(255,255,255,0.2);">x</span>',
          '<section style="background:linear-gradient(to right,rgba(5,150,105,0.12),transparent);"></section>',
          '<span style="background:rgba(5,150,105,0.08);">z</span>',
        ].join('\n'),
      )
      const aiViolations = scanSurfaceAlpha(fixture).filter((item: string) =>
        item.includes('[内容渲染器半透明底]'),
      )
      expect(aiViolations).toEqual([
        'apps/ai-service/app/skills/content_engine/lib/fixture.py:1 [内容渲染器半透明底] background:rgba(255,255,255,0.2)',
        'apps/ai-service/app/skills/content_engine/lib/fixture.py:3 [内容渲染器半透明底] background:rgba(5,150,105,0.08)',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('桌面内嵌壳静止态扁平 rgba 背景一律改实色,批注高亮豁免', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-shell-'))
    try {
      mkdirSync(path.join(fixture, 'apps/desktop/src-tauri/shell'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/desktop/src-tauri/shell/desktop-hud.html'),
        [
          '<style>',
          '.hud { background: linear-gradient(180deg, #2a2e38, #14171e); }',
          '.chip { background: rgba(255, 255, 255, 0.08); }',
          '.btn:hover { background: rgba(62, 224, 161, 0.22); }',
          '.ann-box {',
          '  /* 豁免类别：批注选区高亮叠层，不是结构底色 */',
          '  background: rgba(56, 189, 248, 0.12);',
          '}',
          '</style>',
        ].join('\n'),
      )
      const shellViolations = scanSurfaceAlpha(fixture).filter((item: string) =>
        item.includes('[桌面壳半透明底]'),
      )
      expect(shellViolations).toEqual([
        'apps/desktop/src-tauri/shell/desktop-hud.html:3 [桌面壳半透明底] background: rgba(255, 255, 255, 0.08)',
        'apps/desktop/src-tauri/shell/desktop-hud.html:4 [桌面壳半透明底] background: rgba(62, 224, 161, 0.22)',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('公开静态页扁平 rgba 背景与 .htm 文件纳入扫描', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-public-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/public/downloads'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/public/downloads/fast.html'),
        [
          '<style>',
          '.chip { background: rgba(53, 208, 160, 0.1); }',
          '.bar { background: rgba(120, 160, 200, 0.16); }',
          '.btn:hover { background: rgba(0, 0, 0, 0.2); }',
          '/* 豁免类别：测试装饰叠层,非结构底色 */',
          '.fx { background: rgba(0, 0, 0, 0.1); }',
          '</style>',
        ].join('\n'),
      )
      writeFileSync(
        path.join(fixture, 'apps/web/public/verify-code.htm'),
        ['.code:hover { background: rgba(180, 255, 0, 0.07); }'].join('\n'),
      )
      const publicViolations = scanSurfaceAlpha(fixture).filter((item: string) =>
        item.includes('[静态页半透明底]'),
      )
      expect(publicViolations).toEqual([
        'apps/web/public/downloads/fast.html:2 [静态页半透明底] background: rgba(53, 208, 160, 0.1)',
        'apps/web/public/downloads/fast.html:3 [静态页半透明底] background: rgba(120, 160, 200, 0.16)',
        'apps/web/public/downloads/fast.html:4 [静态页半透明底] background: rgba(0, 0, 0, 0.2)',
        'apps/web/public/verify-code.htm:1 [静态页半透明底] background: rgba(180, 255, 0, 0.07)',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('通知底色令牌、远控浮层低透明度底与 oneclick 静态页背景一律锁实色', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-round8-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/app'), { recursive: true })
      mkdirSync(path.join(fixture, 'apps/web/app/(main)/remote/components'), { recursive: true })
      mkdirSync(path.join(fixture, 'deploy/oneclick'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/app/fixture.css'),
        [
          ':root { --color-notification-bg: #fff8e1; }',
          'html.dark { --color-notification-bg: rgba(245, 158, 11, 0.15); }',
        ].join('\n'),
      )
      writeFileSync(
        path.join(fixture, 'deploy/oneclick/connect.html'),
        [
          '<style>',
          '.tag{background:rgba(79,140,255,.14)}',
          '.btn.ghost{background:rgba(255,255,255,.02)}',
          '.btn.primary{background:linear-gradient(180deg,#5b96ff,#3f78e6)}',
          '.btn.primary:hover{background:rgba(79,140,255,.3)}',
          '</style>',
        ].join('\n'),
      )
      writeFileSync(
        path.join(fixture, 'apps/web/app/(main)/remote/components/fixture.tsx'),
        [
          'export const okSolid = <button className="bg-neutral-800" />',
          'export const badTile = <Button className="bg-white/[0.06]" />',
          'export const badDark = <div className="dark:bg-amber-500/10" />',
          'export const badRed = <button className="bg-red-500/15" />',
          'export const okHover = <Button className="hover:bg-white/10 active:bg-white/20" />',
          'export const okOverlay = <div className="fixed inset-0 bg-black/40" />',
          '/* 豁免类别：测试用遮罩内元素,非浮层结构面 */',
          'export const okAnnotated = <Button className="bg-white/[0.06]" />',
        ].join('\n'),
      )
      const surface = scanSurfaceAlpha(fixture)
      expect(surface.filter((item: string) => item.includes('结构面令牌半透明'))).toEqual([
        'apps/web/app/fixture.css:2 [结构面令牌半透明] --color-notification-bg: rgba(245, 158, 11, 0.15)',
      ])
      expect(surface.filter((item: string) => item.includes('CSS 结构面半透明底'))).toEqual([
        'deploy/oneclick/connect.html:2 [CSS 结构面半透明底] <style> .tag { background:rgba(79,140,255,.14) }',
        'deploy/oneclick/connect.html:3 [CSS 结构面半透明底] .btn.ghost { background:rgba(255,255,255,.02) }',
      ])
      expect(surface.filter((item: string) => item.includes('远控浮层半透明底'))).toEqual([
        'apps/web/app/(main)/remote/components/fixture.tsx:2 [远控浮层半透明底] bg-white/[0.06]',
        'apps/web/app/(main)/remote/components/fixture.tsx:3 [远控浮层半透明底] dark:bg-amber-500/10',
        'apps/web/app/(main)/remote/components/fixture.tsx:4 [远控浮层半透明底] bg-red-500/15',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('跨端结构控制与标签底色令牌的低透明度取值同样锁成实色', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-round17-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/app'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/app/fixture.css'),
        [
          ':root { --color-link-bg: rgba(0, 0, 0, 0.06); --color-track-active-bg: rgba(248, 249, 252, 0.65); }',
          'html.dark { --color-success-tag-bg: rgba(22, 163, 74, 0.16); --color-warm-bg: rgba(250, 204, 21, 0.14); }',
          '.ok { --color-link-bg: #f0f0f0; --color-track-active-bg: #fafbfd; --color-rank-top1-bg: #fffbf5; }',
        ].join('\n'),
      )
      const tokenViolations = scanSurfaceAlpha(fixture).filter((item: string) =>
        item.includes('结构面令牌半透明'),
      )
      expect(tokenViolations).toEqual([
        'apps/web/app/fixture.css:1 [结构面令牌半透明] --color-link-bg: rgba(0, 0, 0, 0.06)',
        'apps/web/app/fixture.css:1 [结构面令牌半透明] --color-track-active-bg: rgba(248, 249, 252, 0.65)',
        'apps/web/app/fixture.css:2 [结构面令牌半透明] --color-success-tag-bg: rgba(22, 163, 74, 0.16)',
        'apps/web/app/fixture.css:2 [结构面令牌半透明] --color-warm-bg: rgba(250, 204, 21, 0.14)',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('状态淡底与金色淡底 tint 令牌按亮暗底色混成实色', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-round18-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/app'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/app/fixture.css'),
        [
          ':root { --color-success-tint: rgba(22, 163, 74, 0.08); --color-gold-muted: rgba(212, 175, 106, 0.12); }',
          'html.dark { --color-danger-tint-strong: rgba(248, 113, 113, 0.3); --color-vip-gold-tint: rgba(255, 215, 0, 0.18); }',
          '.ok { --color-success-tint: #ecf8f0; --color-gold-muted: #faf5ed; --color-danger-tint-strong: #5d3434; }',
        ].join('\n'),
      )
      const tokenViolations = scanSurfaceAlpha(fixture).filter((item: string) =>
        item.includes('结构面令牌半透明'),
      )
      expect(tokenViolations).toEqual([
        'apps/web/app/fixture.css:1 [结构面令牌半透明] --color-success-tint: rgba(22, 163, 74, 0.08)',
        'apps/web/app/fixture.css:1 [结构面令牌半透明] --color-gold-muted: rgba(212, 175, 106, 0.12)',
        'apps/web/app/fixture.css:2 [结构面令牌半透明] --color-danger-tint-strong: rgba(248, 113, 113, 0.3)',
        'apps/web/app/fixture.css:2 [结构面令牌半透明] --color-vip-gold-tint: rgba(255, 215, 0, 0.18)',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('离线状态页模板与水墨皮肤导航选中底的半透明混色同样锁成实色', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-round19-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/app'), { recursive: true })
      mkdirSync(path.join(fixture, 'apps/desktop/scripts'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/app/fixture.css'),
        [
          "html[data-skin='ink'] nav a.bg-cta { background: color-mix(in srgb, var(--ink-vermilion) 7%, transparent); }",
          "html[data-skin='ink'] nav a.bg-cta:hover { background: color-mix(in srgb, var(--ink-vermilion) 10%, transparent); }",
          '.ok { background: #f0e5da; }',
        ].join('\n'),
      )
      writeFileSync(
        path.join(fixture, 'apps/desktop/scripts/build-offline-page.mjs'),
        [
          'const css = `body { --status-color: var(--color-info); --status-bg: color-mix(in srgb, var(--color-info) 12%, transparent); --status-border: color-mix(in srgb, var(--color-info) 34%, transparent); }`',
          'const ok = `body.tone-ok { --status-bg: #e4f8ec; --status-border: #b4ebc8; }`',
        ].join('\n'),
      )
      mkdirSync(path.join(fixture, 'apps/desktop/src-tauri/offline'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/desktop/src-tauri/offline/index.html'),
        '<style>body.tone-ok {--status-bg: color-mix(in srgb, var(--color-success) 12%, transparent);}</style>',
      )
      const surface = scanSurfaceAlpha(fixture)
      expect(surface.filter((item: string) => item.includes('CSS 结构面半透明底'))).toEqual([
        "apps/web/app/fixture.css:1 [CSS 结构面半透明底] html[data-skin='ink'] nav a.bg-cta { background:color-mix(in srgb, var(--ink-vermilion) 7%, transparent) }",
      ])
      expect(surface.filter((item: string) => item.includes('离线模板半透明底'))).toEqual([
        'apps/desktop/src-tauri/offline/index.html:1 [离线模板半透明底] --status-bg: color-mix(in srgb, var(--color-success) 12%, transparent)',
        'apps/desktop/scripts/build-offline-page.mjs:1 [离线模板半透明底] --status-bg: color-mix(in srgb, var(--color-info) 12%, transparent)',
        'apps/desktop/scripts/build-offline-page.mjs:1 [离线模板半透明底] --status-border: color-mix(in srgb, var(--color-info) 34%, transparent)',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('桌面壳里直接当静态背景使用的 rgba 变量定义同样锁成实色', () => {
    const glowBlur = '1' + '8' + 'px'
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-round20-'))
    try {
      mkdirSync(path.join(fixture, 'apps/desktop/src-tauri/shell'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/desktop/src-tauri/shell/desktop-hud.html'),
        [
          '<style>',
          ':root { --accent-soft: rgba(89, 183, 255, 0.22); --glow-only: rgba(1, 2, 3, 0.2); }',
          '.mode-chip { background: var(--accent-soft); }',
          `.orb { box-shadow: 0 0 ${glowBlur} var(--glow-only); }`,
          '.ok { --accent-soft: #2c445b; }',
          '</style>',
        ].join('\n'),
      )
      const violations = scanSurfaceAlpha(fixture).filter((item: string) =>
        item.includes('桌面壳半透明变量底'),
      )
      expect(violations).toEqual([
        'apps/desktop/src-tauri/shell/desktop-hud.html:2 [桌面壳半透明变量底] --accent-soft: rgba(89, 183, 255, 0.22)',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('离线兜底快照的旧令牌与导航选中底、桌面壳交互态变量不误报', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-round22-'))
    try {
      mkdirSync(path.join(fixture, 'apps/desktop/src-tauri/offline/source'), { recursive: true })
      mkdirSync(path.join(fixture, 'apps/desktop/src-tauri/shell'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/desktop/src-tauri/offline/source/shell.css'),
        [
          ':root{--color-success-tint:#4ade8024;--color-gold-muted:#e6c98624}',
          '@supports (color:color-mix(in lab,red,red)){html[data-skin=ink] nav a.bg-cta{background:color-mix(in srgb,var(--ink-vermilion) 7%,transparent)}}',
          '.ok{--color-success-tint:#213528;--color-gold-muted:#373329}',
        ].join('\n'),
      )
      writeFileSync(
        path.join(fixture, 'apps/desktop/src-tauri/shell/desktop-screenshot.html'),
        [
          '<style>',
          ':root { --shot-bar-hover: rgba(255, 255, 255, 0.12); --shot-bar-active: rgba(255, 255, 255, 0.2); }',
          '.tool-btn:hover { background: var(--shot-bar-hover); }',
          '.tool-btn:active { background: var(--shot-bar-active); }',
          '</style>',
        ].join('\n'),
      )
      const surface = scanSurfaceAlpha(fixture)
      expect(surface.filter((item: string) => item.includes('结构面令牌半透明'))).toEqual([
        'apps/desktop/src-tauri/offline/source/shell.css:1 [结构面令牌半透明] --color-success-tint: #4ade8024',
        'apps/desktop/src-tauri/offline/source/shell.css:1 [结构面令牌半透明] --color-gold-muted: #e6c98624',
      ])
      expect(surface.filter((item: string) => item.includes('CSS 结构面半透明底'))).toEqual([
        'apps/desktop/src-tauri/offline/source/shell.css:2 [CSS 结构面半透明底] html[data-skin=ink] nav a.bg-cta { background:color-mix(in srgb,var(--ink-vermilion) 7%,transparent) }',
      ])
      expect(surface.filter((item: string) => item.includes('桌面壳半透明变量底'))).toEqual([])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('RN 色相底档表不得再产出半透明 rgba 或 4/8 位 hex 底档', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-round23-'))
    try {
      mkdirSync(path.join(fixture, 'packages/design-tokens/src'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'packages/design-tokens/src/hue-tints.js'),
        [
          '// 注释里举例 rgba(16,185,129,0.10) 不算违规',
          'const ok = "#E7F8F2"',
          'const bad = `rgba(16, 185, 129, 0.10)`',
          'const badHex = "#4ade8024"',
        ].join('\n'),
      )
      expect(scanSurfaceAlpha(fixture).filter((item: string) => item.includes('色相底档半透明'))).toEqual([
        'packages/design-tokens/src/hue-tints.js:3 [色相底档半透明] rgba(16, 185, 129, 0.10)',
        'packages/design-tokens/src/hue-tints.js:4 [色相底档半透明] #4ade8024',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('动态拼接 alpha 底与 withAlpha 结构底色必须预混实色,全屏遮罩与画布骨架占位不误报(round24)', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-round24-'))
    try {
      mkdirSync(path.join(fixture, 'packages/app/src'), { recursive: true })
      mkdirSync(path.join(fixture, 'apps/web/src'), { recursive: true })
      mkdirSync(path.join(fixture, 'apps/mobile-rn/src/components/canvas'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'packages/app/src/A.tsx'),
        [
          'const styles = {',
          '  card: { backgroundColor: `${tk.success.DEFAULT}1A` },',
          '  badge: { backgroundColor: withAlpha(tk.vip.gold, 0.16) },',
          '  ok: { borderColor: withAlpha(tk.line.danger, 0.3) },',
          '}',
        ].join('\n'),
      )
      writeFileSync(
        path.join(fixture, 'apps/web/src/Tag.tsx'),
        [
          'const style = { background: `${LOCALE_COLORS[locale] ?? CHART_BLUE}20`, color: C }',
          'const fixed = { background: `color-mix(in srgb, ${C} 12.5%, var(--color-card))` }',
        ].join('\n'),
      )
      writeFileSync(
        path.join(fixture, 'apps/mobile-rn/src/Overlay.tsx'),
        [
          'const styles = {',
          '  fullOverlay: {',
          '    flex: 1,',
          '    backgroundColor: withAlpha(tokens.gray.black, 0.4),',
          '  },',
          '}',
        ].join('\n'),
      )
      writeFileSync(
        path.join(fixture, 'apps/mobile-rn/src/components/canvas/CanvasNodePreview.tsx'),
        'const x = { backgroundColor: `${toneHex}26` }\n',
      )
      const violations = scanSurfaceAlpha(fixture).filter((item: string) =>
        item.includes('动态色底半透明'),
      )
      expect(violations).toEqual([
        'apps/web/src/Tag.tsx:1 [动态色底半透明] background: `${LOCALE_COLORS[locale] ?? CHART_BLUE}20`',
        'packages/app/src/A.tsx:3 [动态色底半透明] backgroundColor: withAlpha(tk.vip.gold, 0.16)',
        'packages/app/src/A.tsx:2 [动态色底半透明] backgroundColor: `${tk.success.DEFAULT}1A`',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('大半径 filter 模糊与 blur-xl 以上装饰光斑必须清零(round25)', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-round25-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/app'), { recursive: true })
      mkdirSync(path.join(fixture, 'apps/web/src'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/app/fixture.css'),
        ['.ok { filter: blur(8px); }', '.bad { filter: blur(32px); }'].join('\n'),
      )
      writeFileSync(
        path.join(fixture, 'apps/web/src/BlurFixture.tsx'),
        [
          'export function Demo() {',
          '  return (',
          '    <div>',
          '      <span className="absolute h-44 w-44 rounded-2xl bg-indigo-500/20 blur-3xl" />',
          '      <span className="blur-xl" />',
          '      <span className="blur-lg" />',
          '      <span className="blur-[32px]" />',
          '      <span className="blur-[16px]" />',
          "      <span style={{ filter: 'blur(40px)' }} />",
          "      <span style={{ filter: 'blur(8px)' }} />",
          '    </div>',
          '  )',
          '}',
        ].join('\n'),
      )
      writeFileSync(
        path.join(fixture, 'apps/web/src/ExemptFixture.tsx'),
        ['// 豁免类别:局部效果光已人工核对', "const css = '.x { filter: blur(40px) }'"].join('\n'),
      )
      expect(scanLargeFilterBlur(fixture)).toEqual([
        'apps/web/app/fixture.css:2 [大半径滤镜模糊] filter: blur(32px)',
        'apps/web/src/BlurFixture.tsx:4 [大半径滤镜模糊] blur-3xl',
        'apps/web/src/BlurFixture.tsx:5 [大半径滤镜模糊] blur-xl',
        'apps/web/src/BlurFixture.tsx:7 [大半径滤镜模糊] blur-[32px]',
        "apps/web/src/BlurFixture.tsx:9 [大半径滤镜模糊] filter: 'blur(40px)'",
      ])
      expect(scanSurfaceAlpha(fixture).filter((item: string) => item.includes('大半径滤镜模糊'))).toHaveLength(5)
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('语义色半透明渐变透底必须清零(round26)', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-round26-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/src'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/src/GradientFixture.tsx'),
        [
          'export function Demo() {',
          '  return (',
          '    <div>',
          '      <div className="bg-gradient-to-br from-primary/10 to-primary/5" />',
          '      <div className="absolute inset-0 bg-gradient-to-b from-card/70 via-transparent to-transparent" />',
          '      <div className="bg-gradient-to-br from-primary to-muted-soft" />',
          '      <div className="bg-gradient-to-br hover:from-primary/10" />',
          '      <div className="bg-muted-soft" />',
          '    </div>',
          '  )',
          '}',
        ].join('\n'),
      )
      expect(scanSemanticAlphaGradientStops(fixture)).toEqual([
        'apps/web/src/GradientFixture.tsx:4 [渐变透底] from-primary/10',
        'apps/web/src/GradientFixture.tsx:4 [渐变透底] to-primary/5',
      ])
      expect(scanSurfaceAlpha(fixture).filter((item: string) => item.includes('渐变透底'))).toHaveLength(2)
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('产物模板静态半透明底必须清零(round27)', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-round27-api-'))
    try {
      mkdirSync(path.join(fixture, 'apps/api/src/services'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/api/src/services/relay-magpie-artifacts-shell.ts'),
        "const CSS = '.ok{background:var(--card)}.bad{background:rgba(22,163,74,.14)}.hover:hover{background:rgba(0,0,0,.06)}.mask{position:fixed;inset:0;background:rgba(0,0,0,.42)}.pinarea{position:absolute;pointer-events:none;background:color-mix(in srgb,var(--accent) 14%,transparent)}'\n",
      )
      expect(scanApiArtifactFlatBackdrops(fixture)).toEqual([
        'apps/api/src/services/relay-magpie-artifacts-shell.ts:1 [产物模板半透明底] .bad { background:rgba(22,163,74,.14) }',
      ])
      expect(scanSurfaceAlpha(fixture).filter((item: string) => item.includes('产物模板半透明底'))).toHaveLength(1)
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('小范围模糊光晕必须清零(round27)', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-round27-blur-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/src'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/src/BlurGlowFixture.tsx'),
        [
          'export function Demo() {',
          '  return (',
          '    <div>',
          '      <span className="absolute inset-0 bg-cta/25 blur-md" />',
          '      <span className="blur-md" />',
          '      <span className="bg-card blur-md" />',
          '      <span className="bg-cta/25" />',
          '    </div>',
          '  )',
          '}',
        ].join('\n'),
      )
      expect(scanAlphaBlurGlow(fixture)).toEqual(['apps/web/src/BlurGlowFixture.tsx:4 [小范围模糊光晕] blur-md'])
      expect(scanSurfaceAlpha(fixture).filter((item: string) => item.includes('小范围模糊光晕'))).toHaveLength(1)
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('编译产物工具类定义不误报且真实 CSS/HTML 光晕必须清零(round28)', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-round28-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/src'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/src/GeneratedLike.css'),
        '.bg-cta\\/25{background-color:#00000040}.blur-sm{filter:blur(8px)}.blur-md{filter:blur(12px)}\n',
      )
      writeFileSync(
        path.join(fixture, 'apps/web/src/GeneratedLike.html'),
        '<style>.bg-cta\\/25{background-color:#00000040}.blur-md{filter:blur(12px)}</style>\n<div class="blur-md text-sm">ok</div>\n',
      )
      writeFileSync(
        path.join(fixture, 'apps/web/src/RealGlow.css'),
        '.glow{background:rgba(0,0,0,.25);filter:blur(8px)}.ok{background:var(--card);filter:blur(8px)}\n',
      )
      writeFileSync(
        path.join(fixture, 'apps/web/src/Glow.html'),
        '<style>.x{background:rgba(0,0,0,.2);filter:blur(6px)}</style>\n<div class="bg-cta/25 blur-md"></div>\n<div class="blur-md"></div>\n',
      )
      expect(scanAlphaBlurGlow(fixture).sort()).toEqual([
        'apps/web/src/Glow.html:1 [小范围模糊光晕] blur(6px)',
        'apps/web/src/Glow.html:2 [小范围模糊光晕] blur-md',
        'apps/web/src/RealGlow.css:1 [小范围模糊光晕] blur(8px)',
      ])
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('圆角结构块半透明底必须清零(round29/30)', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-round30-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/src'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/src/StructAlphaFixture.tsx'),
        [
          'export function Demo() {',
          '  return (',
          '    <div>',
          '      <pre className="rounded-md border border-line-container bg-muted/30">bad</pre>',
          '      <span className="rounded-md border border-line-container bg-white/[0.04]">bad2</span>',
          '      <div className="rounded-md border bg-card">ok</div>',
          '      <div className="rounded-md border bg-muted/30 hover:bg-muted/50">bad3</div>',
          '      <div className="rounded-md hover:bg-muted/50">ok2</div>',
          '      <span className="rounded-md bg-muted/40">bad4</span>',
          '      <span className="rounded-full bg-success/10">bad5</span>',
          '      <div className="absolute inset-0 rounded-md border bg-muted/30" />',
          '      <section className="rounded-md border bg-muted/30">covered-by-semantic</section>',
          '      <div className="rounded-md bg-success/10 group-hover:bg-success/20">bad6</div>',
          '      <div className="rounded-md before:bg-muted/30">ok-pseudo</div>',
          '    </div>',
          '  )',
          '}',
        ].join('\n'),
      )
      expect(scanAlphaStructuralBlocks(fixture)).toEqual([
        'apps/web/src/StructAlphaFixture.tsx:4 [圆角结构块半透明底] bg-muted/30',
        'apps/web/src/StructAlphaFixture.tsx:5 [圆角结构块半透明底] bg-white/[0.04]',
        'apps/web/src/StructAlphaFixture.tsx:7 [圆角结构块半透明底] bg-muted/30',
        'apps/web/src/StructAlphaFixture.tsx:9 [圆角结构块半透明底] bg-muted/40',
        'apps/web/src/StructAlphaFixture.tsx:10 [圆角结构块半透明底] bg-success/10',
        'apps/web/src/StructAlphaFixture.tsx:13 [圆角结构块半透明底] bg-success/10',
      ])
      expect(scanSurfaceAlpha(fixture).filter((item: string) => item.includes('圆角结构块半透明底'))).toHaveLength(6)
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('全站静止态半透明背景工具类必须清零(round31)', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-round31-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/src'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/src/StaticAlphaFixture.tsx'),
        [
          'export function Demo() {',
          '  return (',
          '    <div>',
          '      <tr className="bg-muted/40">bad</tr>',
          '      <div className="bg-muted-soft">ok</div>',
          "      <div className=\"bg-emerald-500/10 bg-red-500/15 dark:bg-amber-950/40\">bad</div>",
          '      <div className="bg-black/40">bad</div>',
          '      <div className="hover:bg-muted/50">ok</div>',
          '      <div className="fixed inset-0 bg-black/40">ok</div>',
          '      <div className="bg-muted-foreground/40">bad</div>',
          '      <div className="bg-card">ok</div>',
          '    </div>',
          '  )',
          '}',
        ].join('\n'),
      )
      writeFileSync(
        path.join(fixture, 'apps/web/src/status-colors.ts'),
        "export const tones = { ok: 'bg-emerald-500/10', hover: 'hover:bg-emerald-500/20', solid: 'bg-emerald-500' }\n",
      )
      expect(scanStaticAlphaBackgrounds(fixture)).toEqual([
        'apps/web/src/StaticAlphaFixture.tsx:4 [静止态半透明底] bg-muted/40',
        'apps/web/src/StaticAlphaFixture.tsx:6 [静止态半透明底] bg-emerald-500/10',
        'apps/web/src/StaticAlphaFixture.tsx:6 [静止态半透明底] bg-red-500/15',
        'apps/web/src/StaticAlphaFixture.tsx:6 [静止态半透明底] dark:bg-amber-950/40',
        'apps/web/src/StaticAlphaFixture.tsx:7 [静止态半透明底] bg-black/40',
        'apps/web/src/StaticAlphaFixture.tsx:10 [静止态半透明底] bg-muted-foreground/40',
        'apps/web/src/status-colors.ts:1 [静止态半透明底] bg-emerald-500/10',
      ])
      expect(scanSurfaceAlpha(fixture).filter((item: string) => item.includes('静止态半透明底'))).toHaveLength(7)
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('全色系渐变透底与 CSS 半透明背景必须清零(round32)', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-round32-'))
    try {
      mkdirSync(path.join(fixture, 'apps/web/src'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/src/Gradient32Fixture.tsx'),
        [
          'export function Demo() {',
          '  return (',
          '    <div>',
          '      <div className="bg-gradient-to-br from-info/30 via-warning/10 to-cyan-500/20" />',
          '      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-r from-transparent via-info/60 to-transparent" />',
          '      <div className="absolute inset-0 bg-gradient-to-b from-card/70 to-transparent" />',
          '      <div className="bg-gradient-to-r from-info via-success to-warning" />',
          '      <div className="bg-gradient-to-r hover:from-info/30" />',
          '      <div className="bg-gradient-to-r from-info/30" /> {/* 豁免类别：装饰渐变测试 */}',
          '    </div>',
          '  )',
          '}',
        ].join('\n'),
      )
      writeFileSync(
        path.join(fixture, 'apps/web/src/CssAlpha32Fixture.css'),
        [
          '.ok { background: var(--color-card); }',
          '.reset { background: transparent; }',
          '.bad-flat { background: rgba(0, 0, 0, 0.4); }',
          '.bad-mix { background-color: color-mix(in srgb, var(--color-brand) 12%, transparent); }',
          '.bad-gradient { background-image: linear-gradient(90deg, transparent, rgba(34, 211, 238, 0.7), transparent); }',
          '.bad-hex { background: #11223380; }',
          '.hover-ok:hover { background: rgba(0, 0, 0, 0.2); }',
          '.pseudo-ok::before { background: rgba(0, 0, 0, 0.2); }',
          '/* 豁免类别：装饰扫光 */',
          '.exempt-ok { background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.5), transparent); }',
          '.text-clip-ok { background-image: linear-gradient(90deg, #fff, color-mix(in srgb, #fff 50%, transparent)); background-clip: text; }',
          '@keyframes pulse {',
          '  50% { background: rgba(0, 0, 0, 0.2); }',
          '}',
          '.reset2 { background: transparent !important; }',
          '.bad-slash { background: rgb(0 0 0 / 50%); }',
        ].join('\n'),
      )
      expect(scanSemanticAlphaGradientStops(fixture)).toEqual([
        'apps/web/src/Gradient32Fixture.tsx:4 [渐变透底] from-info/30',
        'apps/web/src/Gradient32Fixture.tsx:4 [渐变透底] via-warning/10',
        'apps/web/src/Gradient32Fixture.tsx:4 [渐变透底] to-cyan-500/20',
        'apps/web/src/Gradient32Fixture.tsx:5 [渐变透底] via-info/60',
      ])
      expect(scanCssAlphaBackgrounds(fixture)).toEqual([
        'apps/web/src/CssAlpha32Fixture.css:3 [CSS 半透明背景] .bad-flat { background:rgba(0, 0, 0, 0.4) }',
        'apps/web/src/CssAlpha32Fixture.css:4 [CSS 半透明背景] .bad-mix { background:color-mix(in srgb, var(--color-brand) 12%, transparent) }',
        'apps/web/src/CssAlpha32Fixture.css:5 [CSS 半透明背景] .bad-gradient { background:linear-gradient(90deg, transparent, rgba(34, 211, 238, 0.7), transparent) }',
        'apps/web/src/CssAlpha32Fixture.css:6 [CSS 半透明背景] .bad-hex { background:#11223380 }',
        'apps/web/src/CssAlpha32Fixture.css:16 [CSS 半透明背景] .bad-slash { background:rgb(0 0 0 / 50%) }',
      ])
      expect(scanSurfaceAlpha(fixture).filter((item: string) => item.includes('渐变透底'))).toHaveLength(4)
      expect(scanSurfaceAlpha(fixture).filter((item: string) => item.includes('CSS 半透明背景'))).toHaveLength(5)
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('透明变量背景/内嵌半透明底/任意值透底/Canvas 半透明涂色必须清零(round33)', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-round33-'))
    try {
      mkdirSync(path.join(fixture, 'packages/design-tokens/src/styles'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'packages/design-tokens/src/styles/tokens.css'),
        ':root { --color-card: #ffffff; --color-line-container: rgba(0, 0, 0, 0.12); }\n',
      )
      mkdirSync(path.join(fixture, 'apps/web/src'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/web/src/VarBg33Fixture.css'),
        [
          '.bad-var { background: var(--color-line-container); }',
          '.bad-var2 { background-color: var(--color-line-container); }',
          '.ok-solid { background: var(--color-card); }',
          '.hover-ok:hover { background: var(--color-line-container); }',
          '.modal-mask { position: fixed; top: 0; right: 0; bottom: 0; left: 0; background: var(--color-line-container); }',
          '/* 豁免类别：装饰图案 */',
          '.ok-exempt { background: linear-gradient(var(--color-line-container), transparent); }',
        ].join('\n'),
      )
      writeFileSync(
        path.join(fixture, 'apps/web/src/InlineAlpha33Fixture.tsx'),
        [
          'export function Demo() {',
          '  return (',
          '    <div>',
          "      <div style={{ background: 'rgba(0, 0, 0, 0.4)' }} />",
          "      <div style={{ backgroundColor: 'transparent' }} />",
          "      <div style={{ background: 'context' }} />",
          '      <div className="bg-[rgba(0,0,0,0.4)]" />',
          '      <div className="hover:bg-[rgba(0,0,0,0.4)]" />',
          '      <div className="fixed inset-0 bg-[rgba(0,0,0,0.4)]" />',
          '      <div className="bg-[#11223380]" />',
          "      <div style={{ background: 'color-mix(in srgb, var(--color-card) 90%, transparent)' }} />",
          '      <div className="bg-[color-mix(in_srgb,var(--color-card)_90%,transparent)]" />',
          "      <canvas ref={(el) => { const ctx = el?.getContext('2d'); if (ctx) { ctx.fillStyle = 'rgba(255,0,0,0.5)' } }} />",
          "      <div style={{ background: 'rgba(0,0,0,0.4)' }} /> {/* 豁免类别：测试批注 */}",
          "      <canvas ref={(el) => { const ctx = el?.getContext('2d'); if (ctx) { /* 豁免类别：测试批注 */ ctx.fillStyle = 'rgba(255,0,0,0.5)' } }} />",
          '    </div>',
          '  )',
          '}',
        ].join('\n'),
      )
      expect(scanAlphaVarBackgrounds(fixture)).toEqual([
        'apps/web/src/VarBg33Fixture.css:1 [透明变量当背景] var(--color-line-container)',
        'apps/web/src/VarBg33Fixture.css:2 [透明变量当背景] var(--color-line-container)',
      ])
      expect(scanEmbeddedAlphaBackgrounds(fixture)).toEqual([
        'apps/web/src/InlineAlpha33Fixture.tsx:4 [内嵌半透明底] rgba(0, 0, 0, 0.4)',
        'apps/web/src/InlineAlpha33Fixture.tsx:11 [内嵌半透明底] color-mix(in srgb, var(--color-card) 90%, transparent)',
      ])
      expect(scanArbitraryAlphaUtilityBackgrounds(fixture)).toEqual([
        'apps/web/src/InlineAlpha33Fixture.tsx:7 [任意值半透明底] bg-[rgba(0,0,0,0.4)]',
        'apps/web/src/InlineAlpha33Fixture.tsx:10 [任意值半透明底] bg-[#11223380]',
        'apps/web/src/InlineAlpha33Fixture.tsx:12 [任意值半透明底] bg-[color-mix(in_srgb,var(--color-card)_90%,transparent)]',
      ])
      expect(scanCanvasAlphaFills(fixture)).toEqual([
        'apps/web/src/InlineAlpha33Fixture.tsx:13 [Canvas 半透明涂色] rgba(255,0,0,0.5)',
      ])
      expect(scanSurfaceAlpha(fixture).filter((item: string) => item.includes('透明变量当背景'))).toHaveLength(2)
      expect(scanSurfaceAlpha(fixture).filter((item: string) => item.includes('内嵌半透明底'))).toHaveLength(2)
      expect(scanSurfaceAlpha(fixture).filter((item: string) => item.includes('任意值半透明底'))).toHaveLength(3)
      expect(scanSurfaceAlpha(fixture).filter((item: string) => item.includes('Canvas 半透明涂色'))).toHaveLength(1)
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })

  it('原生玻璃模糊模块与旧底栏取样 API 必须被扫描器拦下(round34)', () => {
    const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-round34-'))
    try {
      mkdirSync(path.join(fixture, 'apps/mobile-rn/modules/glass-blur/android/src/main/java/demo'), {
        recursive: true,
      })
      writeFileSync(
        path.join(
          fixture,
          'apps/mobile-rn/modules/glass-blur/android/src/main/java/demo/GlassBlurView.kt',
        ),
        ['package demo', 'class GlassBlurView {', '  const val TINT_COLOR = 0x1CFFFFFF', '}'].join('\n'),
      )
      mkdirSync(path.join(fixture, 'apps/mobile-rn/modules/ios'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/mobile-rn/modules/ios/Blur.swift'),
        ['import UIKit', 'let effect = UIBlurEffect(style: .regular)'].join('\n'),
      )
      mkdirSync(path.join(fixture, 'apps/mobile-rn/src/components'), { recursive: true })
      writeFileSync(
        path.join(fixture, 'apps/mobile-rn/src/components/OldBlurLayer.tsx'),
        [
          "import { requireNativeViewManager } from 'expo-modules-core'",
          "const layer = requireNativeViewManager('IHUIGlassBlur', 'GlassBlurView')",
          'export const layerRef = layer',
        ].join('\n'),
      )
      const violations = scanNoGlass(fixture)
      expect(violations).toEqual(
        expect.arrayContaining([
          'apps/mobile-rn/modules/glass-blur/android/src/main/java/demo/GlassBlurView.kt:2 [原生背景模糊 API] class GlassBlurView {',
          'apps/mobile-rn/modules/ios/Blur.swift:2 [原生背景模糊 API] let effect = UIBlurEffect(style: .regular)',
          "apps/mobile-rn/src/components/OldBlurLayer.tsx:2 [原生背景模糊 API] const layer = requireNativeViewManager('IHUIGlassBlur', 'GlassBlurView')",
        ]),
      )
    } finally {
      rmSync(fixture, { recursive: true, force: true })
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
