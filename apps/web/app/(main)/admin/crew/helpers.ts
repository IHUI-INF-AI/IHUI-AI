// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ParsedSseEvent, StreamLogEntry } from './types'
import type { CrewStreamEvent } from '@ihui/api-client'

type TFn = (key: string, values?: Record<string, string | number>) => string

/** 状态徽章样式 */
export function statusBadgeClass(status: string): string {
  switch (status) {
    case 'completed':
    case 'success':
    case 'ok':
      return 'bg-emerald-500/10 text-emerald-600'
    case 'running':
    case 'pending':
      return 'bg-amber-500/10 text-amber-600'
    case 'failed':
    case 'error':
      return 'bg-rose-500/10 text-rose-600'
    default:
      return 'bg-muted text-muted-foreground'
  }
}

/** 把 StreamEvent 转为日志文本 */
function eventToLogText(evt: CrewStreamEvent, t: TFn): string {
  switch (evt.type) {
    case 'start':
      return t('sessionStart', { sessionId: evt.sessionId ?? '' })
    case 'planning':
      return t('planning')
    case 'plan':
      return t('planGenerated', { count: evt.tasks?.length ?? 0 })
    case 'task_start':
      return t('taskStart', { index: evt.taskIndex ?? 0, role: evt.role ?? '' })
    case 'task_complete':
      return t('taskComplete', { index: evt.taskIndex ?? 0, role: evt.role ?? '' })
    case 'task_error':
      return t('taskError', { index: evt.taskIndex ?? 0, role: evt.role ?? '', content: evt.content ?? '' })
    case 'tool_call': {
      const tc = evt.toolCall
      if (!tc) return t('toolCallEmpty', { index: evt.taskIndex ?? 0 })
      const argsStr = Object.keys(tc.args).length > 0 ? JSON.stringify(tc.args) : '{}'
      return t('toolCall', { index: evt.taskIndex ?? 0, name: tc.name, args: argsStr })
    }
    case 'tool_result': {
      const tr = evt.toolResult
      if (!tr) return t('toolResultEmpty', { index: evt.taskIndex ?? 0 })
      const status = tr.success ? '✅' : '❌'
      const outStr = tr.success
        ? (typeof tr.output === 'string' ? tr.output : JSON.stringify(tr.output)).slice(0, 200)
        : (tr.error ?? t('failed'))
      return t('toolResult', { index: evt.taskIndex ?? 0, status, name: tr.name, duration: tr.durationMs, output: outStr })
    }
    case 'complete':
      return t('complete')
    case 'error':
      return t('error', { content: evt.content ?? '' })
    default:
      return evt.content ?? JSON.stringify(evt)
  }
}

/**
 * 解析 SSE 流文本块,返回完整的 event 块(以空行分隔)。
 * 调用方需要自己维护 buffer,把新数据追加后调用本函数。
 */
export function parseSseChunk(buffer: string): { events: ParsedSseEvent[]; rest: string } {
  const events: ParsedSseEvent[] = []
  let rest = buffer
  const sep = '\n\n'
  while (true) {
    const idx = rest.indexOf(sep)
    if (idx === -1) break
    const block = rest.slice(0, idx)
    rest = rest.slice(idx + sep.length)
    if (!block.trim()) continue
    let event = 'message'
    let data = ''
    for (const line of block.split('\n')) {
      if (line.startsWith(':')) continue
      if (line.startsWith('event:')) {
        event = line.slice(6).trim()
      } else if (line.startsWith('data:')) {
        data += (data ? '\n' : '') + line.slice(5).replace(/^\s/, '')
      }
    }
    if (data) events.push({ event, data })
  }
  return { events, rest }
}

/** 把 ParsedSseEvent 转成 StreamLogEntry */
export function sseToLogEntry(parsed: ParsedSseEvent, t: TFn): StreamLogEntry | null {
  try {
    const evt = JSON.parse(parsed.data) as CrewStreamEvent
    return { type: evt.type, text: eventToLogText(evt, t), ts: Date.now() }
  } catch {
    return null
  }
}

/** 时间格式化 */
export function fmtTime(s: string | null | undefined): string {
  if (!s) return '-'
  try {
    const d = new Date(s)
    return d.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return s
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠