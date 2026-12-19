// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 本地模型 Provider 生态(Ollama / vLLM / openai-compatible)。
 *
 * 设计动机:CLI 的 LLM 调用统一走 @ihui/api-client 的 streamChat(SSE,POST {baseUrl}/ai/chat/stream)。
 * Ollama 与 vLLM 都暴露 OpenAI 兼容端点但不支持该自定义 SSE 协议,因此本模块提供一个
 * **OpenAI 兼容流式客户端**(fetch + SSE 解析),消息/工具协议与 streamChat 对齐,
 * 供 runToolLoop 在 provider==='ollama'/'openai-compatible' 时替换默认采样路径。
 *
 * 配置解析(resolveProviderSettings):
 *   - settings.provider === 'ollama' → baseUrl 默认 http://localhost:11434/v1
 *   - settings.provider === 'openai-compatible'(vLLM 等)→ 必须显式 provider.baseUrl
 *   - offline=true 且用户未显式配置 apiUrl → 强制指向本地 ollama(离线模式兜底)
 *
 * 零依赖:仅用 node fetch(Node >=20),不引入 openai SDK。
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import {
  isModelStreamIdleError,
  MODEL_STREAM_IDLE_CODE,
  raceStreamRead,
  resolveStreamIdleMs,
} from '@ihui/shared/utils/stream-idle';

import type { Settings } from '../commands/settings.js';

/** Ollama 默认端点(OpenAI 兼容层挂在 /v1 下) */
export const OLLAMA_DEFAULT_BASE_URL = 'http://localhost:11434/v1';
/** Ollama 原生 API 根(模型列表探测用 GET /api/tags) */
export const OLLAMA_NATIVE_ROOT = 'http://localhost:11434';

export type LocalProviderKind = 'ollama' | 'openai-compatible';

/** provider 解析结果 */
export interface ResolvedProvider {
  /** undefined = 沿用远端后端(apiUrl);'ollama'/'openai-compatible' = 本地直连 */
  kind?: LocalProviderKind;
  /** OpenAI 兼容 chat/completions 完整 URL(kind 存在时有效) */
  chatCompletionsUrl?: string;
  /** 本地默认模型名(kind 存在且 defaultModel 非占位 'default' 时用 defaultModel) */
  model?: string;
  /** OpenAI 兼容端点的 Bearer 凭据；从 IHUI_PROVIDER_API_KEY 读，不落 settings 文件。 */
  apiKey?: string;
}

/** 归一化 baseUrl:去尾部斜杠 */
function trimSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

/**
 * 从 Settings 解析本地 provider 配置。
 *
 * 规则(优先级从高到低):
 * 1. settings.provider 显式为 'ollama'/'openai-compatible' → 本地直连
 *    - ollama:baseUrl = settings.providerBaseUrl ?? OLLAMA_DEFAULT_BASE_URL
 *    - openai-compatible:baseUrl = settings.providerBaseUrl(必填,缺失返回 undefined 走远端)
 * 2. settings.offline === true 且无显式 apiUrl → 兜底为 ollama 默认端点
 * 3. 其他 → kind undefined(沿用远端后端 streamChat 路径,零回归)
 */
export function resolveProvider(settings: Settings): ResolvedProvider {
  // 2026-12-14 立(实证):无头自治会话以 SYSTEM 起,它的 ~ 是 systemprofile,
  // 读不到机主的 `~/.ihui/settings.json` —— 那边写着 provider=openai-compatible 也白写,
  // 会话照样回落平台通道(实测 `OpenAI 流式网络异常: All connection attempts failed`、0 token)。
  // 故补一条环境变量入口:`settings` 没显式指定时,认 IHUI_PROVIDER / IHUI_PROVIDER_BASE_URL。
  // 优先级仍在 settings 之下(显式配置赢了环境变量才符合"配置单源")。
  const envKind = String(process.env.IHUI_PROVIDER ?? '').trim();
  const explicit =
    settings.provider ??
    (envKind === 'ollama' || envKind === 'openai-compatible' ? (envKind as LocalProviderKind) : undefined);
  const offlineForcesLocal =
    settings.offline === true && !settings.apiUrl && !explicit;

  const kind: LocalProviderKind | undefined =
    explicit === 'ollama' || explicit === 'openai-compatible'
      ? explicit
      : offlineForcesLocal
        ? 'ollama'
        : undefined;

  if (!kind) return {};

  const base =
    settings.providerBaseUrl?.trim() ||
    (process.env.IHUI_PROVIDER_BASE_URL ?? '').trim() ||
    (kind === 'ollama' ? OLLAMA_DEFAULT_BASE_URL : '');
  // openai-compatible 缺 baseUrl 无法直连,降级走远端
  if (!base) return {};

  const model =
    settings.defaultModel && settings.defaultModel !== 'default'
      ? settings.defaultModel
      : kind === 'ollama'
        ? settings.localQwen?.modelName
        : undefined;

  return {
    kind,
    chatCompletionsUrl: `${trimSlash(base)}/chat/completions`,
    ...(model ? { model } : {}),
    ...(process.env.IHUI_PROVIDER_API_KEY ? { apiKey: process.env.IHUI_PROVIDER_API_KEY } : {}),
  };
}

// ==================== OpenAI 兼容流式客户端 ====================

export interface ChatCompletionMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
  tool_call_id?: string;
}

export interface OpenAiStreamOptions {
  /** chat/completions 完整 URL */
  url: string;
  model: string;
  messages: ChatCompletionMessage[];
  /** OpenAI 兼容端点的 Bearer 凭据（本地 vLLM 通常不需要）。 */
  apiKey?: string;
  /** 原生 tools schema(OpenAI function calling 格式,可选) */
  tools?: unknown[];
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
  /** 文本增量回调 */
  onDelta?: (delta: string) => void;
  /**
   * 工具入参逐片回调（2026-11-30，对齐 ai-service 的 `tool-call-args-delta`）。
   *
   * 立因：此前本地 provider 只在流结束后一次性 JSON.parse；参数很长时（写大文件、
   * 批量 patch）用户在整个生成期看不到任何东西，UI 也无法提前校验/提前拒绝。
   * 这里把每片 `delta.tool_calls[].function.arguments` 原样递出，累加态一并给，
   * 由上层决定「渐进渲染」还是「增量校验」——provider 自身不改执行时机。
   */
  onToolArgsDelta?: (delta: OpenAiToolArgsDelta) => void;
  /** 完整 tool_call 回调(流内聚合结束后触发) */
  onToolCall?: (call: { id: string; name: string; arguments: Record<string, unknown> }) => void;
  /** 请求超时毫秒(默认 120_000,本地推理可能较慢) */
  timeoutMs?: number;
  /**
   * G-693(2026-10-01 立)流**空闲**上限:连续这么多毫秒没收到任何字节即判流已死,
   * 抛 `code=MODEL_STREAM_IDLE`。与 `timeoutMs`(整条请求的**总**超时)分账,互不顶账 ——
   * 修复前只有总超时,于是一条"连接还开着但不再出字"的死流要吊满 120s 才失败。
   * 缺省 = `DEFAULT_STREAM_IDLE_MS`(120_000,与本仓 subagent 空闲档同值);
   * 传 `0` = 显式关闭空闲判据(回到只有总超时的形态,供冷启动加载大模型的场合用)。
   */
  idleTimeoutMs?: number;
}

/** 一片工具入参增量（provider 不改执行时机，只把事实递出）。 */
export interface OpenAiToolArgsDelta {
  /** tool_calls 的下标（同一条调用内多片共享同一 index） */
  index: number;
  id: string;
  name: string;
  /** 本片新增的 arguments 原文（可能为空串） */
  delta: string;
  /** 截至本片累积的 arguments 原文 */
  argsText: string;
  /**
   * 截至本片，`argsText` 是否已经是一个**完整可解析的 JSON 对象**。
   * 只做「以 } 结尾 + JSON.parse 成功」这一条廉价判据，不追求语义完整
   * （例如 `{"a":1}` 后面还可能跟着 `,"b":2}`，那时会自然变回 false 再变 true）。
   */
  argsComplete: boolean;
}

export interface OpenAiStreamResult {
  /** 聚合后的完整文本 */
  text: string;
  /** 聚合后的 tool_calls(arguments 已 JSON.parse,失败保留原始字符串于 error 路径) */
  toolCalls: Array<{ id: string; name: string; arguments: Record<string, unknown> }>;
  /** 结束原因:stop / tool_calls / length / abort / error */
  finishReason: string;
  /** 流内错误(网络/HTTP 错误也归入此字段,不抛出,与 sampleWithRetry 的 errMsg 语义对齐) */
  error?: string;
}

/**
 * 解析一行 SSE data(`data: {...}` → JSON;`data: [DONE]` → null)。
 * 非 data 行(:注释、event: 行)返回 undefined。
 */
function parseSseLine(line: string): unknown | '[DONE]' | undefined {
  const trimmed = line.trim();
  if (!trimmed.startsWith('data:')) return undefined;
  const payload = trimmed.slice(5).trim();
  if (payload === '[DONE]') return '[DONE]';
  try {
    return JSON.parse(payload);
  } catch {
    return undefined;
  }
}

/** tool_call 增量聚合:key = index,累加 function.name / arguments 片段 */
interface ToolCallAccumulator {
  id: string;
  name: string;
  args: string;
}

/**
 * 廉价"参数已完整"判据：以 `{` 开头、以 `}` 结尾，且 JSON.parse 得到对象。
 *
 * 只用于把「可渐进校验的时点」递给上层，不用于决定执行（执行仍等流结束）。
 * 中间态（如 `{"a":1` 再跟 `,"b":2}`）会先 false 后 true，属正常。
 */
function isCompleteJsonObject(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return false;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed);
  } catch {
    return false;
  }
}

/**
 * OpenAI 兼容流式 chat completion(GET 语义即 POST /chat/completions + stream:true)。
 *
 * 逐行解析 SSE,聚合 delta.content 与 delta.tool_calls(index 维度拼接),
 * 结束后把 tool_call arguments 字符串 JSON.parse 为对象。
 * 任何 HTTP/网络错误不抛出,统一以 { error } 返回(调用方按错误处理)。
 */
export async function streamOpenAiCompatible(
  opts: OpenAiStreamOptions,
): Promise<OpenAiStreamResult> {
  const empty: OpenAiStreamResult = { text: '', toolCalls: [], finishReason: 'error', error: '' };
  const acc: OpenAiStreamResult = { ...empty, toolCalls: [] };
  const toolAcc = new Map<number, ToolCallAccumulator>();
  let text = '';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 120_000);
  const externalAbort = () => controller.abort();
  opts.signal?.addEventListener('abort', externalAbort, { once: true });

  try {
    const body: Record<string, unknown> = {
      model: opts.model,
      messages: opts.messages,
      stream: true,
    };
    if (opts.tools?.length) body.tools = opts.tools;
    if (opts.temperature !== undefined) body.temperature = opts.temperature;
    if (opts.maxTokens !== undefined) body.max_tokens = opts.maxTokens;

    // 2026-11-27:本地 provider 原先不带鉴权头,只能连无鉴权的 Ollama。号池 relay 的
    // OpenAI 兼容端点要求 Bearer(ihui_xxx.sk_xxx 单凭据),故按 IHUI_API_KEY 注入。
    const apiKey = opts.apiKey?.trim() || process.env.IHUI_API_KEY?.trim();
    const resp = await fetch(opts.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!resp.ok || !resp.body) {
      const detail = await resp.text().catch(() => '');
      return { ...acc, error: `请求失败（${resp.status}）${detail ? ': ' + detail.slice(0, 200) : ''}` };
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let streamEnded = false;
    // F-128:单行解析/聚合抽成局部函数 —— 循环内(按 \n 切出的行)与流结束后的
    // "无换行尾行"共用同一份逻辑,避免两条路径漂移。返回 true = 收到 [DONE]。
    const dispatchLine = (line: string): boolean => {
      const parsed = parseSseLine(line);
      if (parsed === '[DONE]') return true;
      if (parsed === undefined || typeof parsed !== 'object') return false;
      const chunk = parsed as {
        choices?: Array<{
          delta?: {
            content?: string;
            tool_calls?: Array<{
              index?: number;
              id?: string;
              function?: { name?: string; arguments?: string };
            }>;
          };
          finish_reason?: string | null;
        }>;
      };
      const choice = chunk.choices?.[0];
      if (!choice) return false;
      if (typeof choice.delta?.content === 'string' && choice.delta.content) {
        text += choice.delta.content;
        opts.onDelta?.(choice.delta.content);
      }
      for (const tc of choice.delta?.tool_calls ?? []) {
        const idx = tc.index ?? 0;
        const cur = toolAcc.get(idx) ?? { id: '', name: '', args: '' };
        if (tc.id) cur.id = tc.id;
        if (tc.function?.name) cur.name += tc.function.name;
        if (tc.function?.arguments) cur.args += tc.function.arguments;
        toolAcc.set(idx, cur);
        // 逐片递出（2026-11-30）：参数再长，上层也能渐进渲染/提前校验；
        // 只带 id/name（arguments 为空串）的首片不发，避免上层收到空事件。
        if (tc.function?.arguments) {
          opts.onToolArgsDelta?.({
            index: idx,
            id: cur.id,
            name: cur.name,
            delta: tc.function.arguments,
            argsText: cur.args,
            argsComplete: isCompleteJsonObject(cur.args),
          });
        }
      }
      if (choice.finish_reason) acc.finishReason = choice.finish_reason;
      return false;
    };
    // G-693:空闲判据与总超时分离 —— 每次 read 各起一个期限(收到任何字节即重置),
    // 总超时仍由上面的 controller.timer 管。0 = 关闭(逐字回退到改动前的"只等 read")。
    const idleMs = resolveStreamIdleMs(opts.idleTimeoutMs);
    // 防御:mock/异常实现下 read() 可能返回 { value: undefined, done: false },避免死循环撑爆内存
    for (;;) {
      const { value, done: streamDone } = await raceStreamRead(reader.read(), {
        idleMs,
        signal: opts.signal,
        label: 'provider/local',
      });
      if (streamDone || streamEnded) break;
      if (!value) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 1);
        if (dispatchLine(line)) { streamEnded = true; break; }
      }
    }
    // F-128:最终 flush —— TextDecoder 的 stream:true 会把跨 chunk 断开的多字节 UTF-8
    // 残字节留在内部,不补一次 decode() 就会丢尾字符;buffer 余量(上游省略末尾 \n 时的
    // 最后一条 data 行,常含 finish_reason / tool_calls.arguments 尾段)按最后一行派发。
    buffer += decoder.decode();
    if (!streamEnded && buffer.trim()) dispatchLine(buffer);

    const toolCalls: OpenAiStreamResult['toolCalls'] = [];
    for (const [, cur] of [...toolAcc.entries()].sort((a, b) => a[0] - b[0])) {
      let args: Record<string, unknown> = {};
      if (cur.args.trim()) {
        try {
          const parsedArgs: unknown = JSON.parse(cur.args);
          args = parsedArgs && typeof parsedArgs === 'object' && !Array.isArray(parsedArgs)
            ? (parsedArgs as Record<string, unknown>)
            : {};
        } catch {
          // arguments 不完整/非法 JSON:视为流错误(上层会当纯文本重试)
          return { ...acc, text, error: `tool_call arguments 解析失败: ${cur.args.slice(0, 120)}` };
        }
      }
      const call = { id: cur.id || `call_${toolCalls.length}`, name: cur.name, arguments: args };
      toolCalls.push(call);
      opts.onToolCall?.(call);
    }
    if (!acc.finishReason) acc.finishReason = toolCalls.length ? 'tool_calls' : 'stop';
    return { ...acc, text, toolCalls };
  } catch (e) {
    if (isModelStreamIdleError(e)) {
      // 空闲命中 = 连接"开着但不再送字节"。本函数按契约不抛错,统一以 { error } 返回,
      // 但必须把可识别 code 递出(否则上层只能拿文案判分支);顺手断掉连接,
      // 不让那条已经没指望的 reader 吊到总超时。取消命中不会走到这里(抛的是 signal.reason)。
      controller.abort();
      return {
        ...acc,
        text,
        finishReason: 'error',
        error: `${MODEL_STREAM_IDLE_CODE}: ${e.message}`,
      };
    }
    if (opts.signal?.aborted) return { ...acc, text, finishReason: 'abort', error: 'aborted' };
    if (controller.signal.aborted) return { ...acc, text, finishReason: 'abort', error: 'timeout' };
    return { ...acc, text, error: errorMessage(e) };
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', externalAbort);
  }
}

// ==================== Ollama 模型探测 ====================

/** GET {root}/api/tags 的模型名列表(Ollama 原生 API,离线模式下服务未启动时返回空数组) */
export async function listOllamaModels(
  baseUrl?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string[]> {
  // baseUrl 可能是 OpenAI 兼容端点(.../v1),/api/tags 挂在根上,需要剥离 /v1
  const root = trimSlash(baseUrl || OLLAMA_NATIVE_ROOT).replace(/\/v1$/, '');
  try {
    const resp = await fetchImpl(`${root}/api/tags`, { method: 'GET' });
    if (!resp.ok) return [];
    const data: unknown = await resp.json();
    if (data && typeof data === 'object' && Array.isArray((data as { models?: unknown }).models)) {
      return ((data as { models: Array<{ name?: unknown }> }).models)
        .map((m) => (typeof m?.name === 'string' ? m.name : ''))
        .filter(Boolean);
    }
    return [];
  } catch {
    return [];
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
