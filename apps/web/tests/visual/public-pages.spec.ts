// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 公共面运行时布局门(Q1-A1 第二刀)。
 *
 * 为什么先做公共面:登录夹具已过期,而 P0 业务屏全部在登录后;在拿到隔离测试库/
 * storageState 之前,先让「不依赖登录也能跑」的公共面有真实浏览器量具 ——
 * 不是像素基线(Windows 与 CI Linux 字体渲染不同,现在提交 Windows 基线只会制造恒红),
 * 而是运行时结构不变量:
 *   1. HTTP 200 且 main#main 真实可见;
 *   2. 页面没有落到错误边界/404;
 *   3. 桌面/平板/手机三档都没有横向溢出;
 *   4. main 高度 > 200,不是空壳;
 *   5. 每档留一张现场截图到 test-results,供人工复核。
 *
 * 像素基线等 CI Linux runner + P0 登录隔离库到位后,再在 `visual-p0` 档接
 * `toHaveScreenshot`;本文件不冒充像素回归。
 */
import { expect, test } from '@playwright/test'

const PAGES = [
  { path: '/about', name: 'about' },
  { path: '/pricing', name: 'pricing' },
  { path: '/faq', name: 'faq' },
  { path: '/help', name: 'help' },
  { path: '/contact', name: 'contact' },
  { path: '/download/desktop', name: 'download-desktop' },
  { path: '/legal/terms', name: 'terms' },
] as const

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 1024, height: 768 },
  { name: 'mobile', width: 390, height: 844 },
] as const

const ERROR_BOUNDARY = /Application error|This page could not be found|Internal Server Error/

for (const pageDef of PAGES) {
  for (const viewport of VIEWPORTS) {
    test(`${pageDef.name} @ ${viewport.name} 无空壳/无横向溢出`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      await page.emulateMedia({ reducedMotion: 'reduce' })

      const res = await page.goto(pageDef.path, { waitUntil: 'domcontentloaded' })
      expect(res?.status(), `${pageDef.path} 必须 200`).toBe(200)
      // WAIT-POLICY:TIMING-0004 截图/采样前动画与布局稳定窗口:无公开可观察信号
      await page.waitForTimeout(300)

      const bodyText = (await page.locator('body').innerText()).slice(0, 2000)
      expect(bodyText, `${pageDef.path} 落入错误边界`).not.toMatch(ERROR_BOUNDARY)

      const main = page.locator('main#main')
      await expect(main, `${pageDef.path} 缺 main#main`).toBeVisible()
      const box = await main.boundingBox()
      expect(box?.height ?? 0, `${pageDef.path} main 高度不足`).toBeGreaterThan(200)

      const overflow = await page.evaluate(() => {
        const doc = document.documentElement
        return doc.scrollWidth - doc.clientWidth
      })
      expect(overflow, `${pageDef.path} 在 ${viewport.name} 横向溢出`).toBeLessThanOrEqual(2)

      await page.screenshot({
        path: testInfo.outputPath(`${pageDef.name}-${viewport.name}.png`),
        fullPage: false,
      })
    })
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
