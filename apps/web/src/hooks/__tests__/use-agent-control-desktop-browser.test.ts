// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 桌面端原生内置浏览器的 agent-control 桥测试(2026-11-30 立)。
 *
 * 钉三条不变量:
 *  - 能力上报必须带 desktopBrowserActions(否则服务端无法把 desktop_browser 派给桌面端);
 *  - category='desktop_browser' 的指令要真的落到 `embeddedBrowserAgent`,回执 executedBy=desktop;
 *  - 端侧动作失败(元素不存在等)必须 success=false + 人话 error,不能吞成 ok。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

const { fetchApiMock, embeddedBrowserAgentMock, warnSpy } = vi.hoisted(() => ({
  fetchApiMock: vi.fn(),
  embeddedBrowserAgentMock: vi.fn(),
  warnSpy: vi.fn(),
}))

vi.mock('react', () => ({ default: { useRef: () => ({ current: undefined }) } }))
vi.mock('@ihui/api-client', () => ({
  createNotificationClient: vi.fn(),
  reportAgentControlCapability: vi.fn(() => Promise.resolve({ success: true })),
  reportAgentControlResult: (payload: Record<string, unknown>) => {
    fetchApiMock('/api/agent-control/result', { body: JSON.stringify(payload) })
    return Promise.resolve({ success: true })
  },
}))
vi.mock('@/lib/api', () => ({ fetchApi: fetchApiMock }))
vi.mock('@/lib/tauri-bridge', () => ({
  isTauri: vi.fn(() => false),
  embeddedBrowserAgent: embeddedBrowserAgentMock,
  clipboardGet: vi.fn(),
  clipboardSet: vi.fn(),
  getActiveWindow: vi.fn(),
  keyboardHotkey: vi.fn(),
  keyboardPress: vi.fn(),
  keyboardType: vi.fn(),
  mouseClick: vi.fn(),
  mouseMove: vi.fn(),
  mouseScroll: vi.fn(),
  screenshotScreen: vi.fn(),
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: Object.assign(vi.fn(), { getState: () => ({ token: 'tk' }) }),
}))
vi.mock('@/lib/api-base-url', () => ({ resolveWsApiBaseUrl: () => 'http://127.0.0.1:8802' }))

import { __test__ } from '../use-agent-control'

const { handleWsMessage, buildCapability } = __test__

function frame(requestId: string, action: string, params: Record<string, unknown> = {}) {
  return {
    type: 'notification',
    data: {
      type: 'agent.action',
      request: {
        requestId,
        category: 'desktop_browser',
        action,
        params,
      },
    },
  } as never
}

beforeEach(() => {
  fetchApiMock.mockReset()
  fetchApiMock.mockResolvedValue({ success: true })
  embeddedBrowserAgentMock.mockReset()
  embeddedBrowserAgentMock.mockResolvedValue({ ok: true, found: true })
  warnSpy.mockReset()
  vi.spyOn(console, 'warn').mockImplementation(warnSpy)
})

describe('桌面端内置浏览器桥', () => {
  it('能力上报:endpoint=desktop 且带全量 desktopBrowserActions', () => {
    const cap = buildCapability()
    expect(cap.endpoint).toBe('desktop')
    // 页面桥不申报屏幕级电脑动作:远程线上页面无这些 Tauri 命令授权,统一由
    // Rust 原生桥(desktop-native-*)申报,避免 API 把 active_window 错投到页面桥恒失败。
    expect(cap.computerActions).toBeUndefined()
    expect(cap.desktopBrowserActions).toEqual(
      expect.arrayContaining([
        'state',
        'navigate',
        'click',
        'type',
        'extract_dom',
        'screenshot',
        // 交收权(2026-12-03):三处契约同步,少一项模型就调不动
        'control',
        'handoff',
        'resume',
        // 页内确认(2026-12-05)
        'confirm',
        // AI 自动操作补齐(2026-12-21)
        'snapshot',
        'hover',
        'press_key',
        'select_option',
        'get_attribute',
        'wait_for',
        'console_messages',
        'network_requests',
        'dialog',
        'upload_file',
        'drag',
        'history',
        'workflow',
      ]),
    )
    expect(cap.desktopBrowserActions?.length).toBe(62)
  })

  it('category=desktop_browser → 调 embeddedBrowserAgent 并回执成功', async () => {
    embeddedBrowserAgentMock.mockResolvedValueOnce({ ok: true, selector: '#kw', tag: 'INPUT' })
    handleWsMessage(frame('req-db-1', 'click', { selector: '#kw' }))
    await vi.waitFor(() => expect(embeddedBrowserAgentMock).toHaveBeenCalledTimes(1))
    expect(embeddedBrowserAgentMock).toHaveBeenCalledWith('click', { selector: '#kw' })

    await vi.waitFor(() => expect(fetchApiMock).toHaveBeenCalledTimes(1))
    const body = JSON.parse((fetchApiMock.mock.calls[0]?.[1] as { body: string }).body) as {
      requestId: string
      success: boolean
      executedBy: string
      data?: Record<string, unknown>
    }
    expect(body.requestId).toBe('req-db-1')
    expect(body.success).toBe(true)
    expect(body.executedBy).toBe('desktop')
    expect(body.data).toMatchObject({ selector: '#kw' })
  })

  it('端侧失败 → success=false 且带可诊断 error', async () => {
    embeddedBrowserAgentMock.mockRejectedValueOnce(new Error('ELEMENT_NOT_FOUND: #kw'))
    handleWsMessage(frame('req-db-2', 'click', { selector: '#kw' }))
    await vi.waitFor(() => expect(fetchApiMock).toHaveBeenCalledTimes(1))
    const body = JSON.parse((fetchApiMock.mock.calls[0]?.[1] as { body: string }).body) as {
      success: boolean
      error?: string
    }
    expect(body.success).toBe(false)
    expect(body.error).toContain('ELEMENT_NOT_FOUND')
  })

  it('端侧结构化错误码(如 WAIT_TIMEOUT)原样透传,不折成 EXECUTION_FAILED', async () => {
    embeddedBrowserAgentMock.mockResolvedValueOnce({
      ok: false,
      code: 'WAIT_TIMEOUT',
      error: '等待超时(1000ms)',
    })
    handleWsMessage(frame('req-db-3', 'wait_for', { selector: '#late', waitMs: 1000 }))
    await vi.waitFor(() => expect(fetchApiMock).toHaveBeenCalledTimes(1))
    const body = JSON.parse((fetchApiMock.mock.calls[0]?.[1] as { body: string }).body) as {
      success: boolean
      errorCode?: string
      data?: Record<string, unknown>
    }
    expect(body.success).toBe(false)
    expect(body.errorCode).toBe('WAIT_TIMEOUT')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
