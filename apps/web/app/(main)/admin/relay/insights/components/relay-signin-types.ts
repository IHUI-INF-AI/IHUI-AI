// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  RELAY_WEB_LOGIN,
  RELAY_WEB_LOGIN_PROVIDERS,
  normalizeWorkbuddyProbe,
  type RelayWebLoginProbe,
  type RelayWebLoginProvider,
} from '@/lib/relay-web-login'
import { WB_WEB_LOGIN_URL, checkinWorkbuddyWebLoginProbe } from '@/lib/tauri-bridge'

export interface SignInSummary {
  providerCode: string
  total: number
  imported: number
  updated: number
  skipped: number
  failed: number
}

export interface SignInSession {
  id: string
  agent: string
  status: 'pending' | 'succeeded' | 'failed' | 'cancelled' | 'expired'
  url: string | null
  expiresAt: string
  result?: SignInSummary
  error?: string
}

export const SIGNIN_STATUS_LABEL: Record<SignInSession['status'], string> = {
  pending: '等待登录',
  succeeded: '已写入号池',
  failed: '导入失败',
  cancelled: '已取消',
  expired: '已过期',
}

export interface SignInBrowserCapability {
  loginUrl: string
  tabTitle: string
  probe: () => Promise<RelayWebLoginProbe>
}

/**
 * Magpie 登录面板可用的内置浏览器能力。
 * workbuddy 在号池「一键重登」注册表里因 F-060 降级为 none；但桌面端
 * `checkin_workbuddy_web_login_probe` 探针仍在（签到页在用），本面板显式复用该探针
 * 完成「内置浏览器登录 → Magpie 登录回调 → 号池导入」闭环，不改变注册表原判据。
 */
export function signInBrowserCapabilityOf(
  provider: RelayWebLoginProvider,
): SignInBrowserCapability | null {
  const cap = RELAY_WEB_LOGIN[provider]
  if (cap.kind !== 'none') {
    return { loginUrl: cap.loginUrl, tabTitle: cap.tabTitle, probe: cap.probe }
  }
  if (provider === 'workbuddy') {
    return {
      loginUrl: WB_WEB_LOGIN_URL,
      tabTitle: 'WorkBuddy 网页登录（号池导入）',
      probe: async () => normalizeWorkbuddyProbe(await checkinWorkbuddyWebLoginProbe()),
    }
  }
  return null
}

export function signInCapabilityOf(agent: string): SignInBrowserCapability | null {
  if (!(RELAY_WEB_LOGIN_PROVIDERS as readonly string[]).includes(agent)) return null
  return signInBrowserCapabilityOf(agent as RelayWebLoginProvider)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
