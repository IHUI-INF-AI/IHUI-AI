// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { describe, expect, it } from 'vitest'
import {
  AI_WORLD_LEADERBOARD_SOURCE_IDS,
  APP_UI_ACTION_TYPES,
  BUSINESS_CARD_TEMPLATES,
  CLI_APP_TYPES,
  CLI_CONFIG_SOURCES,
  CLI_MULTI_APP_TYPES,
  DEFAULT_NOTIFICATION_PREFERENCE_TYPES,
  EDU_WEEKDAY_KEYS,
  LOGIN_TAB_KEYS,
  MOBILE_LOGIN_TABS,
  NOTIFICATION_MESSAGE_TYPES,
  PILLAR_EVENT_TYPES,
  PILLARS,
  SEVERITIES,
} from '../src/index'

describe('平台共享词表', () => {
  it('CLI 导入来源与应用类型清单唯一且稳定', () => {
    expect(CLI_CONFIG_SOURCES).toHaveLength(22)
    expect(new Set(CLI_CONFIG_SOURCES).size).toBe(CLI_CONFIG_SOURCES.length)
    expect(CLI_CONFIG_SOURCES[0]).toBe('cc-switch')
    expect(CLI_CONFIG_SOURCES.at(-1)).toBe('antigravity')
    expect(CLI_APP_TYPES).toEqual([
      'claude',
      'claude-desktop',
      'codex',
      'gemini',
      'opencode',
      'hermes',
    ])
    expect(CLI_MULTI_APP_TYPES).toEqual(['claude', 'codex', 'gemini', 'hermes'])
    for (const appType of CLI_MULTI_APP_TYPES) expect(CLI_APP_TYPES).toContain(appType)
  })

  it('AI 世界权威榜单来源顺序固定', () => {
    expect(AI_WORLD_LEADERBOARD_SOURCE_IDS).toEqual([
      'aa',
      'lmarena',
      'openrouter',
      'helm',
      'opencompass',
      'superclue',
      'livebench',
      'swebench',
      'epoch',
    ])
  })

  it('通知消息类型与默认偏好保持历史口径', () => {
    expect(DEFAULT_NOTIFICATION_PREFERENCE_TYPES).toEqual([
      'system',
      'order',
      'project',
      'comment',
      'mention',
    ])
    expect(DEFAULT_NOTIFICATION_PREFERENCE_TYPES).not.toContain('follow')
    expect(NOTIFICATION_MESSAGE_TYPES).toEqual([...DEFAULT_NOTIFICATION_PREFERENCE_TYPES, 'follow'])
  })

  it('编排支柱、事件类型与严重级别不重复不遗漏', () => {
    expect(PILLARS).toHaveLength(7)
    expect(PILLAR_EVENT_TYPES).toHaveLength(26)
    expect(new Set(PILLAR_EVENT_TYPES).size).toBe(PILLAR_EVENT_TYPES.length)
    expect(SEVERITIES).toEqual(['info', 'warning', 'critical'])
  })

  it('跨端动作、登录页签、名片模板与星期键共用一套词表', () => {
    expect(APP_UI_ACTION_TYPES).toEqual([
      'describe',
      'navigate',
      'read',
      'invoke',
      'click',
      'fill',
      'submit',
    ])
    expect(LOGIN_TAB_KEYS).toEqual(['email', 'phone', 'password', 'qr'])
    expect(MOBILE_LOGIN_TABS).toEqual(['email', 'phone', 'password'])
    for (const tab of MOBILE_LOGIN_TABS) expect(LOGIN_TAB_KEYS).toContain(tab)
    expect(BUSINESS_CARD_TEMPLATES).toEqual(['minimal', 'business', 'creative'])
    expect(EDU_WEEKDAY_KEYS).toEqual(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'])
  })
})
