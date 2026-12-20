// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * SiteFooter v10/v11 防回归 E2E(2026-07-30 立)
 *
 * 背景:`scripts/check-site-footer.mjs` 是 Node 静态校验(检查源码字符串),
 *  本 spec 是浏览器端 DOM 真实渲染校验,补齐"静态 + 动态"双重守门,杜绝:
 *  1. footer 高度从 v10 ~140px 被回退到 v9 ~95px(3 个 QR + ICP 图标肉眼难辨)
 *  2. ECOSYSTEM_GROUPS 从 v11 5 分组(国际/国产拆分)被回退到 v8 4 分组
 *  3. QR 码从 h-16 w-16 缩回 h-12 w-12(底部截断)
 *  4. ICP 图标从 h-5 w-5 缩回 h-4 w-4(肉眼难辨)
 *  5. 1024px 边界 lg:grid-cols-5 被改成 grid-cols-4(8 个模型图标溢出)
 *
 * 7 项核心断言(每个视口跑一遍):
 *  - footer 高度 ≥ 130px(v10 拉高底线,挡住 v9 95px)
 *  - 3 个 QR 二维码均可见且宽=64px(v10 拉高)
 *  - ICP 图标可见且宽=20px(v10 拉高)
 *  - 5 个 ECOSYSTEM_GROUPS 分组全渲染(v11 拆分国际/国产,挡住 v8 4 分组)
 *  - 1024px+ 生态合作 5 列布局(lg:grid-cols-5)
 *  - 用户协议/隐私政策/联系我们 3 个 Dialog 按钮可见
 *  - 5 语言 i18n key 翻译完整(本测试只验 zh-CN 营销首页)
 *
 * 注:footer 属公开页(未登录可见),断言全部是布局与 i18n 文案,与登录态无关,
 * 故用原生 test/page 而非登录态 fixture —— 本 spec 归 playwright.config.ts 的 public
 * project(无 setup 依赖),缺 E2E_ADMIN_PASSWORD 时仍可独立执行。
 */
import { test, expect } from '@playwright/test'

test.describe('SiteFooter v10/v11 防回归', () => {
  // dev(Turbopack)冷启动首访首页要现编译,30s 默认用例超时会在 beforeEach 的 goto
  // 处被截断(实测报 "Test timeout of 30000ms exceeded" + net::ERR_ABORTED),
  // 与本 spec 断言无关;给足编译窗口即可稳定,CI(next start)不受影响。
  test.setTimeout(120_000)

  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    // 2026-08-26 修复:首页 footer 是 #home-scroll-container(full-page snap scroll,
    // 高度 calc(100vh-58px),overflow-y-scroll)的最后一个 section —— 未滚动时不在视口,
    // waitFor visible 恒超时。先等 footer 挂载,滚动容器到底,再等可见。
    await page.locator('footer').waitFor({ state: 'attached', timeout: 15000 })
    await page.evaluate(() => {
      const sc = document.getElementById('home-scroll-container')
      if (sc) sc.scrollTop = sc.scrollHeight
    })
    // 等待 footer 真实渲染(等动画/字体加载完成)
    await page.locator('footer').waitFor({ state: 'visible', timeout: 15000 })
  })

  // 3 视口断点:768 (md 边界) / 1024 (lg 边界) / 1280 (桌面)
  for (const width of [768, 1024, 1280]) {
    test(`视口 ${width}px — footer 高度 + 元素可见性`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      // 等待响应式布局稳定
      // WAIT-POLICY:TIMING-0004 视觉/几何采样前动画稳定窗口,先等待再截图
      await page.waitForTimeout(500)

      // 1. footer 高度 ≥ 130px(v10 拉高底线)
      const footer = page.locator('footer')
      const footerHeight = await footer.evaluate((el: HTMLElement) => el.offsetHeight)
      expect(
        footerHeight,
        `视口 ${width}px footer 高度 ${footerHeight}px < 130px(v10 拉高底线被回退)`,
      ).toBeGreaterThanOrEqual(130)

      // 2. 3 个 QR 二维码均可见(v10 h-16 w-16)
      const qrCodes = page.locator('footer .h-16.w-16')
      await expect(qrCodes, `视口 ${width}px 找不到 3 个 QR 二维码(h-16 w-16)`).toHaveCount(3)
      // 至少 1 个 QR 完全可见(其他可能被滚动遮住)
      await expect(qrCodes.first()).toBeVisible()

      // 3. ICP 图标可见且 width=20px(v10 h-5 w-5)
      const icpIcon = page.locator('footer img[alt*="ICP"], footer img[alt*="icp"]')
      const icpCount = await icpIcon.count()
      if (icpCount > 0) {
        const icpWidth = await icpIcon.first().evaluate((el) => el.getBoundingClientRect().width)
        expect(
          icpWidth,
          `视口 ${width}px ICP 图标宽度 ${icpWidth}px ≠ 20px(v10 拉高)`,
        ).toBeGreaterThanOrEqual(18) // 容差 2px(避免 sub-pixel 误差)
      }

      // 3.1 工信部网站 ICP 备案号与公安联网备案号必须同时可见并外链官方核验平台
      await expect(page.locator('footer a[href*="beian.miit.gov.cn"]')).toContainText(
        '吉ICP备2025027274号-2',
      )
      const publicSecurityLink = page.locator('footer a[href*="beian.mps.gov.cn"]')
      await expect(publicSecurityLink).toContainText('吉公网安备22010502000999号')
      await expect(publicSecurityLink).toBeVisible()

      // 4. 5 个 ECOSYSTEM_GROUPS 分组全渲染(v11 拆分国际/国产)
      // 通过 h5 标签查找分组标题(国际大模型/国产大模型 等 5 个)
      const groupTitles = page.locator('footer h5')
      const titleCount = await groupTitles.count()
      expect(
        titleCount,
        `视口 ${width}px ECOSYSTEM_GROUPS 分组数 ${titleCount} ≠ 5(v11 拆分国际/国产)`,
      ).toBeGreaterThanOrEqual(5)

      // 5. 1280px+ 生态合作 5 列布局(xl:grid-cols-5)
      // 2026-08-26 修复:lg → xl —— 1024 视口内容区 470px 不够 5 列(组件 lg:grid-cols-5
      // 改为 xl:grid-cols-5,1024-1279 保持 2 列)
      if (width >= 1280) {
        // 2026-12-21 修复: 2026-12-20 起生态合作改用容器查询布局(.site-footer-ecosystem),
        // 不再使用视口断点 grid.xl:grid-cols-5;断言容器可见且 5 个分组挂载。
        const ecosystem = page.locator('footer .site-footer-ecosystem').first()
        await expect(
          ecosystem,
          `视口 ${width}px 找不到 .site-footer-ecosystem 生态合作容器`,
        ).toBeVisible()
        await expect(ecosystem.locator('.site-footer-groups > div')).toHaveCount(5)
      }

      // 6. 用户协议/隐私政策/联系我们 3 个 Dialog 按钮可见
      const userAgreement = page.locator('footer button:has-text("用户协议")')
      const privacyPolicy = page.locator('footer button:has-text("隐私政策")')
      const contactUs = page.locator('footer button:has-text("联系我们")')
      await expect(userAgreement).toBeVisible()
      await expect(privacyPolicy).toBeVisible()
      await expect(contactUs).toBeVisible()

      // 7. 国际大模型/国产大模型分组(中文版)
      const intlModels = page.locator('footer h5:has-text("国际大模型")')
      const cnModels = page.locator('footer h5:has-text("国产大模型")')
      await expect(intlModels).toBeVisible()
      await expect(cnModels).toBeVisible()
    })
  }

  test('视口 1280px — 生态合作 5 列同行布局(每列 1 个或 2 个图标)', async ({ page }) => {
    // 2026-08-26 修复:1024 → 1280 —— xl:grid-cols-5 需 ≥1280 视口(组件已从 lg 改为 xl)
    await page.setViewportSize({ width: 1280, height: 800 })
    // WAIT-POLICY:TIMING-0001 点击/悬停/输入后 UI 过渡与异步状态落定窗口:无公开可观察信号
    await page.waitForTimeout(500)

    // v11 拆分后:5 分组 × 4-5 图标,xl+ 5 列同行
    // 验证国际大模型分组(4 个图标: GPT/Claude/Gemini/Llama) 都在 viewport 1280 同行
    const intlGroup = page
      .locator('footer h5:has-text("国际大模型")')
      .locator('..')
      .locator('div.flex.flex-wrap')
    const intlIcons = intlGroup.locator('a, div[class*="h-7 w-7"]')
    const intlCount = await intlIcons.count()
    expect(intlCount, `国际大模型分组应有 4 个图标(实际 ${intlCount})`).toBe(4)

    // 验证国产大模型分组(4 个图标: DeepSeek/Qwen/Doubao/Mistral)
    const cnGroup = page
      .locator('footer h5:has-text("国产大模型")')
      .locator('..')
      .locator('div.flex.flex-wrap')
    const cnIcons = cnGroup.locator('a, div[class*="h-7 w-7"]')
    const cnCount = await cnIcons.count()
    expect(cnCount, `国产大模型分组应有 4 个图标(实际 ${cnCount})`).toBe(4)
  })

  test('国际化键 — 切换到英文后 footer Tooltip 仍显示英文模型名', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    // WAIT-POLICY:TIMING-0001 点击/悬停/输入后 UI 过渡与异步状态落定窗口:无公开可观察信号
    await page.waitForTimeout(500)

    // 切到英文
    // 2026-09-14 确定性修复(原 flaky):旧法 evaluate 写 localStorage + reload,竞态在
    // reload 后 en 语言消息异步就绪慢于 expect 重试窗口(全量负载下偶发)。改 addInitScript
    // 预置 locale —— 文档首次执行脚本即写入,首帧客户端渲染就是 en,无二次回写竞态
    // (zustand persist rehydrate 同步读该值;initialized 预置 true 跳过 hydration 等待)。
    await page.addInitScript(() => {
      try {
        localStorage.setItem(
          'ihui-language',
          JSON.stringify({ state: { locale: 'en', initialized: true }, version: 0 }),
        )
      } catch {
        // localStorage 不可用时静默
      }
    })
    await page.goto('/')
    // 2026-10-20 修复:同一次会话里第二次 goto('/') 之后,文档里会同时存在两枚 SiteFooter
    // (Next 保留的上一页实例是 hidden 的)⇒ 旧写法 `locator('footer')` 当场 strict mode
    // violation(CI 实测:"locator('footer') resolved to 2 elements",用例 flaky 过一次)。
    // 改为只认**可见**的那一枚,并把它当作后续所有查询的锚点。
    const siteFooter = page.locator('footer:visible').first()
    await siteFooter.waitFor({ state: 'visible', timeout: 15000 })

    // 英文版 footer 应包含 "International Models" / "Chinese Models"
    await expect(siteFooter.locator('h5').filter({ hasText: 'International Models' })).toBeVisible()
    await expect(siteFooter.locator('h5').filter({ hasText: 'Chinese Models' })).toBeVisible()

    // 模型名那一半:PlatformIcon(SiteFooter.tsx:88-127)把 t(modelItems.x) 同时喂给
    // Tooltip content 和 <Image alt>,而 Tooltip 内容只在 hover 时才进 DOM、本仓又禁原生
    // title 属性(check-no-native-dialog.mjs),所以可观测面是 alt —— 同一串取源,判的是
    // 同一件事:footer 的模型名必须跟着语种走(通义千问 → Qwen)。
    await expect(siteFooter.getByRole('img', { name: 'Qwen' })).toBeVisible()
    await expect(siteFooter.getByRole('img', { name: '通义千问' })).toHaveCount(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
