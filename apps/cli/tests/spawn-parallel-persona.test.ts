// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { spawnParallelMock } = vi.hoisted(() => ({ spawnParallelMock: vi.fn() }))
vi.mock('../src/commands/subagent-collab.js', () => ({ spawnParallel: spawnParallelMock }))

import { createSpawnParallelTool, type PersonaConfig } from '../src/tools/subagent.js'
import { runAgent } from '../src/commands/agent.js'

function customPersonas(overrides: Partial<PersonaConfig> = {}): Record<string, PersonaConfig> {
  return {
    'security-reviewer': {
      systemPrompt: '你是安全审查专家。',
      allowedTools: ['read_file'],
      maxIterations: 8,
      model: 'persona-model',
      ...overrides,
    },
  }
}

function parallelPersonaEnum(tool: ReturnType<typeof createSpawnParallelTool>): string[] | undefined {
  const parameters = tool.parameters as {
    requests?: { items?: { properties?: { persona?: { enum?: string[] } } } }
  }
  return parameters.requests?.items?.properties?.persona?.enum
}

function workspaceTemp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-spawn-persona-'))
}

afterEach(() => {
  spawnParallelMock.mockReset()
  vi.restoreAllMocks()
})

describe('spawn_parallel 动态 persona', () => {
  it('schema 枚举追加 Markdown 动态角色', () => {
    const tool = createSpawnParallelTool({
      modelId: 'parent-model',
      apiUrl: 'http://localhost:8803',
      workspacePath: os.tmpdir(),
      markdownPersonas: customPersonas(),
    })
    expect(parallelPersonaEnum(tool)).toEqual([
      'researcher',
      'coder',
      'reviewer',
      'planner',
      'general',
      'security-reviewer',
    ])
  })

  it('未知 persona 在 spawn 前直接拒收并列出可用角色', async () => {
    const tool = createSpawnParallelTool({
      modelId: 'parent-model',
      apiUrl: 'http://localhost:8803',
      workspacePath: os.tmpdir(),
      markdownPersonas: customPersonas(),
    })
    const result = await tool.execute(
      { requests: [{ persona: 'no-such-persona', task: '审查' }] },
      {} as never,
    )
    expect(result.success).toBe(false)
    expect(result.error ?? '').toContain('未知 persona')
    expect(result.error ?? '').toContain('security-reviewer')
    expect(spawnParallelMock).not.toHaveBeenCalled()
  })

  it('请求缺省 model / maxIterations 时沿用角色配置', async () => {
    const workspace = workspaceTemp()
    try {
      spawnParallelMock.mockResolvedValue([{ subagentId: 'sa-1', status: 'completed', pid: 123 }])
      const tool = createSpawnParallelTool({
        modelId: 'parent-model',
        apiUrl: 'http://localhost:8803',
        workspacePath: workspace,
        markdownPersonas: customPersonas(),
      })
      const result = await tool.execute(
        { requests: [{ persona: 'security-reviewer', task: '审查' }] },
        {} as never,
      )
      expect(result.success).toBe(true)
      const [requests] = spawnParallelMock.mock.calls[0] as [Array<Record<string, unknown>>]
      expect(requests[0]).toMatchObject({
        persona: 'security-reviewer',
        model: 'persona-model',
        maxIterations: 8,
      })
    } finally {
      fs.rmSync(workspace, { recursive: true, force: true })
    }
  })

  it('显式 model / maxIterations 覆盖角色默认，预算轮次仍收口', async () => {
    const workspace = workspaceTemp()
    try {
      spawnParallelMock.mockResolvedValue([{ subagentId: 'sa-2', status: 'completed', pid: 456 }])
      const tool = createSpawnParallelTool({
        modelId: 'parent-model',
        apiUrl: 'http://localhost:8803',
        workspacePath: workspace,
        markdownPersonas: customPersonas(),
      })
      const result = await tool.execute(
        {
          requests: [
            {
              persona: 'security-reviewer',
              task: '审查',
              model: 'explicit-model',
              maxIterations: 12,
              budget: { maxTurns: 3 },
            },
          ],
        },
        {} as never,
      )
      expect(result.success).toBe(true)
      const [requests] = spawnParallelMock.mock.calls[0] as [Array<Record<string, unknown>>]
      expect(requests[0]).toMatchObject({
        model: 'explicit-model',
        maxIterations: 3,
      })
    } finally {
      fs.rmSync(workspace, { recursive: true, force: true })
    }
  })
})

describe('worker 进程消费 persona', () => {
  it('worker-entry 从 start 消息取 persona 并透传给 runAgent', () => {
    const here = path.dirname(fileURLToPath(import.meta.url))
    const source = fs.readFileSync(path.join(here, '../src/subagents/worker-entry.ts'), 'utf8')
    expect(source).toMatch(/const \{[^}]*\bpersona\b[^}]*\} = msg/)
    expect(source).toMatch(/runAgent\(\{\s*prompt,\s*persona,/)
  })

  it('runAgent 遇到未知 persona 返回错误且不发起模型调用', async () => {
    const workspace = workspaceTemp()
    const envKeys = ['IHUI_CLI_SESSIONS_DIR', 'IHUI_CLI_TURNS_DIR', 'IHUI_CLI_GOALS_DIR'] as const
    const savedEnv = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]))
    process.env.IHUI_CLI_SESSIONS_DIR = path.join(workspace, 'sessions')
    process.env.IHUI_CLI_TURNS_DIR = path.join(workspace, 'turns')
    process.env.IHUI_CLI_GOALS_DIR = path.join(workspace, 'goals')
    const writeSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true)
    try {
      const result = await runAgent({
        prompt: 'hi',
        modelId: 'm',
        workspacePath: workspace,
        apiUrl: 'http://127.0.0.1:1',
        maxIterations: 1,
        jsonMode: true,
        persona: 'no-such-persona',
      })
      expect(result.stopReason).toBe('error')
      expect(result.assistantText).toBe('')
      const written = writeSpy.mock.calls.map((call) => String(call[0])).join('')
      expect(written).toContain('未知 persona')
    } finally {
      writeSpy.mockRestore()
      for (const k of envKeys) {
        const prev = savedEnv[k]
        if (prev === undefined) delete process.env[k]
        else process.env[k] = prev
      }
      fs.rmSync(workspace, { recursive: true, force: true })
    }
  })
})
