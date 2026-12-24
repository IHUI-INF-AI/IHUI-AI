// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { DockedBrowserTab } from '@/lib/tauri-bridge'

/** 停靠浏览会话存储：v2 保存完整标签元数据；v1（仅 URL 数组）继续兼容读取。 */
export const DOCK_SESSION_KEY = 'ihui.dock.session.v2'
export const DOCK_SESSION_KEY_LEGACY = 'ihui.dock.session.v1'
const DOCK_SESSION_MAX_TABS = 12

export interface DockSessionEntry {
  url: string
  title?: string
  pinned?: boolean
  muted?: boolean
  active?: boolean
}

/** 桌面壳内部效果预览页（指针/标注/HUD）不属于用户浏览会话，冷启动恢复它们会抢走首屏并拖慢首绘。 */
export function isRestorableDockUrl(raw: string): boolean {
  const url = String(raw || '').trim()
  if (!/^https?:/i.test(url)) return false
  try {
    const parsed = new URL(url)
    const loopback = /^(127\.0\.0\.1|localhost|\[::1\])$/i.test(parsed.hostname)
    return !(loopback && /^desktop-(cursor|annotation|hud)\.html$/i.test(parsed.pathname.split('/').pop() || ''))
  } catch {
    return false
  }
}

/** 读取上次会话；v2 优先，缺失/损坏时回退 v1 的 URL 数组。 */
export function readDockSessionEntries(): DockSessionEntry[] {
  try {
    const rawV2 = window.localStorage.getItem(DOCK_SESSION_KEY)
    if (rawV2) {
      const parsed = JSON.parse(rawV2)
      if (Array.isArray(parsed)) {
        return parsed
          .filter(
            (x): x is DockSessionEntry =>
              !!x && typeof x === 'object' && typeof x.url === 'string' && isRestorableDockUrl(x.url),
          )
          .slice(0, DOCK_SESSION_MAX_TABS)
      }
    }
    const rawV1 = window.localStorage.getItem(DOCK_SESSION_KEY_LEGACY)
    if (rawV1) {
      const parsed = JSON.parse(rawV1)
      if (Array.isArray(parsed)) {
        return parsed
          .filter((u): u is string => typeof u === 'string' && isRestorableDockUrl(u))
          .slice(0, DOCK_SESSION_MAX_TABS)
          .map((url) => ({ url }))
      }
    }
  } catch {
    // 损坏的会话记录按空会话处理，不影响打开浏览器。
  }
  return []
}

/** 写入当前停靠标签（仅可恢复的 http/https，按上限截断），包含固定/静音/激活状态。 */
export function persistDockSessionEntries(
  tabs: Array<Pick<DockedBrowserTab, 'url' | 'title' | 'pinned' | 'muted' | 'active'>>,
) {
  try {
    const entries: DockSessionEntry[] = tabs
      .filter((t) => isRestorableDockUrl(t.url || ''))
      .slice(0, DOCK_SESSION_MAX_TABS)
      .map((t) => ({
        url: t.url,
        title: t.title || '',
        pinned: !!t.pinned,
        muted: !!t.muted,
        active: !!t.active,
      }))
    window.localStorage.setItem(DOCK_SESSION_KEY, JSON.stringify(entries))
  } catch {
    // 配额/隐私模式失败不影响浏览。
  }
}

/** 恢复顺序：上次激活的标签优先创建，先让用户看到目标页，其余后台标签随后补回。 */
export function prioritizeActiveSessionEntry(entries: DockSessionEntry[]): DockSessionEntry[] {
  const activeIndex = entries.findIndex((e) => e.active)
  if (activeIndex <= 0) return entries
  return [entries[activeIndex]!, ...entries.slice(0, activeIndex), ...entries.slice(activeIndex + 1)]
}

/** 激活标签是否已经加载出真实页面标题：用于等首屏首绘完成后再补回后台标签，避免被新标签抢占显示。 */
export function restoredTabReady(tab: Pick<DockedBrowserTab, 'url' | 'title'>): boolean {
  const url = String(tab.url || '').trim()
  const title = String(tab.title || '').trim()
  return /^https?:/i.test(url) && !!title && title !== url && title !== 'about:blank'
}

/** 计算本次要补回的会话：跳过已存在 URL，并受“停靠标签上限”约束。 */
export function pickMissingSessionEntries(
  saved: DockSessionEntry[],
  currentUrls: string[],
  maxTabs: number,
): DockSessionEntry[] {
  const realCurrent = new Set(currentUrls.filter((u) => /^https?:/i.test(u || '')))
  const room = Math.max(0, Math.max(1, maxTabs) - realCurrent.size)
  return saved.filter((e) => !realCurrent.has(e.url)).slice(0, room)
}