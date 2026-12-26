// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { describe, expect, it } from 'vitest'
import { discoverMarkdownAgents, parseMarkdownAgent } from '../src/personas/markdown-agents.js'
import {
  PERSONAS,
  applyPersona,
  buildMarkdownPersonaConfigs,
  createSubagentTool,
  type PersonaConfig,
} from '../src/tools/subagent.js'
import type { Tool } from '../src/tools/index.js'

function makeTool(name: string): Tool {
  return {
    name,
    description: `${name} tool`,
    parameters: {},
    required: [],
    execute: async () => ({ success: true, output: '' }),
  }
}

function makeDefinition(overrides: Partial<Parameters<typeof buildMarkdownPersonaConfigs>[0][number]> = {}) {
  const parsed = parseMarkdownAgent(
    `---\nname: security-reviewer\ndescription: 安全审查\ntools: [read_file, grep]\nblocked-tools: [write_file]\nmax-iterations: 8\n---\n你是安全审查专家。`,
  )
  if (!parsed.ok) throw new Error(parsed.errors.join(';'))
  return { ...parsed.agent, ...overrides }
}

function personaEnumOf(tool: Tool): string[] | undefined {
  const parameters = tool.parameters as { persona?: { enum?: string[] } }
  return parameters.persona?.enum
}

describe('buildMarkdownPersonaConfigs', () => {
  it('字段逐项映射为 PersonaConfig；与内置角色同名被 skipped', () => {
    const built = buildMarkdownPersonaConfigs([
      makeDefinition(),
      makeDefinition({ name: 'researcher' }),
    ])
    expect(built.personas['security-reviewer']).toEqual({
      allowedTools: ['read_file', 'grep'],
      blockedTools: ['write_file'],
      systemPrompt: '你是安全审查专家。',
      maxIterations: 8,
    })
    expect(built.skipped).toHaveLength(1)
    expect(built.skipped[0]!.name).toBe('researcher')
    // 内置 PERSONAS 常量本体不被改写
    expect(Object.keys(PERSONAS)).toEqual(['researcher', 'coder', 'reviewer', 'planner', 'general'])
  })

  it('model 字段透传进 PersonaConfig', () => {
    const built = buildMarkdownPersonaConfigs([makeDefinition({ model: 'auto' })])
    expect(built.personas['security-reviewer']!.model).toBe('auto')
  })
})

describe('createSubagentTool 动态 persona', () => {
  it('未提供 markdownPersonas 时 persona 枚举与旧版完全一致（零回归）', () => {
    const tool = createSubagentTool({ modelId: 'm', apiUrl: 'http://localhost', workspacePath: '/tmp' })
    expect(personaEnumOf(tool)).toEqual(['researcher', 'coder', 'reviewer', 'planner', 'general'])
  })

  it('提供 markdownPersonas 后 persona 枚举追加自定义角色', () => {
    const { personas } = buildMarkdownPersonaConfigs([makeDefinition()])
    const tool = createSubagentTool({
      modelId: 'm',
      apiUrl: 'http://localhost',
      workspacePath: '/tmp',
      markdownPersonas: personas,
    })
    expect(personaEnumOf(tool)).toEqual([
      'researcher',
      'coder',
      'reviewer',
      'planner',
      'general',
      'security-reviewer',
    ])
  })

  it('未知 persona 直接返回可读错误并列出可用角色（不进入子代理装配）', async () => {
    const { personas } = buildMarkdownPersonaConfigs([makeDefinition()])
    const tool = createSubagentTool({
      modelId: 'm',
      apiUrl: 'http://localhost',
      workspacePath: '/tmp',
      markdownPersonas: personas,
    })
    const result = await tool.execute(
      { task: '审查', persona: 'no-such-persona' },
      {} as never,
    )
    expect(result.success).toBe(false)
    expect(result.error ?? '').toContain('未知 persona')
    expect(result.error ?? '').toContain('security-reviewer')
  })
})

describe('整条链路：.ihui/agents/*.md → discover → build → dispatch_subagent schema', () => {
  it('工作区放一个 Markdown 角色文件，工具 persona 枚举里就能看到它', () => {
    const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-agents-wire-'))
    try {
      const agentsDir = path.join(workspace, '.ihui', 'agents')
      fs.mkdirSync(agentsDir, { recursive: true })
      fs.writeFileSync(
        path.join(agentsDir, 'security-reviewer.md'),
        '---\nname: security-reviewer\ndescription: 安全审查\ntools: [read_file, grep]\n---\n你是安全审查专家。',
        'utf-8',
      )
      const discovered = discoverMarkdownAgents([workspace])
      expect(discovered.diagnostics).toEqual([])
      const { personas } = buildMarkdownPersonaConfigs(discovered.agents)
      const tool = createSubagentTool({
        modelId: 'm',
        apiUrl: 'http://localhost',
        workspacePath: workspace,
        markdownPersonas: personas,
      })
      expect(personaEnumOf(tool)).toContain('security-reviewer')
      expect(personas['security-reviewer']!.systemPrompt).toBe('你是安全审查专家。')
    } finally {
      fs.rmSync(workspace, { recursive: true, force: true })
    }
  })
})

describe('setupAgentTools 真实装配点接线', () => {
  it('工作区 .ihui/agents/*.md 被装配进 dispatch_subagent 的 persona 枚举', async () => {
    const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-agents-setup-'))
    const envKeys = ['IHUI_CLI_SESSIONS_DIR', 'IHUI_CLI_TURNS_DIR', 'IHUI_CLI_GOALS_DIR'] as const
    const savedEnv = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]))
    process.env.IHUI_CLI_SESSIONS_DIR = path.join(workspace, 'sessions')
    process.env.IHUI_CLI_TURNS_DIR = path.join(workspace, 'turns')
    process.env.IHUI_CLI_GOALS_DIR = path.join(workspace, 'goals')
    try {
      const agentsDir = path.join(workspace, '.ihui', 'agents')
      fs.mkdirSync(agentsDir, { recursive: true })
      fs.writeFileSync(
        path.join(agentsDir, 'code-reviewer.md'),
        '---\nname: code-reviewer\ndescription: 代码审查\ntools: [read_file, grep]\n---\n你是代码审查专家。',
        'utf-8',
      )
      const { setupAgentTools } = await import('../src/commands/agent.js')
      const { getTool } = await import('../src/tools/index.js')
      await setupAgentTools({
        workspacePath: workspace,
        silent: true,
        subagentParent: { modelId: 'm', apiUrl: 'http://localhost:8803' },
      } as never)
      const tool = getTool('dispatch_subagent')
      expect(tool).toBeTruthy()
      const enumList =
        (tool!.parameters as { persona?: { enum?: string[] } }).persona?.enum ?? []
      expect(enumList).toContain('code-reviewer')
      // 内置角色与旧版顺序不变
      expect(enumList.slice(0, 5)).toEqual(['researcher', 'coder', 'reviewer', 'planner', 'general'])
    } finally {
      for (const k of envKeys) {
        const prev = savedEnv[k]
        if (prev === undefined) delete process.env[k]
        else process.env[k] = prev
      }
      fs.rmSync(workspace, { recursive: true, force: true })
    }
  })
})

describe('applyPersona 支持动态角色表', () => {
  it('Markdown 角色的 allowedTools / blockedTools 生效', () => {
    const names = ['read_file', 'grep', 'write_file', 'run_command']
    const tools = names.map(makeTool)
    const extra: Record<string, PersonaConfig> = {
      'security-reviewer': {
        allowedTools: ['read_file', 'grep', 'write_file'],
        blockedTools: ['write_file'],
        systemPrompt: 'x',
      },
    }
    const filtered = applyPersona(tools, 'security-reviewer' as never, extra)
    expect(filtered.map((t) => t.name)).toEqual(['read_file', 'grep'])
  })

  it('未传动态表时内置角色行为不变', () => {
    const tools = ['read_file', 'write_file'].map(makeTool)
    expect(applyPersona(tools, 'researcher').map((t) => t.name)).toEqual(['read_file'])
  })

  it('未知 persona 不再崩溃（原样返回工具表，由调用方前置校验拦截）', () => {
    const tools = ['read_file'].map(makeTool)
    expect(applyPersona(tools, 'nobody' as never, {}).map((t) => t.name)).toEqual(['read_file'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
