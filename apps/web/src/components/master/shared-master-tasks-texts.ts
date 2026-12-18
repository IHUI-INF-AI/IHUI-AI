// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** Web「我的任务」宿主的界面文案（2026-12-10 O76 第十四刀）：取 shared 语言包同一份中文，避免 Web 另写一套。 */
'use client'

export const HIDDEN_RUNS_KEY = 'ihui.master.hiddenRunIds'

/**
 * 共享屏（`@ihui/rn-app` 的 MasterTasksScreen）在 Web 上用的 `t`。
 *
 * 为什么留一份而不是直接 import shared 词包：整份 `shared/*.json` 有 272KB，
 * 这里只保留 `masterTasks` 下的几十条（五语言合计仍为几 KB 的紧凑表）。
 * 防漂移靠 `__tests__/shared-master-tasks-texts.test.ts`：扫全仓调用点，
 * 并逐语言核对与 shared 词包同键逐字一致。
 */
import { MASTER_TASKS_TEXTS, type MasterTasksLocale } from './shared-master-tasks-i18n-data'

export const TEXTS: Record<string, string> = MASTER_TASKS_TEXTS['zh-CN']

function resolveLocale(locale?: string): MasterTasksLocale {
  if (!locale) return 'zh-CN'
  if (locale === 'zh-TW' || locale === 'zh-HK' || locale.startsWith('zh-Hant')) return 'zh-TW'
  if (locale.startsWith('zh')) return 'zh-CN'
  if (locale.startsWith('ja')) return 'ja'
  if (locale.startsWith('ko')) return 'ko'
  if (locale.startsWith('en')) return 'en'
  return 'zh-CN'
}

export function createMasterTasksT(locale?: string) {
  const table = MASTER_TASKS_TEXTS[resolveLocale(locale)]
  return function translate(key: string, values?: Record<string, unknown>): string {
    const template = table[key] ?? key
    if (!values) return template
    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
      values[name] === undefined ? match : String(values[name]),
    )
  }
}

export const t = createMasterTasksT('zh-CN')
