// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Agent 内核 — 封装 setupAgentTools + runToolLoop,提供可被 HTTP/WS server 调用的纯函数式接口。
 *
 * 设计:AgentCore 持有 workspacePath/model/apiUrl 等 agent 配置,管理多个 session 状态,
 * sendMessage(text, onEvent) 流式推送 token/tool_call/tool_result/done 事件。
 * 不依赖任何 IO 层(console/http/ws),纯回调驱动,可被任意 client(HTTP/WS/TUI/ACP)复用。
 */

import { randomUUID } from 'node:crypto';
import { setBaseUrl, type ToolDeltaEvent } from '@ihui/api-client';
import type { PlanStep } from '@ihui/types';
import { registerCliTokenProvider } from '../lib/auth-refresh.js';
import type { ToolResultDisplaySource } from '@ihui/types';
import {
  createToolDeltaBridge,
  setupAgentTools,
  runToolLoop,
  type AgentStopReason,
  type ToolContext,
  type TokenUsage,
} from '../commands/agent.js';
import {
  createSession,
  saveSession,
  loadSession,
  listSessions,
  type Session,
} from '../commands/session.js';
import { lookupChatChannel, type ChatChannel } from '../commands/model-channel.js';
import type { PermissionMode } from '../tools/permissions.js';
import { createAuditedDangerGate } from '../tools/danger-gate-audit.js';
import {
  buildToolResultPersistence,
  type ToolResultPersistence,
} from '../tools/index.js';

export interface AgentCoreOptions {
  workspacePath: string;
  model: string;
  /** 启动模型所属通道;缺省由统一目录按 modelId 解析 */
  modelChannel?: ChatChannel;
  apiUrl: string;
  apiKey?: string;
  maxIterations?: number;
  permissionMode?: PermissionMode;
  enableMcp?: boolean;
  allowDangerous?: boolean;
}

export type AgentEvent =
  | { type: 'token'; text: string }
  | { type: 'reasoning'; text: string }
  | { type: 'plan_update'; plan: PlanStep[] }
  | { type: 'tool_call'; name: string; args: Record<string, unknown> }
  | {
      type: 'tool_result';
      name: string;
      success: boolean;
      output: string;
      /**
       * G-109 三条独立投影之「给人看的」那一维:有界 display + serialization 四数。
       * 缺省 = 本次没触发裁剪。绝不得用它替换 `output`(那才是模型侧权威)。
       */
      display?: ToolResultDisplaySource;
      /**
       * G-109 三条独立投影之「落库的」那一维:display 全文 + serialization 四数,不含 content。
       * 消费方拿它写 metadata 即可(与 `output`/`modelContent` 无关);缺省 = 无内容可落。
       */
      persistence?: ToolResultPersistence;
    }
  /**
   * D113(2026-09-27)文件写类工具的**流中 diff 预览**帧。载荷字段沿用
   * `@ihui/api-client` 的 `ToolDeltaEvent`(toolCallId / seq / partialText / truncated?),
   * `partialText` 是**增量**正文(仅本批新增行;消费端按 seq 收敛追加)。`name` 是本端补的关联线索 ——
   * `tool_call`/`tool_result` 都不带 toolCallId,HTTP/WS 消费方只能靠工具名归并。
   * 派生算法与预算**不在这里**:唯一出口 `src/tools/file-edit-preview.ts`(与服务端
   * llm.py 同语义),本面只搬运 runToolLoop 本地派生出的帧,不得自拼 JSON.stringify(args)。
   */
  | {
      type: 'tool_delta';
      name: string;
      toolCallId: string;
      seq: number;
      partialText: string;
      truncated?: boolean;
    }
  /**
   * 同一 toolCallId 的预览作废(工具落终态 / 流中断)。清场**先于** tool_result 发出,
   * 消费方撤下预览后才看见最终 diff —— 与 web/RN/小程序"result 到达即清 partialDiff"
   * 同一条纪律,靠更新同一 id 而不是再追加一条预览。
   */
  | { type: 'tool_delta_clear'; name: string; toolCallId: string }
  | { type: 'iteration'; count: number; max: number }
  | { type: 'error'; message: string }
  | {
      type: 'done';
      stopReason: AgentStopReason;
      iterations: number;
      usage: TokenUsage;
      sessionId: string;
    };

export type AgentEventHandler = (event: AgentEvent) => void | Promise<void>;

export interface SendMessageResult {
  sessionId: string;
  stopReason: AgentStopReason;
  iterations: number;
  usage: TokenUsage;
  /**
   * 本回合最终助手正文。流式 onDelta 有时不吐帧(上游按非流式回包/只有 reasoning),
   * 消费方(设备执行器)必须能在收尾时补上这段,否则会话里只剩一个空气泡。
   */
  assistantText: string;
}

interface CoreSessionState {
  session: Session;
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  abort: AbortController | null;
  /**
   * F-065:同会话并发回合治理 ——
   *  - `aborts`:在飞回合的 AbortController 集合(cancel 会全部中止,不再只中止最后一个);
   *  - `tail`:按会话串行的回合队列尾 —— messages 数组与 saveSession 是共享可变态,
   *    两个 runToolLoop 并发改写会交叉污染历史;后到回合排队等前一回合收尾后再跑。
   */
  aborts: Set<AbortController>;
  tail: Promise<unknown>;
}

export class AgentCore {
  private readonly opts: AgentCoreOptions;
  private readonly sessions = new Map<string, CoreSessionState>();
  /** modelId → 已确认通道;只缓存统一目录的真命中,不缓存兜底值 */
  private readonly modelChannelCache = new Map<string, ChatChannel>();
  private agentReady = false;
  private sharedSystemPrompt = '';
  private sharedCtx: ToolContext | null = null;

  constructor(opts: AgentCoreOptions) {
    this.opts = opts;
    if (opts.modelChannel) this.modelChannelCache.set(opts.model, opts.modelChannel);
    setBaseUrl(opts.apiUrl);
    // 凭据续期单点:`ihui serve` 是长驻进程,不带 refreshAccessToken 就等于
    // 每 15 分钟把整个服务打成 401(且结构上无法自愈)
    registerCliTokenProvider({ baseUrl: opts.apiUrl, startupToken: opts.apiKey });
  }

  /**
   * 解析模型发送通道。统一目录命中才缓存;目录不可用时回退 fallback,
   * 不把「无法判定」固化成长期平台通道。
   */
  private async resolveSessionChannel(
    modelId: string,
    fallback: ChatChannel = 'platform',
  ): Promise<ChatChannel> {
    const cached = this.modelChannelCache.get(modelId);
    if (cached) return cached;
    const resolved = await lookupChatChannel(modelId);
    if (resolved) {
      this.modelChannelCache.set(modelId, resolved);
      return resolved;
    }
    return fallback;
  }

  private async ensureAgent(): Promise<{ systemPrompt: string; ctx: ToolContext }> {
    if (this.agentReady && this.sharedCtx) {
      return { systemPrompt: this.sharedSystemPrompt, ctx: this.sharedCtx };
    }
    const result = await setupAgentTools({
      workspacePath: this.opts.workspacePath,
      enableMcp: this.opts.enableMcp,
      silent: true,
      permissionMode: this.opts.permissionMode,
      // 会话级旁路事实随 ctx 下发,工具层披露可追溯(L7905 收口)
      allowDangerous: this.opts.allowDangerous,
      subagentParent: {
        modelId: this.opts.model,
        apiUrl: this.opts.apiUrl,
        apiKey: this.opts.apiKey,
        allowDangerous: this.opts.allowDangerous,
      },
      // 策略收口到唯一出口:本端无人可问 ⇒ 无 prompt,flag 未开即 denied(fail-closed,与旧行为逐路径等价)
      // 86H 覆盖面如实登记:闸门在 ensureAgent() 里**跨会话复用**(sharedCtx 缓存),
      // 构造时刻没有"当前会话"可归属,故决策落 'cli-default' —— 要按会话归因得先让
      // core 跟踪活动会话,那是另一件事,不在本票(不为此假造一个归属)。
      confirmDangerous: createAuditedDangerGate({
        allowDangerous: this.opts.allowDangerous === true,
        silent: true,
      }),
    });
    this.sharedSystemPrompt = result.systemPrompt;
    this.sharedCtx = result.ctx;
    this.agentReady = true;
    return { systemPrompt: result.systemPrompt, ctx: result.ctx };
  }

  listSessions(): Session[] {
    return listSessions();
  }

  async resumeSession(sessionId: string): Promise<Session | null> {
    return loadSession(sessionId);
  }

  async sendMessage(
    text: string,
    onEvent: AgentEventHandler,
    opts?: { sessionId?: string; signal?: AbortSignal },
  ): Promise<SendMessageResult> {
    const { systemPrompt, ctx } = await this.ensureAgent();

    // F-065:命中既有会话 ⇒ 回合体要补推 user 消息;新建会话已在创建时带上,不重复推。
    let pushUserMessage = true;
    let state = opts?.sessionId ? this.sessions.get(opts.sessionId) : undefined;
    if (!state && opts?.sessionId) {
      const loaded = loadSession(opts.sessionId);
      if (loaded) {
        if (!loaded.modelChannel) {
          loaded.modelChannel = await this.resolveSessionChannel(
            loaded.modelId || this.opts.model,
            this.opts.modelChannel ?? 'platform',
          );
        }
        const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
          { role: 'system', content: systemPrompt },
          ...loaded.history.map((m) => ({
            role: m.role as 'user' | 'assistant',
            content: m.content,
          })),
        ];
        state = {
          session: loaded,
          messages,
          abort: null,
          aborts: new Set(),
          tail: Promise.resolve(),
        };
        this.sessions.set(loaded.id, state);
      }
    }
    if (!state) {
      const modelChannel = await this.resolveSessionChannel(
        this.opts.model,
        this.opts.modelChannel ?? 'platform',
      );
      const session = createSession(this.opts.workspacePath, this.opts.model, modelChannel);
      state = {
        session,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: text },
        ],
        abort: null,
        aborts: new Set(),
        tail: Promise.resolve(),
      };
      this.sessions.set(session.id, state);
      pushUserMessage = false;
    }

    const abort = new AbortController();
    state.aborts.add(abort);
    if (opts?.signal) {
      opts.signal.addEventListener('abort', () => abort.abort(), { once: true });
    }

    // F-065:回合体放进该会话的串行队列 —— 排队点包住"追加用户消息 + runToolLoop +
    // saveSession"整段,保证任一时刻同会话只有一个回合在改共享状态。
    const runTurn = async (): Promise<SendMessageResult> => {
      if (pushUserMessage) {
        state.messages.push({ role: 'user', content: text });
        state.session.history.push({ id: randomUUID(), role: 'user', content: text });
      }
      try {
        return await this.runTurnLoop(state, abort, onEvent, ctx);
      } finally {
        state.aborts.delete(abort);
        if (state.abort === abort) {
          state.abort = null;
        }
      }
    };
    const turn = state.tail.then(runTurn, runTurn);
    state.tail = turn.catch(() => {});
    return turn;
  }

  /** F-065:从 sendMessage 拆出的回合执行体(在会话串行队列内运行)。 */
  private async runTurnLoop(
    state: CoreSessionState,
    abort: AbortController,
    onEvent: AgentEventHandler,
    ctx: ToolContext,
  ): Promise<SendMessageResult> {
      // D113 三面接线之 agent-core:配对/清场走 commands/agent.ts 的同一份桥
      // (headless 面用它,REPL 用同构的 openPreviews) —— 两处算同一件事必漂移。
      const d113Bridge = createToolDeltaBridge();
      const modelId = state.session.modelId || this.opts.model;
      const modelChannel =
        state.session.modelChannel ??
        this.modelChannelCache.get(modelId) ??
        this.opts.modelChannel ??
        'platform';
      const result = await runToolLoop({
        modelId,
        modelChannel,
        messages: state.messages,
        ctx,
        maxIterations: this.opts.maxIterations ?? 50,
        signal: abort.signal,
        sessionId: state.session.id,
        onDelta: async (delta) => {
          await onEvent({ type: 'token', text: delta });
        },
        onReasoning: async (delta) => {
          await onEvent({ type: 'reasoning', text: delta });
        },
        onPlanUpdate: async (event) => {
          await onEvent({
            type: 'plan_update',
            plan: event.plan.map((step, index) => ({
              ...step,
              id: step.id ?? `plan-${index + 1}`,
            })),
          });
        },
        onToolCall: async (name, args) => {
          d113Bridge.noteToolCall(name);
          await onEvent({ type: 'tool_call', name, args });
        },
        // 本地派生的预览帧逐条转成 AgentEvent(帧序 seq 原样保留,消费方按 toolCallId 覆盖)。
        onToolDeltaFrames: async (events: ToolDeltaEvent[]) => {
          for (const fact of d113Bridge.onFrames(events)) {
            await onEvent({
              type: 'tool_delta',
              name: fact.toolName,
              toolCallId: fact.event.toolCallId,
              seq: fact.event.seq,
              partialText: fact.event.partialText,
              ...(fact.event.truncated === true ? { truncated: true } : {}),
            });
          }
        },
        onToolResult: async (name, success, output, display) => {
          // 先清预览再落结果(顺序反过来就是"结果与预览同屏")。
          const settled = d113Bridge.settle(name);
          if (settled) {
            await onEvent({ type: 'tool_delta_clear', name: settled.toolName, toolCallId: settled.toolCallId });
          }
          // G-109:落库面从 display 派生(不是从 output 抄全文)—— UI 文案用 display,
          // metadata 用 persistence;两者都不把模型侧全文带出去。
          const persistence = buildToolResultPersistence(output, display);
          await onEvent({
            type: 'tool_result',
            name,
            success,
            output,
            ...(display ? { display } : {}),
            ...(persistence ? { persistence } : {}),
          });
        },
        onIteration: async (count, max) => {
          await onEvent({ type: 'iteration', count, max });
        },
        onError: async (message) => {
          // 流中断/报错:尚未落终态的预览全部作废并点名(留在账上的预览会被读成"已写成这样")。
          for (const stale of d113Bridge.abort()) {
            await onEvent({ type: 'tool_delta_clear', name: stale.toolName, toolCallId: stale.toolCallId });
          }
          await onEvent({ type: 'error', message });
        },
      });

      if (result.assistantText) {
        state.session.history.push({
          id: randomUUID(),
          role: 'assistant',
          content: result.assistantText,
        });
      }
      saveSession(state.session);

      await onEvent({
        type: 'done',
        stopReason: result.stopReason,
        iterations: result.iterations,
        usage: result.usage,
        sessionId: state.session.id,
      });

      return {
        sessionId: state.session.id,
        stopReason: result.stopReason,
        iterations: result.iterations,
        usage: result.usage,
        assistantText: result.assistantText ?? '',
      };
  }

  cancel(sessionId: string): void {
    // F-065:中止该会话全部在飞回合(此前只 abort 最后一个,先跑的回合不可取消)。
    const state = this.sessions.get(sessionId);
    if (!state) return;
    for (const controller of state.aborts) {
      controller.abort();
    }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
