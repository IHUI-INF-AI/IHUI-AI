// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「IHUI 自动安装」状态检测的判据(2026-11-23)。
 *
 * 钉住的四件事:
 *   ① 没有原生模块(旧包)⇒ 必须是 unknown,绝不能读成"未开启"或"已开启";
 *   ② 服务真的在跑 / 确实没开 ⇒ 状态如实反映(enabled true / false);
 *   ③ 原生读数抛错 ⇒ 回落 unknown,不把异常当结论;
 *   ④ 用途说明的明示同意可写入、可读回(设置页单入口的同意闸门)。
 *
 * 2026-12-16 起不再有自动弹出的引导卡,原 shouldShowAutoInstallGuide / 7 天节流判据已随删。
 *
 * react-native 用本文件内的替身(Platform=android/API36 + 可注入的 NativeModules 桥),
 * apk-update / ota-update 只被 auto-install 顶层引用,与状态判据无关,整包替身。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

const bridge = vi.hoisted(() => ({
  current: null as null | { getStatus?: () => Promise<unknown> },
}))

vi.mock('react-native', () => ({
  Platform: { OS: 'android', Version: 36 },
  StyleSheet: { create: (s: unknown) => s, flatten: (s: unknown) => s },
  I18nManager: { isRTL: false },
  NativeModules: new Proxy(
    {},
    {
      get: (_target, prop) => (prop === 'AutoInstallStatus' ? bridge.current : undefined),
    },
  ),
}))

vi.mock('../src/lib/apk-update', () => ({
  applyApkUpdate: vi.fn(async () => 'available'),
  apkSnapshot: () => ({ state: 'idle' }),
}))
vi.mock('../src/lib/ota-update', () => ({
  otaSnapshot: () => ({ state: 'idle' }),
}))

import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  getAutoInstallStatus,
  grantA11yConsent,
  hasA11yConsent,
  hasAutoInstallStatusModule,
  normalizeAutoInstallStatus,
} from '../src/lib/auto-install'

const CONSENT_KEY = 'ihui:a11y:consent-at'

beforeEach(async () => {
  bridge.current = null
  await AsyncStorage.removeItem(CONSENT_KEY)
})

describe('normalizeAutoInstallStatus', () => {
  it('代点留痕:整数与文本透传,非法类型归 null', () => {
    const ok = normalizeAutoInstallStatus({
      autoClicks: 3,
      lastClickAt: 1764000000000,
      lastClickLabel: '安装',
    })
    expect(ok.autoClicks).toBe(3)
    expect(ok.lastClickAt).toBe(1764000000000)
    expect(ok.lastClickLabel).toBe('安装')
    const bad = normalizeAutoInstallStatus({
      autoClicks: 'x',
      lastClickAt: Number.NaN,
      lastClickLabel: '   ',
    })
    expect(bad.autoClicks).toBeNull()
    expect(bad.lastClickAt).toBeNull()
    expect(bad.lastClickLabel).toBeNull()
  })

  it('缺字段一律 null,不把"读不到"说成 false', () => {
    const status = normalizeAutoInstallStatus({}, 33)
    expect(status).toEqual({
      enabled: null,
      package: null,
      installer: null,
      restrictedRisk: null,
      sdkInt: 33,
      source: 'native',
      autoClicks: null,
      lastClickAt: null,
      lastClickLabel: null,
    })
  })

  it('保留合法布尔与字符串,非法类型归 null', () => {
    const status = normalizeAutoInstallStatus({
      enabled: true,
      package: ' zh.ai.sq ',
      installer: 42,
      restrictedRisk: false,
      sdkInt: 33.9,
    })
    expect(status.enabled).toBe(true)
    expect(status.package).toBe('zh.ai.sq')
    expect(status.installer).toBeNull()
    expect(status.restrictedRisk).toBe(false)
    expect(status.sdkInt).toBe(33)
  })
})

describe('getAutoInstallStatus', () => {
  it('没有原生模块 ⇒ unavailable + unknown', async () => {
    const status = await getAutoInstallStatus()
    expect(status.source).toBe('unavailable')
    expect(status.enabled).toBeNull()
    expect(status.restrictedRisk).toBeNull()
    expect(status.sdkInt).toBe(36)
    expect(hasAutoInstallStatusModule()).toBe(false)
  })

  it('原生回包 ⇒ native 且如实反映 enabled/installer', async () => {
    bridge.current = {
      getStatus: async () => ({
        enabled: true,
        package: 'zh.ai.sq',
        installer: 'com.google.android.packageinstaller',
        restrictedRisk: true,
        sdkInt: 36,
      }),
    }
    const status = await getAutoInstallStatus()
    expect(hasAutoInstallStatusModule()).toBe(true)
    expect(status.source).toBe('native')
    expect(status.enabled).toBe(true)
    expect(status.installer).toBe('com.google.android.packageinstaller')
    expect(status.restrictedRisk).toBe(true)
  })

  it('原生读数抛错 ⇒ 回落 unknown,不抛给调用方', async () => {
    bridge.current = {
      getStatus: async () => {
        throw new Error('boom')
      },
    }
    const status = await getAutoInstallStatus()
    expect(status.source).toBe('unavailable')
    expect(status.enabled).toBeNull()
  })
})

describe('无障碍用途说明明示同意', () => {
  it('从未同意过 ⇒ false(设置页点入口时先弹用途说明)', async () => {
    expect(await hasA11yConsent()).toBe(false)
  })

  it('同意后 ⇒ true 并持久化(下次直接去系统设置)', async () => {
    await grantA11yConsent()
    expect(await hasA11yConsent()).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
