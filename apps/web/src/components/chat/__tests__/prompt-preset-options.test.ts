import { describe, expect, it } from 'vitest'
import {
  buildPromptOverrideOptions,
  activePromptPresetId,
  PROMPT_OVERRIDE_AGENT,
} from '../prompt-preset-options'

describe('prompt-preset-options', () => {
  it('选预设时写入正文与 id 并启用,同时只为本应用追加 append 模式', () => {
    const prev = {
      enabled: true,
      preset_id: 'p049',
      system_prompt: 'old',
      mode: 'replace',
      agents: [],
      strip_tags: ['content_policy'],
      prompts_by_agent: { workbuddy: { mode: 'replace' } },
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

  it('关闭时只关闭开关,不丢原来选中的预设正文', () => {
    const next = buildPromptOverrideOptions(
      { enabled: true, preset_id: 'p002', system_prompt: 'Jeli prompt', mode: 'replace' },
      null,
    )
    expect(next.enabled).toBe(false)
    expect(next.preset_id).toBe('p002')
    expect(next.system_prompt).toBe('Jeli prompt')
    expect(activePromptPresetId(next, false)).toBe('')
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
  })
})