// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { DockNetworkDebugPanel } from '../dock-network-debug-panel'

const toastSuccess = vi.fn()
const toastError = vi.fn()
const setNetworkConditions = vi.fn()
const emulatePage = vi.fn()
vi.mock('sonner', () => ({
  toast: { success: (...args: unknown[]) => toastSuccess(...args), error: (...args: unknown[]) => toastError(...args) },
}))
vi.mock('@/lib/tauri-bridge', () => ({
  isTauri: () => true,
  embeddedBrowserAgent: vi.fn(),
  dockedBrowserSetNetworkConditions: (...args: unknown[]) => setNetworkConditions(...args),
  dockedBrowserEmulate: (...args: unknown[]) => emulatePage(...args),
}))

const T: Record<string, string> = {
  aiNetworkTitle: '请求规则与 HAR 调试',
  aiNetworkRuleCount: '共 {count} 条',
  aiNetworkAddRule: '添加规则',
  aiNetworkCancel: '取消',
  aiNetworkSaveRule: '保存规则',
  aiNetworkRefresh: '刷新规则',
  aiNetworkExportHar: '导出 HAR',
  aiNetworkExporting: '导出中…',
  aiNetworkExported: '已导出 {count}/{total} 条网络记录',
  aiNetworkExportFailed: '导出 HAR 失败：{error}',
  aiNetworkLoading: '正在读取网络规则…',
  aiNetworkLoadFailed: '读取网络规则失败：{error}',
  aiNetworkEmpty: '还没有自定义规则',
  aiNetworkHint: '提示',
  aiNetworkSummary: '已拦截 {blocked} · 模拟 {mocked} · 重定向 {redirected} · 改头 {header} · 观测请求 {requests}',
  aiNetworkPatternPlaceholder: '匹配模式',
  aiNetworkPatternAria: '请求规则匹配模式',
  aiNetworkActionAria: '规则类型',
  aiNetworkActionAllow: '放行改头',
  aiNetworkActionBlock: '拦截',
  aiNetworkActionMock: '模拟响应',
  aiNetworkActionRedirect: '重定向',
  aiNetworkStatusAria: '响应状态码',
  aiNetworkContentType: '内容类型',
  aiNetworkContentTypePlaceholder: '内容类型',
  aiNetworkBody: '模拟响应体',
  aiNetworkBodyPlaceholder: '模拟响应体占位',
  aiNetworkHeaders: '响应头',
  aiNetworkHeadersPlaceholder: '响应头占位',
  aiNetworkRequestHeaders: '追加请求头',
  aiNetworkRequestHeadersPlaceholder: '追加请求头占位',
  aiNetworkRemoveHeaders: '删除请求头',
  aiNetworkRemoveHeadersPlaceholder: '删除请求头占位',
  aiNetworkRedirectTo: '重定向到',
  aiNetworkRedirectPlaceholder: '重定向占位',
  aiNetworkHits: '命中 {count} 次',
  aiNetworkDeleteRule: '删除规则「{pattern}」',
  aiNetworkRuleSaved: '规则已保存并实时生效',
  aiNetworkRuleSaveFailed: '保存规则失败：{error}',
  aiNetworkRuleDeleted: '规则已删除',
  aiNetworkRuleDeleteFailed: '删除规则失败：{error}',
  aiNetworkRuleInvalidHeaders: '请求头格式不正确',
  aiNetworkKindMock: '模拟 {status}',
  aiNetworkKindRedirect: '重定向 {status}',
  aiNetworkKindAllow: '放行',
  aiNetworkKindBlock: '拦截',
  aiNetworkConditionTitle: '弱网与离线模拟',
  aiNetworkConditionOffline: '模拟离线',
  aiNetworkConditionLatency: '延迟（毫秒）',
  aiNetworkConditionDownload: '下行限速（KB/s）',
  aiNetworkConditionUpload: '上行限速（KB/s）',
  aiNetworkConditionApply: '应用',
  aiNetworkConditionReset: '恢复网络',
  aiNetworkConditionApplied: '已应用网络条件',
  aiNetworkConditionResetDone: '已恢复默认网络',
  aiNetworkConditionFailed: '网络条件设置失败：{error}',
  aiNetworkConditionHint: '只影响当前标签页',
  aiEmulateTitle: '页面环境模拟',
  aiEmulateWidth: '视口宽（px）',
  aiEmulateHeight: '视口高（px）',
  aiEmulateColorScheme: '配色偏好',
  aiEmulateColorAuto: '跟随系统',
  aiEmulateColorLight: '浅色',
  aiEmulateColorDark: '深色',
  aiEmulateReduceMotion: '减弱动效',
  aiEmulateTimezone: '时区',
  aiEmulateLocale: '语言',
  aiEmulateApply: '应用环境',
  aiEmulateReset: '重置环境',
  aiEmulateApplied: '已应用页面环境模拟',
  aiEmulateResetDone: '已重置页面环境模拟',
  aiEmulateFailed: '页面环境模拟失败：{error}',
  aiEmulateViewportInvalid: '视口宽高需为 100-8000 的整数',
  aiEmulateEmpty: '至少填写一项模拟条件',
  aiEmulateHint: '只影响当前标签页',
}

const t = (key: string, values?: Record<string, string | number>): string => {
  const raw = T[key] ?? key
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => String(values?.[name] ?? ''))
}

interface Rule {
  id: string
  pattern: string
  action: string
  hits: number
  status?: number
  headers?: Record<string, string>
  contentType?: string
  bodyPreview?: string
  bodyLength?: number
  redirectTo?: string
  requestHeaders?: Record<string, string>
  removeRequestHeaders?: string[]
}

function makeServer(initial: Rule[]) {
  let rules: Rule[] = initial.map((rule) => ({ ...rule }))
  let stats = {
    blockedTotal: 2,
    builtinBlocked: 1,
    customBlocked: 1,
    mockedTotal: 3,
    redirectedTotal: 4,
    allowedTotal: 5,
    headerModifiedTotal: 6,
  }
  const calls: Array<{ action: string; params: Record<string, unknown> }> = []
  const agentRequest = vi.fn(async (action: string, params: Record<string, unknown> = {}) => {
    calls.push({ action, params })
    if (action === 'network_requests') return { ok: true, total: 9, pendingRequests: 1 }
    if (action === 'request_rules') {
      const operation = String(params.operation ?? 'list')
      if (operation === 'list') return { ok: true, rules, stats }
      if (operation === 'add') {
        const rule: Rule = {
          id: `r${rules.length + 1}`,
          pattern: String(params.pattern),
          action: String(params.ruleAction),
          hits: 0,
        }
        if (typeof params.status === 'number') rule.status = params.status
        if (params.headers && typeof params.headers === 'object') {
          rule.headers = params.headers as Record<string, string>
        }
        if (typeof params.contentType === 'string') rule.contentType = params.contentType
        if (typeof params.body === 'string') {
          rule.bodyPreview = params.body.slice(0, 120)
          rule.bodyLength = params.body.length
        }
        if (typeof params.redirectTo === 'string') rule.redirectTo = params.redirectTo
        if (params.requestHeaders && typeof params.requestHeaders === 'object') {
          rule.requestHeaders = params.requestHeaders as Record<string, string>
        }
        if (Array.isArray(params.removeRequestHeaders)) {
          rule.removeRequestHeaders = params.removeRequestHeaders as string[]
        }
        rules = [...rules, rule]
        stats = { ...stats, mockedTotal: stats.mockedTotal + 1 }
        return { ok: true, rule }
      }
      if (operation === 'remove') {
        rules = rules.filter((item) => item.id !== params.id)
        return { ok: true }
      }
    }
    if (action === 'network_har') {
      return {
        ok: true,
        count: 2,
        total: 4,
        har: { log: { version: '1.2', entries: [{}, {}] } },
      }
    }
    return { ok: false, error: 'unexpected' }
  })
  return { agentRequest, calls, getRules: () => rules }
}

beforeEach(() => {
  toastSuccess.mockClear()
  toastError.mockClear()
})

afterEach(cleanup)

describe('DockNetworkDebugPanel', () => {
  it('列出规则、统计与观测总数，并支持删除', async () => {
    const server = makeServer([
      { id: 'r1', pattern: '*/api/user', action: 'mock', status: 201, contentType: 'application/json', bodyPreview: '{"ok":true}', bodyLength: 11, hits: 3 },
      { id: 'r2', pattern: '*/old', action: 'redirect', status: 302, redirectTo: 'http://127.0.0.1/new', hits: 1 },
      { id: 'r3', pattern: '*/echo', action: 'allow', requestHeaders: { 'X-Debug': '1' }, removeRequestHeaders: ['User-Agent'], hits: 2 },
      { id: 'r4', pattern: '*/ads/*', action: 'block', hits: 7 },
    ])
    render(
      <DockNetworkDebugPanel
        t={t}
        agentRequest={server.agentRequest}
        loadNetworkSummary={async () => ({ total: 9, pending: 1 })}
      />,
    )

    expect(await screen.findByText('共 4 条')).toBeTruthy()
    expect(screen.getByTestId('dock-network-stats').textContent).toContain('已拦截 2')
    expect(screen.getByTestId('dock-network-stats').textContent).toContain('模拟 3')
    expect(screen.getByTestId('dock-network-stats').textContent).toContain('重定向 4')
    expect(screen.getByTestId('dock-network-stats').textContent).toContain('改头 6')
    expect(screen.getByTestId('dock-network-stats').textContent).toContain('9 (+1)')
    expect(screen.getByText(/模拟 201/)).toBeTruthy()
    expect(screen.getByText(/重定向 302/)).toBeTruthy()
    expect(screen.getByText('放行 · +1 -1')).toBeTruthy()
    expect(screen.getAllByText('拦截').length).toBeGreaterThan(0)
    expect(screen.getByText('{"ok":true}')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '删除规则「*/ads/*」' }))
    await waitFor(() => expect(screen.getByText('共 3 条')).toBeTruthy())
    expect(server.calls.some((call) => call.action === 'request_rules' && call.params.operation === 'remove' && call.params.id === 'r4')).toBe(true)
    expect(toastSuccess).toHaveBeenCalledWith('规则已删除')
  })

  it('新增模拟响应规则：提交状态码、内容类型、正文与响应头', async () => {
    const server = makeServer([])
    render(<DockNetworkDebugPanel t={t} agentRequest={server.agentRequest} loadNetworkSummary={async () => ({ total: 0, pending: 0 })} />)
    expect(await screen.findByText('还没有自定义规则')).toBeTruthy()

    fireEvent.click(screen.getByTestId('dock-network-add-rule'))
    fireEvent.change(screen.getByTestId('dock-network-pattern'), { target: { value: '*/api/user' } })
    fireEvent.change(screen.getByLabelText('响应状态码'), { target: { value: '201' } })
    fireEvent.change(screen.getByLabelText('内容类型'), { target: { value: 'application/json' } })
    fireEvent.change(screen.getByLabelText('模拟响应体'), { target: { value: '{"ok":true}' } })
    fireEvent.change(screen.getByLabelText('响应头'), { target: { value: 'X-Mock: 1\nCache-Control: no-store' } })
    fireEvent.click(screen.getByTestId('dock-network-save-rule'))

    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('规则已保存并实时生效'))
    const addCall = server.calls.find((call) => call.params.operation === 'add')
    expect(addCall?.params).toMatchObject({
      pattern: '*/api/user',
      ruleAction: 'mock',
      status: 201,
      contentType: 'application/json',
      body: '{"ok":true}',
      headers: { 'X-Mock': '1', 'Cache-Control': 'no-store' },
    })
    expect(await screen.findByText(/模拟 201/)).toBeTruthy()
  })

  it('新增重定向规则（未填目标时禁用保存）', async () => {
    const server = makeServer([])
    render(<DockNetworkDebugPanel t={t} agentRequest={server.agentRequest} loadNetworkSummary={async () => ({ total: 0, pending: 0 })} />)
    await screen.findByText('还没有自定义规则')

    fireEvent.click(screen.getByTestId('dock-network-add-rule'))
    fireEvent.click(screen.getByRole('button', { name: '重定向' }))
    fireEvent.change(screen.getByTestId('dock-network-pattern'), { target: { value: '*/old' } })
    const saveButton = screen.getByTestId('dock-network-save-rule') as HTMLButtonElement
    expect(saveButton.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('响应状态码'), { target: { value: '307' } })
    fireEvent.change(screen.getByLabelText('重定向到'), { target: { value: 'http://127.0.0.1:8798/new' } })
    expect(saveButton.disabled).toBe(false)
    fireEvent.click(saveButton)

    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('规则已保存并实时生效'))
    const addCall = server.calls.find((call) => call.params.operation === 'add')
    expect(addCall?.params).toMatchObject({
      pattern: '*/old',
      ruleAction: 'redirect',
      status: 307,
      redirectTo: 'http://127.0.0.1:8798/new',
    })
    expect(await screen.findByText(/重定向 307/)).toBeTruthy()
  })

  it('新增放行改头规则，并拒绝格式错误的请求头', async () => {
    const server = makeServer([])
    render(<DockNetworkDebugPanel t={t} agentRequest={server.agentRequest} loadNetworkSummary={async () => ({ total: 0, pending: 0 })} />)
    await screen.findByText('还没有自定义规则')

    fireEvent.click(screen.getByTestId('dock-network-add-rule'))
    fireEvent.click(screen.getByRole('button', { name: '放行改头' }))
    fireEvent.change(screen.getByTestId('dock-network-pattern'), { target: { value: '*/api/echo' } })
    fireEvent.change(screen.getByLabelText('追加请求头'), { target: { value: 'bad header' } })
    fireEvent.click(screen.getByTestId('dock-network-save-rule'))
    expect(toastError).toHaveBeenCalledWith('请求头格式不正确')
    expect(server.calls.some((call) => call.params.operation === 'add')).toBe(false)

    fireEvent.change(screen.getByLabelText('追加请求头'), { target: { value: 'X-Debug: 1\nX-Trace: abc' } })
    fireEvent.change(screen.getByLabelText('删除请求头'), { target: { value: 'User-Agent, Referer' } })
    fireEvent.click(screen.getByTestId('dock-network-save-rule'))

    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('规则已保存并实时生效'))
    const addCall = server.calls.find((call) => call.params.operation === 'add')
    expect(addCall?.params).toMatchObject({
      pattern: '*/api/echo',
      ruleAction: 'allow',
      requestHeaders: { 'X-Debug': '1', 'X-Trace': 'abc' },
      removeRequestHeaders: ['User-Agent', 'Referer'],
    })
    expect(await screen.findByText('放行 · +2 -2')).toBeTruthy()
  })

  it('导出 HAR：调用 network_har 并通过宿主持久化保存', async () => {
    const server = makeServer([])
    const saveExport = vi.fn(async () => null)
    render(
      <DockNetworkDebugPanel
        t={t}
        agentRequest={server.agentRequest}
        loadNetworkSummary={async () => ({ total: 0, pending: 0 })}
        saveExport={saveExport}
      />,
    )
    await screen.findByText('还没有自定义规则')

    fireEvent.click(screen.getByTestId('dock-network-export-har'))
    await waitFor(() => expect(saveExport).toHaveBeenCalledTimes(1))
    const harCall = server.calls.find((call) => call.action === 'network_har')
    expect(harCall?.params).toMatchObject({ limit: 200, includeBodies: true, redact: true, redactQuery: true })
    const [fileName, json] = saveExport.mock.calls[0] as unknown as [string, string]
    expect(fileName).toMatch(/^ihui-network-.*\.har$/)
    expect(JSON.parse(json)).toMatchObject({ log: { version: '1.2' } })
    expect(toastSuccess).toHaveBeenCalledWith('已导出 2/4 条网络记录')
  })

  it('导出 HAR：用户取消保存时不报成功也不报失败', async () => {
    const server = makeServer([])
    const saveExport = vi.fn(async () => 'canceled')
    render(
      <DockNetworkDebugPanel
        t={t}
        agentRequest={server.agentRequest}
        loadNetworkSummary={async () => ({ total: 0, pending: 0 })}
        saveExport={saveExport}
      />,
    )
    await screen.findByText('还没有自定义规则')
    fireEvent.click(screen.getByTestId('dock-network-export-har'))
    await waitFor(() => expect(saveExport).toHaveBeenCalledTimes(1))
    expect(toastSuccess).not.toHaveBeenCalled()
    expect(toastError).not.toHaveBeenCalled()
  })

  it('弱网与离线模拟及页面环境模拟会调用桌面命令', async () => {
    setNetworkConditions.mockReset().mockResolvedValue({ ok: true })
    emulatePage.mockReset().mockResolvedValue({ ok: true })
    const server = makeServer([])
    render(
      <DockNetworkDebugPanel
        t={t}
        agentRequest={server.agentRequest}
        loadNetworkSummary={async () => ({ total: 0, pending: 0 })}
      />,
    )
    await screen.findByText('还没有自定义规则')

    fireEvent.click(screen.getByTestId('dock-network-conditions-toggle'))
    fireEvent.click(screen.getByTestId('dock-network-conditions-offline'))
    fireEvent.change(screen.getByTestId('dock-network-conditions-latency'), { target: { value: '300' } })
    fireEvent.click(screen.getByTestId('dock-network-conditions-apply'))
    await waitFor(() =>
      expect(setNetworkConditions).toHaveBeenCalledWith({
        offline: true,
        latencyMs: 300,
        downloadKbps: 0,
        uploadKbps: 0,
      }),
    )
    fireEvent.click(screen.getByTestId('dock-network-conditions-reset'))
    await waitFor(() => expect(setNetworkConditions).toHaveBeenCalledWith({ reset: true }))

    fireEvent.click(screen.getByTestId('dock-emulate-toggle'))
    fireEvent.change(screen.getByTestId('dock-emulate-width'), { target: { value: '390' } })
    fireEvent.change(screen.getByTestId('dock-emulate-height'), { target: { value: '844' } })
    fireEvent.click(screen.getByTestId('dock-emulate-color-dark'))
    fireEvent.change(screen.getByTestId('dock-emulate-timezone'), { target: { value: 'Asia/Shanghai' } })
    fireEvent.click(screen.getByTestId('dock-emulate-apply'))
    await waitFor(() =>
      expect(emulatePage).toHaveBeenCalledWith({
        viewport: { width: 390, height: 844, deviceScaleFactor: 1, mobile: false },
        colorScheme: 'dark',
        timezone: 'Asia/Shanghai',
      }),
    )
    fireEvent.click(screen.getByTestId('dock-emulate-reset'))
    await waitFor(() => expect(emulatePage).toHaveBeenCalledWith({ operation: 'reset' }))
  })
})