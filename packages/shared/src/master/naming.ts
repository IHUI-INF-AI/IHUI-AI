// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 总管花名册条目取名（2026-12-17 从 web 的 `created-agents-unified-label.ts` 上收）。
 *
 * 经营账本、扩编在位判据、Web 与 RN 两端的在编花名册都走这一份：
 * 内置注册表定义的 name 常被写成「前端开发专家:React/Next.js/...」，displayName 为空；
 * 这里只在标题位做纯展示拆分，不改任何接口数据。
 */
import { resolveMasterText, type MasterTextFn } from './i18n'

export function unifiedRowLabel(
  input: {
    displayName?: string | null
    name?: string | null
    description?: string | null
  },
  t?: MasterTextFn,
): { title: string; description: string } {
  const tr = resolveMasterText(t)
  const name = (input.name ?? '').trim()
  const shown = (input.displayName ?? '').trim() || name
  const colon = shown.match(/^([^:：]{2,24})[:：]\s*(.*)$/)
  const title = (colon?.[1] ?? shown).trim() || tr('master.shared.unnamedAgent')
  const tail = colon ? (colon?.[2] ?? '').trim() : ''
  let description = (input.description ?? '').trim()
  // 总管描述是「总管:唯一有管理权限…」；标题已经写了「总管」，
  // 描述里再重复一遍会让标题和正文读成同句话。只剥标题前缀，保留职责说明。
  if (description.startsWith(`${title}:`) || description.startsWith(`${title}：`)) {
    description = description.slice(title.length + 1).trim()
  }
  if (!description || description === shown || description === name) {
    description = tail || name
  }
  return { title, description }
}

/** 机器名是 master 的那条就是总管本人；不受显示名本地化影响。 */
export function isMasterAgent(input: { name?: string | null }): boolean {
  return (input.name ?? '').trim().toLowerCase() === 'master'
}
