import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import {
  REMOTE_POWER_ACTIONS,
  REMOTE_POWER_ACTION_LABELS_ZH,
  REMOTE_POWER_AUDIT_ACTION_LABELS_ZH,
  REMOTE_POWER_AUDIT_STATUSES,
  REMOTE_POWER_AUDIT_STATUS_LABELS_ZH,
  REMOTE_POWER_ERROR_KEYS,
  REMOTE_POWER_STATE_LABEL_KEYS,
  REMOTE_POWER_STATE_LABELS_ZH,
  compactRemoteMac,
  normalizeRemoteMac,
  normalizeRemotePowerDelay,
  remotePowerConfirmPhrase,
  remotePowerErrorMessageZh,
  resolveRemotePowerMode,
} from '../remote-power'

describe('remote-power 共享契约', () => {
  it('MAC 归一化拒绝全零与非法输入并输出统一格式', () => {
    expect(normalizeRemoteMac('aa-bb-cc-dd-ee-ff')).toBe('AA:BB:CC:DD:EE:FF')
    expect(compactRemoteMac('AA:BB:CC:DD:EE:FF')).toBe('AABBCCDDEEFF')
    expect(normalizeRemoteMac('00:00:00:00:00:00')).toBeNull()
    expect(normalizeRemoteMac('not-a-mac')).toBeNull()
  })

  it('延时钳制：锁定固定 0，其它动作默认 15 且限制在 5–120 秒', () => {
    expect(normalizeRemotePowerDelay('lock', 99)).toBe(0)
    expect(normalizeRemotePowerDelay('shutdown', undefined)).toBe(15)
    expect(normalizeRemotePowerDelay('shutdown', 1)).toBe(5)
    expect(normalizeRemotePowerDelay('shutdown', 999)).toBe(120)
    expect(normalizeRemotePowerDelay('shutdown', 'abc')).toBeNull()
  })

  it('确认短语与错误中文兜底来自单一来源', () => {
    expect(remotePowerConfirmPhrase('shutdown')).toContain('关机')
    expect(remotePowerErrorMessageZh('power_disabled')).toContain('远程电源')
    expect(remotePowerErrorMessageZh('not_exists', '兜底')).toBe('兜底')
    expect(remotePowerErrorMessageZh(null)).toBe('电源操作失败，请稍后重试')
  })

  it('模式默认关闭且禁止开关优先级最高', () => {
    expect(resolveRemotePowerMode(undefined)).toBe('off')
    expect(resolveRemotePowerMode('live', true)).toBe('off')
    expect(resolveRemotePowerMode('simulate')).toBe('simulate')
  })

  it('动作/状态中文标签覆盖全部枚举', () => {
    for (const action of Object.keys(REMOTE_POWER_ACTION_LABELS_ZH)) {
      expect(REMOTE_POWER_ACTION_LABELS_ZH[action as keyof typeof REMOTE_POWER_ACTION_LABELS_ZH]).toBeTruthy()
    }
    for (const state of Object.keys(REMOTE_POWER_STATE_LABELS_ZH)) {
      expect(REMOTE_POWER_STATE_LABELS_ZH[state as keyof typeof REMOTE_POWER_STATE_LABELS_ZH]).toBeTruthy()
    }
  })

  it('审计状态与动作中文标签覆盖全部枚举', () => {
    for (const action of [...REMOTE_POWER_ACTIONS, 'wake'] as const) {
      expect(REMOTE_POWER_AUDIT_ACTION_LABELS_ZH[action]).toBeTruthy()
    }
    for (const status of REMOTE_POWER_AUDIT_STATUSES) {
      expect(REMOTE_POWER_AUDIT_STATUS_LABELS_ZH[status]).toBeTruthy()
    }
  })

  it('五语 Web 文案覆盖全部错误码和状态键', () => {
    const locales = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']
    const i18nRoot = path.resolve(__dirname, '../../../../i18n/messages/web')
    for (const locale of locales) {
      const raw = fs.readFileSync(path.join(i18nRoot, `${locale}.json`), 'utf8')
      const parsed = JSON.parse(raw) as Record<string, unknown>
      const remote = parsed.remote as Record<string, Record<string, Record<string, string>>> | undefined
      const power = remote?.power ?? {}
      const errorMap: Record<string, string> = power.error ?? {}
      const stateMap: Record<string, string> = power.state ?? {}
      for (const key of Object.values(REMOTE_POWER_ERROR_KEYS)) {
        const leaf = key.split('.').pop()!
        expect(errorMap[leaf], `${locale} 缺少 ${key}`).toBeTruthy()
      }
      for (const key of Object.values(REMOTE_POWER_STATE_LABEL_KEYS)) {
        const leaf = key.split('.').pop()!
        expect(stateMap[leaf], `${locale} 缺少 ${key}`).toBeTruthy()
      }
      expect(Object.keys(power.action ?? {}).length).toBeGreaterThan(0)
    }
  })
})