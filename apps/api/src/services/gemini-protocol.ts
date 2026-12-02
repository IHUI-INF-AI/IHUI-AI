// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Gemini 协议入站转换层(2026-09-13 立,纯函数零依赖)。
 *
 * 职责:Gemini generateContent 格式 ↔ OpenAI chat 格式双向适配,
 * 供 routes/v1-gemini.ts 复用 v1 公开链路(渠道 failover + 两段式计费)。
 * 本模块只做协议转换,不做鉴权/计费/转发(那些在路由层与共享核内)。
 *
 * 覆盖面(第四十一轮起已含工具调用):
 * - 入站:contents[].role(user/model)+parts[].text、systemInstruction、
 *   generationConfig{temperature,maxOutputTokens,topP,topK}、
 *   tools[].functionDeclarations[]、toolConfig.functionCallingConfig.mode、
 *   历史 functionCall / functionResponse(无 id,靠 name 顺序配对,见 gemini-tool-bridge)
 * - 出站:candidates[].content.parts[](text | functionCall)、finishReason、
 *   usageMetadata{promptTokenCount,candidatesTokenCount,totalTokenCount}
 * - 不支持部分:inlineData 多模态(跳过该 part)
 */
import { z } from 'zod'
import type { V1ChatCompletionResponse } from '@ihui/types'
import {
  geminiContentsToChatMessages,
  geminiToolsToOpenAi,
  openAiToolCallsToGeminiParts,
  type GeminiPart,
  type SchemaNote,
} from './gemini-tool-bridge.js'

// =============================================================================
// 入站 schema
// =============================================================================

const geminiPartSchema = z
  .object({
    text: z.string().optional(),
    inlineData: z.unknown().optional(),
    functionCall: z.unknown().optional(),
    functionResponse: z.unknown().optional(),
  })
  .passthrough()

const geminiContentSchema = z
  .object({
    role: z.string().optional(),
    parts: z
      .union([z.array(z.union([geminiPartSchema, z.string(), z.null()])), z.string(), z.null()])
      .optional(),
  })
  .passthrough()

export const geminiRequestSchema = z
  .object({
    contents: z.array(geminiContentSchema).optional(),
    systemInstruction: geminiContentSchema.optional(),
    generationConfig: z
      .object({
        temperature: z.number().min(0).max(2).optional(),
        maxOutputTokens: z.number().int().positive().optional(),
        topP: z.number().min(0).max(1).optional(),
        topK: z.number().int().positive().optional(),
      })
      .passthrough()
      .optional(),
    // 第四十一轮:工具声明与调用配置(此前完全忽略,function calling 在协议边界断链)
    tools: z.array(z.unknown()).optional(),
    toolConfig: z.unknown().optional(),
  })
  .passthrough()

export type GeminiRequest = z.infer<typeof geminiRequestSchema>

/** 一条 chat 侧消息(含工具回环需要的两个字段) */
export interface ChatCoreMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  tool_calls?: Array<{ id: string; type: 'function'; function: { name: string; arguments: string } }>
  tool_call_id?: string
}

/** Gemini → chat 转换后的请求体(与 v1-public chatCompletionSchema 形状对齐) */
export interface ChatCoreBody {
  model: string
  messages: ChatCoreMessage[]
  stream: boolean
  temperature?: number
  maxTokens?: number
  stream_options: undefined
  response_format: undefined
  seed: undefined
  /** OpenAI 形状的工具声明(已由 Gemini functionDeclarations 规整) */
  tools?: unknown[]
  tool_choice?: unknown
  parallel_tool_calls?: boolean
  /** 降级/配对过程中丢掉了什么(可观测面,不影响请求) */
  toolNotes?: SchemaNote[]
}

/** 单条 content 的 parts 提取文本(字符串/数组/null 容错;inlineData 多模态 part 跳过) */
function extractPartsText(content: z.infer<typeof geminiContentSchema>): string {
  const parts = content.parts
  if (typeof parts === 'string') return parts
  if (!Array.isArray(parts)) return ''
  const texts: string[] = []
  for (const part of parts) {
    if (typeof part === 'string') {
      texts.push(part)
    } else if (part && typeof part === 'object' && typeof part.text === 'string') {
      texts.push(part.text)
    }
    // inlineData / functionCall 等 part:本轮不支持,静默跳过
  }
  return texts.join('\n')
}

/**
 * Gemini toolConfig.functionCallingConfig.mode → OpenAI tool_choice。
 *
 * 三家语义对不上，这里是**唯一**映射点：
 *   AUTO   = 模型自己决定     → 'auto'
 *   ANY    = 必须调用某个工具 → 'required'（不是 'auto'；写成 auto 等于把约束放空）
 *   NONE   = 不许调用         → 'none'
 * 同时 Gemini 的 allowedFunctionNames 映射到 OpenAI 的 `{type:'function',function:{name}}`。
 */
function mapToolConfig(toolConfig: unknown): unknown {
  if (!toolConfig || typeof toolConfig !== 'object') return undefined
  const cfg = (toolConfig as Record<string, unknown>)['functionCallingConfig']
  if (!cfg || typeof cfg !== 'object') return undefined
  const fcc = cfg as Record<string, unknown>
  const modeRaw = typeof fcc['mode'] === 'string' ? (fcc['mode'] as string).toUpperCase() : ''
  const allowed = Array.isArray(fcc['allowedFunctionNames']) ? (fcc['allowedFunctionNames'] as unknown[]) : []
  const firstAllowed = typeof allowed[0] === 'string' ? (allowed[0] as string) : undefined

  if (modeRaw === 'ANY') {
    if (allowed.length === 1 && firstAllowed) {
      return { type: 'function', function: { name: firstAllowed } }
    }
    return 'required'
  }
  if (modeRaw === 'NONE') return 'none'
  if (modeRaw === 'AUTO') return 'auto'
  return undefined
}

/**
 * Gemini generateContent 请求 → OpenAI chat 请求体。
 * 返回 { ok:false, message } 表示无法转换(如无任何有效内容)。
 */
export function geminiToChatBody(
  model: string,
  gemini: GeminiRequest,
): { ok: true; body: ChatCoreBody } | { ok: false; message: string } {
  const messages: ChatCoreMessage[] = []

  // systemInstruction → system message
  if (gemini.systemInstruction) {
    const sys = extractPartsText(gemini.systemInstruction).trim()
    if (sys) messages.push({ role: 'system', content: sys })
  }

  // contents → user/assistant/tool 消息(role 'model' → 'assistant';历史里的
  // functionCall/functionResponse 由桥层按 name 顺序配对,配不上就降级成文本)
  const converted = geminiContentsToChatMessages(gemini.contents ?? [])
  messages.push(...converted.messages)

  if (messages.length === 0) {
    return { ok: false, message: 'contents is empty or has no text parts' }
  }

  // tools:functionDeclarations → OpenAI tools(schema 规整,不丢信息)
  const toolNotes: SchemaNote[] = [...converted.notes]
  let tools: unknown[] | undefined
  if (Array.isArray(gemini.tools) && gemini.tools.length > 0) {
    const convertedTools = geminiToolsToOpenAi(gemini.tools)
    toolNotes.push(...convertedTools.notes)
    if (convertedTools.tools.length > 0) tools = convertedTools.tools
  }

  const cfg = gemini.generationConfig
  return {
    ok: true,
    body: {
      model,
      messages,
      stream: false, // 由路由层按 action 覆写
      temperature: cfg?.temperature,
      maxTokens: cfg?.maxOutputTokens,
      stream_options: undefined,
      response_format: undefined,
      seed: undefined,
      ...(tools ? { tools } : {}),
      ...(mapToolConfig(gemini.toolConfig) !== undefined
        ? { tool_choice: mapToolConfig(gemini.toolConfig) }
        : {}),
      ...(toolNotes.length > 0 ? { toolNotes } : {}),
    },
  }
}

// =============================================================================
// 出站转换
// =============================================================================

/** OpenAI finish_reason → Gemini finishReason(其余一律 STOP) */
export function mapFinishReason(finishReason: string | null | undefined): string {
  if (finishReason === 'length') return 'MAX_TOKENS'
  if (finishReason === 'content_filter') return 'SAFETY'
  return 'STOP'
}

/** HTTP 状态 → Gemini error.status 字符串 */
export function mapGeminiErrorStatus(status: number): string {
  if (status === 400) return 'INVALID_ARGUMENT'
  if (status === 401 || status === 403) return 'PERMISSION_DENIED'
  if (status === 402 || status === 429) return 'RESOURCE_EXHAUSTED'
  if (status === 404) return 'NOT_FOUND'
  if (status === 503 || status === 504) return 'UNAVAILABLE'
  return 'INTERNAL'
}

/** OpenAI 错误响应体({code,message} 或 {error:{message}})→ Gemini error body */
export function openAiErrorToGemini(
  status: number,
  body: unknown,
): { error: { code: number; message: string; status: string } } {
  let message = 'upstream error'
  if (body && typeof body === 'object') {
    const b = body as Record<string, unknown>
    if (typeof b['message'] === 'string') message = b['message']
    else if (b['error'] && typeof b['error'] === 'object') {
      const e = b['error'] as Record<string, unknown>
      if (typeof e['message'] === 'string') message = e['message']
    }
  }
  return { error: { code: status, message, status: mapGeminiErrorStatus(status) } }
}

/** Gemini 流式/非流式共用的 usageMetadata 形状 */
export interface GeminiUsageMetadata {
  promptTokenCount: number
  candidatesTokenCount: number
  totalTokenCount: number
}

/**
 * OpenAI chat.completion(非流式)→ Gemini generateContent 响应。
 *
 * 第四十一轮:上游 `message.tool_calls` 必须落成 `parts[].functionCall`。
 * 此前这里只取 content,工具调用在出站边界被吃掉——客户端看到一段"模型什么都没做"的
 * 空文本,而事实上它想调工具。
 *
 * 有 tool_calls 时 text 仍保留(模型可能边说边调);两者都没有时才回一个空 text part,
 * 否则 `content.parts` 是空数组,部分 Gemini SDK 会判非法响应。
 */
export function chatToGeminiResponse(result: V1ChatCompletionResponse): {
  candidates: Array<{
    content: { parts: GeminiPart[]; role: 'model' }
    finishReason: string
    index: number
  }>
  usageMetadata: GeminiUsageMetadata
  modelVersion: string
  toolNotes?: SchemaNote[]
} {
  const choice = result.choices[0]
  const message = choice?.message as unknown as {
    content?: string
    tool_calls?: unknown
  }
  const text = typeof message?.content === 'string' ? message.content : ''
  const converted = openAiToolCallsToGeminiParts(message?.tool_calls)

  const parts: GeminiPart[] = []
  if (text) parts.push({ text })
  parts.push(...converted.parts)
  if (parts.length === 0) parts.push({ text: '' })

  const promptTokens = result.usage?.prompt_tokens ?? 0
  const completionTokens = result.usage?.completion_tokens ?? 0
  return {
    candidates: [
      {
        content: { parts, role: 'model' },
        finishReason: mapFinishReason(choice?.finish_reason),
        index: 0,
      },
    ],
    usageMetadata: {
      promptTokenCount: promptTokens,
      candidatesTokenCount: completionTokens,
      totalTokenCount: result.usage?.total_tokens ?? promptTokens + completionTokens,
    },
    modelVersion: result.model,
    ...(converted.notes.length > 0 ? { toolNotes: converted.notes } : {}),
  }
}

/** Gemini 流式文本 chunk(SSE data 载荷) */
export function geminiStreamChunk(
  text: string,
  model: string,
): {
  candidates: Array<{ content: { parts: Array<{ text: string }>; role: 'model' }; index: number }>
  modelVersion: string
} {
  return {
    candidates: [{ content: { parts: [{ text }], role: 'model' }, index: 0 }],
    modelVersion: model,
  }
}

/**
 * 流式工具调用 chunk：Gemini 的 `functionCall.args` 是**完整对象**，没有增量协议，
 * 所以这里一次性把收尾时拼好的 parts 发出去（可以多个，Gemini 允许一个 chunk 多 part）。
 */
export function geminiStreamPartsChunk(
  parts: GeminiPart[],
  model: string,
): {
  candidates: Array<{ content: { parts: GeminiPart[]; role: 'model' }; index: number }>
  modelVersion: string
} {
  return {
    candidates: [{ content: { parts, role: 'model' }, index: 0 }],
    modelVersion: model,
  }
}

/** 流式收尾 chunk(空 content + finishReason + usageMetadata) */
export function geminiStreamFinalChunk(
  model: string,
  usage: GeminiUsageMetadata,
): {
  candidates: Array<{ content: { role: 'model' }; finishReason: string; index: number }>
  usageMetadata: GeminiUsageMetadata
  modelVersion: string
} {
  return {
    candidates: [{ content: { role: 'model' }, finishReason: 'STOP', index: 0 }],
    usageMetadata: usage,
    modelVersion: model,
  }
}

/** Gemini ListModels 条目(v1beta/models) */
export function toGeminiModelEntry(
  modelId: string,
  displayName: string,
): {
  name: string
  displayName: string
  supportedGenerationMethods: string[]
} {
  return {
    name: `models/${modelId}`,
    displayName,
    supportedGenerationMethods: ['generateContent', 'streamGenerateContent', 'countTokens'],
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
