// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管高风险动作的操作记录（2026-12-19 立）。
 *
 * 范围：删除智能体 / 会话、批量启停与恢复、忘记记忆、清理空话与评测记忆等。
 * 只保存在当前浏览器（localStorage，最多 50 条），不上传、不跨设备；给用户一份
 * "刚才总管到底做了什么"的本地凭据，配合已有批量撤销与智能体回收站使用。
 */

import { notifyListeners, subscribeListener } from '@ihui/shared/utils/listener-set'
import { createClientId } from '@/lib/client-id'

export type MasterAuditTone = 'default' | 'danger' | 'success'

export interface MasterAuditEntry {
  id: string
  /** 毫秒时间戳，展示时按本地时区格式化。 */
  at: number
  action: string
  detail?: string
  tone: MasterAuditTone
}

export interface MasterAuditInput {
  action: string
  detail?: string
  tone?: MasterAuditTone
}

const STORAGE_KEY = 'ihui.master.audit.v1'
const MAX_ENTRIES = 50
const EMPTY: MasterAuditEntry[] = []
const listeners = new Set<() => void>()

function isEntry(value: unknown): value is MasterAuditEntry {
  if (!value || typeof value !== 'object') return false
  const row = value as Partial<MasterAuditEntry>
  return (
    typeof row.id === 'string' &&
    typeof row.at === 'number' &&
    typeof row.action === 'string' &&
    (row.tone === 'default' || row.tone === 'danger' || row.tone === 'success')
  )
}

function loadEntries(): MasterAuditEntry[] {
  if (typeof window === 'undefined') return EMPTY
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return EMPTY
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return EMPTY
    return parsed.filter(isEntry).slice(0, MAX_ENTRIES)
  } catch {
    return EMPTY
  }
}

let entries: MasterAuditEntry[] = loadEntries()

function persist() {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
  } catch {
    // 隐私模式或配额满：记录仍保留在内存里，不打断正在进行的动作。
  }
}

/** 追加一条本地操作记录（最新在前）。 */
export function logMasterOperation(input: MasterAuditInput): void {
  const action = input.action.trim()
  if (!action) return
  const detail = input.detail?.trim()
  const entry: MasterAuditEntry = {
    id: createClientId(),
    at: Date.now(),
    action,
    ...(detail ? { detail: detail.slice(0, 120) } : {}),
    tone: input.tone ?? 'default',
  }
  entries = [entry, ...entries].slice(0, MAX_ENTRIES)
  persist()
  notifyListeners(listeners)
}

export function clearMasterAuditLog(): void {
  entries = EMPTY
  persist()
  notifyListeners(listeners)
}

export function getMasterAuditSnapshot(): MasterAuditEntry[] {
  return entries
}

export function subscribeMasterAudit(listener: () => void): () => void {
  return subscribeListener(listeners, listener)
}

/** 测试用：从 localStorage 重新读取并通知订阅者。 */
export function reloadMasterAuditLog(): void {
  entries = loadEntries()
  notifyListeners(listeners)
}

/** 测试用：清空内存与 localStorage。 */
export function resetMasterAuditLogForTests(): void {
  entries = EMPTY
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      // ignore
    }
  }
  notifyListeners(listeners)
}
