// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 总管 · 团队运行面板的状态表与时间格式（2026-12-10 O76 第二十一刀），从面板原样抽出。 */
'use client'

import type { SubagentDispatch } from '@ihui/api-client'

type StatusFilter = 'all' | 'running' | 'completed' | 'failed'

const FILTERS: ReadonlyArray<{ key: StatusFilter; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'running', label: '在跑' },
  { key: 'completed', label: '已完成' },
  { key: 'failed', label: '失败' },
]

const RUNNING_STATUS = new Set(['pending', 'running', 'paused', 'queued'])
const FAILED_STATUS = new Set(['failed', 'cancelled', 'interrupted', 'quota_exceeded', 'preempted'])

const STATUS_DOT: Record<string, string> = {
  pending: 'bg-master-gold',
  running: 'bg-master-gold',
  paused: 'bg-master-gold',
  queued: 'bg-master-gold',
  completed: 'bg-master-green',
  failed: 'bg-master-red',
  cancelled: 'bg-master-ink-faint',
  interrupted: 'bg-master-red',
  quota_exceeded: 'bg-master-red',
  preempted: 'bg-master-ink-faint',
}

const STATUS_LABEL: Record<string, string> = {
  pending: '排队',
  running: '在跑',
  paused: '暂停',
  queued: '排队等槽位',
  completed: '已完成',
  failed: '失败',
  cancelled: '已取消',
  interrupted: '重启中断',
  quota_exceeded: '超配额',
  preempted: '被抢占',
}

const TIME_FORMAT = new Intl.DateTimeFormat('zh-CN', {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

function formatTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : TIME_FORMAT.format(date)
}

function matchesFilter(dispatch: SubagentDispatch, filter: StatusFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'running') return RUNNING_STATUS.has(dispatch.status)
  if (filter === 'completed') return dispatch.status === 'completed'
  return FAILED_STATUS.has(dispatch.status)
}

export {
  FAILED_STATUS,
  FILTERS,
  RUNNING_STATUS,
  STATUS_DOT,
  STATUS_LABEL,
  formatTime,
  matchesFilter,
  type StatusFilter,
}
