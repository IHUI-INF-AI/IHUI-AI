// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'

import {
  REPORT_BATCH_EXECUTION_LIMIT,
  REPORT_FILTERS,
  REPORT_FOLLOWUP_BATCH_LIMIT,
  REPORT_GROUP_PAGE_SIZE,
  REPORT_MAX_LIMIT,
  REPORT_PAGE_SIZE,
  buildReportBriefing,
  buildReportDigest,
  buildReportShareText,
  canRequestReportFollowup,
  executionDurationLabel,
  executionElapsedLabel,
  executionFailureReason,
  filterReportItems,
  isExecutableReport,
  latestFailedExecutionByReportIds,
  nextReportGroupLimit,
  nextReportLimit,
  pendingExecutableReports,
  pendingFollowupReports,
  reportBatchFollowupSummary,
  reportBatchResultSummary,
  reportBatchSkipReasonLabel,
  reportExecutionAttempts,
  reportFilterCounts,
  reportHandleAllSummary,
  reportHandleAllTargets,
  reportHasMore,
  reportHighlightSegments,
  reportKindLabel,
  reportMatchesQuery,
  reportStatusLabel,
  resolvedOriginalReportIds,
  showsReportDetail,
  suggestedReportIds,
  suggestingReportIds,
  successfullyExecutedReportIds,
  type MasterReportItem,
} from '../index'

function item(over: Partial<MasterReportItem>): MasterReportItem {
  return {
    id: over.id ?? 'r-1',
    title: over.title ?? '7×24 常驻运转 · 内容组',
    kind: over.kind ?? 'always_on',
    ok: over.ok ?? true,
    status: over.status ?? 'succeeded',
    summary: over.summary ?? '产出三篇选题',
    detail: over.detail ?? '',
    created_at: over.created_at ?? '2026-12-17T10:00:00Z',
    execution_of: over.execution_of ?? null,
    followup_of: over.followup_of ?? null,
    duration_ms: over.duration_ms ?? null,
  }
}

describe('buildReportDigest', () => {
  it('按本地日期算今日汇总，并按标题把常驻任务分组', () => {
    const now = new Date('2026-12-17T12:00:00')
    const digest = buildReportDigest(
      [
        item({ id: 'a', created_at: '2026-12-17T09:00:00', ok: true, summary: '上午产出' }),
        item({
          id: 'b',
          created_at: '2026-12-17T11:00:00',
          ok: false,
          summary: '超时了',
        }),
        item({
          id: 'c',
          title: '每日经营提醒',
          kind: 'schedule',
          created_at: '2026-12-16T09:00:00',
          ok: true,
          summary: '昨日日报',
        }),
      ],
      now,
    )

    expect(digest.total).toBe(3)
    expect(digest.todayTotal).toBe(2)
    expect(digest.todayOk).toBe(1)
    expect(digest.todayFailed).toBe(1)
    expect(digest.groups).toHaveLength(2)
    expect(digest.groups[0]?.title).toBe('7×24 常驻运转 · 内容组')
    expect(digest.groups[0]?.total).toBe(2)
    expect(digest.groups[0]?.todayTotal).toBe(2)
    expect(digest.groups[0]?.todayFailed).toBe(1)
    expect(digest.groups[0]?.latestSummary).toBe('超时了')
    expect(digest.groups[0]?.latestOk).toBe(false)
    expect(digest.groups[1]?.title).toBe('每日经营提醒')
    expect(digest.groups[1]?.todayTotal).toBe(0)
  })

  it('同标题不同类型分到两组；空标题用值班汇报兜底', () => {
    const digest = buildReportDigest(
      [
        item({ id: 'a', title: '  ', kind: 'other', created_at: '2026-12-17T10:00:00Z' }),
        item({ id: 'b', title: '  ', kind: 'always_on', created_at: '2026-12-17T09:00:00Z' }),
      ],
      new Date('2026-12-17T12:00:00Z'),
    )
    expect(digest.groups).toHaveLength(2)
    expect(digest.groups.every((group) => group.title === '值班汇报')).toBe(true)
  })
})

describe('report labels', () => {
  it('类型与状态都说人话', () => {
    expect(reportKindLabel('always_on')).toBe('7×24 常驻')
    expect(reportKindLabel('schedule')).toBe('定时任务')
    expect(reportKindLabel('team_discussion')).toBe('协作团队')
    expect(reportKindLabel('master_auto_followup')).toBe('总管跟进')
    expect(reportKindLabel('master_auto_execution')).toBe('总管执行')
    expect(reportKindLabel('weird')).toBe('值班回报')
    expect(reportStatusLabel(true)).toBe('成功')
    expect(reportStatusLabel(false)).toBe('没跑成')
  })

  it('只有总管跟进建议可以一键交给总管执行', () => {
    expect(isExecutableReport(item({ kind: 'master_auto_followup' }))).toBe(true)
    expect(isExecutableReport(item({ kind: 'always_on' }))).toBe(false)
    expect(isExecutableReport(item({ kind: 'master_auto_execution' }))).toBe(false)
  })

  it('只把执行成功的「总管执行结果」回标到对应总管跟进报告', () => {
    const ids = successfullyExecutedReportIds([
      item({ id: 'exec-ok', kind: 'master_auto_execution', ok: true, execution_of: 'f1' }),
      item({ id: 'exec-fail', kind: 'master_auto_execution', ok: false, execution_of: 'f2' }),
      item({ id: 'follow', kind: 'master_auto_followup', ok: true }),
    ])
    expect([...ids]).toEqual(['f1'])
  })

  it('除总管跟进本身外，其它值班汇报都能请总管支招', () => {
    expect(canRequestReportFollowup(item({ kind: 'master_auto_followup' }))).toBe(false)
    expect(canRequestReportFollowup(item({ kind: 'always_on' }))).toBe(true)
    expect(canRequestReportFollowup(item({ kind: 'schedule' }))).toBe(true)
    expect(canRequestReportFollowup(item({ kind: 'master_auto_execution' }))).toBe(true)
  })

  it('跟进与执行两类报告展开时展示正文，其余只留摘要', () => {
    expect(showsReportDetail(item({ kind: 'master_auto_followup' }))).toBe(true)
    expect(showsReportDetail(item({ kind: 'master_auto_execution' }))).toBe(true)
    expect(showsReportDetail(item({ kind: 'always_on' }))).toBe(false)
  })

  it('按跟进报告取最近一次失败执行，并抽出人话失败原因', () => {
    const failures = latestFailedExecutionByReportIds([
      item({
        id: 'fail-old',
        kind: 'master_auto_execution',
        ok: false,
        execution_of: 'f1',
        summary: '总管执行没跑成：旧错误',
        created_at: '2026-12-17T08:00:00Z',
      }),
      item({
        id: 'fail-new',
        kind: 'master_auto_execution',
        ok: false,
        execution_of: 'f1',
        summary: '总管执行没跑成：模型超时',
        created_at: '2026-12-17T09:00:00Z',
      }),
      item({
        id: 'ok-run',
        kind: 'master_auto_execution',
        ok: true,
        execution_of: 'f2',
        summary: '完成',
        created_at: '2026-12-17T09:30:00Z',
      }),
      item({ id: 'fail-other', kind: 'master_auto_execution', ok: false, execution_of: null }),
    ])
    expect([...failures.keys()]).toEqual(['f1'])
    expect(failures.get('f1')?.id).toBe('fail-new')
    expect(executionFailureReason(failures.get('f1')!)).toBe('模型超时')
    expect(executionFailureReason({ summary: '', detail: '' })).toBe('原因未记录')
  })

  it('执行中用时文案随时间变化且坏时间不报错', () => {
    const now = new Date('2026-12-17T10:00:30Z')
    expect(executionElapsedLabel('2026-12-17T10:00:00Z', now)).toBe('已用时 30 秒')
    expect(executionElapsedLabel('2026-12-17T09:58:00Z', now)).toBe('已用时 2 分钟')
    expect(executionElapsedLabel('2026-12-17T10:01:00Z', now)).toBe('已用时 0 秒')
    expect(executionElapsedLabel(null, now)).toBe('')
    expect(executionElapsedLabel('not-a-date', now)).toBe('')
  })

  it('按时间从早到晚串出某条建议的历次执行尝试与耗时', () => {
    const attempts = reportExecutionAttempts('f1', [
      item({
        id: 'run-2',
        kind: 'master_auto_execution',
        ok: true,
        status: 'succeeded',
        summary: '已完成',
        execution_of: 'f1',
        created_at: '2026-12-17T09:30:00Z',
        duration_ms: 12_000,
      }),
      item({
        id: 'run-1',
        kind: 'master_auto_execution',
        ok: false,
        status: 'failed',
        summary: '总管执行没跑成：模型超时',
        execution_of: 'f1',
        created_at: '2026-12-17T09:00:00Z',
        duration_ms: 4_500,
      }),
      item({ id: 'other', kind: 'master_auto_execution', execution_of: 'f2' }),
      item({ id: 'follow', kind: 'master_auto_followup' }),
    ])
    expect(attempts.map((attempt) => attempt.id)).toEqual(['run-1', 'run-2'])
    expect(attempts[0]).toMatchObject({
      ok: false,
      durationMs: 4_500,
      summary: '总管执行没跑成：模型超时',
    })
    expect(attempts[1]).toMatchObject({
      ok: true,
      durationMs: 12_000,
      createdAt: '2026-12-17T09:30:00Z',
    })
  })

  it('执行耗时文案覆盖不到一秒、秒、分秒与缺失值', () => {
    expect(executionDurationLabel(400)).toBe('不到 1 秒')
    expect(executionDurationLabel(1_200)).toBe('1 秒')
    expect(executionDurationLabel(12_000)).toBe('12 秒')
    expect(executionDurationLabel(65_000)).toBe('1 分 5 秒')
    expect(executionDurationLabel(120_000)).toBe('2 分钟')
    expect(executionDurationLabel(null)).toBe('')
    expect(executionDurationLabel(-1)).toBe('')
  })

  it('按全部/待处理/没跑成/执行成功/执行失败筛选，并给出各档实时条数', () => {
    expect(REPORT_FILTERS.map((option) => option.label)).toEqual([
      '全部',
      '待处理',
      '没跑成',
      '执行成功',
      '执行失败',
    ])
    const items = [
      item({ id: 'ok-run', kind: 'always_on', ok: true }),
      item({ id: 'bad-run', kind: 'schedule', ok: false }),
      item({ id: 'follow-pending', kind: 'master_auto_followup', ok: true }),
      item({ id: 'follow-done', kind: 'master_auto_followup', ok: true }),
      item({
        id: 'exec-ok',
        kind: 'master_auto_execution',
        ok: true,
        execution_of: 'follow-done',
      }),
      item({
        id: 'exec-fail',
        kind: 'master_auto_execution',
        ok: false,
        execution_of: 'follow-pending',
      }),
    ]
    expect(reportFilterCounts(items)).toEqual({
      all: 6,
      pending: 2,
      failed: 2,
      execution_succeeded: 1,
      execution_failed: 1,
    })
    expect(filterReportItems(items, 'all').map((entry) => entry.id)).toEqual([
      'ok-run',
      'bad-run',
      'follow-pending',
      'follow-done',
      'exec-ok',
      'exec-fail',
    ])
    expect(filterReportItems(items, 'pending').map((entry) => entry.id)).toEqual([
      'bad-run',
      'follow-pending',
    ])
    expect(filterReportItems(items, 'failed').map((entry) => entry.id)).toEqual([
      'bad-run',
      'exec-fail',
    ])
    expect(filterReportItems(items, 'execution_succeeded').map((entry) => entry.id)).toEqual([
      'exec-ok',
    ])
    expect(filterReportItems(items, 'execution_failed').map((entry) => entry.id)).toEqual([
      'exec-fail',
    ])
  })

  it('原汇报的跟进建议执行成功后，原汇报与旧失败执行都不再占待处理', () => {
    const items = [
      item({ id: 'resolved-source', kind: 'schedule', ok: false }),
      item({ id: 'follow-resolved', kind: 'master_auto_followup', followup_of: 'resolved-source' }),
      item({
        id: 'exec-ok',
        kind: 'master_auto_execution',
        ok: true,
        execution_of: 'follow-resolved',
      }),
      item({ id: 'unresolved-source', kind: 'always_on', ok: false }),
      item({
        id: 'follow-pending',
        kind: 'master_auto_followup',
        followup_of: 'unresolved-source',
      }),
      item({
        id: 'exec-fail',
        kind: 'master_auto_execution',
        ok: false,
        execution_of: 'follow-pending',
      }),
    ]
    expect(reportFilterCounts(items)).toEqual({
      all: 6,
      pending: 2,
      failed: 3,
      execution_succeeded: 1,
      execution_failed: 1,
    })
    expect(filterReportItems(items, 'failed').map((entry) => entry.id)).toEqual([
      'resolved-source',
      'unresolved-source',
      'exec-fail',
    ])
    expect(filterReportItems(items, 'pending').map((entry) => entry.id)).toEqual([
      'unresolved-source',
      'follow-pending',
    ])
    expect([...resolvedOriginalReportIds(items)]).toEqual(['resolved-source'])
  })

  it('挑出可批量交给总管的待处理建议，跳过已成功执行与正在执行的', () => {
    expect(REPORT_BATCH_EXECUTION_LIMIT).toBe(20)
    const items = [
      item({ id: 'follow-1', kind: 'master_auto_followup', ok: true }),
      item({ id: 'follow-done', kind: 'master_auto_followup', ok: true }),
      item({
        id: 'exec-ok',
        kind: 'master_auto_execution',
        ok: true,
        execution_of: 'follow-done',
      }),
      item({ id: 'follow-running', kind: 'master_auto_followup', ok: true }),
      item({ id: 'schedule-fail', kind: 'schedule', ok: false }),
    ]
    expect(pendingExecutableReports(items).map((entry) => entry.id)).toEqual([
      'follow-1',
      'follow-running',
    ])
    expect(
      pendingExecutableReports(items, new Set(['follow-running'])).map((entry) => entry.id),
    ).toEqual(['follow-1'])
  })

  it('批量执行原因码与汇总都翻译成人话', () => {
    expect(reportBatchSkipReasonLabel('not_found')).toBe('这条汇报已不存在或过期')
    expect(reportBatchSkipReasonLabel('not_followup')).toBe('不是总管跟进建议')
    expect(reportBatchSkipReasonLabel('not_report')).toBe('这条本身就是总管跟进，不需要再支招')
    expect(reportBatchSkipReasonLabel('already_running')).toBe('总管正在处理这一条')
    expect(reportBatchSkipReasonLabel('already_suggested')).toBe('总管已经为这条支过招了')
    expect(reportBatchSkipReasonLabel('over_budget')).toBe('今日总管执行次数已用完')
    expect(reportBatchSkipReasonLabel('record_failed')).toBe('执行次数没记上，稍后再试')
    expect(reportBatchSkipReasonLabel('queue_failed')).toBe('任务排队失败，稍后再试')
    expect(reportBatchSkipReasonLabel('weird')).toBe('没有排队')
    expect(reportBatchResultSummary({ queued: 2, skipped: 1, remaining: 2 })).toBe(
      '已交给总管 2 条，跳过 1 条；今天还能执行 2 次。',
    )
    expect(reportBatchResultSummary({ queued: 1, skipped: 0, remaining: 4 })).toBe(
      '已交给总管 1 条；今天还能执行 4 次。',
    )
    expect(reportBatchResultSummary({ queued: 0, skipped: 3, remaining: 0 })).toBe(
      '这次没有新交给总管的建议（跳过 3 条）；今天还能执行 0 次。',
    )
  })

  it('支过招的汇报不再重复列入批量支招，并给出批量支招摘要', () => {
    expect(REPORT_FOLLOWUP_BATCH_LIMIT).toBe(10)
    const rows = [
      item({ id: 'fail-1', ok: false, kind: 'schedule', title: '每日早报' }),
      item({ id: 'ok-1', ok: true, kind: 'always_on', title: '官网值守' }),
      item({ id: 'followup-1', kind: 'master_auto_followup', followup_of: 'fail-1' }),
      item({ id: 'fail-running', ok: false, kind: 'schedule', title: '夜间巡检' }),
      item({ id: 'fail-2', ok: false, kind: 'always_on', title: '内容组值守' }),
    ]
    expect([...suggestedReportIds(rows)]).toEqual(['fail-1'])
    expect(pendingFollowupReports(rows, new Set(['fail-running'])).map((row) => row.id)).toEqual([
      'fail-2',
    ])
    expect(pendingFollowupReports(rows).map((row) => row.id)).toEqual(['fail-running', 'fail-2'])
    expect(reportBatchFollowupSummary({ queued: 2, skipped: 1 })).toBe(
      '已请总管为 2 条汇报支招，跳过 1 条；想好后会生成新的「总管跟进」建议。',
    )
    expect(reportBatchFollowupSummary({ queued: 1, skipped: 0 })).toBe(
      '已请总管为 1 条汇报支招；想好后会生成新的「总管跟进」建议。',
    )
    expect(reportBatchFollowupSummary({ queued: 0, skipped: 2 })).toBe(
      '这次没有新请总管支招（跳过 2 条）。',
    )
    expect(suggestingReportIds(null)).toEqual(new Set())
    expect(
      suggestingReportIds([
        { reportId: 'fail-1', startedAt: '2026-12-17T09:00:00Z' },
        { reportId: 'fail-2', startedAt: null },
        { reportId: '', startedAt: null },
      ]),
    ).toEqual(new Set(['fail-1', 'fail-2']))
  })

  it('一键处理待办同时挑出本轮可执行建议与需支招的失败回报，并给出合并摘要', () => {
    const rows = [
      item({ id: 'follow-1', kind: 'master_auto_followup', ok: true }),
      item({ id: 'follow-running', kind: 'master_auto_followup', ok: true }),
      item({ id: 'follow-done', kind: 'master_auto_followup', ok: true }),
      item({
        id: 'exec-ok',
        kind: 'master_auto_execution',
        ok: true,
        execution_of: 'follow-done',
      }),
      item({ id: 'fail-1', kind: 'schedule', ok: false }),
      item({ id: 'fail-suggesting', kind: 'always_on', ok: false }),
      item({ id: 'fail-suggested', kind: 'schedule', ok: false }),
      item({ id: 'follow-suggested', kind: 'master_auto_followup', followup_of: 'fail-suggested' }),
    ]
    const plan = reportHandleAllTargets(rows, {
      remaining: 5,
      executingIds: new Set(['follow-running']),
      suggestingIds: new Set(['fail-suggesting']),
    })
    expect(plan.execute.map((entry) => entry.id)).toEqual(['follow-1', 'follow-suggested'])
    expect(plan.followup.map((entry) => entry.id)).toEqual(['fail-1'])

    expect(
      reportHandleAllTargets(rows, {
        remaining: 0,
        executingIds: new Set(['follow-running']),
        suggestingIds: new Set(['fail-suggesting']),
      }).execute,
    ).toEqual([])
    expect(
      reportHandleAllSummary({
        execute: { queued: 2, skipped: 1 },
        followup: { queued: 3, skipped: 0 },
      }),
    ).toBe(
      '一键处理完成：已交给总管执行 2 条（跳过 1 条）；已请总管为 3 条汇报支招。完成后结果会自动刷新到值班汇报里。',
    )
    expect(reportHandleAllSummary({ execute: null, followup: { queued: 0, skipped: 2 } })).toBe(
      '一键处理完成：这次没有新请总管支招（跳过 2 条）。完成后结果会自动刷新到值班汇报里。',
    )
    expect(reportHandleAllSummary({})).toBe('这次没有可一键处理的待办。')
  })

  it('值班汇报加载更早按页放大上限，并判断是否还有更多历史', () => {
    expect(REPORT_PAGE_SIZE).toBe(50)
    expect(REPORT_MAX_LIMIT).toBe(300)
    expect(nextReportLimit(50)).toBe(100)
    expect(nextReportLimit(250)).toBe(300)
    expect(nextReportLimit(300)).toBe(300)
    expect(nextReportLimit(Number.NaN)).toBe(100)
    expect(reportHasMore(50, 120, 50)).toBe(true)
    expect(reportHasMore(120, 120, 150)).toBe(false)
    expect(reportHasMore(50, 500, 300)).toBe(false)
    expect(REPORT_GROUP_PAGE_SIZE).toBe(6)
    expect(nextReportGroupLimit(6, 20)).toBe(12)
    expect(nextReportGroupLimit(12, 15)).toBe(15)
    expect(nextReportGroupLimit(12, 12)).toBe(12)
    expect(nextReportGroupLimit(Number.NaN, 20)).toBe(12)
  })

  it('按关键词在标题、摘要、正文和类型名称里筛选汇报，并同步收窄筛选计数', () => {
    const rows = [
      item({
        id: 'a',
        title: '官网值守',
        kind: 'always_on',
        ok: false,
        summary: '接口返回 500',
        detail: '上游超时',
      }),
      item({ id: 'b', title: '每日早报', kind: 'schedule', ok: true, summary: '早报已生成' }),
      item({ id: 'c', kind: 'master_auto_followup', ok: true, summary: '建议重试接口' }),
    ]
    expect(reportMatchesQuery(rows[0]!, '  500 ')).toBe(true)
    expect(reportMatchesQuery(rows[0]!, '上游')).toBe(true)
    expect(reportMatchesQuery(rows[2]!, '总管跟进')).toBe(true)
    expect(reportMatchesQuery(rows[1]!, '接口')).toBe(false)
    expect(reportMatchesQuery(rows[1]!, '')).toBe(true)
    expect(reportMatchesQuery(rows[0]!, '官网 500')).toBe(true)
    expect(reportMatchesQuery(rows[0]!, '接口 上游')).toBe(true)
    expect(reportMatchesQuery(rows[0]!, '接口 早报')).toBe(false)
    expect(reportMatchesQuery(rows[0]!, '  官网   上游  ')).toBe(true)
    expect(filterReportItems(rows, 'all', '接口 500').map((row) => row.id)).toEqual(['a'])
    expect(filterReportItems(rows, 'all', '接口').map((row) => row.id)).toEqual(['a', 'c'])
    expect(filterReportItems(rows, 'pending', '接口').map((row) => row.id)).toEqual(['a', 'c'])
    expect(reportFilterCounts(rows, '接口')).toEqual({
      all: 2,
      pending: 2,
      failed: 1,
      execution_succeeded: 0,
      execution_failed: 0,
    })
  })

  it('按关键词切分高亮片段，保留原文并忽略大小写与首尾空白', () => {
    expect(reportHighlightSegments('接口返回 500，接口超时', ' 接口 ')).toEqual([
      { text: '接口', match: true },
      { text: '返回 500，', match: false },
      { text: '接口', match: true },
      { text: '超时', match: false },
    ])
    expect(reportHighlightSegments('Report OK', 'ok')).toEqual([
      { text: 'Report ', match: false },
      { text: 'OK', match: true },
    ])
    expect(reportHighlightSegments('每日早报', '')).toEqual([{ text: '每日早报', match: false }])
    expect(reportHighlightSegments('每日早报', '查无此项')).toEqual([
      { text: '每日早报', match: false },
    ])
    expect(reportHighlightSegments('', '接口')).toEqual([])
    expect(reportHighlightSegments('接口返回 500，已重试接口', '接口 500')).toEqual([
      { text: '接口', match: true },
      { text: '返回 ', match: false },
      { text: '500', match: true },
      { text: '，已重试', match: false },
      { text: '接口', match: true },
    ])
  })

  it('生成单条值班汇报的可复制文本，包含状态、班组、类型、时间、摘要与完整正文', () => {
    const row = item({
      id: 's1',
      title: '官网值守',
      kind: 'always_on',
      ok: false,
      summary: '接口返回 500',
      detail: '第一行原因\n第二行补充',
      created_at: '2026-12-17T08:05:00',
    })
    const text = buildReportShareText(row)
    expect(text).toBe(
      '【没跑成】官网值守\n7×24 常驻 · 2026-12-17 08:05\n接口返回 500\n\n第一行原因\n第二行补充',
    )
    const sameDetail = buildReportShareText(
      item({ title: '', summary: '早报已生成', detail: '早报已生成', kind: 'schedule', ok: true }),
    )
    expect(sameDetail).toContain('【成功】值班汇报')
    expect(sameDetail.endsWith('早报已生成')).toBe(true)
    expect(sameDetail).not.toContain('\n\n早报已生成')
  })

  it('生成可复制的今日值班简报，包含今日汇总、待处理、执行额度与各班组最新动态', () => {
    const now = new Date('2026-12-17T12:00:00')
    const rows = [
      item({
        id: 'b1',
        title: '官网值守',
        kind: 'always_on',
        ok: false,
        summary: '接口返回 500',
        created_at: '2026-12-17T10:00:00',
      }),
      item({
        id: 'b2',
        title: '每日早报',
        kind: 'schedule',
        ok: true,
        summary: '早报已生成',
        created_at: '2026-12-17T09:00:00',
      }),
      item({
        id: 'b3',
        title: '昨日任务',
        kind: 'schedule',
        ok: true,
        summary: '昨天跑完了',
        created_at: '2026-12-16T09:00:00',
      }),
    ]
    const text = buildReportBriefing(rows, now, {
      execution: { usedToday: 2, dailyLimit: 5, remaining: 3 },
    })
    expect(text).toContain('值班简报 · 2026-12-17')
    expect(text).toContain('今日 2 轮：成功 1，没跑成 1')
    expect(text).toContain('待处理 1 条 · 累计 3 条')
    expect(text).toContain('今日执行剩余 3/5')
    expect(text).toContain('· 官网值守：今日 1 轮，没跑成 1；最新：接口返回 500')
    expect(text).toContain('· 每日早报：今日 1 轮；最新：早报已生成')
    expect(text).not.toContain('昨日任务')
    expect(buildReportBriefing([], now)).toBe(
      '值班简报 · 2026-12-17\n今天还没有新的值班回报。\n待处理 0 条 · 累计 0 条',
    )
  })

  it('简报在只加载部分历史时使用真实总数并注明统计范围', () => {
    const now = new Date('2026-12-17T12:00:00')
    const rows = [
      item({
        id: 'p1',
        title: '官网值守',
        kind: 'always_on',
        ok: false,
        summary: '接口返回 500',
        created_at: '2026-12-17T10:00:00',
      }),
    ]
    const text = buildReportBriefing(rows, now, { total: 80 })
    expect(text).toContain('今日 1 轮：成功 0，没跑成 1（已加载最近 1 条，按这部分统计）')
    expect(text).toContain('待处理 1 条 · 累计 80 条')
    expect(buildReportBriefing(rows, now, { total: 1 })).not.toContain('按这部分统计')
    expect(buildReportBriefing(rows, now, { total: 0 })).toContain('累计 1 条')
  })
})
