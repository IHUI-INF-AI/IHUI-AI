import { describe, expect, it } from 'vitest'
import { llmProtocolI18nKey, pickLlmTemplateConfig } from '../llm-templates'

const TEMPLATES = [
  {
    code: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com',
    apiFormat: 'openai_chat',
  },
  {
    code: 'anthropic',
    name: 'Anthropic',
    baseUrl: 'https://api.anthropic.com',
    apiFormat: 'anthropic_messages',
  },
  {
    code: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    apiFormat: 'openai_responses',
  },
  { code: 'custom', name: '自定义平台', baseUrl: '', apiFormat: 'openai_chat' },
]

describe('pickLlmTemplateConfig', () => {
  it('命中模板时整组返回厂商名、地址与协议', () => {
    expect(pickLlmTemplateConfig('anthropic', TEMPLATES)).toEqual({
      providerCode: 'anthropic',
      name: 'Anthropic',
      baseUrlOverride: 'https://api.anthropic.com',
      apiFormat: 'anthropic_messages',
    })
  })

  it('切换模板不会残留上一个模板的值', () => {
    const next = pickLlmTemplateConfig('custom', TEMPLATES)
    expect(next.name).toBe('自定义平台')
    expect(next.baseUrlOverride).toBe('')
    expect(next.apiFormat).toBe('openai_chat')
  })

  it('未知模板或未知协议回落为 OpenAI 兼容', () => {
    expect(pickLlmTemplateConfig('missing', TEMPLATES)).toEqual({
      providerCode: 'missing',
      name: '',
      baseUrlOverride: '',
      apiFormat: 'openai_chat',
    })
  })
})

describe('llmProtocolI18nKey', () => {
  it('映射到既有五语协议文案键', () => {
    expect(llmProtocolI18nKey('anthropic_messages')).toBe('protocolAnthropic')
    expect(llmProtocolI18nKey('openai_responses')).toBe('protocolOpenaiResponses')
    expect(llmProtocolI18nKey('openai_chat')).toBe('protocolOpenaiCompat')
    expect(llmProtocolI18nKey(undefined)).toBe('protocolOpenaiCompat')
  })
})
