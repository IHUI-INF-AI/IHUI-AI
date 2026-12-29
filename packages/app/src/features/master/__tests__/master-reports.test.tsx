// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { getTokens } from '../../../theme/tokens'
import { createMasterStyles } from '../master-styles'
import { MasterMoreSheet } from '../master-screen-more-sheet'
import { MasterReportsSheet } from '../master-screen-reports-sheet'

const lightScheme: 'light' = 'light'

afterEach(cleanup)

const tk = getTokens('light')
const styles = createMasterStyles(tk)

function makeReports() {
  const now = new Date().toISOString()
  return {
    items: [
      {
        id: 'r1',
        title: '7×24 常驻 · 官网值守',
        kind: 'always_on',
        ok: true,
        status: 'success',
        summary: '巡检完成，没有发现异常',
        detail: '',
        created_at: now,
      },
      {
        id: 'r2',
        title: '7×24 常驻 · 官网值守',
        kind: 'always_on',
        ok: false,
        status: 'failed',
        summary: '接口返回 500',
        detail: '',
        created_at: now,
      },
      {
        id: 'r3',
        title: '每日早报',
        kind: 'schedule',
        ok: true,
        status: 'success',
        summary: '早报已生成',
        detail: '',
        created_at: now,
      },
    ],
    unread: 2,
    loading: false,
    refreshing: false,
    marking: false,
    errorText: '',
    onRefresh: vi.fn(),
    onMarkAllRead: vi.fn(async () => true),
  }
}

describe('MasterMoreSheet 值班汇报入口', () => {
  it('未读数为正时显示角标，点入口关闭菜单并打开值班汇报', () => {
    const onClose = vi.fn()
    const onOpenReports = vi.fn()
    render(
      <MasterMoreSheet
        open
        onClose={onClose}
        styles={styles}
        tk={tk}
        agentsLabel="智能体"
        tasksLabel="任务"
        approvalsLabel="待确认"
        approvalsCount={0}
        historyLabel="历史"
        reportsLabel="值班汇报"
        reportsUnreadCount={2}
        onOpenReports={onOpenReports}
      />,
    )
    const entry = screen.getByRole('button', { name: '值班汇报，2 条未读' })
    expect(screen.getByText('2')).toBeTruthy()
    fireEvent.click(entry)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onOpenReports).toHaveBeenCalledTimes(1)
  })

  it('未读数为 0 时不画角标数字', () => {
    render(
      <MasterMoreSheet
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        agentsLabel="智能体"
        tasksLabel="任务"
        approvalsLabel="待确认"
        approvalsCount={0}
        historyLabel="历史"
        reportsLabel="值班汇报"
        reportsUnreadCount={0}
        onOpenReports={() => {}}
      />,
    )
    expect(screen.getByRole('button', { name: '值班汇报' })).toBeTruthy()
  })

  it('没有未读但有待处理汇报时入口显示待处理角标', () => {
    render(
      <MasterMoreSheet
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        agentsLabel="智能体"
        tasksLabel="任务"
        approvalsLabel="待确认"
        approvalsCount={0}
        historyLabel="历史"
        reportsLabel="值班汇报"
        reportsUnreadCount={0}
        reportsPendingCount={3}
        onOpenReports={() => {}}
      />,
    )
    expect(screen.getByRole('button', { name: '值班汇报，3 条待处理' })).toBeTruthy()
    expect(screen.getByText('3')).toBeTruthy()
  })
})

describe('MasterReportsSheet 值班汇报抽屉', () => {
  it('展示今日汇总与分组，展开可看明细', async () => {
    const reports = makeReports()
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        items={reports.items}
        unread={reports.unread}
        onRefresh={reports.onRefresh}
        onMarkAllRead={reports.onMarkAllRead}
      />,
    )
    expect(screen.getByText('今日 3 轮')).toBeTruthy()
    expect(screen.getByText('成功 2')).toBeTruthy()
    // 顶部汇总与筛选片都会显示「没跑成 1」，两处都算通过。
    expect(screen.getAllByText('没跑成 1').length).toBeGreaterThan(0)
    expect(screen.getByText('7×24 常驻 · 官网值守')).toBeTruthy()
    expect(screen.getByText('每日早报')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '7×24 常驻 · 官网值守' }))
    await screen.findAllByText('巡检完成，没有发现异常')
    expect(screen.getByText('接口返回 500')).toBeTruthy()
  })

  it('全部已读与打开完整记录各自触发回调', async () => {
    const reports = makeReports()
    const onOpenHistory = vi.fn()
    const onClose = vi.fn()
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={onClose}
        styles={styles}
        tk={tk}
        items={reports.items}
        unread={reports.unread}
        onMarkAllRead={reports.onMarkAllRead}
        onOpenHistory={onOpenHistory}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '全部已读' }))
    await waitFor(() => expect(reports.onMarkAllRead).toHaveBeenCalledTimes(1))

    fireEvent.click(screen.getByRole('button', { name: '打开完整记录' }))
    expect(onClose).toHaveBeenCalled()
    expect(onOpenHistory).toHaveBeenCalledTimes(1)
  })

  it('总管跟进建议可展开看全文并一键交给总管执行', async () => {
    const now = new Date().toISOString()
    const onExecute = vi.fn(async () => ({
      ok: true,
      message: '已交给总管执行，完成后结果会出现在值班汇报里（今天还能执行 4 次）',
    }))
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        items={[
          {
            id: 'f1',
            title: '总管跟进 · 全队研讨 · 内容组',
            kind: 'master_auto_followup',
            ok: true,
            status: 'success',
            summary: '建议先让内容组出 3 个选题，再交接给设计组。',
            detail: '建议先让内容组出 3 个选题，再交接给设计组，并把结果写进交付物。',
            created_at: now,
          },
        ]}
        unread={1}
        execution={{ usedToday: 1, dailyLimit: 5, remaining: 4 }}
        onExecute={onExecute}
      />,
    )
    expect(screen.getByText('今日执行剩余 4/5')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '总管跟进 · 全队研讨 · 内容组' }))
    await screen.findByText('建议先让内容组出 3 个选题，再交接给设计组，并把结果写进交付物。')
    fireEvent.click(
      screen.getByRole('button', { name: '交给总管执行：总管跟进 · 全队研讨 · 内容组' }),
    )
    await waitFor(() => expect(onExecute).toHaveBeenCalledWith('f1'))
    await screen.findByText('已交给总管执行，完成后结果会出现在值班汇报里（今天还能执行 4 次）')
  })

  it('已有成功执行结果的总管跟进建议显示「总管已执行」且点击不再触发', async () => {
    const now = new Date().toISOString()
    const onExecute = vi.fn(async () => ({ ok: true, message: '不该被调用' }))
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        items={[
          {
            id: 'exec-1',
            title: '总管执行结果 · 全队研讨 · 内容组',
            kind: 'master_auto_execution',
            ok: true,
            status: 'succeeded',
            summary: '已让内容组给出 3 个选题',
            detail: '',
            created_at: now,
            execution_of: 'f1',
          },
          {
            id: 'f1',
            title: '总管跟进 · 全队研讨 · 内容组',
            kind: 'master_auto_followup',
            ok: true,
            status: 'succeeded',
            summary: '建议先让内容组出 3 个选题',
            detail: '建议先让内容组出 3 个选题，再交接给设计组。',
            created_at: now,
          },
        ]}
        unread={0}
        onExecute={onExecute}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '总管跟进 · 全队研讨 · 内容组' }))
    const doneButton = await screen.findByRole('button', {
      name: '总管已执行：总管跟进 · 全队研讨 · 内容组',
    })
    fireEvent.click(doneButton)
    expect(onExecute).not.toHaveBeenCalled()
  })

  it('普通定时回报可展开后请总管支招，并显示结果提示', async () => {
    const reports = makeReports()
    const onRequestFollowup = vi.fn(async () => ({
      ok: true,
      message: '已请总管支招，想好后会生成一条「总管跟进」建议，到时候可以交给总管执行',
    }))
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        items={reports.items}
        unread={reports.unread}
        onMarkAllRead={reports.onMarkAllRead}
        onRequestFollowup={onRequestFollowup}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '每日早报' }))
    fireEvent.click(await screen.findByRole('button', { name: '请总管支招：每日早报' }))
    await waitFor(() => expect(onRequestFollowup).toHaveBeenCalledWith('r3'))
    await screen.findByText(
      '已请总管支招，想好后会生成一条「总管跟进」建议，到时候可以交给总管执行',
    )
  })

  it('总管执行中显示禁用按钮与用时说明，不重复触发执行', async () => {
    const now = Date.now()
    const onExecute = vi.fn(async () => ({ ok: true, message: '不该被调用' }))
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        items={[
          {
            id: 'f1',
            title: '总管跟进 · 每日早报',
            kind: 'master_auto_followup',
            ok: true,
            status: 'success',
            summary: '建议把日报发到群里。',
            detail: '建议把日报发到群里，并同步给运营组。',
            created_at: new Date(now).toISOString(),
          },
        ]}
        unread={0}
        executing={[{ reportId: 'f1', startedAt: new Date(now - 5_000).toISOString() }]}
        onExecute={onExecute}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '总管跟进 · 每日早报' }))
    const runningButton = await screen.findByRole('button', {
      name: '总管执行中：总管跟进 · 每日早报',
    })
    expect(
      screen.getByText(/总管正在后台执行这条建议（已用时 \d+ 秒），完成后结果会自动出现在这里。/),
    ).toBeTruthy()
    fireEvent.click(runningButton)
    expect(onExecute).not.toHaveBeenCalled()
  })

  it('上次执行失败时显示原因并允许再让总管试一次', async () => {
    const now = new Date().toISOString()
    const onExecute = vi.fn(async () => ({ ok: true, message: '已交给总管执行' }))
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        items={[
          {
            id: 'f1',
            title: '总管跟进 · 每日早报',
            kind: 'master_auto_followup',
            ok: true,
            status: 'success',
            summary: '建议把日报发到群里。',
            detail: '建议把日报发到群里。',
            created_at: now,
          },
          {
            id: 'exec-fail',
            title: '总管执行结果 · 每日早报',
            kind: 'master_auto_execution',
            ok: false,
            status: 'failed',
            summary: '总管执行没跑成：模型超时',
            detail: '总管执行没跑成：模型超时，请稍后再试。',
            created_at: now,
            execution_of: 'f1',
          },
        ]}
        unread={0}
        onExecute={onExecute}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '总管执行结果 · 每日早报' }))
    await screen.findByText('总管执行没跑成：模型超时，请稍后再试。')
    fireEvent.click(screen.getByRole('button', { name: '总管执行结果 · 每日早报' }))

    fireEvent.click(screen.getByRole('button', { name: '总管跟进 · 每日早报' }))
    await screen.findByText('上次执行没跑成：模型超时')
    fireEvent.click(
      await screen.findByRole('button', { name: '再让总管试一次：总管跟进 · 每日早报' }),
    )
    await waitFor(() => expect(onExecute).toHaveBeenCalledWith('f1'))
  })

  it('跟进建议展开后显示历次执行时间线、状态与耗时', async () => {
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        items={[
          {
            id: 'f1',
            title: '总管跟进 · 每日早报',
            kind: 'master_auto_followup',
            ok: true,
            status: 'success',
            summary: '建议把日报发到群里。',
            detail: '建议把日报发到群里。',
            created_at: '2026-12-17T09:35:00Z',
          },
          {
            id: 'run-1',
            title: '总管执行结果 · 每日早报',
            kind: 'master_auto_execution',
            ok: false,
            status: 'failed',
            summary: '总管执行没跑成：模型超时',
            detail: '总管执行没跑成：模型超时',
            created_at: '2026-12-17T09:05:00Z',
            execution_of: 'f1',
            duration_ms: 4_500,
          },
          {
            id: 'run-2',
            title: '总管执行结果 · 每日早报',
            kind: 'master_auto_execution',
            ok: true,
            status: 'succeeded',
            summary: '已把日报发到运营群。',
            detail: '已把日报发到运营群。',
            created_at: '2026-12-17T09:32:00Z',
            execution_of: 'f1',
            duration_ms: 12_000,
          },
        ]}
        unread={0}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '总管跟进 · 每日早报' }))
    await screen.findByText('第 1 次 没跑成')
    expect(screen.getByText('第 2 次 成功')).toBeTruthy()
    expect(screen.getByText(/用时 5 秒/)).toBeTruthy()
    expect(screen.getByText(/用时 12 秒/)).toBeTruthy()
  })

  it('可按待处理、执行成功、执行失败筛选，切回全部恢复完整分组', () => {
    const now = new Date().toISOString()
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        items={[
          {
            id: 'r1',
            title: '7×24 常驻 · 官网值守',
            kind: 'always_on',
            ok: true,
            status: 'success',
            summary: '巡检完成',
            detail: '',
            created_at: now,
          },
          {
            id: 'r2',
            title: '7×24 常驻 · 官网值守',
            kind: 'always_on',
            ok: false,
            status: 'failed',
            summary: '接口返回 500',
            detail: '',
            created_at: now,
          },
          {
            id: 'r3',
            title: '每日早报',
            kind: 'schedule',
            ok: true,
            status: 'success',
            summary: '早报已生成',
            detail: '',
            created_at: now,
          },
          {
            id: 'f1',
            title: '总管跟进 · 内容组',
            kind: 'master_auto_followup',
            ok: true,
            status: 'success',
            summary: '建议补发一条通知',
            detail: '',
            created_at: now,
          },
          {
            id: 'exec-fail',
            title: '总管执行结果 · 内容组',
            kind: 'master_auto_execution',
            ok: false,
            status: 'failed',
            summary: '总管执行没跑成：模型超时',
            detail: '',
            created_at: now,
            execution_of: 'f1',
          },
          {
            id: 'f2',
            title: '总管跟进 · 运营组',
            kind: 'master_auto_followup',
            ok: true,
            status: 'success',
            summary: '已执行完的建议',
            detail: '',
            created_at: now,
          },
          {
            id: 'exec-ok',
            title: '总管执行结果 · 运营组',
            kind: 'master_auto_execution',
            ok: true,
            status: 'succeeded',
            summary: '已把日报发到群里',
            detail: '',
            created_at: now,
            execution_of: 'f2',
          },
        ]}
        unread={0}
      />,
    )
    expect(screen.getByText('全部 7')).toBeTruthy()
    expect(screen.getByText('待处理 2')).toBeTruthy()
    expect(screen.getByLabelText('没跑成，2 条')).toBeTruthy()
    expect(screen.getByText('执行成功 1')).toBeTruthy()
    expect(screen.getByText('执行失败 1')).toBeTruthy()

    fireEvent.click(screen.getByLabelText('待处理，2 条'))
    expect(screen.getByText('7×24 常驻 · 官网值守')).toBeTruthy()
    expect(screen.queryByText('每日早报')).toBeNull()
    expect(screen.queryByText('总管跟进 · 运营组')).toBeNull()
    expect(screen.queryByText('总管执行结果 · 内容组')).toBeNull()
    expect(screen.getByText('当前筛选 2 条 · 共最近 7 条')).toBeTruthy()

    fireEvent.click(screen.getByLabelText('没跑成，2 条'))
    expect(screen.getByText('7×24 常驻 · 官网值守')).toBeTruthy()
    expect(screen.getByText('总管执行结果 · 内容组')).toBeTruthy()
    expect(screen.queryByText('每日早报')).toBeNull()
    expect(screen.queryByText('总管执行结果 · 运营组')).toBeNull()

    fireEvent.click(screen.getByLabelText('执行成功，1 条'))
    expect(screen.getByText('总管执行结果 · 运营组')).toBeTruthy()
    expect(screen.queryByText('总管执行结果 · 内容组')).toBeNull()

    fireEvent.click(screen.getByLabelText('执行失败，1 条'))
    expect(screen.getByText('总管执行结果 · 内容组')).toBeTruthy()
    expect(screen.queryByText('总管执行结果 · 运营组')).toBeNull()

    fireEvent.click(screen.getByLabelText('全部，7 条'))
    expect(screen.getByText('每日早报')).toBeTruthy()
    expect(screen.getByText('总管跟进 · 运营组')).toBeTruthy()
  })

  it('可把待处理的总管跟进建议批量交给总管，并显示逐条回执', async () => {
    const now = new Date().toISOString()
    const onExecuteBatch = vi.fn(async () => ({
      ok: true,
      message: '已交给总管 1 条，跳过 1 条；今天还能执行 0 次。',
      result: {
        results: [
          { reportId: 'f1', queued: true },
          { reportId: 'f2', queued: false, reason: 'over_budget' },
        ],
        queued: 1,
        skipped: 1,
        remaining: 0,
        dailyLimit: 5,
        usedToday: 5,
      },
    }))
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        items={[
          {
            id: 'f1',
            title: '总管跟进 · 每日早报',
            kind: 'master_auto_followup',
            ok: true,
            status: 'success',
            summary: '建议把日报发到群里',
            detail: '',
            created_at: now,
          },
          {
            id: 'f2',
            title: '总管跟进 · 内容组',
            kind: 'master_auto_followup',
            ok: true,
            status: 'success',
            summary: '建议补发一条通知',
            detail: '',
            created_at: now,
          },
          {
            id: 'f3',
            title: '总管跟进 · 运营组',
            kind: 'master_auto_followup',
            ok: true,
            status: 'success',
            summary: '已执行过的建议',
            detail: '',
            created_at: now,
          },
          {
            id: 'exec-ok',
            title: '总管执行结果 · 运营组',
            kind: 'master_auto_execution',
            ok: true,
            status: 'succeeded',
            summary: '已把日报发到群里',
            detail: '',
            created_at: now,
            execution_of: 'f3',
          },
        ]}
        unread={0}
        onExecuteBatch={onExecuteBatch}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '批量交给总管 2 条' }))
    await waitFor(() => expect(onExecuteBatch).toHaveBeenCalledWith(['f1', 'f2']))
    await screen.findByText('批量回执 · 已交给总管 1 条，跳过 1 条；今天还能执行 0 次。')
    expect(screen.getByText('已排队')).toBeTruthy()
    expect(screen.getByText('总管跟进 · 内容组：今日总管执行次数已用完')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '收起批量回执' }))
    expect(screen.queryByText(/批量回执/)).toBeNull()
  })

  it('可把没跑成的值班汇报批量请总管支招，并显示逐条回执', async () => {
    const now = new Date().toISOString()
    const onRequestFollowups = vi.fn(async () => ({
      ok: true,
      message: '已请总管为 1 条汇报支招，跳过 1 条；想好后会生成新的「总管跟进」建议。',
      result: {
        results: [
          { reportId: 'd1', queued: true },
          { reportId: 'd2', queued: false, reason: 'already_running' },
        ],
        queued: 1,
        skipped: 1,
      },
    }))
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        items={[
          {
            id: 'd1',
            title: '每日早报',
            kind: 'schedule',
            ok: false,
            status: 'failed',
            summary: '接口 500',
            detail: '接口 500',
            created_at: now,
          },
          {
            id: 'd2',
            title: '夜间巡检',
            kind: 'schedule',
            ok: false,
            status: 'failed',
            summary: '巡检超时',
            detail: '巡检超时',
            created_at: now,
          },
          {
            id: 'd3',
            title: '周报任务',
            kind: 'schedule',
            ok: false,
            status: 'failed',
            summary: '写入失败',
            detail: '写入失败',
            created_at: now,
          },
          {
            id: 'follow-d3',
            title: '总管跟进 · 周报任务',
            kind: 'master_auto_followup',
            ok: true,
            status: 'success',
            summary: '建议先重试写入',
            detail: '',
            created_at: now,
            followup_of: 'd3',
          },
          {
            id: 'ok-1',
            title: '官网值守',
            kind: 'always_on',
            ok: true,
            status: 'success',
            summary: '巡检正常',
            detail: '',
            created_at: now,
          },
        ]}
        unread={0}
        onRequestFollowups={onRequestFollowups}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '批量支招 2 条' }))
    await waitFor(() => expect(onRequestFollowups).toHaveBeenCalledWith(['d1', 'd2']))
    await screen.findByText(
      '支招回执 · 已请总管为 1 条汇报支招，跳过 1 条；想好后会生成新的「总管跟进」建议。',
    )
    expect(screen.getByText('已排队')).toBeTruthy()
    expect(screen.getByText('夜间巡检：总管正在处理这一条')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '收起支招回执' }))
    expect(screen.queryByText(/支招回执/)).toBeNull()
  })

  it('已被总管支过招的汇报显示「总管已支招」且不重复列入批量支招', async () => {
    const now = new Date().toISOString()
    const onRequestFollowup = vi.fn(async () => ({ ok: true, message: '不该被调用' }))
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        items={[
          {
            id: 'd3',
            title: '周报任务',
            kind: 'schedule',
            ok: false,
            status: 'failed',
            summary: '写入失败',
            detail: '写入失败',
            created_at: now,
          },
          {
            id: 'follow-d3',
            title: '总管跟进 · 周报任务',
            kind: 'master_auto_followup',
            ok: true,
            status: 'success',
            summary: '建议先重试写入',
            detail: '',
            created_at: now,
            followup_of: 'd3',
          },
          {
            id: 'exec-d3',
            title: '总管执行结果 · 周报任务',
            kind: 'master_auto_execution',
            ok: true,
            status: 'succeeded',
            summary: '已重试写入成功',
            detail: '',
            created_at: now,
            execution_of: 'follow-d3',
          },
        ]}
        unread={0}
        onRequestFollowup={onRequestFollowup}
      />,
    )
    expect(screen.queryByRole('button', { name: /批量支招/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '周报任务' }))
    const suggestedButton = await screen.findByRole('button', { name: '总管已支招：周报任务' })
    fireEvent.click(suggestedButton)
    expect(screen.getByText('总管跟进建议已执行成功，这条已跟进解决。')).toBeTruthy()
    expect(onRequestFollowup).not.toHaveBeenCalled()
  })

  it('正在支招的汇报显示支招中与用时，不重复列入批量支招', async () => {
    const now = new Date().toISOString()
    const onRequestFollowup = vi.fn(async () => ({ ok: true, message: '不该被调用' }))
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        items={[
          {
            id: 'd1',
            title: '每日早报',
            kind: 'schedule',
            ok: false,
            status: 'failed',
            summary: '接口 500',
            detail: '接口 500',
            created_at: now,
          },
          {
            id: 'd2',
            title: '夜间巡检',
            kind: 'always_on',
            ok: false,
            status: 'failed',
            summary: '超时',
            detail: '超时',
            created_at: now,
          },
        ]}
        unread={0}
        suggesting={[{ reportId: 'd1', startedAt: now }]}
        onRequestFollowup={onRequestFollowup}
      />,
    )
    expect(
      screen.getByText('总管正在为 1 条汇报支招，想好后会自动刷新并生成「总管跟进」建议。'),
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: '批量支招 1 条' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '每日早报' }))
    const suggestingButton = await screen.findByRole('button', {
      name: '总管支招中：每日早报',
    })
    fireEvent.click(suggestingButton)
    expect(screen.getByText(/总管正在为这条汇报支招（已用时/)).toBeTruthy()
    expect(onRequestFollowup).not.toHaveBeenCalled()
  })

  it('可一键同时处理待执行建议与需支招的失败回报，并显示合并摘要', async () => {
    const now = new Date().toISOString()
    const onExecuteBatch = vi.fn(async () => ({
      ok: true,
      message: '已交给总管 1 条；今天还能执行 3 次。',
      result: {
        results: [{ reportId: 'f1', queued: true }],
        queued: 1,
        skipped: 0,
        remaining: 3,
        dailyLimit: 5,
        usedToday: 2,
      },
    }))
    const onRequestFollowups = vi.fn(async () => ({
      ok: true,
      message: '已请总管为 1 条汇报支招；想好后会生成新的「总管跟进」建议。',
      result: {
        results: [{ reportId: 'd1', queued: true }],
        queued: 1,
        skipped: 0,
      },
    }))
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        items={[
          {
            id: 'f1',
            title: '总管跟进 · 内容组',
            kind: 'master_auto_followup',
            ok: true,
            status: 'success',
            summary: '建议补发一条通知',
            detail: '',
            created_at: now,
          },
          {
            id: 'd1',
            title: '夜间巡检',
            kind: 'always_on',
            ok: false,
            status: 'failed',
            summary: '巡检超时',
            detail: '巡检超时',
            created_at: now,
          },
        ]}
        unread={0}
        execution={{ usedToday: 1, dailyLimit: 5, remaining: 4 }}
        onExecuteBatch={onExecuteBatch}
        onRequestFollowups={onRequestFollowups}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '一键处理待办 2 条' }))
    await waitFor(() => expect(onExecuteBatch).toHaveBeenCalledWith(['f1']))
    await waitFor(() => expect(onRequestFollowups).toHaveBeenCalledWith(['d1']))
    await screen.findByText(
      '一键处理完成：已交给总管执行 1 条；已请总管为 1 条汇报支招。完成后结果会自动刷新到值班汇报里。',
    )
    expect(screen.getByText(/批量回执 · 已交给总管 1 条/)).toBeTruthy()
    expect(screen.getByText(/支招回执 · 已请总管为 1 条汇报支招/)).toBeTruthy()
  })

  it('还有更早的汇报时显示已展示条数、真实累计数并注明统计范围', () => {
    const reports = makeReports()
    const onLoadMore = vi.fn()
    const onCopyBriefing = vi.fn((_text: string) => true)
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        items={reports.items}
        total={80}
        hasMore
        unread={0}
        onLoadMore={onLoadMore}
        onCopyBriefing={onCopyBriefing}
      />,
    )
    expect(screen.getByText('最近 3 条里今日 3 轮')).toBeTruthy()
    expect(screen.getByText('累计 80 条')).toBeTruthy()
    expect(screen.getByText('已展示最近 3 条 / 共 80 条')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '复制简报' }))
    const text = String(onCopyBriefing.mock.calls[0]?.[0] ?? '')
    expect(text).toContain('（已加载最近 3 条，按这部分统计）')
    expect(text).toContain('待处理 1 条 · 累计 80 条')
    fireEvent.click(screen.getByRole('button', { name: '加载更早的汇报，还有 77 条' }))
    expect(onLoadMore).toHaveBeenCalledTimes(1)
  })

  it('可按关键词搜索汇报并显示无匹配提示', () => {
    const reports = makeReports()
    const onCopyReport = vi.fn((_text: string) => true)
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        items={reports.items}
        unread={0}
        onCopyReport={onCopyReport}
      />,
    )
    const searchTrigger = screen.getByRole('button', { name: '搜索值班汇报' })
    fireEvent.click(searchTrigger)
    const search = screen.getByPlaceholderText('搜索汇报，多个关键词用空格分隔')
    fireEvent.change(search, { target: { value: '接口' } })
    expect(screen.getByText('全部 1')).toBeTruthy()
    expect(screen.queryByText('每日早报')).toBeNull()
    expect(screen.getAllByText('接口').length).toBeGreaterThan(0)
    // 搜索命中后自动展开首个班组，明细里的「复制这条」直接可用，不用再点一次展开。
    expect(screen.getByRole('button', { name: /复制这条汇报：7×24 常驻 · 官网值守/ })).toBeTruthy()

    fireEvent.change(search, { target: { value: '官网 500' } })
    expect(screen.getByText('全部 1')).toBeTruthy()
    expect(screen.queryByText('每日早报')).toBeNull()

    fireEvent.change(search, { target: { value: '查无此项' } })
    expect(
      screen.getByText('没有找到匹配「查无此项」的值班汇报，换个关键词，或加载更早的历史再找找。'),
    ).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: '清空搜索' }).at(-1)!)
    expect(screen.getByText('每日早报')).toBeTruthy()
    expect((screen.getByPlaceholderText('搜索汇报，多个关键词用空格分隔') as HTMLInputElement).value).toBe('')
    fireEvent.click(screen.getByLabelText('执行成功，0 条'))
    expect(screen.getByText('这个筛选下没有值班汇报，切回「全部」看看。')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('切回全部'))
    expect(screen.getByText('每日早报')).toBeTruthy()
  })

  it('可把今日值班简报交给宿主复制并给出提示', async () => {
    const reports = makeReports()
    const onCopyBriefing = vi.fn((_text: string) => true)
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        items={reports.items}
        unread={0}
        onCopyBriefing={onCopyBriefing}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '复制简报' }))
    await waitFor(() => expect(onCopyBriefing).toHaveBeenCalledTimes(1))
    const text = String(onCopyBriefing.mock.calls[0]?.[0] ?? '')
    expect(text).toContain('值班简报 ·')
    expect(text).toContain('每日早报')
    expect(text).toContain('没跑成 1')
    expect(screen.getByText('今日简报已复制，可以直接粘贴到微信、飞书或日报里。')).toBeTruthy()
  })

  it('展开某条汇报后可单独复制这条汇报文本', async () => {
    const reports = makeReports()
    const onCopyReport = vi.fn((_text: string) => true)
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        items={reports.items}
        unread={0}
        onCopyReport={onCopyReport}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '7×24 常驻 · 官网值守' }))
    const buttons = await screen.findAllByRole('button', {
      name: /复制这条汇报：7×24 常驻 · 官网值守/,
    })
    fireEvent.click(buttons[1])
    await waitFor(() => expect(onCopyReport).toHaveBeenCalledTimes(1))
    const text = String(onCopyReport.mock.calls[0]?.[0] ?? '')
    expect(text).toContain('【没跑成】7×24 常驻 · 官网值守')
    expect(text).toContain('接口返回 500')
    expect(screen.getByText('这条汇报已复制，可以直接粘贴发给同事或贴进工单里。')).toBeTruthy()
  })

  it('同一班组超过首屏 6 条时可再显示更多', () => {
    const base = Date.now()
    const items = Array.from({ length: 8 }, (_, index) => ({
      id: `p${index + 1}`,
      title: '7×24 常驻 · 官网值守',
      kind: 'always_on',
      ok: true,
      status: 'success',
      summary: `第${index + 1}次巡检`,
      detail: '',
      created_at: new Date(base - index * 60_000).toISOString(),
    }))
    render(
      <MasterReportsSheet
        colorScheme={lightScheme}
        open
        onClose={() => {}}
        styles={styles}
        tk={tk}
        items={items}
        unread={0}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '7×24 常驻 · 官网值守' }))
    expect(screen.getAllByText('第1次巡检').length).toBeGreaterThan(0)
    expect(screen.queryByText('第8次巡检')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '再显示更多，还有 2 条' }))
    expect(screen.getAllByText('第8次巡检').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /再显示更多/ })).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
