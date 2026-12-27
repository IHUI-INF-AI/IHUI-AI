// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import type { Agent } from '@ihui/database'
import { mapAgentBotConfig, toAgentPublicCapabilities } from '../../lib/agent-bot-config.js'

const basePayload = {
  bot_id: '7535001979559919616',
  name: '测试 Bot',
  description: '真实上游描述',
  icon_url: 'https://example.com/icon.png',
  create_time: 1760000000,
  update_time: 1760000100,
  version: '1.2.3.4',
  prompt_info: {
    prompt: '你是测试助手',
    prompt_mode: 'prefix',
    prefix_prompt_info: { prefix_prompt: '固定前缀', dynamic_prompt: '动态部分' },
  },
  onboarding_info: {
    Prologue: '你好，我是测试助手',
    SuggestedQuestions: ['问题一', '问题二'],
    OnboardingMode: 1,
  },
  bot_mode: 1,
  plugin_info_list: [
    {
      plugin_id: 'p1',
      name: '搜索插件',
      description: '联网搜索',
      icon_url: 'https://example.com/p.png',
      api_info_list: [{ api_id: 'a1', name: 'search', description: '搜索' }],
    },
  ],
  model_info: {
    model_id: 'm1',
    model_name: '豆包·1.5·Pro·32k',
    temperature: 0.8,
    top_p: 0.95,
    top_k: 50,
    max_tokens: 4096,
    context_round: 10,
    response_format: 'markdown',
    presence_penalty: 0.1,
    frequency_penalty: 0.2,
    api_mode: 'chat_api',
    cache_type: 'open',
    parameters: { thinking_type: 'enabled' },
  },
  folder_id: 'f1',
  owner_user_id: 'u1',
  knowledge: { knowledge_infos: [{ id: 'k1', name: '知识库一' }] },
  variables: [
    {
      enable: true,
      channel: 'custom',
      keyword: 'city',
      description: '城市',
      default_value: '长春',
      prompt_enable: true,
    },
  ],
  media_config: { is_voice_call_closed: true },
  voice_info_list: [{ voice_id: 'v1', language_code: 'zh' }],
  shortcut_commands: [
    {
      id: 's1',
      name: '查天气',
      command: 'weather',
      description: '查询天气',
      query_template: '{{city}}天气',
      icon_url: 'https://example.com/s.png',
      components: [{ name: 'city', type: 'text' }],
      tool: { name: 'weather', type: 'plugin' },
    },
  ],
  workflow_info_list: [
    { id: 'w1', name: '工作流一', description: '流程', icon_url: 'https://example.com/w.png' },
  ],
  background_image_info: {
    web_background_image: { image_url: 'https://example.com/bg.png', theme_color: '#fff' },
    mobile_background_image: { image_url: 'https://example.com/mbg.png' },
  },
  default_user_input_type: 'text',
  suggest_reply_info: { reply_mode: 'enable', customized_prompt: '推荐问题' },
  unknown_future_field: { nested: true },
}

describe('mapAgentBotConfig', () => {
  it('treats rotating signed CDN URLs as the same config version', () => {
    const first = mapAgentBotConfig(
      {
        ...basePayload,
        icon_url:
          'https://lf6-appstore-sign.oceancloudapi.com/icon.png?x-expires=1796413404&x-signature=abc',
        background_image_info: {
          web_background_image: {
            image_url:
              'https://lf6-appstore-sign.oceancloudapi.com/bg.png?x-expires=1796413404&x-signature=def',
          },
        },
      },
      'get_bot_config',
    )
    const second = mapAgentBotConfig(
      {
        ...basePayload,
        icon_url:
          'https://lf6-appstore-sign.oceancloudapi.com/icon.png?x-expires=1796415159&x-signature=xyz',
        background_image_info: {
          web_background_image: {
            image_url:
              'https://lf9-appstore-sign.oceancloudapi.com/bg.png?x-expires=1796415159&x-signature=uvw',
          },
        },
      },
      'get_bot_config',
    )

    expect(second.hash).toBe(first.hash)
    // 原始 payload 仍保留当次签名 URL，不能被哈希规范化污染。
    expect(second.patch.agentIconUrl).toContain('x-expires=1796415159')
  })

  it('maps every BotInfo field into structured columns', () => {
    const mapped = mapAgentBotConfig(basePayload, 'get_bot_config')
    const p = mapped.patch

    expect(p.botId).toBe('7535001979559919616')
    expect(p.botName).toBe('测试 Bot')
    expect(p.agentDescription).toBe('真实上游描述')
    expect(p.agentIconUrl).toBe('https://example.com/icon.png')
    expect(p.agentConfigVersion).toBe('1.2.3.4')
    expect(p.agentVersion).toBe('1.2.3.4')
    expect(p.agentPrompt).toBe('你是测试助手')
    expect(p.agentPromptMode).toBe('prefix')
    expect(p.agentPrefixPrompt).toEqual({ prefix_prompt: '固定前缀', dynamic_prompt: '动态部分' })
    expect(p.agentPrologue).toBe('你好，我是测试助手')
    expect(p.suggestedQuestions).toBe(JSON.stringify(['问题一', '问题二']))
    expect(p.agentTemperature).toBe('0.800')
    expect(p.agentTopP).toBe('0.950')
    expect(p.agentTopK).toBe(50)
    expect(p.agentMaxTokens).toBe(4096)
    expect(p.agentContextRound).toBe(10)
    expect(p.agentResponseFormat).toBe('markdown')
    expect(p.agentPresencePenalty).toBe('0.100')
    expect(p.agentFrequencyPenalty).toBe('0.200')
    expect(p.agentModelId).toBe('m1')
    expect(p.agentModelName).toBe('豆包·1.5·Pro·32k')
    expect(p.agentModelParameters).toEqual({
      thinking_type: 'enabled',
      api_mode: 'chat_api',
      cache_type: 'open',
    })
    expect(p.agentBotMode).toBe(1)
    expect(p.agentDefaultUserInputType).toBe('text')
    expect(p.agentPlugins).toEqual(basePayload.plugin_info_list)
    expect(p.agentWorkflows).toEqual(basePayload.workflow_info_list)
    expect(p.agentKnowledge).toEqual([{ id: 'k1', name: '知识库一' }])
    expect(p.agentShortcutCommands).toEqual(basePayload.shortcut_commands)
    expect(p.agentVoices).toEqual(basePayload.voice_info_list)
    expect(p.agentMediaConfig).toEqual({ is_voice_call_closed: true })
    expect(p.agentBackgroundImage).toEqual(basePayload.background_image_info)
    expect(p.agentSuggestReply).toEqual(basePayload.suggest_reply_info)
    expect(p.agentFolderId).toBe('f1')
    expect(p.agentOwnerUserId).toBe('u1')
    expect(p.agentCreateTime).toBe(1760000000)
    expect(p.agentUpdateTime).toBe(1760000100)
    expect(p.agentVariablesRaw).toEqual(basePayload.variables)
    expect(p.agentVariables).toBe(JSON.stringify(basePayload.variables))
    expect(p.agentConfigRaw).toEqual(basePayload)
    expect(p.agentConfigStatus).toBe('synced')
    expect(p.agentConfigSource).toBe('get_bot_config')
    expect(p.agentConfigError).toBeNull()
    expect(p.agentModel).toBeUndefined()
    expect(p.avatar).toBeUndefined()
    expect(p.cover).toBeUndefined()
    expect(mapped.hash).toHaveLength(64)
  })

  it('keeps explicit empty upstream arrays as empty, not null', () => {
    const mapped = mapAgentBotConfig(
      { bot_id: 'b', name: 'n', plugin_info_list: [], workflow_info_list: [], knowledge: {} },
      'get_bot_config',
    )
    expect(mapped.patch.agentPlugins).toEqual([])
    expect(mapped.patch.agentWorkflows).toEqual([])
    expect(mapped.patch.agentKnowledge).toEqual([])
    expect(mapped.patch.agentShortcutCommands).toEqual([])
    expect(mapped.patch.agentVoices).toEqual([])
  })

  it('supports snake_case onboarding as well as PascalCase', () => {
    const mapped = mapAgentBotConfig(
      {
        onboarding_info: { prologue: 'snake 开场白', suggested_questions: ['A'] },
      },
      'get_bot_config',
    )
    expect(mapped.patch.agentPrologue).toBe('snake 开场白')
    expect(mapped.patch.suggestedQuestions).toBe(JSON.stringify(['A']))
  })

  it('produces a stable hash for object key order changes', () => {
    const a = mapAgentBotConfig(
      { bot_id: 'b', name: 'n', model_info: { temperature: 0.8, top_p: 0.9 } },
      'get_bot_config',
    )
    const b = mapAgentBotConfig(
      { model_info: { top_p: 0.9, temperature: 0.8 }, name: 'n', bot_id: 'b' },
      'get_bot_config',
    )
    expect(a.hash).toBe(b.hash)
  })
})

describe('toAgentPublicCapabilities', () => {
  const agent = {
    agentPrologue: '你好',
    agentOnboarding: { suggested_questions: ['问题一'] },
    agentPlugins: [
      {
        name: '搜索插件',
        description: '联网搜索',
        icon_url: 'https://example.com/p.png',
        api_info_list: [{ name: 'search', description: '搜索' }],
      },
    ],
    agentWorkflows: [{ name: '工作流一', description: '流程' }],
    agentKnowledge: [{ name: '知识库一' }],
    agentShortcutCommands: [{ name: '查天气', command: 'weather', description: '查询天气' }],
    agentDefaultUserInputType: 'text',
    agentBotMode: 1,
    agentMediaConfig: { is_voice_call_closed: true },
    agentPrompt: '不应公开的提示词',
    agentTemperature: '0.800',
  } as unknown as Partial<Agent>

  it('only exposes safe capability fields and hides prompt/model internals', () => {
    const publicCap = toAgentPublicCapabilities(agent)
    expect(publicCap).not.toBeNull()
    expect(publicCap).toMatchObject({
      prologue: '你好',
      suggestedQuestions: ['问题一'],
      defaultUserInputType: 'text',
      botMode: 1,
      voiceCallClosed: true,
    })
    expect(publicCap?.plugins[0]?.tools).toEqual([{ name: 'search', description: '搜索' }])
    expect(JSON.stringify(publicCap)).not.toContain('不应公开的提示词')
    expect(JSON.stringify(publicCap)).not.toContain('0.800')
  })

  it('returns null for a legacy agent with no capability fields', () => {
    expect(toAgentPublicCapabilities({} as Partial<Agent>)).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
