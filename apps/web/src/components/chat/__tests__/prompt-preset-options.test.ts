import { describe, expect, it } from 'vitest'
import {
  buildPromptOverrideOptions,
  activePromptPresetId,
  isPromptPresetUnset,
  PROMPT_OVERRIDE_AGENT,
} from '../prompt-preset-options'
import {
  buildPromptPresetClientChoices,
  PROMPT_PRESET_DESKTOP_APPS,
  PROMPT_PRESET_OTHER_CLIENTS_HREF,
} from '../prompt-preset-other-apps'

describe('prompt-preset-options', () => {
  it('选预设时写入正文与 id 并启用,同时只为本应用追加 append 模式', () => {
    const prev = {
      enabled: true,
      preset_id: 'p049',
      system_prompt: 'old',
      mode: 'replace',
      agents: [],
      strip_tags: ['content_policy'],
      prompts_by_agent: {
        workbuddy: { mode: 'replace' },
        [PROMPT_OVERRIDE_AGENT]: { mode: 'append', system_prompt: '' },
      },
    }
    const next = buildPromptOverrideOptions(prev, { id: 'p002', text: 'Jeli prompt' })
    expect(next.enabled).toBe(true)
    expect(next.preset_id).toBe('p002')
    expect(next.system_prompt).toBe('Jeli prompt')
    expect(next.mode).toBe('replace')
    expect(next.strip_tags).toEqual(['content_policy'])
    expect(next.agents).toEqual([])
    expect(next.prompts_by_agent).toEqual({
      workbuddy: { mode: 'replace' },
      [PROMPT_OVERRIDE_AGENT]: { mode: 'append' },
    })
    expect(prev.system_prompt).toBe('old')
  })

  it('选「不设置」只清掉本应用的附加提示词,不动插件公共预设与 WorkBuddy', () => {
    const prev = {
      enabled: true,
      preset_id: 'p002',
      system_prompt: 'Jeli prompt',
      mode: 'replace',
      prompts_by_agent: { [PROMPT_OVERRIDE_AGENT]: { mode: 'append' } },
    }
    const next = buildPromptOverrideOptions(prev, null)
    expect(next.enabled).toBe(true)
    expect(next.preset_id).toBe('p002')
    expect(next.system_prompt).toBe('Jeli prompt')
    expect(next.prompts_by_agent).toEqual({
      [PROMPT_OVERRIDE_AGENT]: { mode: 'append', system_prompt: '' },
    })
    expect(isPromptPresetUnset(next)).toBe(true)
    expect(activePromptPresetId(next, true)).toBe('')
  })

  it('从「不设置」再选预设时恢复继承公共预设,不会被空提示词挡住', () => {
    const prev = {
      enabled: true,
      preset_id: 'p002',
      system_prompt: 'Jeli prompt',
      prompts_by_agent: { [PROMPT_OVERRIDE_AGENT]: { mode: 'append', system_prompt: '' } },
    }
    const next = buildPromptOverrideOptions(prev, { id: 'p001', text: '海鸥' })
    expect(next.prompts_by_agent).toEqual({ [PROMPT_OVERRIDE_AGENT]: { mode: 'append' } })
    expect(isPromptPresetUnset(next)).toBe(false)
    expect(activePromptPresetId(next, true)).toBe('p001')
  })

  it('未启用时视为不设置', () => {
    expect(activePromptPresetId({ preset_id: 'p002' }, false)).toBe('')
  })

  it('原有客户端白名单不含 ihui-app 时自动补入,避免本应用被挡', () => {
    const next = buildPromptOverrideOptions(
      { enabled: true, agents: ['workbuddy'], prompts_by_agent: [] },
      { id: 'p001', text: '海鸥' },
    )
    expect(next.agents).toEqual(['workbuddy', PROMPT_OVERRIDE_AGENT])
    expect(next.prompts_by_agent).toEqual({ [PROMPT_OVERRIDE_AGENT]: { mode: 'append' } })
  })

  it('未设置 agents(不限客户端)时保持未设置,不误加白名单', () => {
    const next = buildPromptOverrideOptions({}, { id: 'p001', text: '海鸥' })
    expect('agents' in next).toBe(false)
    expect(activePromptPresetId(next, true)).toBe('p001')
    expect(isPromptPresetUnset(next)).toBe(false)
  })

  it('其他程序入口覆盖 WorkBuddy、桌面端与全部其他客户端接入说明', () => {
    expect(PROMPT_PRESET_DESKTOP_APPS.map((app) => app.id)).toEqual(['workbuddy', 'desktop'])
    expect(PROMPT_PRESET_DESKTOP_APPS[0].href).toBe('workbuddy://home')
    expect(PROMPT_PRESET_DESKTOP_APPS[1].href).toBe('ihui://open')
    expect(PROMPT_PRESET_DESKTOP_APPS.every((app) => app.fallbackHref.startsWith('/'))).toBe(true)
    expect(PROMPT_PRESET_OTHER_CLIENTS_HREF).toBe('/docs/manual/developer-access#other-clients')
  })

  it('全部客户端下拉包含本机桌面程序与网关客户端清单且按 id 去重', () => {
    const choices = buildPromptPresetClientChoices([
      { agent: 'workbuddy', label: 'WorkBuddy' },
      { agent: 'claude-code', label: 'Claude Code' },
      { agent: 'codex', label: 'Codex' },
    ])
    expect(choices.map((item) => item.id)).toEqual(['workbuddy', 'desktop', 'claude-code', 'codex'])
    expect(choices[0]).toMatchObject({ kind: 'launch', href: 'workbuddy://home' })
    expect(choices[1]).toMatchObject({ kind: 'launch', href: 'ihui://open' })
    expect(choices[2]).toMatchObject({
      kind: 'guide',
      label: 'Claude Code',
      href: PROMPT_PRESET_OTHER_CLIENTS_HREF,
    })
  })
})
