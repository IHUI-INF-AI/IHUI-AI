// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 工作流任务执行器(数据库工作流 /workflows 页面)。
 *
 * 与 ai-service 进程内 workflow_engine 分开：这里消费 API 的 workflow_tasks，
 * 以工作流属主身份调用 ai-service 的 LLM / Skill / MCP 工具能力。
 * 只负责“执行单步并返回结果或抛错”，状态落库由 workflow-runner-worker 负责。
 */
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { resolveDefaultChatModel } from '../utils/retired-providers.js'

export interface WorkflowTaskLike {
  name: string
  type: string
  input?: unknown
}

export interface ExecuteWorkflowTaskOptions {
  /** 工作流属主的短时 access token */
  token: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function strField(obj: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = obj[key]
    if (typeof value === 'string' && value.trim() !== '') return value
  }
  return undefined
}

function authHeaders(token: string, withContentType = true): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    ...(withContentType ? { 'Content-Type': 'application/json' } : {}),
  }
}

async function readJson(res: Response): Promise<unknown> {
  try {
    return await res.json()
  } catch {
    return null
  }
}

function errorTextOf(json: unknown, fallback: string): string {
  if (isRecord(json)) {
    const message = json.error_message ?? json.message ?? json.error ?? json.detail
    if (typeof message === 'string' && message.trim() !== '') return message
  }
  return fallback
}

async function completeLlm(
  token: string,
  messages: Array<{ role: string; content: string }>,
  model?: string,
): Promise<{ content: string; model: string }> {
  const res = await aiServiceFetch(null, '/api/llm/complete', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ model: model ?? resolveDefaultChatModel(), messages }),
    timeoutMs: 120_000,
  })
  const json = await readJson(res)
  if (!res.ok) {
    throw new Error(`大模型调用失败(${res.status}): ${errorTextOf(json, '上游无响应')}`)
  }
  if (isRecord(json) && json.error) {
    throw new Error(`大模型调用失败: ${errorTextOf(json, '未知错误')}`)
  }
  if (isRecord(json) && json.stub) {
    throw new Error('大模型处于占位模式，无法生成真实结果')
  }
  const content = isRecord(json) && typeof json.content === 'string' ? json.content : ''
  if (!content) throw new Error('大模型返回空内容')
  return {
    content,
    model: isRecord(json) && typeof json.model === 'string' ? json.model : (model ?? ''),
  }
}

function parseToolCallInput(
  input: unknown,
): { name: string; args: Record<string, unknown> } | null {
  let value: unknown = input
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return null
    if (trimmed.startsWith('{')) {
      try {
        value = JSON.parse(trimmed)
      } catch {
        return { name: trimmed, args: {} }
      }
    } else {
      return { name: trimmed, args: {} }
    }
  }
  if (!isRecord(value)) return null
  const name = strField(value, ['tool', 'toolName', 'name'])
  if (!name) return null
  const rawArgs = value.arguments ?? value.args ?? value.params ?? value.input ?? value.config
  if (isRecord(rawArgs)) return { name, args: rawArgs }
  if (typeof rawArgs === 'string' && rawArgs.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawArgs)
      if (isRecord(parsed)) return { name, args: parsed }
    } catch {
      // 非法 JSON 参数按空参数处理，由工具自身校验并返回明确错误
    }
  }
  return { name, args: {} }
}

async function callTool(
  token: string,
  name: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  const res = await aiServiceFetch(null, '/api/mcp/tools/call', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ name, arguments: args }),
    timeoutMs: 120_000,
  })
  const json = await readJson(res)
  if (!res.ok) {
    throw new Error(`工具 ${name} 调用失败(${res.status}): ${errorTextOf(json, '上游无响应')}`)
  }
  if (isRecord(json)) {
    if (json.ok === false || json.isError === true) {
      throw new Error(`工具 ${name} 执行失败: ${errorTextOf(json, '工具返回失败')}`)
    }
  }
  return json
}

/** 执行单个工作流步骤；失败抛出可读中文错误，由 worker 落库为 failed。 */
export async function executeWorkflowTask(
  task: WorkflowTaskLike,
  opts: ExecuteWorkflowTaskOptions,
): Promise<{ output: unknown }> {
  const type = (task.type || '').trim() || 'echo'
  const rawInput = task.input

  if (type === 'echo') {
    return {
      output: {
        output: typeof rawInput === 'string' ? rawInput : JSON.stringify(rawInput ?? null),
      },
    }
  }

  if (type === 'loop') {
    // 触发层已按 count 展开为多条 loop 任务，每条任务负责一次迭代。
    return { output: { iteration: true, input: rawInput ?? null } }
  }

  if (type === 'llm') {
    const obj = isRecord(rawInput) ? rawInput : null
    const prompt =
      typeof rawInput === 'string'
        ? rawInput
        : ((obj && strField(obj, ['prompt', 'input', 'content', 'message'])) ??
          JSON.stringify(rawInput ?? ''))
    const system = obj ? strField(obj, ['system', 'systemPrompt']) : undefined
    const model = obj ? strField(obj, ['model']) : undefined
    if (!prompt.trim()) throw new Error('大模型步骤缺少提示词')
    const messages = system
      ? [
          { role: 'system', content: system },
          { role: 'user', content: prompt },
        ]
      : [{ role: 'user', content: prompt }]
    const result = await completeLlm(opts.token, messages, model)
    return { output: { output: result.content, model: result.model } }
  }

  if (type === 'skill') {
    const obj = isRecord(rawInput) ? rawInput : null
    const skillName = obj ? strField(obj, ['skill', 'skillName', 'name']) : undefined
    if (!skillName) throw new Error('技能步骤缺少技能标识')
    const skillRes = await aiServiceFetch(
      null,
      `/api/mcp/skills/${encodeURIComponent(skillName)}`,
      {
        method: 'GET',
        headers: authHeaders(opts.token, false),
        timeoutMs: 30_000,
      },
    )
    const skillJson = await readJson(skillRes)
    if (!skillRes.ok) {
      throw new Error(`技能 ${skillName} 不存在或不可用(${skillRes.status})`)
    }
    let template = ''
    if (isRecord(skillJson)) {
      if (typeof skillJson.prompt_template === 'string') template = skillJson.prompt_template
      else if (isRecord(skillJson.data) && typeof skillJson.data.prompt_template === 'string') {
        template = skillJson.data.prompt_template
      }
    }
    if (!template.trim()) throw new Error(`技能 ${skillName} 缺少提示词模板`)
    const text =
      obj && (typeof obj.input === 'string' || typeof obj.prompt === 'string')
        ? String(obj.input ?? obj.prompt ?? '')
        : typeof rawInput === 'string'
          ? rawInput
          : JSON.stringify(rawInput ?? '')
    const prompt = template.replace(/\{\{\s*input\s*\}\}|\{\s*input\s*\}/g, text || '请处理')
    const result = await completeLlm(opts.token, [{ role: 'user', content: prompt }])
    return { output: { output: result.content, skill: skillName, model: result.model } }
  }

  if (type === 'tool') {
    const parsed = parseToolCallInput(rawInput)
    if (!parsed) throw new Error('工具步骤缺少工具名称')
    const result = await callTool(opts.token, parsed.name, parsed.args)
    return { output: result }
  }

  if (type === 'action') {
    // 条件分支旧数据可能把动作步骤记为 action；带工具名时按工具执行，否则记录动作内容。
    const parsed = parseToolCallInput(rawInput)
    if (parsed) {
      const result = await callTool(opts.token, parsed.name, parsed.args)
      return { output: result }
    }
    return { output: { action: rawInput ?? task.name } }
  }

  throw new Error(`暂不支持自动执行的步骤类型: ${type}`)
}
