// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

/** 远程控制界面偏好（远程体验 P6）：只存画质/触控模式等 UI 偏好，绝不存 token、连接码或剪贴板内容。 */
export const REMOTE_UI_PREFS_STORAGE_KEY = 'ihui.remote.ui-prefs.v1'

export const REMOTE_UI_QUALITY_KEYS = ['smooth', 'hd', 'uhd', 'origin'] as const
export const REMOTE_UI_TOUCH_MODES = ['direct', 'trackpad', 'vpointer'] as const

export type RemoteUiQuality = (typeof REMOTE_UI_QUALITY_KEYS)[number]
export type RemoteUiTouchMode = (typeof REMOTE_UI_TOUCH_MODES)[number]

export interface RemoteUiPreferences {
  quality?: RemoteUiQuality
  touchMode?: RemoteUiTouchMode
}

function isQuality(value: unknown): value is RemoteUiQuality {
  return typeof value === 'string' && (REMOTE_UI_QUALITY_KEYS as readonly string[]).includes(value)
}

function isTouchMode(value: unknown): value is RemoteUiTouchMode {
  return typeof value === 'string' && (REMOTE_UI_TOUCH_MODES as readonly string[]).includes(value)
}

export function parseRemoteUiPreferences(raw: string | null | undefined): RemoteUiPreferences {
  if (!raw) return {}
  try {
    const data = JSON.parse(raw) as Record<string, unknown>
    if (!data || typeof data !== 'object') return {}
    const result: RemoteUiPreferences = {}
    if (isQuality(data.quality)) result.quality = data.quality
    if (isTouchMode(data.touchMode)) result.touchMode = data.touchMode
    return result
  } catch {
    return {}
  }
}

export function mergeRemoteUiPreferences(
  current: RemoteUiPreferences,
  patch: RemoteUiPreferences,
): RemoteUiPreferences {
  const next: RemoteUiPreferences = { ...current }
  if (isQuality(patch.quality)) next.quality = patch.quality
  if (isTouchMode(patch.touchMode)) next.touchMode = patch.touchMode
  return next
}

export function serializeRemoteUiPreferences(prefs: RemoteUiPreferences): string {
  const clean: RemoteUiPreferences = {}
  if (isQuality(prefs.quality)) clean.quality = prefs.quality
  if (isTouchMode(prefs.touchMode)) clean.touchMode = prefs.touchMode
  return JSON.stringify(clean)
}
