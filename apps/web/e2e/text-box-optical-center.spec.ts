// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { test, expect, type Page } from './fixtures'

/**
 * 全站小文字盒光学居中守门(2026-12-15 立)
 *
 * 用户原话:「不光是徽章啊 整个项目都不能发现任何类似问题」。
 * 徽章只是症状;真正的类目是**所有 10–14px 的圆角小文字盒**:
 * 按钮、状态标签、计数徽章、筛选 chip、菜单行徽章、表头标签……
 * 它们都可能因为「flex 只居中行盒、不居中中文字形墨迹」而偏上/偏下,
 * 也可能因为 transform + translate 双机制叠加而偏 1px。
 *
 * 本 spec 不靠源码正则猜,而是在**真实 Chromium 渲染后**逐元素量:
 *   1) 墨迹居中:文字 TextRange 的垂直中心 vs 盒内容区中心,偏差 > 0.9px 判红;
 *   2) 双重补偿:同一个 span 同时有 transform Y 与 translate Y 判红。
 *
 * 页面池 = 固定高价值页 + 侧边栏/后台导航里实际存在的同源链接(最多 24 个)。
 * 新增页面只要进了导航,就会自动被扫到;没进导航的死页不在本 spec 射程内。
 *
 * 与其它守门的关系:
 *   - 门 350(源码面)拦旧徽章几何 / transform 叠加 / 硬编码位移量;
 *   - 本 spec(渲染面)拦源码正则看不出的真实几何偏差;
 *   - `icon-text-alignment.spec.ts` 继续专守 icon 与文字的基线对齐。
 */

const OFFSET_THRESHOLD_PX = 0.9
const MAX_DISCOVERED_ROUTES = 24

type TextBoxViolation = {
  kind: 'offset' | 'double'
  route?: string
  text: string
  delta?: number
  translate?: string
  transform?: string
  fontSize?: string
  lineHeight?: string
  height?: number
  padTop?: string
  padBottom?: string
  tag?: string
  cls?: string
}

/**
 * 在页面里收集所有小文字盒的几何问题。
 * 只认「有底色或描边 + 圆角 + flex 居中 + 10–14px 单行文字」,
 * 避开输入框、代码块、纯文本段落,避免把页面文案全量卷进来。
 */
function collectTextBoxViolations(threshold: number): TextBoxViolation[] {
  const out: TextBoxViolation[] = []

  const textRangeOf = (el: Element): Range | null => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        let p = node.parentElement
        while (p && p !== el) {
          if (p.getAttribute('aria-hidden') === 'true') return NodeFilter.FILTER_REJECT
          p = p.parentElement
        }
        return (node.textContent ?? '').trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
      },
    })
    const first = walker.nextNode()
    if (!first) return null
    let last = first
    let next: Node | null = null
    while ((next = walker.nextNode())) last = next
    const range = document.createRange()
    range.setStartBefore(first)
    range.setEndAfter(last)
    return range
  }

  for (const el of Array.from(document.querySelectorAll('span,div,a,button,label'))) {
    const cs = getComputedStyle(el)
    if (!/^(inline-flex|flex)$/.test(cs.display)) continue
    if (cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue
    if (!/^(center|normal)$/.test(cs.alignItems)) continue
    const rect = el.getBoundingClientRect()
    if (rect.width < 10 || rect.height < 14 || rect.height > 40) continue
    if (el.querySelector('input,textarea,img,video,canvas')) continue
    const radius = parseFloat(cs.borderTopLeftRadius) || 0
    if (radius < 4) continue
    const bg = cs.backgroundColor
    const border = (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0)
    const hasBox = (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') || border > 0
    if (!hasBox) continue
    const range = textRangeOf(el)
    if (!range) continue
    const textRect = range.getBoundingClientRect()
    if (!textRect.height) continue
    const fontSize = parseFloat(cs.fontSize) || 0
    if (fontSize > 14) continue
    if (textRect.height > fontSize * 1.8) continue
    const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim()
    if (!text || text.length > 20) continue
    const bt = parseFloat(cs.borderTopWidth) || 0
    const bb = parseFloat(cs.borderBottomWidth) || 0
    const boxCenter = (rect.top + bt + rect.bottom - bb) / 2
    const textCenter = (textRect.top + textRect.bottom) / 2
    const delta = textCenter - boxCenter
    if (Math.abs(delta) < threshold) continue
    out.push({
      kind: 'offset',
      text,
      delta: +delta.toFixed(2),
      fontSize: cs.fontSize,
      lineHeight: cs.lineHeight,
      height: +rect.height.toFixed(1),
      padTop: cs.paddingTop,
      padBottom: cs.paddingBottom,
      tag: el.tagName,
      cls: (el.className || '').toString().slice(0, 160),
    })
  }

  for (const el of Array.from(document.querySelectorAll('span'))) {
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden') continue
    const text = (el.textContent ?? '').trim()
    if (!text || text.length > 20) continue
    const translateY = parseFloat((cs.translate.split(' ')[1] || '0').replace('px', '')) || 0
    const matrix = cs.transform.match(/matrix\(([^)]+)\)/)
    const transformY = matrix ? Number(matrix[1]?.split(',')[5] ?? 0) || 0 : 0
    if (Math.abs(translateY) <= 0.01 || Math.abs(transformY) <= 0.01) continue
    out.push({
      kind: 'double',
      text,
      translate: cs.translate,
      transform: cs.transform,
      tag: el.tagName,
      cls: (el.className || '').toString().slice(0, 160),
    })
  }

  return out.slice(0, 50)
}

function isAuditableHref(href: string | null, prefix: string): href is string {
  if (!href || !href.startsWith(prefix)) return false
  if (href.includes('?') || href.includes('#')) return false
  if (/^\/(api|sso|logout)\b/.test(href)) return false
  if (/\.(?:png|jpe?g|webp|svg|pdf|zip|json|txt|html?)$/i.test(href)) return false
  return true
}

async function discoverRoutes(
  page: Page,
  root: string,
  prefix: string,
  fixed: string[],
): Promise<string[]> {
  await page.goto(root, { waitUntil: 'domcontentloaded', timeout: 60_000 }).catch(() => {})
  // WAIT-POLICY:TIMING-0004 视觉/几何采样前动画稳定窗口,首屏字体与布局落定后再量文字盒
  await page.waitForTimeout(800)
  const hrefs = await page
    .locator('a[href^="/"]')
    .evaluateAll((anchors) => anchors.map((a) => a.getAttribute('href')))
    .catch(() => [] as (string | null)[])
  const routes = [...fixed, ...hrefs.filter((h): h is string => isAuditableHref(h, prefix))]
  return Array.from(new Set(routes)).slice(0, MAX_DISCOVERED_ROUTES)
}

async function auditRoutes(page: Page, routes: string[]): Promise<TextBoxViolation[]> {
  const violations: TextBoxViolation[] = []
  for (const route of routes) {
    const response = await page
      .goto(route, { waitUntil: 'domcontentloaded', timeout: 60_000 })
      .catch(() => null)
    if (response && response.status() >= 400) continue
    if (/\/login\b/.test(page.url())) continue
    await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => {})
    // WAIT-POLICY:TIMING-0008 UI 过渡/水合落定窗口,懒挂载的侧栏与正文全部出现后再扫
    await page.waitForTimeout(500)
    const found = await page.evaluate(collectTextBoxViolations, OFFSET_THRESHOLD_PX)
    violations.push(...found.map((v) => ({ ...v, route })))
    if (violations.length >= 50) break
  }
  return violations
}

function formatViolations(violations: TextBoxViolation[]): string {
  return violations
    .map((v) => {
      if (v.kind === 'double') {
        return `[double] ${v.route} 「${v.text}」 translate=${v.translate} transform=${v.transform}`
      }
      return `[offset ${v.delta}px] ${v.route} 「${v.text}」 ${v.fontSize}/${v.lineHeight} h=${v.height} pt=${v.padTop} pb=${v.padBottom} ${v.cls}`
    })
    .join('\n')
}

test.describe('全站小文字盒光学居中', () => {
  test.describe.configure({ mode: 'serial' })

  test('普通用户可达页面:文字墨迹不偏离盒中心', async ({ authenticatedPage }) => {
    test.setTimeout(360_000)
    const routes = await discoverRoutes(authenticatedPage, '/', '/', [
      '/chat',
      '/models',
      '/pricing',
      '/vip',
      '/community',
      '/community/plaza',
    ])
    const violations = await auditRoutes(authenticatedPage, routes)
    expect(
      violations.length,
      `发现 ${violations.length} 处文字盒居中问题:\n${formatViolations(violations)}`,
    ).toBe(0)
  })

  test('后台可达页面:文字墨迹不偏离盒中心', async ({ adminPage }) => {
    test.setTimeout(360_000)
    const routes = await discoverRoutes(adminPage, '/admin', '/admin', [
      '/admin/users',
      '/admin/agents',
      '/admin/ai-models',
      '/admin/announcements',
    ])
    const violations = await auditRoutes(adminPage, routes)
    expect(
      violations.length,
      `发现 ${violations.length} 处文字盒居中问题:\n${formatViolations(violations)}`,
    ).toBe(0)
  })

  test('模型选择器下拉:所有模型行徽章都在盒内居中', async ({ authenticatedPage }) => {
    test.setTimeout(120_000)
    await authenticatedPage.goto('/chat', { waitUntil: 'domcontentloaded' })
    // WAIT-POLICY:TIMING-0008 UI 过渡/水合落定窗口,/chat 的 composer 与模型选择器在水合后才挂载
    await authenticatedPage.waitForTimeout(2500)
    const trigger = authenticatedPage.locator('button:has(.model-selector-text)').first()
    test.skip(
      (await trigger.count()) === 0,
      '当前账号未渲染模型选择器:空账号/无模型权限时按钮不挂载 [SKIP:SKIP-0239]',
    )
    await trigger.click({ position: { x: 2, y: 16 } })
    // WAIT-POLICY:TIMING-0001 点击后弹层过渡与异步取数落定窗口:无公开可观察信号
    await authenticatedPage.waitForTimeout(800)
    const violations = await authenticatedPage.evaluate(
      collectTextBoxViolations,
      OFFSET_THRESHOLD_PX,
    )
    expect(
      violations.length,
      `模型下拉里发现 ${violations.length} 处文字盒居中问题:\n${formatViolations(violations)}`,
    ).toBe(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
