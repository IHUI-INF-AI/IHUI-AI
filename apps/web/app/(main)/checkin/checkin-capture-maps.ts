// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type {
  CapturedMinimaxSession,
  CapturedQoderSession,
  CapturedTraeAccount,
  CapturedWorkbuddySession,
} from '@/lib/tauri-bridge'

/** qoder 会话去重键(uid 空时退回 app_dir) */
export function qoderKey(s: CapturedQoderSession): string {
  return s.uid || s.app_dir
}

/** 会话 → 录入 device_map(Qoder 引擎契约:refresh_token / expires_at / cosy 风控头) */
export function qoderDeviceMap(s: CapturedQoderSession): Record<string, unknown> {
  const dm: Record<string, unknown> = {}
  if (s.uid) dm.uid = s.uid
  if (s.refreshToken) dm.refresh_token = s.refreshToken
  if (s.expires_at > 0) dm.expires_at = s.expires_at
  const cosy: Record<string, string> = { client_type: '10' }
  if (s.machine_id) cosy.machine_id = s.machine_id
  if (s.machine_os) cosy.machine_os = s.machine_os
  if (s.machine_hostname) cosy.machine_hostname = s.machine_hostname
  if (s.machine_token) cosy.machine_token = s.machine_token
  if (s.machine_code) cosy.machine_code = s.machine_code
  if (s.machine_type) cosy.machine_type = s.machine_type
  if (s.version) cosy.version = s.version
  dm.cosy = cosy
  return dm
}

/** TRAE → device_map:tc 通道捕获的 account 原始对象整体落库 */
export function traeDeviceMap(a: CapturedTraeAccount): Record<string, unknown> {
  const dm: Record<string, unknown> = {}
  if (a.account && typeof a.account === 'object') dm.account = a.account
  if (a.nickname) dm.nickname = a.nickname
  return dm
}

/** 会话去重键(uid 空时退回源文件路径) */
export function wbKey(s: CapturedWorkbuddySession): string {
  return s.uid || s.auth_file
}

/** 登录态 → 录入 device_map(WorkBuddy 引擎契约:uid / domain / expires_at) */
export function wbDeviceMap(s: CapturedWorkbuddySession): Record<string, unknown> {
  const dm: Record<string, unknown> = {}
  if (s.uid) dm.uid = s.uid
  if (s.domain) dm.domain = s.domain
  if (s.expires_at > 0) dm.expires_at = s.expires_at
  return dm
}

/** MiniMax → device_map(引擎契约:uid 必填;expires_at 供预检) */
export function minimaxDeviceMap(m: CapturedMinimaxSession): Record<string, unknown> {
  const dm: Record<string, unknown> = {}
  if (m.uid) dm.uid = m.uid
  if (m.expires_at > 0) dm.expires_at = m.expires_at
  if (m.uuid) dm.uuid = m.uuid
  if (m.device_id) dm.device_id = m.device_id
  return dm
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
