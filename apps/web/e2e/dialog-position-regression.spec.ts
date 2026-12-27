// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { test, expect, type Page } from '@playwright/test'
import { ensureLoginDialogOpen } from './open-login-dialog'

/**
 * AgreementNoticeDialog 位置回归守门测试 (2026-07-28 立)
 *
 * 背景:
 *   2026-07-28 协议弹窗位置错位 bug — 用户登录时,未勾选协议直接提交,
 *   弹出 AgreementNoticeDialog,但该弹窗渲染在视口**顶部**而非屏幕中央,
 *   实测垂直偏移 deltaY ≈ 406px(在 1440x900 视口下),完全不可见 / 看不见"同意"按钮,
 *   用户无法完成登录。
 *
 * 根因:
 *   - 共享包 `packages/ui-react` 的 LoginForm 容器加了 `.login-form-scope` class
 *   - 全局 CSS 里有规则 `.login-form-scope { position: relative; }`
 *   - 子组件 AgreementNoticeDialog 的 DialogContent 默认 Radix className 含 `fixed`
 *   - 因为 AgreementNoticeDialog 在 DOM 上是 `.login-form-scope` 的后代,
 *     两个 selector 特异性相同(都是 class),CSS 级联源序后到者覆盖前到者,
 *     `.login-form-scope { position: relative }` 把 `position: fixed` 覆盖,
 *     弹窗以 normal flow 排版,从视口顶端开始排(deltaY ≈ 406px = 视口高 - 弹窗高)。
 *
 * 修复:
 *   1. 共享包 AgreementNoticeDialog 的 DialogContent **移除** `.login-form-scope` className
 *      (apps/web/src/components/login/AgreementNoticeDialog.tsx 同步已不再使用该 class)
 *   2. 全局 CSS 改成 `.login-form-scope :not([data-slot='dialog-content'])` 形式,
 *      只覆盖表单元素,不污染 DialogContent(Radix 给 DialogContent 加了 data-slot)
 *
 * 预期:deltaX < 5px && deltaY < 5px(肉眼不可见,严苛守门)
 *
 * 覆盖场景:
 *   - 桌面端 1440x900 视口(回归主要发生场景)
 *   - 移动端 375x667 视口(响应式守门,防 @media (max-width:*) 误伤)
 *
 * 关联文件:
 *   - apps/web/src/components/login/AgreementNoticeDialog.tsx
 *   - packages/ui-react/src/components/login-form/login-form.tsx
 *   - packages/ui-react/src/components/login-form/agreement-notice-dialog.tsx
 *   - apps/web/app/globals.css(.login-form-scope 规则)
 */

const DELTA_THRESHOLD_PX = 5 // 5px 阈值 = 屏幕宽度 0.35%@1440,肉眼可识别阈值(1px @1440 = 0.07%)的 5x
// 2026-09-14:移除 E2E_BASE_URL/'http://localhost:8801' 硬编码 —— 该常量让本 spec 绕过
// playwright.config baseURL 直连生产 8801(违反"测试禁连生产"),改走 page.goto('/') 由
// PLAYWRIGHT_BASE_URL(隔离栈 8821)解析。

interface DialogGeometry {
  rect: { left: number; top: number; width: number; height: number }
  deltaX: number
  deltaY: number
  position: string
  className: string
}

interface DialogMeasurement {
  viewport: { width: number; height: number }
  agreementDialog: DialogGeometry | null
  fixSuccess: boolean
}

/**
 * 触发 AgreementNoticeDialog 流程并读取其几何位置。
 *
 * 流程(参考 .ihui-agent/tmp/dialog-fix-verify/verify3.js v3 稳定版):
 *   1. 打开主页 + 等待 dev server 编译完成(networkidle)
 *   2. 拦截 /api/auth/login(避免依赖真实后端)
 *   3. 点 header 登录按钮
 *   4. 等 LoginDialog(data-testid="login-dialog") 出现
 *   5. 切到密码登录 tab(data-testid="login-tab-password")
 *   6. 填测试手机号 + 密码(**不**勾选协议 — 默认未勾选)
 *   7. 点提交 → 协议弹窗打开
 *   8. 读 AgreementNoticeDialog 的 rect + computed style
 *   9. 计算与 viewport 中心的 deltaX / deltaY
 */
async function triggerAndMeasure(
  page: Page,
  opts: { mobile?: boolean } = {},
): Promise<DialogMeasurement> {
  // 拦截登录 API(避免依赖真实 OTP/账号后端)
  await page.route('**/api/auth/login', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        code: 0,
        message: 'ok',
        data: { accessToken: 'mock', refreshToken: 'mock', userId: 'u1' },
      }),
    })
  })

  // 1. 打开主页
  await page.goto('/')
  await page.waitForLoadState('domcontentloaded')

  // 1.5 移动端(375x667)入口(2026-09-14 修复):
  // AI 工作区面板在移动端 fixed inset-0 z-sticky 全屏覆盖首页,header 登录按钮
  // 被响应式收纳进「菜单」抽屉(探针实测:登录按钮存在但 visible:false;先关面板
  // 再开菜单后 aria-label="登录" 按钮可见)—— 按真实用户路径走:
  // 关 AI 面板 → 点「菜单」→ 点「登录」
  if (opts.mobile) {
    // 2026-09-14 补:goto 后 AI 面板水合渲染需要时间,isVisible 即时检查会误判跳过
    // (sidebar-visual 同款实测),改 waitFor 轮询;≤8s 未出现视为已关闭。
    // 2026-11-04 信息架构重构:header 的可见「关闭」收进溢出菜单
    // (`[data-testid="ai-panel-close"]`,Radix DropdownMenu.Item ⇒ role=menuitem)。
    const overflowTrigger = page.locator('[data-testid="ai-panel-overflow-trigger"]').first()
    const panelShown = await overflowTrigger
      .waitFor({ state: 'visible', timeout: 8000 })
      .then(() => true)
      .catch(() => false)
    if (panelShown) {
      await overflowTrigger.click()
      await page.locator('[data-testid="ai-panel-close"]').click()
      // WAIT-POLICY:TIMING-0009 UI 过渡/水合落定窗口,无公开可观察信号
      await page.waitForTimeout(500)
    }
    // 2026-12-27:收回/打开按钮归位左侧侧边栏头部(顶栏不再有「菜单」汉堡)
    const menuBtn = page
      .locator('aside#main-sidebar')
      .getByLabel(/^(展开|Expand)$/i)
      .first()
    await expect(menuBtn).toBeVisible({ timeout: 5000 })
    await menuBtn.click()
    // WAIT-POLICY:TIMING-0008 UI 过渡/水合落定窗口,无公开可观察信号
    await page.waitForTimeout(500)
  }

  // 2. 点 header 登录按钮
  // 2026-08-26 修复:移动端(375x667)该按钮以 fixed 定位,即使 force: true 仍报
  // "element is outside of the viewport"。改用 dispatchEvent('click') 直接派发
  // 原生 click 事件,完全绕开 Playwright actionability 检查。
  await ensureLoginDialogOpen(page)

  // 3. 等 LoginDialog 出现
  const loginDialog = page.getByTestId('login-dialog')
  await expect(loginDialog).toBeVisible({ timeout: 5000 })

  // 3.5 2026-11-11:扫码面板已改为内联「同意并继续」,不再自动弹协议窗。
  //   本用例量的是**提交路径**拦出的弹窗几何;若其它宿主仍自动弹窗,按「不同意」关掉
  //   (协议态保持未同意,不影响第 6-7 步的提交门禁语义);未在场则跳过。
  const autoDisagree = page.getByTestId('agreement-notice-disagree')
  if (await autoDisagree.isVisible().catch(() => false)) {
    await autoDisagree.click()
    await expect(autoDisagree).toBeHidden({ timeout: 2000 })
  }

  // 4. 切到密码登录 tab
  // 2026-08-26 修复:实际登录弹窗的 tab 是"邮箱/手机/账号/扫码",默认"账号"已是
  // 密码登录形态(共享 LoginForm 的 passwordLogin i18n 翻译为"账号")。
  // 必须先点击 tab 触发 Radix TabsContent 挂载,PasswordLoginForm(testid 持有者)
  // 才会渲染,否则 login-account-input 永远找不到。
  const passwordTab = page.getByTestId('login-tab-password')
  await expect(passwordTab).toBeVisible({ timeout: 5000 })
  await passwordTab.click()
  // 等 PasswordLoginForm 挂载(切 tab 后 TabsContent 重新渲染,testid 出现)
  // WAIT-POLICY:TIMING-0007 等 PasswordLoginForm 挂载(切 tab 后 TabsContent 重新渲染,testid 出现)
  await page.waitForTimeout(500)

  // 5. 填表(**不**勾选协议 — defaultAgreed=false,弹窗由 agreementMode='notice-dialog' 触发)
  // 2026-08-26 修复:web 端 LoginFormContent 启用了 enableCredentialPersistence,
  // PasswordLoginForm 渲染 AccountHistoryInput(div[data-testid='account-history-input']
  // 包裹 input),需要点到内部 input。兼容两种(账号/邮箱 tab 的 input 各自不同)。
  const accountContainer = page
    .getByTestId('account-history-input')
    .or(page.getByTestId('login-account-input'))
  const passwordInput = page.getByTestId('login-password-input')
  await expect(accountContainer.first()).toBeVisible({ timeout: 5000 })
  // AccountHistoryInput 的 data-testid 落在容器 div,fill 容器会报错;
  // 用 input[name="username"] 兜底定位真实 input 元素
  const accountInputEl = accountContainer.first().locator('input').first()
  await accountInputEl.fill('13800138000')
  await passwordInput.fill('Test123!')

  // 6. 点提交按钮(用 data-testid 精准锁定,避免点中其他"登录"按钮)
  const submitBtn = page.getByTestId('login-submit')
  await submitBtn.click()

  // 7. 等 AgreementNoticeDialog 出现(role=dialog 但不是 login-dialog)
  //    2026-08-26 修复:移动端 sidebar aside 也是 role=dialog(aria-modal=true),会被
  //    同选择器匹配,需用 .first() 或筛选带 aria-labelledby 的真弹窗(strict mode violation)
  const noticeDialog = page
    .locator('[role="dialog"]:not([data-testid="login-dialog"]):not(aside)')
    .first()
  await expect(noticeDialog).toBeVisible({ timeout: 5000 })

  // 8. 测量几何
  return await page.evaluate(() => {
    const dialogs = Array.from(
      document.querySelectorAll('[role="dialog"]:not(aside)'),
    ) as HTMLElement[]
    const agreement = dialogs.find((d) => d.getAttribute('data-testid') !== 'login-dialog')
    if (!agreement) {
      return {
        viewport: { width: window.innerWidth, height: window.innerHeight },
        agreementDialog: null,
        fixSuccess: false,
      }
    }
    const cs = getComputedStyle(agreement)
    const r = agreement.getBoundingClientRect()
    const viewport = { width: window.innerWidth, height: window.innerHeight }
    const centerX = r.left + r.width / 2
    const centerY = r.top + r.height / 2
    const deltaX = centerX - viewport.width / 2
    const deltaY = centerY - viewport.height / 2
    return {
      viewport,
      agreementDialog: {
        rect: { left: r.left, top: r.top, width: r.width, height: r.height },
        deltaX,
        deltaY,
        position: cs.position,
        className: (agreement.className || '').toString().substring(0, 200),
      },
      fixSuccess: Math.abs(deltaX) < 5 && Math.abs(deltaY) < 5,
    }
  })
}

test.describe('AgreementNoticeDialog Position Regression (issue: deltaY=406px)', () => {
  // 2026-09-14:移动端用例走 重路径(关面板→菜单→登录→切 tab→填表→提交),
  // 全量 2 workers 负载下 30s 默认 timeout 不够(实测 failed + teardown 连锁超时);
  // 单跑恒过,纯预算问题。
  test.describe.configure({ timeout: 90_000 })

  test('桌面端视口 (1440x900):协议弹窗居中 |deltaX|<5 && |deltaY|<5', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })

    const measurement = await triggerAndMeasure(page)

    // 1. 协议弹窗必须出现
    expect(measurement.agreementDialog, 'AgreementNoticeDialog 必须出现').not.toBeNull()
    if (!measurement.agreementDialog) return

    const { deltaX, deltaY, position, rect, className } = measurement.agreementDialog

    // 2. 核心守门:水平 + 垂直偏移 < 5px
    expect(
      Math.abs(deltaX),
      `|deltaX| ${deltaX.toFixed(2)}px 应 < ${DELTA_THRESHOLD_PX}px (rect.left=${rect.left.toFixed(1)} viewport.w=${measurement.viewport.width})`,
    ).toBeLessThan(DELTA_THRESHOLD_PX)

    expect(
      Math.abs(deltaY),
      `|deltaY| ${deltaY.toFixed(2)}px 应 < ${DELTA_THRESHOLD_PX}px (修复前实测 ≈ 406px,rect.top=${rect.top.toFixed(1)} viewport.h=${measurement.viewport.height})`,
    ).toBeLessThan(DELTA_THRESHOLD_PX)

    // 3. computed position 必须是 fixed(根治断言 — 防止 .login-form-scope { position: relative } 级联再次污染)
    expect(position, 'computed position 应为 fixed(防御 .login-form-scope 级联覆盖)').toBe('fixed')

    // 4. 关键守门:DialogContent 不能被 .login-form-scope 污染
    expect(
      className.includes('login-form-scope'),
      `AgreementNoticeDialog DialogContent 不应含 .login-form-scope class(防 cascade 覆盖 fixed),实际 className=${className}`,
    ).toBe(false)

    // 5. 截图证据(用于 review / 调试)
    // 2026-08-28 修复:Playwright cwd 是 apps/web,原路径多写了 apps/web/ 前缀,
    // 导致生成嵌套垃圾目录 apps/web/apps/web/e2e/screenshots/ → 改为仓库内标准相对路径
    await page.screenshot({
      path: 'e2e/screenshots/agreement-dialog-position.png',
      fullPage: false,
    })
  })

  test('移动端视口 (375x667):协议弹窗居中 |deltaX|<5 && |deltaY|<5', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })

    const measurement = await triggerAndMeasure(page, { mobile: true })

    expect(measurement.agreementDialog, 'AgreementNoticeDialog 必须出现').not.toBeNull()
    if (!measurement.agreementDialog) return

    const { deltaX, deltaY, position } = measurement.agreementDialog

    expect(
      Math.abs(deltaX),
      `mobile |deltaX| ${deltaX.toFixed(2)}px 应 < ${DELTA_THRESHOLD_PX}px`,
    ).toBeLessThan(DELTA_THRESHOLD_PX)

    expect(
      Math.abs(deltaY),
      `mobile |deltaY| ${deltaY.toFixed(2)}px 应 < ${DELTA_THRESHOLD_PX}px`,
    ).toBeLessThan(DELTA_THRESHOLD_PX)

    expect(position, 'mobile computed position 应为 fixed').toBe('fixed')

    await page.screenshot({
      path: 'e2e/screenshots/agreement-dialog-position-mobile.png',
      fullPage: false,
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
