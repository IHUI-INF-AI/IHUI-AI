import { describe, expect, it } from 'vitest'
import {
  AgentConfigRequestError,
  buildAgentConfigFiles,
  finalizeAgentConfigFile,
  normalizeGatewayUrl,
  normalizeKeyEnv,
} from '../src/services/relay-agent-config-files.js'

describe('网关 Agent 配置文件生成', () => {
  it('规范化 gateway 与 key_env 并拒绝非法值', () => {
    expect(normalizeGatewayUrl('http://nas.lan:3425/v1/')).toBe('http://nas.lan:3425')
    expect(normalizeGatewayUrl('https://gw.example.com/base/')).toBe('https://gw.example.com/base')
    expect(() => normalizeGatewayUrl('ftp://x')).toThrow(AgentConfigRequestError)
    expect(() => normalizeGatewayUrl('http://x?y=1')).toThrow(AgentConfigRequestError)
    expect(normalizeKeyEnv(' MAGPIE_KEY ')).toBe('MAGPIE_KEY')
    expect(() => normalizeKeyEnv('1-BAD')).toThrow(AgentConfigRequestError)
  })

  it('四种 Agent 后处理都不留临时 Key', () => {
    const sentinel = 'SENTINEL_XYZ'
    const opts = { gateway: 'http://nas.lan:3425', keyEnv: 'MAGPIE_KEY' }
    const codex = finalizeAgentConfigFile(
      'codex',
      'model = "p/m"\nmodel_provider = "ihui"\n\n[model_providers.ihui]\nbase_url = "http://nas.lan:3425/v1"\nenv_key = "IHUI_API_KEY"\n\n[auth]\napi_key = "SENTINEL_XYZ"\n',
      sentinel,
      opts,
    )
    expect(codex).toContain('env_key = "MAGPIE_KEY"')
    expect(codex).toContain('model_catalog_url = "http://nas.lan:3425/v1/codex/models"')
    expect(codex).not.toContain(sentinel)
    expect(codex).not.toContain('[auth]')

    const claude = finalizeAgentConfigFile(
      'claude-code',
      JSON.stringify({
        env: {
          ANTHROPIC_BASE_URL: 'http://nas.lan:3425/v1/anthropic',
          ANTHROPIC_API_KEY: sentinel,
        },
        model: 'p/m',
      }),
      sentinel,
      opts,
    )
    const claudeObj = JSON.parse(claude)
    expect(claudeObj.env.ANTHROPIC_API_KEY).toBeUndefined()
    expect(claudeObj.apiKeyHelper).toContain('process.env.MAGPIE_KEY')
    expect(claude).not.toContain(sentinel)

    const opencode = finalizeAgentConfigFile(
      'opencode',
      JSON.stringify({
        provider: {
          ihui: {
            options: { baseURL: 'http://nas.lan:3425/v1', apiKey: sentinel },
            models: { 'p/m': {} },
          },
        },
      }),
      sentinel,
      opts,
    )
    expect(JSON.parse(opencode).provider.ihui.options.apiKey).toBe('{env:MAGPIE_KEY}')
    expect(opencode).not.toContain(sentinel)

    const dsh = finalizeAgentConfigFile(
      'dsh',
      'llm-pi-ai:\n  providers:\n    ihui:\n      apiKeyEnv: "IHUI_API_KEY"\n',
      sentinel,
      opts,
    )
    expect(dsh).toContain('apiKeyEnv: "MAGPIE_KEY"')
    expect(dsh).not.toContain(sentinel)
  })

  it('真实调用既有生成器产出 codex 配置且临时目录已清理', () => {
    const res = buildAgentConfigFiles({
      agent: 'codex',
      gateway: 'http://nas.lan:3425',
      keyEnv: 'MAGPIE_KEY',
      model: 'provider/model',
    })
    expect(res.agent).toBe('codex')
    expect(res.model).toBe('provider/model')
    expect(res.files).toHaveLength(1)
    expect(res.files[0]!.path).toBe('.codex/config.toml')
    expect(res.files[0]!.content).toContain('env_key = "MAGPIE_KEY"')
    expect(res.files[0]!.content).toContain(
      'model_catalog_url = "http://nas.lan:3425/v1/codex/models"',
    )
    expect(res.files[0]!.content).not.toContain('SENTINEL')
    expect(res.files[0]!.content).not.toContain('[auth]')
    expect(res.files[0]!.mode).toBe('0644')
  })
})
