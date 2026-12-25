import { translateRuntime } from '@/i18n/fallback'

const CJK_RE = /[\u4e00-\u9fff]/
const NS = 'admin.monitorPanels'

/** 监控面板配置标签的稳定短键（FNV-1a + djb2 双 32 位，纯前端可算，无需构建期映射表）。 */
export function monitorLabelKey(text: string): string {
  let h1 = 0x811c9dc5
  let h2 = 5381
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193)
    h2 = (Math.imul(h2, 33) + c) | 0
  }
  return 'l' + (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')
}

/** 把自动生成的监控面板中文标签按当前语言显示；未登记的新标签原样回退，避免出现键名。 */
export function localizeMonitorLabel(text: string): string {
  if (!text || !CJK_RE.test(text)) return text
  const key = 'labels.' + monitorLabelKey(text)
  const out = translateRuntime(NS, key)
  return out === NS + '.' + key ? text : out
}
