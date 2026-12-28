// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 通知可达性自检（2026-11-30 立）。
 *
 * 新包优先走原生 NotificationDiagnosticsModule：通知总开关/电池优化可读，
 * 自启动只提供厂商设置入口（ROM 无稳定读取接口，不能伪造"已开启"）。
 * 老包没有原生模块时降级到 expo-notifications 权限 + 系统设置页，页面不崩。
 */

import { NativeModules, Platform } from 'react-native'
import { openAppSettings } from '@ihui/ui-native'
import * as Notifications from 'expo-notifications'
import * as IntentLauncher from 'expo-intent-launcher'
import Constants from 'expo-constants'

export interface NotificationDiagnosticsStatus {
  notificationsEnabled: boolean
  ignoringBatteryOptimizations: boolean | null
  permission: 'granted' | 'denied' | 'undetermined' | 'unknown'
  manufacturer: string
  model: string
  sdkInt: number | null
  channelImportance: number | null
  native: boolean
}

interface NativeDiagnosticsModule {
  getStatus?: () => Promise<Record<string, unknown>>
  openNotificationSettings?: () => Promise<boolean>
  openBatteryOptimizationSettings?: () => Promise<boolean>
  openAutoStartSettings?: () => Promise<boolean>
}

const nativeModule = NativeModules.NotificationDiagnosticsModule as
  NativeDiagnosticsModule | undefined

const androidPackage = Constants.expoConfig?.android?.package ?? 'zh.ai.sq'

export async function getNotificationDiagnostics(): Promise<NotificationDiagnosticsStatus> {
  if (Platform.OS === 'android' && nativeModule?.getStatus) {
    try {
      const raw = await nativeModule.getStatus()
      const permission = await Notifications.getPermissionsAsync()
      return {
        notificationsEnabled: raw.notificationsEnabled === true,
        ignoringBatteryOptimizations:
          typeof raw.ignoringBatteryOptimizations === 'boolean'
            ? raw.ignoringBatteryOptimizations
            : null,
        permission: permission.status as NotificationDiagnosticsStatus['permission'],
        manufacturer: typeof raw.manufacturer === 'string' ? raw.manufacturer : '',
        model: typeof raw.model === 'string' ? raw.model : '',
        sdkInt: typeof raw.sdkInt === 'number' ? raw.sdkInt : null,
        channelImportance:
          typeof raw.defaultChannelImportance === 'number' ? raw.defaultChannelImportance : null,
        native: true,
      }
    } catch {
      // 原生模块异常时继续走降级面，自检页不能因为读状态失败而白屏。
    }
  }
  try {
    const permission = await Notifications.getPermissionsAsync()
    return {
      notificationsEnabled: permission.status === 'granted',
      ignoringBatteryOptimizations: null,
      permission: permission.status as NotificationDiagnosticsStatus['permission'],
      manufacturer: '',
      model: '',
      sdkInt: null,
      channelImportance: null,
      native: false,
    }
  } catch {
    return {
      notificationsEnabled: false,
      ignoringBatteryOptimizations: null,
      permission: 'unknown',
      manufacturer: '',
      model: '',
      sdkInt: null,
      channelImportance: null,
      native: false,
    }
  }
}

/** 打开系统通知设置；未授权时先走系统授权弹窗。 */
export async function openNotificationSystemSettings(): Promise<void> {
  if (Platform.OS !== 'android') {
    await openAppSettings()
    return
  }
  if (nativeModule?.openNotificationSettings) {
    try {
      await nativeModule.openNotificationSettings()
      return
    } catch {
      /* fallback */
    }
  }
  try {
    const current = await Notifications.getPermissionsAsync()
    if (current.status !== 'granted') {
      await Notifications.requestPermissionsAsync()
      return
    }
  } catch {
    /* fallback */
  }
  await openAppSettings()
}

export async function openBatteryOptimizationSettings(): Promise<void> {
  if (Platform.OS !== 'android') {
    await openAppSettings()
    return
  }
  if (nativeModule?.openBatteryOptimizationSettings) {
    try {
      await nativeModule.openBatteryOptimizationSettings()
      return
    } catch {
      /* fallback */
    }
  }
  try {
    await IntentLauncher.startActivityAsync('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS')
  } catch {
    await openAppSettings()
  }
}

export async function openAutoStartSettings(): Promise<void> {
  if (Platform.OS !== 'android') {
    await openAppSettings()
    return
  }
  if (nativeModule?.openAutoStartSettings) {
    try {
      await nativeModule.openAutoStartSettings()
      return
    } catch {
      /* fallback */
    }
  }
  try {
    await IntentLauncher.startActivityAsync('android.settings.APPLICATION_DETAILS_SETTINGS', {
      data: `package:${androidPackage}`,
    })
  } catch {
    await openAppSettings()
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
