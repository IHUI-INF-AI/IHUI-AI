// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { afterEach, describe, expect, it, vi } from 'vitest'
import { executeWorkflowTask } from '../src/services/workflow-task-executor.js'

const TOKEN = 'test-user-token'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('workflow-task-executor', () => {
  it('echo 步骤返回输入内容', async () => {
    const result = await executeWorkflowTask(
      { name: '回显', type: 'echo', input: '你好' },
      { token: TOKEN },
    )
    expect(result.output).toEqual({ output: '你好' })
  })

  it('工具步骤解析 JSON 输入并调用 MCP 工具', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ ok: true, total: 3, action: 'overview' }))
    vi.stubGlobal('fetch', fetchMock)
    const result = await executeWorkflowTask(
      {
        name: '查公司能力',
        type: 'tool',
        input: JSON.stringify({
          tool: 'company_ops',
          arguments: { action: 'overview' },
        }),
      },
      { token: TOKEN },
    )
    expect(result.output).toEqual({ ok: true, total: 3, action: 'overview' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toContain('/api/mcp/tools/call')
    expect(init.headers).toMatchObject({ Authorization: `Bearer ${TOKEN}` })
    expect(JSON.parse(String(init.body))).toEqual({
      name: 'company_ops',
      arguments: { action: 'overview' },
    })
  })

  it('工具步骤返回 ok=false 时抛错', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ ok: false, error: '无权限' })),
    )
    await expect(
      executeWorkflowTask(
        { name: '调用失败', type: 'tool', input: { tool: 'company_ops', arguments: {} } },
        { token: TOKEN },
      ),
    ).rejects.toThrow(/无权限/)
  })

  it('技能步骤取模板、替换输入并调大模型', async () => {
    const requests: Array<{ url: string; body?: string }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        requests.push({ url, body: typeof init?.body === 'string' ? init.body : undefined })
        if (url.includes('/api/mcp/skills/')) {
          return jsonResponse({
            name: 'text-summary',
            prompt_template: '请总结：{input}',
          })
        }
        return jsonResponse({ content: '总结结果', model: 'free-model' })
      }),
    )
    const result = await executeWorkflowTask(
      {
        name: '总结',
        type: 'skill',
        input: { skill: 'text-summary', input: '今天完成了三件事' },
      },
      { token: TOKEN },
    )
    expect(result.output).toEqual({
      output: '总结结果',
      skill: 'text-summary',
      model: 'free-model',
    })
    const llmRequest = requests.find((r) => r.url.includes('/api/llm/complete'))
    expect(llmRequest?.body).toBeTruthy()
    const body = JSON.parse(llmRequest!.body!) as {
      messages: Array<{ role: string; content: string }>
    }
    expect(body.messages.at(-1)?.content).toBe('请总结：今天完成了三件事')
  })

  it('大模型步骤缺少提示词时抛错', async () => {
    await expect(
      executeWorkflowTask({ name: '空提示词', type: 'llm', input: '' }, { token: TOKEN }),
    ).rejects.toThrow(/缺少提示词/)
  })

  it('未知步骤类型明确报错', async () => {
    await expect(
      executeWorkflowTask({ name: '未知', type: 'magic', input: {} }, { token: TOKEN }),
    ).rejects.toThrow(/暂不支持/)
  })
})
