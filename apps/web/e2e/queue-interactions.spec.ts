// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// D38 队列语义完整交互 —— 五动词 e2e(重排 / 撤回 / 编辑 / 打断并执行 / 模式切换)
//
// 台账原文要求(H21/验收口径):五动词必须有 e2e,不接受只跑组件级 vitest。
//  mocking 风格沿用 `stream-design-system.spec.ts`(同一套 page.route SSE mock 与 fixture 约定),
// 不另起测试基建。
//
// 前置构造(不用 page.evaluate 改 store,全部走真实 UI 路径):
//   1. mock 会话 REST + `**/ai/chat/stream` SSE(gate 挂起不返回 ⇒ isStreaming 恒真);
//   2. 流式中发 `/side <问题>` —— use-message-send 的 D28 拦截把它推进
//      sideQueueByConversation(message-input 的 QueueInteractionBar 即渲染该桶);
//   3. 队列条出现且 ≥2 条,即"流式生成中且有排队侧问"。
//
// 许可门真环境口径(D69;宿主 message-input 读 Runtime 能力声明,契约未落地 ⇒ 回落 false):
//   · 流式中 reorder 同样可用(队列等待中允许改序),仅并发变更(queueChanged)拒;
//   · undo/edit 队列非空即允许;
//   · 队列条默认折叠为一行摘要,点击头部展开;只保留排队项与撤回/编辑/重排/插到队首;
//     「打断并执行」「模式切换」控件已收口不再渲染(对齐豆包工作、Trae、Qoder)。
//
// 文案断言一律取真实词包(shared zh-CN `ai.pane.queueOps` + web zh-CN
// `ai.pane.inputNotices.queue.denied`),按渲染文本逐字比对 —— 取词回显键名即红。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { test, expect, type Page } from './fixtures'

// ---------------------------------------------------------------------------
// 词包(运行时 mergeMessages(shared, web) 的同源文件,作为文案唯一 oracle)
// ---------------------------------------------------------------------------

interface QueueOpsLocale {
  ariaLabel: string
  queueTitle: string
  expandQueue: string
  collapseQueue: string
  reorderAria: string
  undo: string
  edit: string
  editConfirm: string
  editCancel: string
  interruptAndRun: string
  mode: { label: string; steer: string; queue: string }
  degraded: { runtimeNoInterject: string }
}

// apps/web/package.json 是 "type": "module" ⇒ spec 以 ESM 装载,无 __dirname,须经 import.meta.url 定位
const MESSAGES_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../packages/i18n/messages',
)
const L = (
  JSON.parse(fs.readFileSync(path.join(MESSAGES_ROOT, 'shared/zh-CN.json'), 'utf8')) as {
    ai: { pane: { queueOps: QueueOpsLocale } }
  }
).ai.pane.queueOps

// ---------------------------------------------------------------------------
// mock 基建(抄 stream-design-system.spec.ts 的约定,不另起一套)
// ---------------------------------------------------------------------------

const CONVERSATION_ID = `e2e-d38-${Date.now()}`

const CONV = {
  id: CONVERSATION_ID,
  userId: 'admin',
  title: 'E2E D38 Queue Interactions',
  model: 'test-model',
  systemPrompt: null,
  metadata: null,
  lastMessageAt: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

const STREAM_ANSWER = 'D38 流式回答完成。'
const SIDE_ANSWER = 'D38 侧问补答完成。'

// streamChat 直连 API 端口并带 credentials,跨域必须回具体 origin(同先例 spec)。
function corsHeadersFor(req: { headers: () => Record<string, string> }): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': req.headers().origin || 'http://localhost:8801',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers':
      'Content-Type, Authorization, Accept, Last-Event-ID, X-Requested-With, x-device-fingerprint',
  }
}

function sse(events: ReadonlyArray<Record<string, unknown>>): string {
  return events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('')
}

async function mockConversation(page: Page): Promise<void> {
  await page.route('**/api/chat/conversations**', async (route) => {
    const req = route.request()
    const url = req.url()
    if (req.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeadersFor(req) })
      return
    }
    const json = (data: unknown) => ({
      status: 200,
      headers: { 'Content-Type': 'application/json', ...corsHeadersFor(req) },
      body: JSON.stringify({ code: 0, message: 'ok', data }),
    })
    if (req.method() === 'POST' && !url.includes('/messages')) {
      await route.fulfill(json({ conversation: CONV }))
      return
    }
    if (req.method() === 'GET' && /\/conversations\?/.test(url)) {
      await route.fulfill(json({ conversations: [CONV], page: 1, pageSize: 20, total: 1 }))
      return
    }
    if (/\/conversations\/[^/?]+\/messages/.test(url)) {
      await route.fulfill(
        json(
          req.method() === 'GET'
            ? { messages: [], page: 1, pageSize: 50, total: 0, hasMore: false, nextCursor: null }
            : { message: { id: 'persisted-1' } },
        ),
      )
      return
    }
    if (req.method() === 'GET' && /\/conversations\/[^/?]+$/.test(url)) {
      await route.fulfill(json({ conversation: CONV }))
      return
    }
    await route.fulfill(json({ conversation: CONV }))
  })
}

/** 流式补答(/side 队列在流结束后被自动消费一条)走 POST /api/best-of-n/run;计数供断言。 */
interface BestOfNCounter {
  calls: number
  /** 每次 run 请求正文里的任务文本(= 被消费的侧问原文),按调用序记录 —— 重排后发送顺序断言的 oracle */
  asked: string[]
}
async function mockBestOfN(page: Page, counter: BestOfNCounter): Promise<void> {
  await page.route('**/best-of-n/run', async (route) => {
    counter.calls += 1
    // runBestOfN body: { messages: [{ role: 'user', content: task }], n }
    const body = route.request().postDataJSON() as { messages?: { content?: string }[] }
    counter.asked.push(body.messages?.[0]?.content ?? '')
    const candidate = {
      candidate_id: 1,
      content: SIDE_ANSWER,
      model: 'test-model',
      ok: true,
      error: '',
      score: null,
      latency_ms: 1,
    }
    await route.fulfill({
      status: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: 0,
        message: 'ok',
        data: {
          winner: candidate,
          candidates: [candidate],
          nRequested: 1,
          evaluatorModel: '',
          evaluatorFallback: true,
          rationale: '',
          totalCostUsd: 0,
          runId: 'e2e-d38',
        },
      }),
    })
  })
}

/** 可挂起的 SSE mock:gate 释放前请求一直 pending ⇒ isStreaming 恒真。 */
interface HeldStream {
  /** stream POST 已被客户端发出的信号(此时 setStreaming(true) 已执行) */
  requested: Promise<void>
  /** 放行流(返回 chunk+done);幂等,测试收尾必须调用避免悬挂路由 */
  release: () => void
}
async function mockHeldStream(page: Page): Promise<HeldStream> {
  let markRequested: () => void = () => {}
  const requested = new Promise<void>((r) => {
    markRequested = r
  })
  let gateOpen = false
  let openGate: () => void = () => {}
  const gate = new Promise<void>((r) => {
    openGate = r
  })
  await page.route('**/ai/chat/stream', async (route) => {
    const req = route.request()
    if (req.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeadersFor(req) })
      return
    }
    markRequested()
    try {
      await gate
      await route.fulfill({
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
          ...corsHeadersFor(req),
        },
        body: sse([
          { type: 'chunk', content: STREAM_ANSWER },
          { type: 'done', content: STREAM_ANSWER },
        ]),
      })
    } catch {
      // 测试结束/页面已关:悬挂路由随 context 关闭,忽略
    }
  })
  return {
    requested,
    release: () => {
      if (gateOpen) return
      gateOpen = true
      openGate()
    },
  }
}

// ---------------------------------------------------------------------------
// UI 操作辅助(全部经真实交互路径推进状态)
// ---------------------------------------------------------------------------

const asideTextarea = (page: Page) => page.locator('[data-testid="ai-side-panel-aside"] textarea')
const bar = (page: Page) => page.locator('[data-queue-ops]')
const queuedItems = (page: Page) => bar(page).locator('[data-queued-item]')

interface QueueSnap {
  id: string
  text: string
}
async function queueSnapshot(page: Page): Promise<QueueSnap[]> {
  return queuedItems(page).evaluateAll((els) =>
    els.map((el) => ({
      id: el.getAttribute('data-queued-item') ?? '',
      text: el.querySelector('[data-queued-text]')?.textContent ?? '',
    })),
  )
}

/** 进入 /chat → 触发被挂起的主消息流 → 流式中发送 n 条 /side 侧问 → 队列条出现 n 项。 */
async function openStreamWithSideQueue(
  page: Page,
  held: HeldStream,
  questions: readonly string[],
): Promise<void> {
  await page.goto('/chat')
  const ta = asideTextarea(page).first()
  await expect(ta).toBeVisible({ timeout: 45_000 })
  await ta.fill('E2E D38:主消息触发流式生成')
  await page.keyboard.press('Enter')
  // stream 请求发出 ⇒ store.setStreaming(true) 已执行(send-message.ts 在 fetch 前设置)
  await held.requested
  for (const q of questions) {
    await ta.fill(`/side ${q}`)
    await page.keyboard.press('Enter')
  }
  const header = bar(page).locator('[data-queue-header]')
  await expect(header).toBeVisible({ timeout: 30_000 })
  if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click()
  await expect(queuedItems(page)).toHaveCount(questions.length, { timeout: 30_000 })
}

test.describe('D38 队列语义五动词(排队侧问交互条)', () => {
  test('重排:流式中即可 ↑↓ 键盘重排且无拒绝提示;流结束后重排与消费顺序生效', async ({ adminPage: page }) => {
    const bestOfN: BestOfNCounter = { calls: 0, asked: [] }
    await mockConversation(page)
    await mockBestOfN(page, bestOfN)
    const held = await mockHeldStream(page)
    await openStreamWithSideQueue(page, held, ['侧问甲', '侧问乙', '侧问丙'])

    // —— 流式中不再锁定重排:无 denied.reorder 拒绝提示,↑ 立即改序
    const deniedHint = bar(page).locator('[data-queue-denied="reorder"]')
    await expect(deniedHint).toHaveCount(0)
    const idsStreaming = await queueSnapshot(page)
    expect(idsStreaming.map((i) => i.text)).toEqual(['侧问甲', '侧问乙', '侧问丙'])
    const streamingHandle = page.locator(
      `[data-queue-op="reorderHandle"][data-item-id="${idsStreaming[1]!.id}"]`,
    )
    await streamingHandle.press('ArrowUp')
    await expect
      .poll(() => queueSnapshot(page).then((s) => s.map((x) => x.id)))
      .toEqual([idsStreaming[1]!.id, idsStreaming[0]!.id, idsStreaming[2]!.id])
    await page
      .locator(`[data-queue-op="reorderHandle"][data-item-id="${idsStreaming[1]!.id}"]`)
      .press('ArrowDown')
    await expect
      .poll(() => queueSnapshot(page).then((s) => s.map((x) => x.id)))
      .toEqual(idsStreaming.map((x) => x.id))

    // —— 放行流:流结束 effect 自动补答队首 pending(侧问甲)。
    //    2026-11-03 对齐 D75(2026-11-01 装车的侧任务生命周期):消费侧问不再从桶里摘除,
    //    只把该条 state 置 completed;QueueInteractionBar 的 items 是**整桶**(见
    //    message-input.tsx 的 items={sideQueue.map(...)}),故交互条仍列 3 条、甲 以 completed
    //    态留在队首。旧断言(消费即摘除、剩乙/丙两条)是 D38 立卡(2026-09-24)时的语义,已过期。
    held.release()
    await expect(page.getByText(STREAM_ANSWER).first()).toBeVisible({ timeout: 30_000 })
    await expect.poll(() => bestOfN.calls, { timeout: 30_000 }).toBe(1) // 队首"侧问甲"确实被消费
    await expect(queuedItems(page)).toHaveCount(3)
    const before = await queueSnapshot(page)
    expect(before.map((i) => i.text)).toEqual(['侧问甲', '侧问乙', '侧问丙'])

    // 交互条按整桶下标重排(completed 项也在桶内,下标与桶一一对应):
    // 乙 ↑ 一位 ⇒ [乙,甲,丙];再 ↓ 回原位 ⇒ [甲,乙,丙]
    await page
      .locator(`[data-queue-op="reorderHandle"][data-item-id="${before[1]!.id}"]`)
      .press('ArrowUp')
    await expect
      .poll(() => queueSnapshot(page).then((s) => s.map((x) => x.id)))
      .toEqual([before[1]!.id, before[0]!.id, before[2]!.id])
    await page
      .locator(`[data-queue-op="reorderHandle"][data-item-id="${before[1]!.id}"]`)
      .press('ArrowDown')
    await expect
      .poll(() => queueSnapshot(page).then((s) => s.map((x) => x.id)))
      .toEqual([before[0]!.id, before[1]!.id, before[2]!.id])

    // —— 重排后发送顺序断言(验收口径):把 丙 连续上移两位(跨过 completed 的甲)到队首,
    //    触发第二轮主流;流结束自动补答 peekPendingSideQuestion 命中的首个 pending 丙
    //    (best-of-n 请求正文 = 被消费侧问原文),而非入队最早的乙。
    const bing = before[2]!
    const handle = page.locator(`[data-queue-op="reorderHandle"][data-item-id="${bing.id}"]`)
    await handle.press('ArrowUp') // [甲,丙,乙]
    await expect
      .poll(() => queueSnapshot(page).then((s) => s.map((x) => x.id)))
      .toEqual([before[0]!.id, bing.id, before[1]!.id])
    await handle.press('ArrowUp') // [丙,甲,乙]
    await expect
      .poll(() => queueSnapshot(page).then((s) => s.map((x) => x.id)))
      .toEqual([bing.id, before[0]!.id, before[1]!.id])
    const ta2 = asideTextarea(page).first()
    await ta2.fill('E2E D38:第二轮主消息(验证重排后消费顺序)')
    await ta2.press('Enter')
    // 第二轮流结束 ⇒ 恰好补答一条(每轮流结束最多补答一条,W27 同节奏)
    await expect.poll(() => bestOfN.calls, { timeout: 30_000 }).toBe(2)
    expect(bestOfN.asked[1]).toBe('侧问丙')
    // D75 保留语义:丙 消费后同样留在桶里(completed),整桶仍 3 条
    await expect(queuedItems(page)).toHaveCount(3)
    await expect
      .poll(() => queueSnapshot(page).then((s) => s.map((x) => x.text)))
      .toEqual(['侧问丙', '侧问甲', '侧问乙'])
    held.release()
  })

  test('撤回:项数 −1 且剩余项 id 序列正确', async ({ adminPage: page }) => {
    const bestOfN: BestOfNCounter = { calls: 0, asked: [] }
    await mockConversation(page)
    await mockBestOfN(page, bestOfN)
    const held = await mockHeldStream(page)
    await openStreamWithSideQueue(page, held, ['撤回靶标', '保留项'])

    const snap = await queueSnapshot(page)
    // 撤回按钮为轻量图标(aria-label 取真实译文,不再是文字按钮)
    const undoBtn = page.locator(`[data-queue-op="undo"][data-item-id="${snap[0]!.id}"]`)
    await expect(undoBtn).toHaveAttribute('aria-label', L.undo)
    await undoBtn.click()

    await expect(queuedItems(page)).toHaveCount(1)
    const after = await queueSnapshot(page)
    expect(after).toEqual([{ id: snap[1]!.id, text: '保留项' }])
    held.release()
  })

  test('编辑:改后文本落位同一项;空文本被拒不产生空项', async ({ adminPage: page }) => {
    const bestOfN: BestOfNCounter = { calls: 0, asked: [] }
    await mockConversation(page)
    await mockBestOfN(page, bestOfN)
    const held = await mockHeldStream(page)
    await openStreamWithSideQueue(page, held, ['原始问题', '另一条'])
    const snap = await queueSnapshot(page)
    const target = page.locator(`[data-queued-item="${snap[0]!.id}"]`)

    // —— 正常编辑:行内输入带原稿,保存后文本出现在同一 id 上
    await target.locator(`[data-queue-op="edit"][data-item-id="${snap[0]!.id}"]`).click()
    const input = bar(page).locator('[data-queue-op="editInput"]')
    await expect(input).toBeVisible()
    await expect(input).toHaveValue('原始问题')
    await input.fill('  编辑后的问题  ') // 前后空白应被 trim
    await target.locator('[data-queue-op="editConfirm"]').click()
    await expect(input).toBeHidden()
    await expect(target.locator('[data-queued-text="编辑后的问题"]')).toBeVisible()
    expect((await queueSnapshot(page))[0]!).toEqual({ id: snap[0]!.id, text: '编辑后的问题' })

    // —— 空文本被拒:清空后保存 ⇒ 退出编辑态,项不消失、不产生空项、原文本保留
    await target.locator(`[data-queue-op="edit"][data-item-id="${snap[0]!.id}"]`).click()
    await expect(input).toBeVisible()
    await input.fill('   ')
    await target.locator('[data-queue-op="editCancel"]').click() // 先验证取消不写回
    await expect(target.locator('[data-queued-text="编辑后的问题"]')).toBeVisible()

    await target.locator(`[data-queue-op="edit"][data-item-id="${snap[0]!.id}"]`).click()
    await input.fill('   ')
    await target.locator('[data-queue-op="editConfirm"]').click()
    await expect(input).toBeHidden()
    await expect(queuedItems(page)).toHaveCount(2)
    await expect(target.locator('[data-queued-text="编辑后的问题"]')).toBeVisible()
    held.release()
  })

  test('队列条收口:底部「打断并执行 / 模式切换」不再渲染,流继续完整输出', async ({
    adminPage: page,
  }) => {
    const bestOfN: BestOfNCounter = { calls: 0, asked: [] }
    await mockConversation(page)
    await mockBestOfN(page, bestOfN)
    const held = await mockHeldStream(page)
    await openStreamWithSideQueue(page, held, ['队首甲', '队首乙'])

    const group = page.getByRole('group', { name: L.ariaLabel })
    await expect(group).toBeVisible()
    await expect(queuedItems(page)).toHaveCount(2)
    // 对齐豆包工作、Trae、Qoder:队列条只保留排队项与撤回/编辑/重排,不再常驻底部按钮排
    await expect(group.locator('[data-queue-op="interruptAndRun"]')).toHaveCount(0)
    await expect(group.locator('[data-queue-op="mode"]')).toHaveCount(0)
    await expect(group.locator('[data-queue-mode-label]')).toHaveCount(0)
    await expect(group.locator('[data-mode-degraded]')).toHaveCount(0)
    expect(await group.getAttribute('data-queue-ops-mode')).toBeNull()
    // 队列未被误消费,流未被中止:放行后仍完整收到 SSE 回答
    expect(bestOfN.calls).toBe(0)
    held.release()
    await expect(page.getByText(STREAM_ANSWER).first()).toBeVisible({ timeout: 30_000 })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
