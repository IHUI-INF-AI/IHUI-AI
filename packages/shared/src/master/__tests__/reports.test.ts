// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'

import {
  REPORT_FILTERS,
  buildReportDigest,
  canRequestReportFollowup,
  executionDurationLabel,
  executionElapsedLabel,
  executionFailureReason,
  filterReportItems,
  isExecutableReport,
  latestFailedExecutionByReportIds,
  reportExecutionAttempts,
  reportFilterCounts,
  reportKindLabel,
  reportStatusLabel,
  showsReportDetail,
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

  it('按全部/待处理/执行成功/执行失败筛选，并给出各档实时条数', () => {
    expect(REPORT_FILTERS.map((option) => option.label)).toEqual([
      '全部',
      '待处理',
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
      pending: 3,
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
      'exec-fail',
    ])
    expect(filterReportItems(items, 'execution_succeeded').map((entry) => entry.id)).toEqual([
      'exec-ok',
    ])
    expect(filterReportItems(items, 'execution_failed').map((entry) => entry.id)).toEqual([
      'exec-fail',
    ])
  })
})
