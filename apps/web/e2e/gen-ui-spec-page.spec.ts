// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { test, expect } from './fixtures'

/**
 * 生成式 UI 的真实浏览器闭环（本轮 POC 的验收线）：
 *   管理台导入业务表 → 生成 CrudSpec 草稿 → 发布 → 稳定地址渲染
 *   → 浏览器内新建 / 编辑 / 删除
 *
 * 前置：隔离库 ihui_e2e 已执行迁移，且存在 public.e2e_gen_widget（两行种子数据）、
 *       public.e2e_gen_schedule（timestamp 默认值表，由 seed:e2e-gen-ui-datetime 建）
 *       与 public.e2e_gen_shift（time 默认值表，由 seed:e2e-gen-ui-time 建）。
 * 表名可经 E2E_GEN_UI_TABLE / E2E_GEN_UI_DATETIME_TABLE / E2E_GEN_UI_TIME_TABLE 覆盖；默认值只用于本机 POC 验证。
 */
const TABLE = process.env.E2E_GEN_UI_TABLE ?? 'e2e_gen_widget'
const SPEC_ID = `gen.${TABLE}`

test.describe('生成式 UI：spec 驱动的后台页面', () => {
  test('导入表结构 → 草稿 → 发布 → 浏览器 CRUD', async ({ adminPage }) => {
    test.setTimeout(120_000)
    const page = adminPage
    const pageErrors: string[] = []
    page.on('pageerror', (error) => pageErrors.push(error.message))

    await page.goto('/admin/gen-ui', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: /生成式 UI 管理台/ })).toBeVisible({
      timeout: 60_000,
    })

    await page.getByRole('button', { name: '从表结构导入' }).click()
    await expect(page.getByPlaceholder(/直接输入业务表名/)).toBeVisible()

    const tableSelect = page.locator('select').first()
    const tableOption = tableSelect.locator('option', { hasText: TABLE })
    await expect(tableSelect.or(page.getByText(/还没有导入的表/))).toBeVisible({ timeout: 30_000 })

    // 首次运行走「输入表名 → 导入」；重复运行时表已存在，直接选下拉项。
    if ((await tableOption.count()) === 0) {
      await page.getByPlaceholder(/直接输入业务表名/).fill(TABLE)
      await page.getByRole('button', { name: '导入并读取结构' }).click()
      await expect(tableOption).toHaveCount(1, { timeout: 30_000 })
    }

    const optionValue = await tableOption.first().getAttribute('value')
    expect(optionValue).toBeTruthy()
    await tableSelect.selectOption(optionValue!)

    // 第十五轮：字段级字典入口。先清回「自动」验证按表名推断命中 e2e_gen_widget_status，
    // 再显式选 alt 字典，验证管理台的 dict_type 覆盖确实落库并改变生成结果（启用 → 使用中）。
    const dictSelect = page.locator('#gen-ui-col-dict-status')
    await expect(dictSelect).toBeVisible({ timeout: 30_000 })
    if ((await dictSelect.inputValue()) !== '') {
      await dictSelect.selectOption('')
      await expect(page.getByTestId('gen-ui-column-save-status')).toContainText(
        'dictType=自动/未设置',
        { timeout: 30_000 },
      )
      await expect(dictSelect).toHaveValue('e2e_gen_widget_status')
    }
    await dictSelect.selectOption('e2e_gen_widget_status_alt')
    await expect(page.getByTestId('gen-ui-column-save-status')).toContainText(
      'dictType=e2e_gen_widget_status_alt',
      { timeout: 30_000 },
    )
    await expect(dictSelect).toHaveValue('e2e_gen_widget_status_alt')

    await expect(page.getByText(/校验通过/)).toBeVisible({ timeout: 30_000 })

    await page.getByRole('button', { name: '生成并存草稿' }).click()
    await expect(
      page.getByText(new RegExp(`已生成草稿 ${SPEC_ID.replace('.', '\\.')}`)),
    ).toBeVisible({
      timeout: 30_000,
    })

    await page.getByRole('button', { name: '发布', exact: true }).click()
    await expect(page.getByText(/已发布到生产 key/)).toBeVisible({ timeout: 30_000 })

    // 不走 window.open，直接打开「发布后」稳定地址，验证真实路由 + 配置库读取。
    await page.goto(`/admin/gen/${SPEC_ID}`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: new RegExp(TABLE) })).toBeVisible({
      timeout: 60_000,
    })
    await expect(page.getByRole('cell', { name: '周报自动汇总' })).toBeVisible({ timeout: 30_000 })
    await expect(page.getByRole('cell', { name: '客户回访提醒' })).toBeVisible()

    // 新建：2026-11-27 起 DB 静态默认值会回填到表单（status='active' / score=0 / enabled=true）。
    // 只填 name，其余保持数据库默认值，验证「默认值不是摆设」。
    await page.getByRole('button', { name: '新建', exact: true }).click()
    const statusControl = page.locator('#gen-ui-status')
    const statusTag = await statusControl.evaluate((element) => element.tagName)
    if (statusTag === 'BUTTON') {
      // 字典命中时是 Radix Select 的 trigger（button），不能按 input 读 value
      await expect(statusControl).toContainText('使用中')
    } else {
      await expect(statusControl).toHaveValue('active')
    }
    await expect(page.locator('#gen-ui-score')).toHaveValue('0')
    await expect(page.locator('#gen-ui-enabled')).toHaveAttribute('aria-checked', 'true')
    await page.locator('#gen-ui-name').fill('E2E 浏览器新建')
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await expect(page.getByRole('cell', { name: 'E2E 浏览器新建' })).toBeVisible({
      timeout: 30_000,
    })

    // 编辑
    const createdRow = page.getByRole('row').filter({ hasText: 'E2E 浏览器新建' })
    await createdRow.getByRole('button', { name: '编辑' }).click()
    await page.locator('#gen-ui-name').fill('E2E 浏览器已改')
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await expect(page.getByRole('cell', { name: 'E2E 浏览器已改' })).toBeVisible({
      timeout: 30_000,
    })

    // 删除
    const editedRow = page.getByRole('row').filter({ hasText: 'E2E 浏览器已改' })
    await editedRow.getByRole('button', { name: '删除' }).click()
    const confirmDialog = page.getByRole('dialog')
    await expect(confirmDialog).toBeVisible()
    await confirmDialog.getByRole('button', { name: '删除' }).click()
    await expect(page.getByRole('cell', { name: 'E2E 浏览器已改' })).toHaveCount(0, {
      timeout: 30_000,
    })

    expect(pageErrors).toEqual([])
  })

  test('timestamp 默认值：datetime-local 预填并可保存', async ({ adminPage }) => {
    test.setTimeout(120_000)
    const page = adminPage
    const pageErrors: string[] = []
    page.on('pageerror', (error) => pageErrors.push(error.message))
    const scheduleTable = process.env.E2E_GEN_UI_DATETIME_TABLE ?? 'e2e_gen_schedule'
    const scheduleSpec = `gen.${scheduleTable}`

    await page.goto('/admin/gen-ui', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: /生成式 UI 管理台/ })).toBeVisible({
      timeout: 60_000,
    })
    await page.getByRole('button', { name: '从表结构导入' }).click()
    const tableSelect = page.locator('select').first()
    const tableOption = tableSelect.locator('option', { hasText: scheduleTable })
    if ((await tableOption.count()) === 0) {
      await page.getByPlaceholder(/直接输入业务表名/).fill(scheduleTable)
      await page.getByRole('button', { name: '导入并读取结构' }).click()
      await expect(tableOption).toHaveCount(1, { timeout: 30_000 })
    }
    const optionValue = await tableOption.first().getAttribute('value')
    expect(optionValue).toBeTruthy()
    await tableSelect.selectOption(optionValue!)

    await expect(page.getByText(/校验通过/)).toBeVisible({ timeout: 30_000 })
    await page.getByRole('button', { name: '生成并存草稿' }).click()
    await expect(
      page.getByText(new RegExp(`已生成草稿 ${scheduleSpec.replace('.', '\\.')}`)),
    ).toBeVisible({ timeout: 30_000 })
    await page.getByRole('button', { name: '发布', exact: true }).click()
    await expect(page.getByText(/已发布到生产 key/)).toBeVisible({ timeout: 30_000 })

    await page.goto(`/admin/gen/${scheduleSpec}`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: new RegExp(scheduleTable) })).toBeVisible({
      timeout: 60_000,
    })
    await page.getByRole('button', { name: '新建', exact: true }).click()

    const publishAt = page.locator('#gen-ui-publish_at')
    await expect(publishAt).toHaveAttribute('type', 'datetime-local')
    await expect(publishAt).toHaveValue('2026-01-01T08:30')
    if (process.env.E2E_GEN_UI_SHOT) {
      // 等弹层入场动画结束，并隐藏 Next dev 的 issues 角标，截图只保留产品界面。
      // WAIT-POLICY:TIMING-0004 截图/采样前动画与布局稳定窗口:无公开可观察信号
      await page.waitForTimeout(700)
      await page.evaluate(() => {
        for (const portal of Array.from(document.querySelectorAll('nextjs-portal'))) {
          portal.remove()
        }
      })
      await page.screenshot({
        path: '.gen-ui-preview/datetime-default-round16.png',
        fullPage: false,
      })
    }
    const createdTitle = `E2E 时间默认值-${Date.now()}`
    await page.locator('#gen-ui-title').fill(createdTitle)
    await page.getByRole('button', { name: '保存', exact: true }).click()
    const createdRow = page.getByRole('row').filter({ hasText: createdTitle })
    await expect(createdRow.getByRole('cell', { name: createdTitle })).toBeVisible({
      timeout: 30_000,
    })

    // 本次自清理，避免重复跑把表撑成同标题多行；历史失败遗留行不影响本断言。
    await createdRow.getByRole('button', { name: '删除' }).click()
    const confirmDialog = page.getByRole('dialog')
    await expect(confirmDialog).toBeVisible()
    await confirmDialog.getByRole('button', { name: '删除' }).click()
    await expect(page.getByRole('cell', { name: createdTitle })).toHaveCount(0, {
      timeout: 30_000,
    })
    expect(pageErrors).toEqual([])
  })

  test('time 默认值：time 控件保留秒并可保存', async ({ adminPage }) => {
    test.setTimeout(120_000)
    const page = adminPage
    const pageErrors: string[] = []
    page.on('pageerror', (error) => pageErrors.push(error.message))
    const shiftTable = process.env.E2E_GEN_UI_TIME_TABLE ?? 'e2e_gen_shift'
    const shiftSpec = `gen.${shiftTable}`

    await page.goto('/admin/gen-ui', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: /生成式 UI 管理台/ })).toBeVisible({
      timeout: 60_000,
    })
    await page.getByRole('button', { name: '从表结构导入' }).click()
    const tableSelect = page.locator('select').first()
    const tableOption = tableSelect.locator('option', { hasText: shiftTable })
    if ((await tableOption.count()) === 0) {
      await page.getByPlaceholder(/直接输入业务表名/).fill(shiftTable)
      await page.getByRole('button', { name: '导入并读取结构' }).click()
      await expect(tableOption).toHaveCount(1, { timeout: 30_000 })
    }
    const optionValue = await tableOption.first().getAttribute('value')
    expect(optionValue).toBeTruthy()
    await tableSelect.selectOption(optionValue!)

    await expect(page.getByText(/校验通过/)).toBeVisible({ timeout: 30_000 })
    await page.getByRole('button', { name: '生成并存草稿' }).click()
    await expect(
      page.getByText(new RegExp(`已生成草稿 ${shiftSpec.replace('.', '\\.')}`)),
    ).toBeVisible({ timeout: 30_000 })
    await page.getByRole('button', { name: '发布', exact: true }).click()
    await expect(page.getByText(/已发布到生产 key/)).toBeVisible({ timeout: 30_000 })

    await page.goto(`/admin/gen/${shiftSpec}`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: new RegExp(shiftTable) })).toBeVisible({
      timeout: 60_000,
    })
    await page.getByRole('button', { name: '新建', exact: true }).click()

    const startTime = page.locator('#gen-ui-start_time')
    await expect(startTime).toHaveAttribute('type', 'time')
    await expect(startTime).toHaveValue('08:30:00')
    await expect(page.locator('#gen-ui-end_time')).toHaveValue('17:30:00')
    if (process.env.E2E_GEN_UI_SHOT) {
      // WAIT-POLICY:TIMING-0004 截图/采样前动画与布局稳定窗口:无公开可观察信号
      await page.waitForTimeout(700)
      await page.evaluate(() => {
        for (const portal of Array.from(document.querySelectorAll('nextjs-portal'))) {
          portal.remove()
        }
      })
      await page.screenshot({
        path: '.gen-ui-preview/time-control-round17.png',
        fullPage: false,
      })
    }
    const createdTitle = `E2E 时间控件-${Date.now()}`
    await page.locator('#gen-ui-title').fill(createdTitle)
    await page.getByRole('button', { name: '保存', exact: true }).click()
    const createdRow = page.getByRole('row').filter({ hasText: createdTitle })
    await expect(createdRow.getByRole('cell', { name: createdTitle })).toBeVisible({
      timeout: 30_000,
    })
    await expect(createdRow.getByRole('cell', { name: '08:30:00', exact: true })).toBeVisible()

    await createdRow.getByRole('button', { name: '删除' }).click()
    const confirmDialog = page.getByRole('dialog')
    await expect(confirmDialog).toBeVisible()
    await confirmDialog.getByRole('button', { name: '删除' }).click()
    await expect(page.getByRole('cell', { name: createdTitle })).toHaveCount(0, {
      timeout: 30_000,
    })

    // 第十八轮：同一张表的写操作应能从全局 audit_logs 回到管理台（只展示字段名，不展示值）。
    await page.goto('/admin/gen-ui', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: '从表结构导入' }).click()
    const auditTableSelect = page.locator('select').first()
    const auditOption = auditTableSelect.locator('option', { hasText: shiftTable })
    await expect(auditOption).toHaveCount(1, { timeout: 30_000 })
    await auditTableSelect.selectOption((await auditOption.first().getAttribute('value'))!)
    const auditList = page.getByTestId('gen-ui-audit-list')
    await expect(auditList).toBeVisible({ timeout: 30_000 })
    await expect(auditList).toContainText('新建')
    await expect(auditList).toContainText('删除')
    if (process.env.E2E_GEN_UI_SHOT) {
      await auditList.scrollIntoViewIfNeeded()
      // WAIT-POLICY:TIMING-0004 截图/采样前动画与布局稳定窗口:无公开可观察信号
      await page.waitForTimeout(300)
      await page.screenshot({
        path: '.gen-ui-preview/audit-list-round18.png',
        fullPage: false,
      })
    }

    // 第十九轮：只读保护必须同时做到「界面不再生成写动作」和「接口写请求 403」。
    const readOnlyToggle = page.locator('#gen-ui-table-readonly')
    await expect(readOnlyToggle).toBeVisible()
    try {
      if (!(await readOnlyToggle.isChecked())) {
        await readOnlyToggle.click()
        await expect(page.getByTestId('gen-ui-readonly-save-status')).toContainText('开启', {
          timeout: 30_000,
        })
      }
      await expect(readOnlyToggle).toBeChecked()
      await expect(page.getByTestId('gen-ui-generated-actions')).toHaveText('0 动作')

      // 发布页仍是关闭只读前的正常 spec；用它的「新建」按钮验证接口守卫，
      // 而不是 page.request——后者没有带登录 Bearer，会先被 CSRF 拦掉。
      await page.goto(`/admin/gen/${shiftSpec}`, { waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('heading', { name: new RegExp(shiftTable) })).toBeVisible({
        timeout: 60_000,
      })
      await page.getByRole('button', { name: '新建', exact: true }).click()
      await page.locator('#gen-ui-title').fill('只读保护测试')
      await page.getByRole('button', { name: '保存', exact: true }).click()
      await expect(page.getByRole('dialog').getByText('只读保护')).toBeVisible({
        timeout: 30_000,
      })
      if (process.env.E2E_GEN_UI_SHOT) {
        // WAIT-POLICY:TIMING-0004 截图/采样前动画与布局稳定窗口:无公开可观察信号
        await page.waitForTimeout(300)
        await page.screenshot({
          path: '.gen-ui-preview/readonly-guard-round19.png',
          fullPage: false,
        })
      }
    } finally {
      await page.goto('/admin/gen-ui', { waitUntil: 'domcontentloaded' })
      await page.getByRole('button', { name: '从表结构导入' }).click()
      const resetSelect = page.locator('select').first()
      const resetOption = resetSelect.locator('option', { hasText: shiftTable })
      await expect(resetOption).toHaveCount(1, { timeout: 30_000 })
      await resetSelect.selectOption((await resetOption.first().getAttribute('value'))!)
      if (await readOnlyToggle.isChecked()) {
        await readOnlyToggle.click()
        await expect(page.getByTestId('gen-ui-readonly-save-status')).toContainText('关闭', {
          timeout: 30_000,
        })
      }
    }
    expect(pageErrors).toEqual([])
  })

  test('版本历史：来源记录、回滚前 diff、可回滚上一版', async ({ adminPage }) => {
    test.setTimeout(120_000)
    const page = adminPage
    const pageErrors: string[] = []
    page.on('pageerror', (error) => pageErrors.push(error.message))

    await page.goto('/admin/gen-ui', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: /生成式 UI 管理台/ })).toBeVisible({
      timeout: 60_000,
    })

    // 场景 1 已发布 gen.e2e_gen_widget；这里用它验证“发布覆盖 → 历史 → 回滚”。
    const specRow = page.locator('button').filter({ hasText: SPEC_ID }).first()
    await expect(specRow).toBeVisible({ timeout: 30_000 })
    await specRow.click()

    const editor = page.locator('main textarea').first()
    await expect(editor).toBeVisible({ timeout: 30_000 })
    await expect(editor).toHaveValue(/"version"/, { timeout: 30_000 })

    // 第二十六轮：来源表结构核对面板；一致时通过，新增审计列只给 warning，错误才阻断。
    const driftPanel = page.getByTestId('gen-ui-drift-panel')
    await expect(driftPanel).toContainText('表结构有变化', { timeout: 30_000 })
    await driftPanel.screenshot({ path: '.gen-ui-preview/spec-drift-round26.png' })
    const initial = JSON.parse(await editor.inputValue()) as Record<string, unknown>
    const withTitle = (fallback: string) => ({
      ...initial,
      title: { ...(initial['title'] as Record<string, unknown>), fallback },
    })

    const stamp = Date.now().toString().slice(-6)
    const edition = `历史基线-${stamp}`
    await editor.fill(JSON.stringify(withTitle(edition), null, 2))
    await page.getByRole('button', { name: '保存草稿', exact: true }).click()
    await expect(page.getByText(/草稿已保存/)).toBeVisible({ timeout: 30_000 })
    await expect(page.getByRole('button', { name: '发布', exact: true })).toBeEnabled({
      timeout: 30_000,
    })
    await page.getByRole('button', { name: '发布', exact: true }).click()
    await expect(page.getByText(/已发布到生产 key/)).toBeVisible({ timeout: 30_000 })

    // 再发布一版，上一版（edition）应进入历史，而不是直接丢失。
    const nextEdition = `${edition}-新版`
    await editor.fill(JSON.stringify(withTitle(nextEdition), null, 2))
    await page.getByRole('button', { name: '保存草稿', exact: true }).click()
    await expect(page.getByText(/草稿已保存/)).toBeVisible({ timeout: 30_000 })
    await expect(page.getByRole('button', { name: '发布', exact: true })).toBeEnabled({
      timeout: 30_000,
    })
    await page.getByRole('button', { name: '发布', exact: true }).click()
    await expect(page.getByText(/已发布到生产 key/)).toBeVisible({ timeout: 30_000 })

    // 第二十四轮：发布时写来源，当前生产版面板应显示“手动发布”。
    await expect(page.getByTestId('gen-ui-current-meta')).toContainText('手动发布', {
      timeout: 30_000,
    })

    // 第二十五轮：服务端追加事件必须用登录会话里的 actor，而不是前端传的名字。
    const auditPanel = page.getByTestId('gen-ui-audit-panel')
    await expect(auditPanel).toContainText('手动发布', { timeout: 30_000 })
    await expect(auditPanel.locator('[data-testid^="gen-ui-audit-entry-"]').first()).toContainText(
      'E2E Admin',
    )
    await expect(page.getByTestId('gen-ui-audit-integrity')).toContainText('审计链通过', {
      timeout: 30_000,
    })
    await expect(page.getByTestId('gen-ui-audit-integrity')).toContainText('已签名', {
      timeout: 30_000,
    })
    await auditPanel.screenshot({ path: '.gen-ui-preview/spec-audit-round25.png' })

    const historyPanel = page.getByTestId('gen-ui-history-panel')
    await expect(historyPanel).toContainText(edition, { timeout: 30_000 })
    const historyEntry = historyPanel.locator('li').filter({ hasText: edition }).first()
    await expect(historyEntry).toBeVisible()
    await expect(historyEntry.locator('[data-testid^="gen-ui-history-meta-"]')).toContainText(
      '手动发布',
    )
    await historyEntry.getByRole('button', { name: '回滚', exact: true }).click()
    await expect(page.getByTestId('gen-ui-history-confirm-panel')).toBeVisible()

    // 第二十四轮：确认框先展示目标版来源，再展示目标版与当前生产版的真实差异。
    await expect(page.getByTestId('gen-ui-history-confirm-meta')).toContainText('手动发布')
    const confirmDiff = page.getByTestId('gen-ui-history-confirm-diff')
    await expect(confirmDiff).toContainText(/检测到 .* 处变化/, { timeout: 30_000 })
    await expect(confirmDiff).toContainText('标题')
    if (process.env.E2E_GEN_UI_SHOT) {
      const collapseButton = page.getByRole('button', { name: '收起', exact: true }).first()
      if (await collapseButton.isVisible().catch(() => false)) {
        await collapseButton.click()
        // WAIT-POLICY:TIMING-0001 点击/悬停后 UI 过渡落定窗口:无公开可观察信号
        await page.waitForTimeout(200)
      }
      await page.getByTestId('gen-ui-history-confirm-panel').scrollIntoViewIfNeeded()
      // WAIT-POLICY:TIMING-0004 截图/采样前动画与布局稳定窗口:无公开可观察信号
      await page.waitForTimeout(300)
      await page.screenshot({
        path: '.gen-ui-preview/spec-history-diff-round24.png',
        fullPage: false,
      })
    }

    await page.getByTestId('gen-ui-history-confirm').click()
    await expect(page.getByText(/已回滚到 v\d+/)).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('gen-ui-current-meta')).toContainText('回滚', {
      timeout: 30_000,
    })
    await expect(auditPanel).toContainText('回滚', { timeout: 30_000 })

    await page.goto(`/admin/gen/${SPEC_ID}`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: edition })).toBeVisible({
      timeout: 60_000,
    })
    await expect(page.getByRole('cell', { name: '周报自动汇总' })).toBeVisible({
      timeout: 30_000,
    })
    expect(pageErrors).toEqual([])
  })

  test('真实模型：读表 → 流式生成 → AI 增量修改 → 发布 → 页面可读', async ({ adminPage }) => {
    test.skip(!process.env.E2E_GEN_UI_AI, '设置 E2E_GEN_UI_AI=1 才跑真实模型（会计费） [SKIP:SKIP-0223]')
    test.setTimeout(240_000)
    const page = adminPage
    const pageErrors: string[] = []
    page.on('pageerror', (error) => pageErrors.push(error.message))

    await page.goto('/admin/gen-ui/ai', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: /AI 生成页面/ })).toBeVisible({
      timeout: 60_000,
    })

    // 第十二轮：AI 页不再要求人手抄表结构，直接从已导入的 gen_table 读。
    await page.getByPlaceholder('例如 e2e_gen_widget').fill(TABLE)
    await page.getByRole('button', { name: '读取表结构并填充需求' }).click()
    await expect(
      page.getByText(new RegExp(`已读取 ${TABLE}：\\d+ 列，需求与表结构提示已填好`)),
    ).toBeVisible({ timeout: 30_000 })

    const requirementBox = page.getByLabel('业务需求')
    await expect(requirementBox).toHaveValue(new RegExp(`表 ${TABLE}`))

    // 固定页面 id，避免覆盖场景 1 的 gen.<table> 生产 spec。
    await requirementBox.fill(
      [
        `为「E2E AI 生成页」生成后台管理页（表 ${TABLE}，主键 id）。`,
        `页面 id 使用 ai.${TABLE}；能力使用 gen.${TABLE}.list/create/update/delete。`,
        '列表展示：name、status、score、enabled、remark。',
        '表单字段：name（必填）、status、score、enabled、remark。',
        '允许新建、编辑、删除，删除需二次确认。',
      ].join('\n'),
    )

    await page.getByRole('button', { name: '一键生成', exact: true }).click()

    // 不赌具体模型名（可能降级），只要求真实生成链路给出终态。
    await expect(page.getByText(/模型 .+ 生成通过/)).toBeVisible({ timeout: 180_000 })
    await expect(page.getByText(/校验通过（错误 /)).toBeVisible()
    await expect(page.getByRole('button', { name: '停止', exact: true })).toHaveCount(0)

    // 第二十轮：在当前通过校验的 spec 上做一次 AI 增量修改。指令只改标题 fallback，
    // 模型必须把它当基线、输出完整 spec；发布后页面标题就是修订后的文案。
    await expect(page.getByTestId('gen-ui-ai-revision-panel')).toBeVisible()
    await page
      .locator('#gen-ui-ai-revision')
      .fill('只把 title.fallback 改成「E2E 修订版页面」，不要改其他任何字段，输出完整 JSON。')
    await page.getByTestId('gen-ui-ai-revise').click()
    await expect(page.getByText(/修订完成/)).toBeVisible({ timeout: 180_000 })
    await expect(page.getByText(/校验通过（错误 /)).toBeVisible()
    expect(await page.getByLabel('模型输出').inputValue()).toContain('E2E 修订版页面')
    await expect(page.getByTestId('gen-ui-ai-provenance')).toContainText('AI 修订')
    await expect(page.getByTestId('gen-ui-ai-provenance')).toContainText('E2E 修订版页面')
    if (process.env.E2E_GEN_UI_SHOT) {
      await page.getByTestId('gen-ui-ai-revision-panel').scrollIntoViewIfNeeded()
      // WAIT-POLICY:TIMING-0004 截图/采样前动画与布局稳定窗口:无公开可观察信号
      await page.waitForTimeout(300)
      await page.screenshot({ path: '.gen-ui-preview/ai-revision-round20.png', fullPage: false })
    }

    // 第十二轮新增：校验通过后不必回管理台，直接发布并打开。第十三轮加发布前差异确认：
    // 生产已有同名 spec 时必须勾选「我已核对差异」；新页面则直接发布。
    await page.getByRole('button', { name: '发布', exact: true }).click()
    const confirmPanel = page.getByText(/发布前确认：/)
    const publishedMessage = page.getByText(/已发布 .+/)
    await expect(publishedMessage.or(confirmPanel)).toBeVisible({ timeout: 30_000 })
    if (await confirmPanel.isVisible()) {
      await page.getByLabel(/我已核对差异/).check()
      await page.getByRole('button', { name: '确认发布', exact: true }).click()
    }
    await expect(publishedMessage).toBeVisible({ timeout: 30_000 })
    const publishedLink = page.getByRole('link', { name: /打开已发布页面/ })
    await expect(publishedLink).toBeVisible()
    const href = await publishedLink.getAttribute('href')
    expect(href).toContain('/admin/gen/')

    await page.goto(href!, { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 60_000 })
    await expect(page.getByRole('heading', { name: 'E2E 修订版页面' })).toBeVisible()
    await expect(page.getByRole('cell', { name: '周报自动汇总' })).toBeVisible({ timeout: 30_000 })

    // 第二十二轮：从管理台选中页面点「AI 修改」，深链到 AI 页并自动加载已发布 spec，
    // 不再需要手输 id 或先进入 AI 页再粘贴。
    await page.goto('/admin/gen-ui', { waitUntil: 'domcontentloaded' })
    const specRow = page
      .locator('button')
      .filter({ hasText: `ai.${TABLE}` })
      .first()
    await expect(specRow).toBeVisible({ timeout: 30_000 })
    await specRow.click()
    const aiEditButton = page.getByTestId('gen-ui-ai-edit-link')
    await expect(aiEditButton).toBeEnabled({ timeout: 30_000 })
    if (process.env.E2E_GEN_UI_SHOT) {
      await aiEditButton.scrollIntoViewIfNeeded()
      // WAIT-POLICY:TIMING-0004 截图/采样前动画与布局稳定窗口:无公开可观察信号
      await page.waitForTimeout(300)
      await page.screenshot({ path: '.gen-ui-preview/ai-edit-entry-round22.png', fullPage: false })
    }
    await aiEditButton.click()
    await page.waitForURL(
      (url) =>
        url.pathname === '/admin/gen-ui/ai' &&
        url.searchParams.get('spec') === `ai.${TABLE}` &&
        url.searchParams.get('variant') === 'published',
      { timeout: 30_000 },
    )
    await expect(page.getByTestId('gen-ui-ai-load-status')).toContainText(
      new RegExp(`已加载已发布 spec ai.${TABLE}`),
      { timeout: 30_000 },
    )
    await expect(page.locator('#gen-ui-ai-existing-spec')).toHaveValue(`ai.${TABLE}`)
    await expect(page.getByTestId('gen-ui-ai-revision-panel')).toBeVisible()
    if (process.env.E2E_GEN_UI_SHOT) {
      await page.getByTestId('gen-ui-ai-load-status').scrollIntoViewIfNeeded()
      // WAIT-POLICY:TIMING-0004 截图/采样前动画与布局稳定窗口:无公开可观察信号
      await page.waitForTimeout(300)
      await page.screenshot({
        path: '.gen-ui-preview/ai-deeplink-loaded-round22.png',
        fullPage: false,
      })
    }

    await page
      .locator('#gen-ui-ai-revision')
      .fill('只把 title.fallback 改成「E2E 已加载修订版」，不要改其他任何字段，输出完整 JSON。')
    await page.getByTestId('gen-ui-ai-revise').click()
    await expect(page.getByText(/修订完成/)).toBeVisible({ timeout: 180_000 })
    await expect(page.getByText(/校验通过（错误 /)).toBeVisible()
    expect(await page.getByLabel('模型输出').inputValue()).toContain('E2E 已加载修订版')
    await expect(page.getByTestId('gen-ui-ai-provenance')).toContainText('AI 修订')
    await expect(page.getByTestId('gen-ui-ai-provenance')).toContainText('E2E 已加载修订版')

    await page.getByRole('button', { name: '发布', exact: true }).click()
    const loadConfirmPanel = page.getByText(/发布前确认：/)
    const loadPublishedMessage = page.getByText(/已发布 admin_page_spec/)
    await expect(loadPublishedMessage.or(loadConfirmPanel)).toBeVisible({ timeout: 30_000 })
    if (await loadConfirmPanel.isVisible()) {
      await page.getByLabel(/我已核对差异/).check()
      await page.getByRole('button', { name: '确认发布', exact: true }).click()
    }
    await expect(loadPublishedMessage).toBeVisible({ timeout: 30_000 })
    const loadPublishedLink = page.getByRole('link', { name: /打开已发布页面/ })
    await expect(loadPublishedLink).toBeVisible()
    const loadHref = await loadPublishedLink.getAttribute('href')
    await page.goto(loadHref!, { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: 'E2E 已加载修订版' })).toBeVisible({
      timeout: 60_000,
    })

    // 第二十四轮：AI 页的发布来源必须真正落到管理台当前生产版。
    await page.goto('/admin/gen-ui', { waitUntil: 'domcontentloaded' })
    const aiSpecRow = page
      .locator('button')
      .filter({ hasText: `ai.${TABLE}` })
      .first()
    await expect(aiSpecRow).toBeVisible({ timeout: 30_000 })
    await aiSpecRow.click()
    const currentMeta = page.getByTestId('gen-ui-current-meta')
    await expect(currentMeta).toContainText('AI 修订', { timeout: 30_000 })
    await expect(currentMeta).toContainText('E2E 已加载修订版')
    await expect(currentMeta).toContainText('模型')
    await expect(page.getByTestId('gen-ui-audit-panel')).toContainText('AI 修订', {
      timeout: 30_000,
    })
    if (process.env.E2E_GEN_UI_SHOT) {
      const collapseButton = page.getByRole('button', { name: '收起', exact: true }).first()
      if (await collapseButton.isVisible().catch(() => false)) {
        await collapseButton.click()
        // WAIT-POLICY:TIMING-0001 点击/悬停后 UI 过渡落定窗口:无公开可观察信号
        await page.waitForTimeout(200)
      }
      await currentMeta.scrollIntoViewIfNeeded()
      // WAIT-POLICY:TIMING-0004 截图/采样前动画与布局稳定窗口:无公开可观察信号
      await page.waitForTimeout(300)
      await page.screenshot({ path: '.gen-ui-preview/spec-meta-ai-round24.png', fullPage: false })
    }
    expect(pageErrors).toEqual([])
  })
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
