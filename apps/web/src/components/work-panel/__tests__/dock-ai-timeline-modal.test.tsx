// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { DockAiTimelineModal } from '../dock-ai-timeline-modal'

vi.mock('@/components/common/Toaster', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

const t = (key: string, values?: Record<string, string | number>): string => {
  const map: Record<string, string> = {
    aiTimelineOpen: 'AI 操作记录',
    aiTimelineTitle: 'AI 操作记录',
    aiTimelineCount: '共 {count} 条',
    aiTimelineRefresh: '刷新 AI 操作记录',
    aiTimelineExport: '导出 AI 操作记录',
    aiTimelineExported: '已导出 {count} 条 AI 操作记录',
    aiTimelineExportFailed: '导出失败：{error}',
    aiTimelineClose: '关闭 AI 操作记录',
    aiPhaseOperating: 'AI 操作中',
    aiPhaseWaitingUser: '等待你确认',
    aiPhaseUserTaken: '你已接管',
    aiPhaseIdle: '空闲',
    aiTimelineOwner: '控制方：{owner}',
    aiOwnerAgent: 'AI',
    aiOwnerUser: '你',
    aiTimelineLastAction: '最近动作：{action}',
    aiTimelineFilter: '时间线筛选',
    aiTimelineFilterAll: '全部 {count}',
    aiTimelineFilterFailed: '失败 {count}',
    aiTimelineNewestFirst: '最新在前',
    aiTimelineLoading: '正在读取 AI 操作记录…',
    aiTimelineLoadFailed: '读取 AI 操作记录失败：{error}',
    aiTimelineRetry: '重试',
    aiTimelineEmpty: '暂无 AI 操作记录',
    aiTimelineNoFailed: '没有失败的操作',
    aiTimelineNoMatch: '没有符合条件的操作记录',
    aiTimelineSearchPlaceholder: '搜索动作、目标或错误…',
    aiTimelineSearchAria: '搜索 AI 操作记录',
    aiTimelineTimeRange: '时间范围',
    aiTimelineRangeAll: '全部时间',
    aiTimelineRange1h: '近 1 小时',
    aiTimelineRange24h: '近 24 小时',
    aiTimelineRange7d: '近 7 天',
    aiTimelineOk: '成功',
    aiTimelineFailed: '失败',
    aiTimelineMs: '{ms} 毫秒',
    aiTimelineSeconds: '{seconds} 秒',
    aiTimelineHint: '仅记录动作名称、目标与耗时，不记录输入内容和密码。',
    aiTimelineUnknownAction: '未知操作',
    'aiAction.click': '点击元素',
    'aiAction.wait_for': '等待条件满足',
    'aiAction.failed': '操作失败',
    'aiAction.extract_data': '提取结构化数据',
    'aiAction.fill_form': '批量填写表单',
    'aiAction.storage': '管理页面存储',
    'aiAction.library': '管理书签与历史',
    'aiAction.request_rules': '管理请求拦截规则',
    'aiAction.wait_for_response': '等待网络响应',
    'aiAction.selection': '管理页面选区',
    'aiAction.highlight': '高亮标注页面元素',
    'aiAction.clipboard': '管理剪贴板文本',
    'aiAction.inspect': '检查元素样式与布局',
    'aiAction.emulate': '模拟设备与环境',
    'aiAction.wait_for_download': '等待下载完成',
    'aiAction.audit': '对页面做质量体检',
    'aiAction.workflow': '运行自动化工作流',
    aiWorkflowTitle: '自动化工作流',
    aiWorkflowCount: '共 {count} 个',
    aiWorkflowEmpty: '还没有工作流：点「开始录制」把接下来的页面操作录成可回放流程',
    aiWorkflowRecordStart: '开始录制',
    aiWorkflowRecordStop: '停止并保存',
    aiWorkflowRecordStarted: '已开始录制，去操作页面吧',
    aiWorkflowRecordSaved: '已保存工作流「{name}」（{count} 步）',
    aiWorkflowRecordEmpty: '没有录到可保存的页面操作',
    aiWorkflowRecordFailed: '录制操作失败：{error}',
    aiWorkflowRecording: '录制中：已记录 {count} 步',
    aiWorkflowRunningStatus: '正在回放工作流，请稍候…',
    aiWorkflowRunAria: '回放工作流「{name}」',
    aiWorkflowDeleteAria: '删除工作流「{name}」',
    aiWorkflowDeleted: '已删除工作流',
    aiWorkflowDeleteFailed: '删除工作流失败：{error}',
    aiWorkflowRunDone: '回放完成：{succeeded}/{total} 步成功',
    aiWorkflowRunFailed: '回放到第 {step} 步失败：{error}',
    aiWorkflowStepCount: '{count} 步',
    aiWorkflowHint: '工作流只保存在本机',
    aiWorkflowUnknownError: '未知错误',
  }
  const raw = map[key] ?? key
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => String(values?.[name] ?? ''))
}

afterEach(cleanup)

describe('DockAiTimelineModal', () => {
  it('展示控制态与最新在前的时间线，支持失败筛选和手动刷新', async () => {
    const onClose = vi.fn()
    const loadHistory = vi.fn(async () => ({
      control: {
        owner: 'agent',
        phase: 'operating',
        lastAction: 'click',
        message: '正在操作页面',
      },
      actions: [
        {
          seq: 1,
          ts: 1_700_000_000_000,
          action: 'click',
          ok: true,
          durationMs: 120,
          target: 'ref=el:abc:1',
        },
        {
          seq: 2,
          ts: 1_700_000_001_000,
          action: 'wait_for',
          ok: false,
          durationMs: 1500,
          target: 'selector=#done',
          code: 'WAIT_TIMEOUT',
          error: '等待超时',
        },
      ],
    }))

    render(<DockAiTimelineModal t={t} onClose={onClose} loadHistory={loadHistory} pollMs={0} />)

    expect(await screen.findByText('点击元素')).toBeTruthy()
    expect(screen.getByText('等待条件满足')).toBeTruthy()
    expect(screen.getByText('AI 操作中')).toBeTruthy()
    expect(screen.getByText('控制方：AI')).toBeTruthy()
    expect(screen.getByText('最近动作：点击元素')).toBeTruthy()
    expect(screen.getByText('正在操作页面')).toBeTruthy()
    expect(screen.getByText('120 毫秒')).toBeTruthy()
    expect(screen.getByText('1.5 秒')).toBeTruthy()
    expect(screen.getByText('WAIT_TIMEOUT')).toBeTruthy()
    expect(screen.getByText('等待超时')).toBeTruthy()

    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[0]?.textContent).toContain('等待条件满足')
    expect(items[1]?.textContent).toContain('点击元素')

    fireEvent.click(screen.getByRole('button', { name: '失败 1' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(screen.queryByText('点击元素')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '全部 2' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(2)

    fireEvent.click(screen.getByRole('button', { name: '刷新 AI 操作记录' }))
    await waitFor(() => expect(loadHistory).toHaveBeenCalledTimes(2))
    fireEvent.click(screen.getByRole('button', { name: '关闭 AI 操作记录' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('读取失败显示错误与重试，重试成功恢复列表', async () => {
    const loadHistory = vi
      .fn()
      .mockRejectedValueOnce(new Error('桥接断开'))
      .mockResolvedValueOnce({
        control: { owner: 'agent', phase: 'idle' },
        actions: [{ seq: 3, action: 'click', ok: true, durationMs: 80 }],
      })

    render(<DockAiTimelineModal t={t} onClose={() => {}} loadHistory={loadHistory} pollMs={0} />)

    expect(await screen.findByText('读取 AI 操作记录失败：桥接断开')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '重试' }))
    expect(await screen.findByText('点击元素')).toBeTruthy()
    expect(screen.getByText('空闲')).toBeTruthy()
    expect(loadHistory).toHaveBeenCalledTimes(2)
  })

  it('结构提取、批量填表、存储与书签动作显示本地化名称', async () => {
    const loadHistory = vi.fn(async () => ({
      control: { owner: 'agent', phase: 'idle' },
      actions: [
        { seq: 1, ts: 1000, action: 'extract_data', ok: true, durationMs: 12 },
        { seq: 2, ts: 2000, action: 'fill_form', ok: true, durationMs: 18 },
        { seq: 3, ts: 3000, action: 'storage', ok: true, durationMs: 9 },
        { seq: 4, ts: 4000, action: 'library', ok: true, durationMs: 14 },
        { seq: 5, ts: 5000, action: 'request_rules', ok: true, durationMs: 11 },
        { seq: 6, ts: 6000, action: 'wait_for_response', ok: true, durationMs: 16 },
        {
          seq: 7,
          ts: 7000,
          action: 'selection',
          ok: true,
          durationMs: 13,
          target: 'selector=#quote',
        },
        {
          seq: 8,
          ts: 8000,
          action: 'highlight',
          ok: true,
          durationMs: 17,
          target: 'selector=#card-order',
        },
        {
          seq: 9,
          ts: 9000,
          action: 'clipboard',
          ok: true,
          durationMs: 8,
          target: 'operation=write',
        },
        {
          seq: 10,
          ts: 10000,
          action: 'inspect',
          ok: true,
          durationMs: 11,
          target: 'selector=#title',
        },
        {
          seq: 11,
          ts: 11000,
          action: 'emulate',
          ok: true,
          durationMs: 19,
          target: 'operation=set',
        },
        {
          seq: 12,
          ts: 12000,
          action: 'wait_for_download',
          ok: true,
          durationMs: 21,
          target: 'id=7-1-1',
        },
        {
          seq: 13,
          ts: 13000,
          action: 'audit',
          ok: true,
          durationMs: 27,
          target: 'categories=a11y,seo,performance',
        },
      ],
    }))
    render(<DockAiTimelineModal t={t} onClose={() => {}} loadHistory={loadHistory} pollMs={0} />)
    expect(await screen.findByText('提取结构化数据')).toBeTruthy()
    expect(screen.getByText('批量填写表单')).toBeTruthy()
    expect(screen.getByText('管理页面存储')).toBeTruthy()
    expect(screen.getByText('管理书签与历史')).toBeTruthy()
    expect(screen.getByText('管理请求拦截规则')).toBeTruthy()
    expect(screen.getByText('等待网络响应')).toBeTruthy()
    expect(screen.getByText('管理页面选区')).toBeTruthy()
    expect(screen.getByText('高亮标注页面元素')).toBeTruthy()
    expect(screen.getByText('管理剪贴板文本')).toBeTruthy()
    expect(screen.getByText('检查元素样式与布局')).toBeTruthy()
    expect(screen.getByText('模拟设备与环境')).toBeTruthy()
    expect(screen.getByText('等待下载完成')).toBeTruthy()
    expect(screen.getByText('对页面做质量体检')).toBeTruthy()
  })

  it('控制态最近动作为内部失败标记时显示本地化文案', async () => {
    const loadHistory = vi.fn(async () => ({
      control: { owner: 'agent', phase: 'idle', lastAction: 'failed' },
      actions: [],
    }))
    render(<DockAiTimelineModal t={t} onClose={() => {}} loadHistory={loadHistory} pollMs={0} />)
    expect(await screen.findByText('最近动作：操作失败')).toBeTruthy()
    expect(screen.getByText('空闲')).toBeTruthy()
  })

  it('无操作记录时显示空态', async () => {
    const loadHistory = vi.fn(async () => ({ control: null, actions: [] }))
    render(<DockAiTimelineModal t={t} onClose={() => {}} loadHistory={loadHistory} pollMs={0} />)
    expect(await screen.findByText('暂无 AI 操作记录')).toBeTruthy()
  })

  it('支持关键词搜索与时间范围筛选，并可组合失败筛选', async () => {
    const now = Date.now()
    const loadHistory = vi.fn(async () => ({
      control: { owner: 'agent', phase: 'idle' },
      actions: [
        {
          seq: 1,
          ts: now - 10 * 60 * 1000,
          action: 'click',
          ok: true,
          durationMs: 20,
          target: 'selector=#submit',
        },
        {
          seq: 2,
          ts: now - 2 * 60 * 60 * 1000,
          action: 'wait_for',
          ok: false,
          durationMs: 30,
          target: 'selector=#done',
          error: '等待超时',
        },
        {
          seq: 3,
          ts: now - 3 * 24 * 60 * 60 * 1000,
          action: 'type',
          ok: true,
          durationMs: 40,
          target: 'selector=#search',
        },
      ],
    }))
    render(<DockAiTimelineModal t={t} onClose={() => {}} loadHistory={loadHistory} pollMs={0} />)
    await screen.findByText('点击元素')
    expect(screen.getAllByRole('listitem')).toHaveLength(3)

    const search = screen.getByTestId('dock-ai-timeline-search') as HTMLInputElement
    fireEvent.change(search, { target: { value: '#submit' } })
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByText('点击元素')).toBeTruthy()
    fireEvent.change(search, { target: { value: '等待超时' } })
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByText('等待条件满足')).toBeTruthy()
    fireEvent.change(search, { target: { value: '' } })

    fireEvent.click(screen.getByRole('button', { name: '近 1 小时' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByText('点击元素')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '近 24 小时' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText('点击元素')).toBeTruthy()
    expect(screen.getByText('等待条件满足')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '失败 1' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByText('等待条件满足')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '全部 2' }))
    fireEvent.click(screen.getByRole('button', { name: '近 7 天' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(3)

    fireEvent.change(search, { target: { value: '没有这个动作' } })
    expect(await screen.findByText('没有符合条件的操作记录')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '全部时间' }))
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
    fireEvent.change(search, { target: { value: '' } })
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })

  it('导出按钮输出最新在前的 JSON 文件', async () => {
    const loadHistory = vi.fn(async () => ({
      control: { owner: 'agent', phase: 'idle' },
      actions: [
        { seq: 1, ts: 1000, action: 'click', ok: true, durationMs: 10 },
        { seq: 2, ts: 2000, action: 'wait_for', ok: false, durationMs: 20 },
      ],
    }))
    const saveExport = vi.fn(async () => null)
    render(
      <DockAiTimelineModal
        t={t}
        onClose={() => {}}
        loadHistory={loadHistory}
        saveExport={saveExport}
        pollMs={0}
      />,
    )
    await screen.findByText('点击元素')
    fireEvent.click(screen.getByRole('button', { name: '导出 AI 操作记录' }))
    await waitFor(() => expect(saveExport).toHaveBeenCalledTimes(1))
    const [fileName, json] = saveExport.mock.calls[0] as unknown as [string, string]
    expect(fileName).toMatch(/^ihui-ai-timeline-.*\.json$/)
    const parsed = JSON.parse(json) as { count: number; actions: Array<{ seq: number }> }
    expect(parsed.count).toBe(2)
    expect(parsed.actions.map((a) => a.seq)).toEqual([2, 1])
  })

  it('工作流区可开始录制、停止保存、回放与删除', async () => {
    const { toast } = await import('@/components/common/Toaster')
    vi.mocked(toast.success).mockClear()
    vi.mocked(toast.error).mockClear()
    const loadHistory = vi.fn(async () => ({
      control: { owner: 'agent', phase: 'idle' },
      actions: [],
    }))
    let recording = false
    let workflows = [{ id: 'wf-1', name: '每日签到', stepCount: 2 }]
    const loadWorkflows = vi.fn(async () => ({
      recording,
      draftSteps: recording ? 1 : 0,
      running: false,
      workflows,
    }))
    const workflowAction = vi.fn(async (operation: string) => {
      if (operation === 'record_start') {
        recording = true
        return { ok: true, recording: true }
      }
      if (operation === 'record_stop') {
        recording = false
        return {
          ok: true,
          saved: true,
          steps: 2,
          summary: { id: 'wf-2', name: '每日签到', stepCount: 2 },
        }
      }
      if (operation === 'run') {
        return { ok: true, total: 2, succeeded: 2 }
      }
      if (operation === 'delete') {
        workflows = []
        return { ok: true }
      }
      return { ok: true }
    })
    render(
      <DockAiTimelineModal
        t={t}
        onClose={() => {}}
        loadHistory={loadHistory}
        loadWorkflows={loadWorkflows}
        workflowAction={workflowAction}
        pollMs={0}
      />,
    )
    expect(await screen.findByText('每日签到')).toBeTruthy()
    expect(screen.getByText('2 步')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '开始录制' }))
    await waitFor(() => expect(workflowAction).toHaveBeenCalledWith('record_start', {}))
    expect(await screen.findByText('录制中：已记录 1 步')).toBeTruthy()
    expect(screen.getByRole('button', { name: '停止并保存' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '停止并保存' }))
    await waitFor(() => expect(workflowAction).toHaveBeenCalledWith('record_stop', {}))
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('已保存工作流「每日签到」（2 步）'),
    )

    fireEvent.click(screen.getByRole('button', { name: '回放工作流「每日签到」' }))
    await waitFor(() => expect(workflowAction).toHaveBeenCalledWith('run', { id: 'wf-1' }))
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('回放完成：2/2 步成功'))

    fireEvent.click(screen.getByRole('button', { name: '删除工作流「每日签到」' }))
    await waitFor(() => expect(workflowAction).toHaveBeenCalledWith('delete', { id: 'wf-1' }))
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('已删除工作流'))
    expect(
      await screen.findByText('还没有工作流：点「开始录制」把接下来的页面操作录成可回放流程'),
    ).toBeTruthy()
  })
})
