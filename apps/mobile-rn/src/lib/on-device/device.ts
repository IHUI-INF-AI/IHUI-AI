// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Platform } from 'react-native'
import * as Device from '@/platform/device'
import { MIN_ANDROID_API, MIN_IOS_MAJOR, MIN_MEMORY_GB, ON_DEVICE_DISABLED } from './policy'

/**
 * 设备门槛探测(2026-11-28 立)。
 *
 * 只回答“这台机器能不能承载入口小模型”,不回答“模型有没有下载好” —— 后者归 model-store。
 * 内存读不到(NaN/0)时按“可尝试”处理:宁可先加载失败再由引擎报错,也不因为
 * 一次读不到传感器就把所有设备一刀切禁掉。
 */
export interface DeviceCapability {
  platform: 'ios' | 'android' | 'other'
  osVersion: string
  apiLevel: number | null
  memoryGb: number | null
  supported: boolean
  reason: string | null
}

function readIosMajor(): number {
  const raw = Platform.Version
  if (typeof raw === 'number') return raw
  const major = Number.parseInt(String(raw), 10)
  return Number.isFinite(major) ? major : 0
}

function readAndroidApi(): number | null {
  const raw = Platform.Version
  if (typeof raw === 'number') return raw
  const api = Number.parseInt(String(raw), 10)
  return Number.isFinite(api) ? api : null
}

async function readMemoryGb(): Promise<number | null> {
  try {
    const total = (Device as { totalMemory?: number }).totalMemory
    if (typeof total === 'number' && total > 0) return total / 1024 / 1024 / 1024
    const fn = (Device as { getMaxMemoryAsync?: () => Promise<number> }).getMaxMemoryAsync
    if (typeof fn !== 'function') return null
    const bytes = await fn()
    if (!Number.isFinite(bytes) || bytes <= 0) return null
    return bytes / 1024 / 1024 / 1024
  } catch {
    return null
  }
}

export async function probeDeviceCapability(): Promise<DeviceCapability> {
  const memoryGb = await readMemoryGb()

  if (ON_DEVICE_DISABLED) {
    return {
      platform: 'other',
      osVersion: String(Platform.Version ?? ''),
      apiLevel: null,
      memoryGb,
      supported: false,
      reason: 'disabled_by_env',
    }
  }

  if (Platform.OS === 'ios') {
    const major = readIosMajor()
    if (major < MIN_IOS_MAJOR) {
      return {
        platform: 'ios',
        osVersion: String(Platform.Version),
        apiLevel: null,
        memoryGb,
        supported: false,
        reason: `ios_${major}_below_${MIN_IOS_MAJOR}`,
      }
    }
    if (memoryGb !== null && memoryGb < MIN_MEMORY_GB) {
      return {
        platform: 'ios',
        osVersion: String(Platform.Version),
        apiLevel: null,
        memoryGb,
        supported: false,
        reason: `memory_${memoryGb.toFixed(1)}gb_below_${MIN_MEMORY_GB}gb`,
      }
    }
    return {
      platform: 'ios',
      osVersion: String(Platform.Version),
      apiLevel: null,
      memoryGb,
      supported: true,
      reason: null,
    }
  }

  if (Platform.OS === 'android') {
    const api = readAndroidApi()
    if (api === null || api < MIN_ANDROID_API) {
      return {
        platform: 'android',
        osVersion: String(Platform.Version ?? ''),
        apiLevel: api,
        memoryGb,
        supported: false,
        reason: `android_api_${api ?? 'unknown'}_below_${MIN_ANDROID_API}`,
      }
    }
    if (memoryGb !== null && memoryGb < MIN_MEMORY_GB) {
      return {
        platform: 'android',
        osVersion: String(Platform.Version),
        apiLevel: api,
        memoryGb,
        supported: false,
        reason: `memory_${memoryGb.toFixed(1)}gb_below_${MIN_MEMORY_GB}gb`,
      }
    }
    return {
      platform: 'android',
      osVersion: String(Platform.Version),
      apiLevel: api,
      memoryGb,
      supported: true,
      reason: null,
    }
  }

  return {
    platform: 'other',
    osVersion: String(Platform.Version ?? ''),
    apiLevel: null,
    memoryGb,
    supported: false,
    reason: `platform_${Platform.OS}_not_supported`,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
