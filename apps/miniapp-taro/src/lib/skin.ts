// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序端整屏皮肤(2026-12-01 立,随「水墨山河」落地)。
 *
 * 与明暗档分离的理由:
 *   - 明暗档(auto/light/dark)会同步到服务端 setTheme,是账号级偏好;
 *   - 皮肤是本地呈现偏好(与 web 的 localStorage 皮肤同层),不写服务端、不改主题枚举,
 *     避免把 'ink' 塞进 theme 枚举后服务端校验/三端枚举同时爆。
 *   - 生效方式与 .dark 同构:ThemeRoot 挂类名,CSS 变量在 app.css 的 .skin-ink 块里。
 *
 * 色板唯一真相源: packages/design-tokens/src/skins.ts(INK_SKIN / INK_MOTIF)。
 */
import Taro from '@tarojs/taro'
import { useEffect, useState } from 'react'

export const SKIN_STORAGE_KEY = 'skin'
export const SKIN_EVENT = 'skin:changed'

export type SkinPreference = 'none' | 'ink'

const VALID_SKINS: readonly SkinPreference[] = ['none', 'ink']

export function getSkinPreference(): SkinPreference {
  try {
    const saved = Taro.getStorageSync(SKIN_STORAGE_KEY)
    return VALID_SKINS.includes(saved as SkinPreference) ? (saved as SkinPreference) : 'none'
  } catch {
    return 'none'
  }
}

/** 根容器类名:皮肤关闭时返回空串,调用方直接 filter(Boolean) */
export function skinClassName(preference: SkinPreference = getSkinPreference()): string {
  return preference === 'ink' ? 'skin-ink' : ''
}

/** 原生窗口底色:皮肤档要跟着宣纸/夜山走,否则状态栏垫高区会露出默认灰 */
export function skinWindowBg(preference: SkinPreference, resolved: 'light' | 'dark'): string {
  if (preference === 'ink') return resolved === 'dark' ? '#14181A' : '#F6F2E7'
  return resolved === 'dark' ? '#262626' : '#f5f5f5'
}

export function setSkinPreference(preference: SkinPreference): void {
  try {
    Taro.setStorageSync(SKIN_STORAGE_KEY, preference)
  } catch {
    // 写失败仍应用本次会话
  }
  try {
    Taro.eventCenter.trigger(SKIN_EVENT, preference)
  } catch {
    // ignore
  }
}

/**
 * 订阅皮肤变化(ThemeRoot 用)。
 * 返回当前类名;设置页 toggle 后全端页面实时换肤,无需重启。
 */
export function useSkinClass(): string {
  const [preference, setPreference] = useState<SkinPreference>(() => getSkinPreference())

  useEffect(() => {
    const handler = (next: unknown) => {
      if (VALID_SKINS.includes(next as SkinPreference)) setPreference(next as SkinPreference)
    }
    Taro.eventCenter.on(SKIN_EVENT, handler)
    return () => {
      try {
        Taro.eventCenter.off(SKIN_EVENT, handler)
      } catch {
        // ignore
      }
    }
  }, [])

  return skinClassName(preference)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
