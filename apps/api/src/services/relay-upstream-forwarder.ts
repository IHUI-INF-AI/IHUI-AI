// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 渠道直连转发器(2026-09-12 立,公开 /v1 链路接通渠道路由)。
 *
 * 背景:v1-public.ts 原固定打 ai-service /api/llm/complete,渠道路由器
 * (relay-channel-router)的 selectChannelKey/熔断/负载均衡对公开链路是死代码。
 * 本服务补上「真中转」最后一环:按模型选渠道候选(有序),直连上游
 * OpenAI 兼容端点(baseUrl + /chat/completions),失败自动切换下一候选(failover)。
 *
 * 设计:
 * - 候选来源:selectChannelCandidates(model, userId, affinityKey, 3),组优先级 → 组内策略 → 权重降序
 * - 每次尝试成功/失败都调 recordChannelResult 更新熔断状态(Redis 共享)
 * - 返回 null = 无渠道配置 → 调用方回退 ai-service 既有链路(向后兼容,零渠道站点不受影响)
 * - 返回 ok:false = 有渠道但全部失败 → 调用方仍回退 ai-service(双通道韧性)
 * - 流式:仅在「首字节到达前」failover;一旦开始读流不再切换(OpenAI/OneAPI 同款语义)
 * - 模型名:传给上游的是 DB 原始 model_id(去 LiteLLM 前缀),与 ai_model_config_models 一致
 *
 * 2026-10-26 追加(静默回落必须被量到):上面那两条"→ 回退 ai-service"此前一行日志、
 * 一个计数都没有 ⇒ "号池打光"与"上游一切正常"同形。现在三处回落点(渠道查询抛错 /
 * key 池候选为 0 / 账号池没给出结果)各记一次
 * `ihui_relay_upstream_fallback_total{reason}` + 一条 5 分钟节流的 warn(带 provider
 * 与"为什么回落"与下一步)。**回落行为与返回值语义逐字未变**,缺的从来只是可见性。
 * 账号池侧那处 `catch { return null }` 住在 relay-account-forwarder.ts(本次禁改文件),
 * 所以那一格的可见性走两条侧路:本层量"结果=没结果"(reason=account_pool_declined),
 * 加上 stats 层每 5 分钟按 provider 量容量归零(ihui_relay_account_pool_zero_capacity
 * + warn),不需要动它一根手指。
 */
import type { SelectedChannelKey } from "./relay-channel-router.js";
export type { SelectedChannelKey };
import {
  selectChannelCandidates,
  recordChannelResult,
} from "./relay-channel-router.js";
// 账号池回落(2026-10-22):无渠道候选时尝试第三方 AI IDE 账号池(trae/workbuddy/codearts)
// F-676:渠道腿的 429 退避与账号池腿共用同一套退避头解析(秒 / HTTP-date / epoch 秒),
// 不再"账号池读懂 Retry-After、渠道腿固定 60s"。
import {
  forwardToAccountPool,
  planRateBackoff,
} from "./relay-account-forwarder.js";
// 出网复检(SSRF 硬化,2026-10-28):渠道 base_url 保存时已校验,这里在"请求发出那一刻"再验一次,
// 防保存后 DNS 改指内网 / 重绑定。档位与 relay-account-forwarder 同源(allowPrivate+allowCustomPort)。
import {
  assertRelayEgressSafe,
  directEgressDispatcher,
} from "../utils/relay-egress-guard.js";
import { isRelayOutboundProxyInstalled } from "./relay-outbound-proxy.js";
import {
  detectEnvelopeError,
  type EnvelopeError,
} from "./upstream-envelope-error.js";
import {
  beginGatewayRequest,
  endGatewayRequest,
} from "./relay-magpie-concurrency.js";
import {
  touchMagpieSessionRoute,
  type MagpieRouteRule,
  type MagpieRouteTry,
} from "./relay-magpie-route-state.js";
// 连接期守卫(守卫②)必须走包 undici 的 fetch:内置 globalThis.fetch 用自己那份 undici 实例,
// npm undici 的 Agent 递进 dispatcher 会被拒(见 relay-account-forwarder.ts 同款注释)。
import { fetch as undiciFetch } from "undici";
// 静默回落的可观测面(2026-10-26):计数走业务指标族的唯一出口,provider 归属走号池快照
// (同一把 isRelayPoolRowSchedulable 尺子,带 5 秒缓存,只在回落这一格里才问一次)
import { logger } from "../utils/logger.js";
import { estimateTextTokens } from "../utils/token-estimate.js";
import {
  recordRelayUpstreamFallback,
  type RelayUpstreamFallbackReason,
} from "../plugins/business-metrics.js";
import { getRelayPoolLiveSnapshot } from "./relay-pool-stats-service.js";
// 格②(2026-09-26)：耗时样本唯一出口——单调钟测量 × 墙钟交叉校验
import { startStopwatch } from "../utils/elapsed-ms.js";
// 插件系统(2026-09-17,补强 59):upstream_header_inject 解释器接线(带 30s 缓存,失败降级不注入)
import {
  getEnabledPlugins,
  applyUpstreamHeaderPlugins,
} from "./relay-plugins-service.js";
import {
  ROUTING_GROUP_MAX_DEPTH,
  nextRoutingGroupRotateSeed,
  parseAutoGroupModel,
  parseRoutingGroupModel,
  planRoutingGroupDecision,
  resolveRoutingGroup,
  type ClassifierCallResult,
} from "./relay-routing-group.js";
import { isAutoGroupHidden } from "./relay-auto-group-prefs.js";
// Remote magpie 局域网自愈（2026-12-22）：远程电脑换 IP 导致连接失败时扫本机私网找回并保存新地址。
import { tryRediscoverRemoteMagpie } from "./relay-magpie-admin-providers.js";
// 插件 JS 中间件 onRequest（2026-12-20，对标 Magpie 网关中间件；总开关 RELAY_PLUGIN_MIDDLEWARE，默认关）
import {
  isRelayPluginMiddlewareEnabled,
  runRequestMiddleware,
  runProviderMiddleware,
  runAccountMiddleware,
  getActiveMiddlewarePlugins,
  MiddlewareRejectError,
  type RelayMiddlewareCaller,
} from "./relay-plugin-middleware.js";
import { forwardToPiProvider } from "./relay-pi-provider-forward.js";
import {
  isPaidChannelCandidateAllowed,
  loadPaidChannelPolicy,
} from "./ai-paid-channel-policy.js";
import { verifyPaidChannelConsentToken } from "./ai-paid-channel-consent-token.js";

// =============================================================================
// 类型
// =============================================================================

type UpstreamEndpoint = "chat" | "images" | "embeddings" | "rerank";

export interface UpstreamForwardRequest {
  /** 模型名(允许带 LiteLLM 前缀,内部去前缀后选渠道与直呼上游) */
  model: string;
  /** chat 端点必填;images/embeddings/rerank 端点忽略(body 由 bodyOverride 提供)。
   *  2026-10-22 放宽:支持 function-calling 回环(role tool/assistant.tool_calls/多模态 content 数组) */
  messages?: Array<{ role: string; content?: unknown; [key: string]: unknown }>;
  /** 可选系统提示词；转发时自动作为首条 system 消息拼到 messages 前。 */
  system?: string;
  /** 上游端点(2026-09-13):chat=POST /chat/completions(默认);images=POST /images/generations;
   *  embeddings=POST /embeddings;rerank=POST /rerank */
  endpoint?: UpstreamEndpoint;
  /** 检索模型显式厂商前缀（voyage/rerank-3 → voyage），仅在 provider 存在配置时作为筛选。 */
  providerCodeHint?: string;
  temperature?: number;
  maxTokens?: number;
  stream: boolean;
  /** 调用方 agent 身份（入口从请求头解析，透传给插件中间件 ctx.caller） */
  caller?: RelayMiddlewareCaller;
  /** response_format 原样透传(上游是否支持由其自身决定) */
  responseFormat?: unknown;
  seed?: number;
  /** OpenAI tools 函数调用透传(渠道直连与账号池上游均 OpenAI 兼容;2026-10-22 补) */
  tools?: unknown[];
  /** tool_choice 透传(原样,平台归一由适配器负责) */
  toolChoice?: unknown;
  /** reasoning_effort 透传(渠道路径原样,账号池由适配器映射到平台专有字段) */
  reasoningEffort?: string | number;
  /** 采样面(top_p / 惩罚项),渠道路径原样透传;账号池由适配器按平台规则透传 */
  topP?: number;
  presencePenalty?: number;
  frequencyPenalty?: number;
  /** 并行工具调用开关 */
  parallelToolCalls?: boolean;
  /** 终端用户标识(仅透传) */
  user?: string;
  /** 服务等级(仅透传) */
  serviceTier?: string;
  /** Anthropic 原生快速档(2026-12-21,对标 Magpie Claude speed:"fast";仅原生 Anthropic 上游消费) */
  anthropicSpeed?: "fast";
  topK?: number;
  repetitionPenalty?: number;
  logitBias?: Record<string, number>;
  /** 候选数:账号池单请求只支持 1,>1 时回退到 ai-service 链路 */
  n?: number;
  /** logprobs:账号池上游静默忽略,请求时回退到 ai-service 链路 */
  logprobs?: boolean;
  topLogprobs?: number;
  /** stop 序列(OpenAI string | string[];账号池由适配器本地截断) */
  stop?: string | string[];
  userId?: string;
  /** 管理员在确认弹窗同意后签发的一次性付费模型短票（仅本次请求有效）。 */
  paidConsentToken?: string;
  /**
   * 号池归属档(2026-12-03 立):personal=只在我的号池选号;ops=只在平台+运营池选号。
   * 缺省=旧行为(本人池 ∪ 运营池 ∪ 他人共享)。只对 channel='pool' 的请求生效。
   */
  poolScope?: "personal" | "ops";
  /** session-affinity 亲和性 key(建议传 apiKeyId) */
  affinityKey?: string;
  /** 会话路由状态标识（第 239 批，来自 X-Magpie-Session 等会话头，仅用于 /v1/magpie/route） */
  routeSession?: string;
  /** 发起请求的网关 Key id（用于受限 Key 只看自己会话的路由） */
  routeCallerId?: string;
  /**
   * Key 级出口绑定(2026-11-17):整把 Key 默认走哪一区。
   * 消费方 = relay-account-forwarder 的选号管线:模型名三段前缀优先,其次是本字段。
   */
  egressRegion?: "cn" | "global" | null;
  /**
   * 完整请求体覆盖(2026-09-12:参数覆盖系统 applyParamOps 产出的最终 body)。
   * 提供时以此为基(model/stream/messages 强制回填,防上游劫持协议字段)。
   */
  bodyOverride?: Record<string, unknown>;
  signal?: AbortSignal;
  /**
   * F-337:流式调用方自己判定「这条流是否正常结束」时,建连成功**不**立刻记成功,
   * 由调用方在流结束后按结果补记(正常 true / 流内错误帧 false)。
   * 不设此旗标(默认)保持旧语义:拿到 2xx 响应头即记成功。
   */
  deferStreamSuccess?: boolean;
}

/** 单次候选尝试历史（供 OTLP 父/子 span 瀑布与路由诊断消费，不写凭据） */
export interface RelayForwardAttempt {
  provider_code: string;
  account_ref?: string;
  model: string;
  status: "success" | "failed" | "skipped";
  http_status?: number;
  latency_ms: number;
  wait_ms?: number;
  error?: string;
  /** 失败响应体带回的用量（若厂商计费了被退回的尝试，第 290 批 handed_on 独立行保留） */
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
}

interface ForwardRouteMeta {
  rule: MagpieRouteRule | null;
  effort?: string;
}

interface ForwardSuccess {
  ok: true;
  attempts?: RelayForwardAttempt[];
  /** 路由组决策命中详情（供 /v1/magpie/route 的 rule/effort 回填，不发给上游） */
  routeMeta?: ForwardRouteMeta;
  /** 上游 Response(非流式:待 .json();流式:body 为 SSE 可读流) */
  response: Response;
  channel: SelectedChannelKey;
  /** 本渠道单次尝试的建立耗时(含上游响应头返回) */
  latencyMs: number;
  /** 格②：该耗时是否通过 单调×墙钟 交叉校验(false = 仅保留观测,未喂熔断) */
  latencyTrusted: boolean;
  /**
   * 号池选中的账号归属(2026-12-03):null=运营池，等于 request.userId=本人号池。
   * 计费判据用它区分「自家号 0 平台积分」与「运营/共享号按平台价扣积分」。
   */
  accountOwnerUserId?: string | null;
  /**
   * 号池内换号交代(2026-11-26 立):本轮在账号池里换过号才有此字段。
   * 消费方 = /ws/relay/chat,向「我的号池」通路的用户交代"你的哪个号被限流/额度不足、
   * 换到了哪个号"(自己的账号资产,用户有权知道)。平台/直连渠道不产生此字段。
   */
  accountSwitch?: { fromName: string; toName: string; reason: string };
}

interface ForwardFailure {
  ok: false;
  attempts?: RelayForwardAttempt[];
  /** 路由组决策命中详情（供 /v1/magpie/route 的 rule/effort 回填，不发给上游） */
  routeMeta?: ForwardRouteMeta;
  /** 全部候选均失败的原因摘要 */
  reason: string;
  /** 最后一次上游 HTTP 状态(网络错误时为 undefined) */
  lastHttpStatus?: number;
  /** F-678:429 时上游给出的 Retry-After(原样;供 v1-public 对外透传) */
  retryAfter?: string;
  /** 最后一次上游非 2xx 响应体原文片段（上限 2000 字，供检索端点把上游拒绝原话交还客户端） */
  upstreamError?: string;
  /** 平台付费通道未授权时返回机器可读错误码，供聊天端弹出授权确认弹窗。 */
  errorCode?: string;
  providerCode?: string;
  modelId?: string;
}

/**
 * 转发结果:
 * - { ok:true } 直连成功
 * - { ok:false } 有渠道但全部失败
 * - null 无可用渠道(未配置渠道组/key,或全部被熔断/配额剔除)→ 调用方回退 ai-service
 */
export type ForwardResult = ForwardSuccess | ForwardFailure | null;

// ── F-616:上游「响应头阶段」业务超时 ──
// 原实现只把 req.signal 原样透传,非流式调用点连 signal 都不传 ⇒ 上游建连后不回响应头时
// 只能吃 undici 默认 300s。这里给每次候选尝试加一个头阶段 deadline,拿到响应头即撤掉,
// 流式正文不受影响(长流不会被中途掐断)。可用 RELAY_UPSTREAM_HEADERS_TIMEOUT_MS 收紧(排障/测试)。
const DEFAULT_RELAY_UPSTREAM_HEADERS_TIMEOUT_MS = 120_000;

function relayUpstreamHeadersTimeoutMs(): number {
  const raw = Number(process.env.RELAY_UPSTREAM_HEADERS_TIMEOUT_MS);
  return Number.isFinite(raw) && raw > 0
    ? raw
    : DEFAULT_RELAY_UPSTREAM_HEADERS_TIMEOUT_MS;
}

// ── 流式空闲心跳(2026-11-17 立,对标 qoder2api-hub 的 SSE `: ping`) ──
// 上游首字延迟常在 40~70s 量级(推理型上游尤甚),这段时间客户端与中间代理(CDN/Nginx/
// 企业网关)看到的是一条「一个字节都没来」的 200 响应,空闲超时各自不同(常见 30~60s)⇒
// 客户端重连、代理 502,用户侧表现为「一直在思考然后报错」。
// 正解是在空闲期按固定间隔写 SSE **注释帧**(以 `:` 开头,客户端与 SDK 按规范必须忽略),
// 既不污染 chunk 序列也不触发解析分支。
const DEFAULT_STREAM_HEARTBEAT_MS = 5_000;

function streamHeartbeatMs(): number {
  const raw = Number(process.env.RELAY_STREAM_HEARTBEAT_MS);
  return Number.isFinite(raw) && raw >= 0 ? raw : DEFAULT_STREAM_HEARTBEAT_MS;
}

// ── 连接层退避重试(2026-11-17 立,对标 qoder2api-hub 的连接层 1s/2s 两次) ──
// 只对**网络层**失败生效(建连失败/读取中断/头超时),不重试 4xx/5xx 业务码 ——
// 重试同一 5xx 等于替上游放大器故障,那类仍交跨候选 failover + 渠道熔断。
// 同候选重试用尽后仍走原 failover:最终兜底比对照更宽(对照只有一个上游可试)。
const RELAY_NET_RETRY_BACKOFF_MS = [1_000, 2_000] as const;

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    timer.unref?.();
  });
}

/**
 * 头阶段超时 + 客户端断开双信号。clear() 只撤定时器与 parent 监听:
 * 头阶段结束后正文由调用方(流式管道)自行处理 abort。
 */
function withHeadersTimeout(parent: AbortSignal | undefined): {
  signal: AbortSignal;
  timedOut: () => boolean;
  clear: () => void;
} {
  const controller = new AbortController();
  let fired = false;
  const timer = setTimeout(() => {
    fired = true;
    controller.abort();
  }, relayUpstreamHeadersTimeoutMs());
  timer.unref?.();
  const onParentAbort = (): void => controller.abort();
  if (parent) {
    if (parent.aborted) controller.abort();
    else parent.addEventListener("abort", onParentAbort, { once: true });
  }
  return {
    signal: controller.signal,
    timedOut: () => fired,
    clear: () => {
      clearTimeout(timer);
      parent?.removeEventListener("abort", onParentAbort);
    },
  };
}

// =============================================================================
// 内部工具
// =============================================================================

/**
 * 去 LiteLLM 自定义前缀(stepfun/agnes/zhipu 等),得到 DB 原始 model_id(即上游真实模型名)。
 *
 * 2026-12-11 加 zhipu:智谱渠道按 `zhipu/<model>` 暴露给客户端,但
 *  - ai_model_config_models 里登记的裸名是 `glm-4-flash`;
 *  - 账号池/渠道选择按裸名匹配。
 * 不剥前缀会走到 selectChannelCandidates('zhipu/glm-4-flash') 返回 0 候选,
 * 然后静默回落 ai-service 报 422 MODEL_NOT_CONFIGURED —— 实测就是这个现象。
 * 前缀清单只收录「本平台对外暴露前缀、上游真实模型名不带该前缀」的厂商;
 * 上游自带的 vendor 前缀(如 openai/gpt-*)不在清单里,原样透传。
 */
function stripLiteLLMModelPrefix(model: string): string {
  const slashIdx = model.indexOf("/");
  if (slashIdx > 0) {
    const prefix = model.slice(0, slashIdx);
    if (prefix === "stepfun" || prefix === "agnes" || prefix === "zhipu") {
      return model.slice(slashIdx + 1);
    }
  }
  return model;
}

/**
 * 上游 Response → 本请求的 prompt 文本(SDB-08)。
 * pipeChannelStream 只拿到响应、拿不到请求体;forwardToChannel 在交出响应前登记,
 * 兜底估算 promptTokens 时按此还原。WeakMap 键随 Response 回收,不会跨请求串味。
 */
const promptTextByResponse = new WeakMap<Response, string>();

/** 登记「响应 → 请求体 messages 序列化文本」;只服务 usage 缺失时的兜底估算。 */
function rememberPromptText(
  resp: Response,
  req: UpstreamForwardRequest,
  body?: Record<string, unknown>,
): void {
  const messages = body?.messages ?? req.messages;
  if (!Array.isArray(messages) || messages.length === 0) return;
  try {
    promptTextByResponse.set(resp, JSON.stringify(messages));
  } catch {
    /* 循环引用等异常请求体:放弃估算,不影响转发 */
  }
}

/**
 * baseUrl → OpenAI 兼容端点(chat/completions 或 images/generations)。
 * 约定:ai_model_config.baseUrl 存到版本段(如 https://api.openai.com/v1)。
 *
 * 2026-12-11 修「有路径却硬补 /v1」:原来只有 `/v{n}` 结尾才不补,其余一律补 /v1,
 * 把已经自带完整 API 路径的上游拼坏 —— 实测两例:
 *   https://text.pollinations.ai/openai      → .../openai/v1/chat/completions(404)
 *   https://generativelanguage.googleapis.com/v1beta/openai → .../v1beta/openai/v1/chat/completions
 * 现在改为**只有裸域名(无路径段)才补 /v1**。判定依据:全库启用配置里没有任何一条
 * 「带路径且期望补 /v1」的形态(/vN 结尾的本来就不补;带路径的都是显式配到 API 分段)。
 * 保留裸域名补 /v1 是为了 `https://api.deepseek.com`、`http://127.0.0.1:11434` 这类
 * 只配到主机的写法不失效。
 */
export function upstreamEndpointUrl(
  baseUrl: string,
  endpoint: UpstreamEndpoint,
): string {
  const trimmed = baseUrl.replace(/\/+$/, "");
  let hasPath = false;
  try {
    const pathname = new URL(trimmed).pathname;
    hasPath = pathname !== "" && pathname !== "/";
  } catch {
    // 非法 URL 交给下游 fetch 报错,这里按老口径补 /v1 不改变行为
    hasPath = false;
  }
  const base = /\/v\d+$/.test(trimmed) || hasPath ? trimmed : `${trimmed}/v1`;
  if (endpoint === "images") return `${base}/images/generations`;
  if (endpoint === "embeddings") return `${base}/embeddings`;
  if (endpoint === "rerank") return `${base}/rerank`;
  return `${base}/chat/completions`;
}

const MAX_CANDIDATES = 3; // 逐请求 failover 最多尝试的渠道数

/**
 * key 池链路的「单飞 + 冷却」节流(2026-12-11 立)。
 *
 * 立因来自上游响应体原文,不是推测 —— pollinations 免费层对匿名 IP 的判据是:
 *   `Free limit reached: 1 reply every 45 seconds per IP.`
 * 之前一轮「2.5s 间隔连打 20 次全 200」是**误读**:那 20 次返回的 completion id
 * 全部逐字相同(`pllns_a428b5a7dade25c4190ae6bac1c6fcbc`),是它对同参请求的缓存回放,
 * 并不代表额度可用。真打新请求立刻 402 FREE_LIMIT。
 *
 * 因此这里不是「限速」而是「**兜底排他**」:
 *   - 距上次调用不足 minGapMs,且**等得起**(差值 ≤ maxWaitMs)才排队等;
 *   - 等不起就直接放弃该候选(返回 null),由上层 failover 到下一个渠道或回 ai-service
 *     —— 宁可换路,也绝不把用户卡在 45 秒的队列里。
 * 其余 provider 不登记 = 本次改动对它们零影响。
 */
const PACED_KEY_PROVIDERS: Record<
  string,
  { minGapMs: number; maxWaitMs: number }
> = {
  pollinations: { minGapMs: 45_000, maxWaitMs: 3_000 },
};
/** providerCode → 上次放行时刻(ms) */
const lastKeyCallAt = new Map<string, number>();
/** providerCode → 是否有请求正在飞(避免同时刻多个请求一起判定"额度够") */
const keyProviderInflight = new Set<string>();

/**
 * 取得某个 provider 的独占许可。
 * @returns release 函数表示已放行(**必须**在 finally 里调用);
 *   返回 null 表示「冷却中且等不起」,调用方应跳过该候选。
 */
async function acquireKeyProviderSlot(
  providerCode: string,
): Promise<(() => void) | null> {
  const rule = PACED_KEY_PROVIDERS[providerCode];
  if (!rule) return () => {};
  if (keyProviderInflight.has(providerCode)) return null;
  const last = lastKeyCallAt.get(providerCode) ?? 0;
  const wait = last + rule.minGapMs - Date.now();
  if (wait > rule.maxWaitMs) return null;
  keyProviderInflight.add(providerCode);
  try {
    if (wait > 0)
      await new Promise<void>((resolve) => setTimeout(resolve, wait));
    lastKeyCallAt.set(providerCode, Date.now());
    return () => {
      keyProviderInflight.delete(providerCode);
    };
  } catch (err) {
    keyProviderInflight.delete(providerCode);
    throw err;
  }
}

/**
 * warn 日志的节流窗(2026-10-26)。
 *
 * 为什么计数器不节流、而日志必须节流:零渠道配置的站点(纯 ai-service 链路)**每个请求**
 * 都会走 `candidates.length === 0` 这一格。计数每一次都要记(否则 `increase()` 读出的是
 * 被压过的下界,不是回落次数);日志若每一条都发,就是把"回落"这种长期态变成刷屏,
 * 而刷屏的正解从来不是"少打几条",是让人看得见第一次(AGENTS §5e-3 同一条反风暴纪律)。
 */
const FALLBACK_WARN_TTL_MS = 300_000;
/** 节流表基数帽:model 是开放集,超限时逐出最旧键(计数不受影响)。 */
const FALLBACK_WARN_MAX_KEYS = 64;
const fallbackWarnedAt = new Map<string, number>();

/** 该键在 TTL 窗内是否已经喊过;第一次喊(或已过窗)时登记并返回 true。 */
function shouldWarnFallback(key: string, nowMs: number): boolean {
  const prev = fallbackWarnedAt.get(key);
  if (prev !== undefined && nowMs - prev < FALLBACK_WARN_TTL_MS) return false;
  fallbackWarnedAt.set(key, nowMs);
  // 逐出最旧一条:Map 保持插入序,所以第一个 key 就是最旧的(与 relay-account-forwarder
  // 的 providerCache 同一手法,不引第三方 LRU)。
  while (fallbackWarnedAt.size > FALLBACK_WARN_MAX_KEYS) {
    const oldest = fallbackWarnedAt.keys().next().value;
    if (oldest === undefined) break;
    fallbackWarnedAt.delete(oldest);
  }
  return true;
}

/**
 * 回落点的一次 warn:必须带 provider 与"为什么回落"。
 * provider 归属在 key 池候选为 0 时**结构上拿不到**(没有渠道就没有 provider),
 * 所以这里问号池快照(5 秒缓存,只在回落格里问);快照也取不到 ⇒ 显式写"未判定",
 * 不编一个 provider 名、也不留空(AGENTS §0.3)。永不抛:观测层不许带崩业务链路。
 */
async function warnRelayFallback(
  reason: RelayUpstreamFallbackReason,
  rawModel: string,
  why: string,
  providerHint: string | null,
): Promise<void> {
  try {
    const nowMs = Date.now();
    if (!shouldWarnFallback(`${reason}|${rawModel}`, nowMs)) return;
    let providerText = providerHint ?? "未判定(承载层未给出 provider)";
    if (providerHint === null) {
      const snap = await getRelayPoolLiveSnapshot().catch(() => null);
      providerText = snap
        ? snap.accountByProvider.length > 0
          ? snap.accountByProvider
              .map(
                (p) =>
                  `${p.provider}:total=${p.total}/schedulable=${p.schedulable}`,
              )
              .join(" ")
          : "账号池当前无 provider 行(该站点没有账号池号)"
        : "未判定(号池快照取不到)";
    }
    logger.warn(
      `[relay-upstream] 静默回落 reason=${reason} model=${rawModel} provider=${providerText} —— ${why}`,
      { reason, model: rawModel, provider: providerText },
    );
  } catch {
    /* 观测层自身异常不影响转发返回值(本函数不改任何控制流) */
  }
}

// =============================================================================
// 转发主入口
// =============================================================================

/**
 * 按渠道路由直连上游 OpenAI 兼容端点,失败自动切换下一候选。
 * 见文件头设计说明。永不抛错(所有异常折叠为 ForwardFailure / null)。
 */
function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stripFalseStreamForProvider(
  providerCode: string,
  body: Record<string, unknown>,
): Record<string, unknown> {
  if (providerCode !== "pollinations" || body["stream"] === true) return body;
  const next = { ...body };
  delete next["stream"];
  return next;
}

/** 构造渠道/账号池共用的出站 OpenAI 请求体（endpoint=images 时只留 images 字段）。 */
function buildOutboundBody(
  req: UpstreamForwardRequest,
  rawModel: string,
  endpoint: string,
): Record<string, unknown> {
  if (endpoint === "images") {
    const imagesBody: Record<string, unknown> = {
      model: rawModel,
      ...(req.bodyOverride ?? {}),
    };
    delete imagesBody.stream;
    delete imagesBody.messages;
    return imagesBody;
  }
  if (endpoint === "embeddings" || endpoint === "rerank") {
    // 检索端点按 Magpie 口径：调用方 body 原样送到上游（vendor 专有字段一个不丢），只强制回填 model。
    return { ...(req.bodyOverride ?? {}), model: rawModel };
  }
  const chatMessages = req.messages ?? [];
  const chatBody: Record<string, unknown> = {
    model: rawModel,
    messages: req.system
      ? [{ role: "system", content: req.system }, ...chatMessages]
      : chatMessages,
    stream: req.stream,
  };
  if (req.temperature !== undefined) chatBody.temperature = req.temperature;
  if (req.maxTokens !== undefined) chatBody.max_tokens = req.maxTokens;
  if (req.responseFormat !== undefined)
    chatBody.response_format = req.responseFormat;
  if (req.seed !== undefined) chatBody.seed = req.seed;
  if (req.tools !== undefined) chatBody.tools = req.tools;
  if (req.toolChoice !== undefined) chatBody.tool_choice = req.toolChoice;
  if (req.reasoningEffort !== undefined)
    chatBody.reasoning_effort = req.reasoningEffort;
  if (req.topP !== undefined) chatBody.top_p = req.topP;
  if (req.presencePenalty !== undefined)
    chatBody.presence_penalty = req.presencePenalty;
  if (req.frequencyPenalty !== undefined)
    chatBody.frequency_penalty = req.frequencyPenalty;
  if (req.parallelToolCalls !== undefined)
    chatBody.parallel_tool_calls = req.parallelToolCalls;
  if (req.user !== undefined) chatBody.user = req.user;
  if (req.serviceTier !== undefined) chatBody.service_tier = req.serviceTier;
  if (req.topK !== undefined) chatBody.top_k = req.topK;
  if (req.repetitionPenalty !== undefined)
    chatBody.repetition_penalty = req.repetitionPenalty;
  if (req.logitBias !== undefined) chatBody.logit_bias = req.logitBias;
  if (req.n !== undefined) chatBody.n = req.n;
  if (req.logprobs !== undefined) chatBody.logprobs = req.logprobs;
  if (req.topLogprobs !== undefined) chatBody.top_logprobs = req.topLogprobs;
  if (req.stop !== undefined) chatBody.stop = req.stop;
  return req.bodyOverride
    ? { ...req.bodyOverride, model: rawModel, stream: req.stream }
    : chatBody;
}

// 意图判断模型调用（2026-12-21，对标 Magpie classify）：走本网关非流式调 classifier 指定的模型，
// 最多同时嵌两层（判断模型本身可以是别的路由组，但禁止把所在组自己当判断模型——在 plan 侧已拦）。
let routingClassifierInFlight = 0;

function extractClassifierContent(data: unknown): string {
  if (!data || typeof data !== "object") return "";
  const rec = data as Record<string, unknown>;
  const choices = rec["choices"];
  if (Array.isArray(choices) && choices[0] && typeof choices[0] === "object") {
    const message = (choices[0] as Record<string, unknown>)["message"];
    if (message && typeof message === "object") {
      const content = (message as Record<string, unknown>)["content"];
      if (typeof content === "string") return content;
      if (Array.isArray(content)) {
        return content
          .map((part) =>
            part &&
            typeof part === "object" &&
            typeof (part as Record<string, unknown>)["text"] === "string"
              ? String((part as Record<string, unknown>)["text"])
              : "",
          )
          .join("");
      }
    }
  }
  // Anthropic Messages 形态兜底
  const blocks = rec["content"];
  if (Array.isArray(blocks)) {
    return blocks
      .map((part) =>
        part &&
        typeof part === "object" &&
        typeof (part as Record<string, unknown>)["text"] === "string"
          ? String((part as Record<string, unknown>)["text"])
          : "",
      )
      .join("");
  }
  return "";
}

async function callRoutingClassifierModel(args: {
  model: string;
  system: string;
  user: string;
  timeoutMs: number;
  userId?: string;
  affinityKey?: string;
}): Promise<ClassifierCallResult> {
  if (routingClassifierInFlight >= 2)
    return { ok: false, error: "判断模型嵌套过深（最多两层）" };
  routingClassifierInFlight += 1;
  const startedAt = Date.now();
  try {
    const result = await forwardToChannel({
      endpoint: "chat",
      model: args.model,
      messages: [
        { role: "system", content: args.system },
        { role: "user", content: args.user },
      ],
      stream: false,
      temperature: 0,
      maxTokens: 2048,
      ...(args.userId ? { userId: args.userId } : {}),
      ...(args.affinityKey ? { affinityKey: args.affinityKey } : {}),
    });
    if (!result) {
      return {
        ok: false,
        error: "判断模型没有可用渠道",
        latencyMs: Date.now() - startedAt,
      };
    }
    if (!result.ok) {
      return {
        ok: false,
        error: result.reason || "判断模型调用失败",
        latencyMs: Date.now() - startedAt,
      };
    }
    try {
      const data = (await result.response.json()) as unknown;
      return {
        ok: true,
        content: extractClassifierContent(data),
        latencyMs: Date.now() - startedAt,
      };
    } catch (error) {
      return {
        ok: false,
        error: `判断模型响应解析失败：${error instanceof Error ? error.message : String(error)}`,
        latencyMs: Date.now() - startedAt,
      };
    }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      latencyMs: Date.now() - startedAt,
    };
  } finally {
    routingClassifierInFlight -= 1;
  }
}

/** 从非 2xx 响应体里尽量提取厂商已计费用量；解析失败/缺字段一律返回 null，不猜数。 */
export function extractFailureUsage(
  text: string,
): {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
} | null {
  if (!text || !text.includes("usage")) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const root = parsed as Record<string, unknown>;
  const usage =
    root["usage"] && typeof root["usage"] === "object"
      ? (root["usage"] as Record<string, unknown>)
      : root["usageMetadata"] && typeof root["usageMetadata"] === "object"
        ? (root["usageMetadata"] as Record<string, unknown>)
        : null;
  if (!usage) return null;
  const num = (...keys: string[]): number => {
    for (const key of keys) {
      const value = usage[key];
      if (typeof value === "number" && Number.isFinite(value) && value > 0)
        return Math.round(value);
    }
    return 0;
  };
  const prompt = num("prompt_tokens", "input_tokens", "promptTokenCount");
  const completion = num(
    "completion_tokens",
    "output_tokens",
    "candidatesTokenCount",
  );
  const total = Math.max(
    num("total_tokens", "totalTokenCount"),
    prompt + completion,
  );
  if (prompt === 0 && completion === 0 && total === 0) return null;
  return {
    prompt_tokens: prompt,
    completion_tokens: completion,
    total_tokens: total,
  };
}

function routeTriesOf(
  attempts: RelayForwardAttempt[] | undefined,
): MagpieRouteTry[] {
  const rows = (attempts ?? []).filter((a) => a.status !== "skipped");
  return rows.map((a, i) => ({
    provider: a.provider_code,
    model: a.model,
    ...(i > 0 && a.status === "failed" ? { fallback: true } : {}),
    ...(a.status === "failed"
      ? {
          fail: a.error || (a.http_status ? `http ${a.http_status}` : "failed"),
        }
      : {}),
  }));
}

// 在途请求登记包装（第 191 批，对标 Magpie `/v1/magpie/concurrency`）：只有最外层请求登记，
// 路由组嵌套成员不重复计数；结束（含异常）即在快照中移除。
export async function forwardToChannel(
  req: UpstreamForwardRequest,
  routingGroupDepth = 0,
): Promise<ForwardResult> {
  if (routingGroupDepth > 0)
    return forwardToChannelInner(req, routingGroupDepth);
  const trackingId = beginGatewayRequest({
    agent: req.caller?.agent || req.caller?.name || "",
    model: req.model,
    provider: req.providerCodeHint ?? "",
    session: req.affinityKey ?? "",
    phase: "upstream",
  });
  const recordSessionRoute = (result: ForwardResult) => {
    if (!req.routeSession) return;
    const ok = result?.ok ? result : null;
    const tries = routeTriesOf(result?.attempts);
    const model = ok
      ? `${ok.channel.providerCode}/${ok.channel.upstreamModel || req.model}`
      : tries.length > 0
        ? `${tries[tries.length - 1]?.provider}/${tries[tries.length - 1]?.model}`
        : req.model;
    if (ok && tries.length > 0)
      tries[tries.length - 1]!.wire = ok.channel.upstreamModel;
    const meta = result?.routeMeta;
    const groupRequest = parseRoutingGroupModel(req.model) !== null;
    const effort =
      meta?.effort ??
      (req.reasoningEffort !== undefined ? String(req.reasoningEffort) : null);
    touchMagpieSessionRoute(req.routeSession, {
      ...(req.routeCallerId ? { callerId: req.routeCallerId } : {}),
      asked: req.model,
      group: parseRoutingGroupModel(req.model) ?? null,
      // 路由组请求在分组决策时已写入 rule；无可用成员返回 null 时保留该命中详情，不覆盖回 null。
      ...(groupRequest && !meta?.rule ? {} : { rule: meta?.rule ?? null }),
      model,
      effort,
      tries,
      done: !ok,
      status: ok ? "running" : result === null ? "no_channel" : "error",
      served: ok ? model : null,
    });
  };
  if (req.routeSession) {
    touchMagpieSessionRoute(req.routeSession, {
      ...(req.routeCallerId ? { callerId: req.routeCallerId } : {}),
      asked: req.model,
      group: parseRoutingGroupModel(req.model) ?? null,
      rule: null,
      model: null,
      effort:
        req.reasoningEffort !== undefined ? String(req.reasoningEffort) : null,
      tries: [],
      done: false,
      status: "routing",
      served: null,
    });
  }
  let outcomeStatus: number | null = null;
  let outcomeFailed = false;
  let outcomeDropped = false;
  let lastResult: ForwardResult = null;
  try {
    const result = await forwardToChannelInner(req, routingGroupDepth);
    lastResult = result;
    if (result === null) {
      outcomeFailed = true;
      outcomeDropped = true;
    } else if (result.ok) {
      outcomeStatus = result.response.status;
      outcomeFailed = !result.response.ok;
    } else {
      outcomeStatus = result.lastHttpStatus ?? null;
      outcomeFailed = true;
    }
    return result;
  } catch (err) {
    outcomeFailed = true;
    throw err;
  } finally {
    recordSessionRoute(lastResult);
    endGatewayRequest(trackingId, {
      status: outcomeStatus,
      failed: outcomeFailed,
      dropped: outcomeDropped,
    });
  }
}

async function forwardToChannelInner(
  req: UpstreamForwardRequest,
  routingGroupDepth = 0,
): Promise<ForwardResult> {
  // 路由组 group/<slug>（2026-12-20，对标 Magpie routing group）：解析出成员与策略，
  // 按 plan 出的顺序逐个走原有转发链路（渠道 key 池 → 账号池 → 回退 ai-service），
  // 第一个 ok 即返回；全部失败返回最后一个失败结果。流式语义不变：返回的是尚未读的 Response。
  // 组可嵌套，最多 8 层（对标 Magpie 8 级嵌套上限，环路在管理面写入时已拒绝）。
  const groupSlug = parseRoutingGroupModel(req.model);
  if (groupSlug && routingGroupDepth < ROUTING_GROUP_MAX_DEPTH) {
    const group = await resolveRoutingGroup(groupSlug);
    if (!group || group.members.length === 0) return null;
    const decision = await planRoutingGroupDecision(group, {
      rotateSeed: nextRoutingGroupRotateSeed(groupSlug),
      messages: req.messages,
      stickyKey: req.affinityKey ?? req.userId,
      ...(req.caller?.agent ? { agent: req.caller.agent } : {}),
      ...(req.reasoningEffort !== undefined
        ? { reasoningEffort: req.reasoningEffort }
        : {}),
      classifierCall: (args) =>
        callRoutingClassifierModel({
          ...args,
          ...(req.userId ? { userId: req.userId } : {}),
          ...(req.affinityKey ? { affinityKey: req.affinityKey } : {}),
        }),
    });
    const groupRule: MagpieRouteRule | null = decision.trace.rule
      ? {
          ruleIndex: decision.trace.rule.ruleIndex,
          use: decision.trace.rule.use,
          ...(decision.trace.rule.useEffort
            ? { useEffort: decision.trace.rule.useEffort }
            : {}),
          ...(decision.trace.rule.intent
            ? { intent: decision.trace.rule.intent }
            : {}),
        }
      : null;
    const tagRouteMeta = (value: ForwardResult): ForwardResult => {
      if (!value) return value;
      const rule = groupRule ?? value.routeMeta?.rule ?? null;
      const effort = decision.effort ?? value.routeMeta?.effort;
      return {
        ...value,
        routeMeta: { rule, ...(effort ? { effort } : {}) },
      };
    };
    const ordered = decision.ordered;
    if (req.routeSession) {
      touchMagpieSessionRoute(req.routeSession, {
        ...(req.routeCallerId ? { callerId: req.routeCallerId } : {}),
        asked: req.model,
        group: groupSlug,
        rule: groupRule,
        model: ordered[0]?.model ?? null,
        effort: String(decision.effort ?? req.reasoningEffort ?? "") || null,
        tries: [],
        done: false,
        status: "routing",
        served: null,
      });
    }
    // 规则 useEffort：本轮强制推理强度（覆盖 Agent 原本传的值；未命中规则则不覆盖）
    const memberReq =
      decision.effort !== undefined
        ? {
            ...req,
            reasoningEffort:
              decision.effort as UpstreamForwardRequest["reasoningEffort"],
          }
        : req;
    let last: ForwardResult = null;
    for (const member of ordered) {
      const attempt = await forwardToChannel(
        { ...memberReq, model: member.model },
        routingGroupDepth + 1,
      );
      if (attempt && attempt.ok) return tagRouteMeta(attempt);
      if (attempt) last = attempt;
      // stays=strict：锁定本轮成员，不做成员级故障转移（失败直接交还 Agent）
      if (decision.noFallback) break;
    }
    return tagRouteMeta(last);
  }
  // auto/<model> 同名自动组（2026-12-20，对标 Magpie auto/<model>）：剥前缀交回原链路，
  // 裸模型名在账号池侧跨端口选号、渠道侧按模型名合并候选，即同名模型自动池化。
  // 2026-12-21：隐藏的自动组（admin API 隐藏）不再解析，按未知模型处理。
  const autoModel = parseAutoGroupModel(req.model);
  if (autoModel && !(await isAutoGroupHidden(autoModel))) {
    return forwardToChannel({ ...req, model: autoModel }, routingGroupDepth);
  }
  // pi 插件 Provider（2026-12-20，对标 Magpie 插件 Provider）：`pi/<provider>/<model>` 直转插件包
  // 注册的 Provider，不查渠道表/账号池；非 pi 模型返回 null，原链路零影响。
  const piResult = await forwardToPiProvider(req);
  if (piResult) return piResult;
  const rawModel = stripLiteLLMModelPrefix(req.model);
  const endpoint = req.endpoint ?? "chat";
  // 检索端点（embedding/rerank）不走账号池，也不记录「回退 ai-service」噪声日志。
  const retrievalEndpoint = endpoint === "embeddings" || endpoint === "rerank";
  let candidates: SelectedChannelKey[];
  try {
    candidates = await selectChannelCandidates(
      rawModel,
      req.userId,
      req.affinityKey,
      MAX_CANDIDATES,
      req.providerCodeHint ? { providerCode: req.providerCodeHint } : undefined,
    );
  } catch (err) {
    if (retrievalEndpoint) return null;
    // 渠道查询异常 → 回退 ai-service。**返回值一个字节没动**,加的只是可观测面:
    // 此前这一支既无日志也无计数,"渠道表查不动了"与"站点压根没配渠道"在观面上同形。
    recordRelayUpstreamFallback("channel_query_error");
    await warnRelayFallback(
      "channel_query_error",
      rawModel,
      `selectChannelCandidates 抛错(${err instanceof Error ? err.message : String(err)})` +
        ` ⇒ key 池与账号池都没被探测,本请求直接回退 ai-service;` +
        `下一步:查 ai_relay_channel_groups / ai_relay_key_pool 是否可读(库侧异常),以及渠道组是否还在`,
      null,
    );
    return null; // 渠道查询异常 → 回退 ai-service
  }
  // 付费通道授权门（2026-12-22）：平台 key 池里的付费渠道必须命中管理员白名单，
  // 或携带绑定当前用户且覆盖该渠道+模型的一次性同意短票；未命中候选剔除，
  // 后续仍可走免费账号池；若免费路径也不可用则显式 403 并点名渠道/模型。
  let policyBlockedCount = 0;
  let blockedProviderCode: string | undefined;
  if (candidates.length > 0) {
    const policy = await loadPaidChannelPolicy();
    const filtered: typeof candidates = [];
    for (const candidate of candidates) {
      const targetModel = candidate.upstreamModel || rawModel;
      let allowed =
        isPaidChannelCandidateAllowed(
          policy,
          candidate.providerCode,
          targetModel,
        ) ||
        isPaidChannelCandidateAllowed(policy, candidate.providerCode, rawModel);
      if (!allowed && req.paidConsentToken && req.userId) {
        allowed = await verifyPaidChannelConsentToken(
          req.paidConsentToken,
          req.userId,
          candidate.providerCode,
          targetModel,
        );
        if (!allowed && rawModel !== targetModel) {
          allowed = await verifyPaidChannelConsentToken(
            req.paidConsentToken,
            req.userId,
            candidate.providerCode,
            rawModel,
          );
        }
      }
      if (allowed) {
        filtered.push(candidate);
      } else {
        blockedProviderCode = blockedProviderCode ?? candidate.providerCode;
      }
    }
    policyBlockedCount = candidates.length - filtered.length;
    if (policyBlockedCount > 0) {
      logger.warn("[relay-upstream-forwarder] 付费通道未授权，已剔除候选", {
        model: rawModel,
        blocked: policyBlockedCount,
        total: candidates.length,
      });
    }
    candidates = filtered;
  }
  // 账号池回落:key 池候选为 0 时照旧走;2026-12-21 起,key 池候选全部失败(如 402 欠费、
  // 429 限流、5xx、超时)且不是请求侧 4xx 时也改试账号池——此前这里有渠道就绝不看号池,
  // 一个欠费的 key 渠道路由就能把同模型下健康的 Trae/WorkBuddy 账号全部挡住(实测 deepseek-v4-pro
  // 被 402 渠道挡住,账号池里明明有可用账号)。
  const attemptAccountPool = async (
    fallbackKind: "no_key_pool_candidates" | "key_pool_failed",
    fallbackDetail: string | null,
  ): Promise<{
    poolResult: ForwardResult;
    poolThrew: unknown;
    middlewareRejected?: ForwardResult;
  }> => {
    if (fallbackKind === "no_key_pool_candidates") {
      recordRelayUpstreamFallback("no_key_pool_candidates");
      await warnRelayFallback(
        "no_key_pool_candidates",
        rawModel,
        "key 池侧一条候选都没选中(未配置渠道组 / key 全停用 / 全被熔断或配额剔除)⇒ 转投第三方账号池;" +
          "下一步:后台「中转-渠道」为该模型配渠道,或看 ihui_relay_key_pool_schedulable_keys 是否已为 0",
        null,
      );
    } else {
      logger.warn("[relay-upstream-forwarder] key 池候选全部失败，改试账号池", {
        model: rawModel,
        detail: fallbackDetail,
      });
    }
    let poolThrew: unknown = null;
    let poolReq = req;
    let poolState: Record<string, unknown> | undefined;
    if (isRelayPluginMiddlewareEnabled()) {
      let poolBody = buildOutboundBody(req, rawModel, endpoint);
      poolState = {};
      try {
        const mw = await runRequestMiddleware({
          body: poolBody,
          model: String(poolBody["model"] ?? rawModel),
          endpoint,
          userId: req.userId,
          stream: req.stream === true,
          state: poolState,
          ...(req.caller ? { caller: req.caller } : {}),
        });
        poolBody = mw.value.body;
        poolReq = {
          ...req,
          bodyOverride: poolBody,
          messages: Array.isArray(poolBody["messages"])
            ? (poolBody["messages"] as UpstreamForwardRequest["messages"])
            : req.messages,
        };
      } catch (err) {
        if (err instanceof MiddlewareRejectError) {
          return {
            poolResult: null,
            poolThrew: null,
            middlewareRejected: {
              ok: false,
              reason: err.message,
              lastHttpStatus: err.status,
            },
          };
        }
        logger.warn(
          "[relay-upstream-forwarder] 账号池 onRequest 中间件异常，已跳过",
          {
            error: err instanceof Error ? err.message : String(err),
          },
        );
      }
    }
    const poolResult = await forwardToAccountPool(
      poolReq,
      rawModel,
      poolState
        ? {
            middlewareState: poolState,
            ...(req.caller ? { caller: req.caller } : {}),
          }
        : undefined,
    ).catch((err) => {
      // 承载层内部本就 catch{ return null };能在这一层看到的抛错是"账号池调用本身炸了"
      poolThrew = err;
      return null;
    });
    if (fallbackKind === "no_key_pool_candidates") {
      if (poolThrew !== null) {
        recordRelayUpstreamFallback("account_pool_threw");
        await warnRelayFallback(
          "account_pool_threw",
          rawModel,
          `forwardToAccountPool 抛出 ${poolThrew instanceof Error ? poolThrew.message : String(poolThrew)}` +
            ` ⇒ 本请求回退 ai-service;下一步:看 api 日志里同 model 的账号池异常栈`,
          null,
        );
      } else if (!poolResult) {
        // 这一格就是"账号池的静默回落":relay-account-forwarder 的 `catch { return null }`
        // 与"没有 provider / 没有候选 / 参数不支持"四种 null 在这里合流,承载层不区分,
        // 所以本侧只能量到"账号池没给出结果"这一结论 + provider 归属(号池快照现读)。
        recordRelayUpstreamFallback("account_pool_declined");
        await warnRelayFallback(
          "account_pool_declined",
          rawModel,
          "账号池返回 null(无该模型的 provider / 候选为 0 / 参数不被账号池支持 / 池内异常被静默收口)" +
            ` ⇒ 本请求回退 ai-service;下一步:核 ihui_relay_account_pool_zero_capacity 与 ` +
            "ihui_relay_account_pool_schedulable_accounts(容量归零另有 warn)",
          null,
        );
      }
    } else if (poolThrew !== null) {
      logger.warn("[relay-upstream-forwarder] key 池失败后账号池调用抛错", {
        model: rawModel,
        error:
          poolThrew instanceof Error ? poolThrew.message : String(poolThrew),
      });
    } else if (!poolResult) {
      logger.warn("[relay-upstream-forwarder] key 池失败后账号池未接单", {
        model: rawModel,
      });
    } else if (!poolResult.ok) {
      logger.warn("[relay-upstream-forwarder] key 池失败后账号池也未成功", {
        model: rawModel,
        reason: poolResult.reason,
        httpStatus: poolResult.lastHttpStatus,
      });
    }
    return { poolResult, poolThrew };
  };
  if (candidates.length === 0) {
    if (retrievalEndpoint) {
      if (policyBlockedCount > 0) {
        return {
          ok: false,
          reason: `平台付费通道未授权：模型「${rawModel}」未在管理员指定名单内，已拦截`,
          lastHttpStatus: 403,
          errorCode: "PAID_CHANNEL_NOT_AUTHORIZED",
          providerCode: blockedProviderCode,
          modelId: rawModel,
        };
      }
      return null;
    }
    // 渠道未配置该模型 → 回落到第三方 AI IDE 账号池;仍无结果则照旧回退 ai-service(向后兼容)
    const { poolResult, middlewareRejected } = await attemptAccountPool(
      "no_key_pool_candidates",
      null,
    );
    if (middlewareRejected) return middlewareRejected;
    if (poolResult) {
      if (poolResult.ok) rememberPromptText(poolResult.response, req);
      return poolResult;
    }
    if (policyBlockedCount > 0) {
      return {
        ok: false,
        reason: `平台付费通道未授权：模型「${rawModel}」未在管理员指定名单内，已拦截`,
        lastHttpStatus: 403,
        errorCode: "PAID_CHANNEL_NOT_AUTHORIZED",
        providerCode: blockedProviderCode,
        modelId: rawModel,
      };
    }
    return null;
  }

  let body: Record<string, unknown> = buildOutboundBody(
    req,
    rawModel,
    endpoint,
  );

  // 插件 JS 中间件 onRequest（2026-12-20，对标 Magpie 网关中间件）：总开关打开时把最终出站 body
  // 交给本地插件链改写（system-prompt / param-override / model-map 之类）。插件全部失败只告警并保留原 body。
  const middlewareState: Record<string, unknown> = {};
  if (isRelayPluginMiddlewareEnabled()) {
    try {
      const mw = await runRequestMiddleware({
        body,
        model: String(body["model"] ?? rawModel),
        endpoint,
        userId: req.userId,
        stream: req.stream === true,
        state: middlewareState,
        ...(req.caller ? { caller: req.caller } : {}),
      });
      body = mw.value.body;
    } catch (err) {
      if (err instanceof MiddlewareRejectError) {
        return { ok: false, reason: err.message, lastHttpStatus: err.status };
      }
      logger.warn("[relay-upstream-forwarder] 插件中间件执行异常，已跳过", {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  let lastError = "no channel candidate succeeded";
  let lastHttpStatus: number | undefined;
  let lastRetryAfter: string | undefined;
  let lastErrorBody: string | undefined;
  // key 池确实试过且失败 ⇒ 才允许改投账号池;插件跳过/客户端断开/请求侧 4xx 不回落
  let channelTried = false;
  let channelClientError = false;
  let clientAborted = false;

  // 插件系统(2026-09-17,补强 59):启用插件一次性读取(30s 缓存),
  // upstream_header_inject 在每个候选的请求头合并;读取失败降级为空集(不阻断转发)。
  const plugins = await getEnabledPlugins().catch(() => []);

  // F-627:请求体在候选循环外序列化一次复用。此前 `JSON.stringify(body)` 位于循环体内,
  // 首个候选失败即按候选数(最多 3)重复序列化整包,图片/长上下文请求额外 CPU/内存峰值。
  // body 在循环内不再被改写,可安全复用。
  const serializedBody = JSON.stringify(body);
  // 2026-12-07:号池里登记的上游名可能与客户端传的不同(glm-5.3 vs GLM-5.3 /
  // ZHIPU/glm-5.3)。selectChannelCandidates 已把该渠道要求的名字放在
  // channel.upstreamModel,这里按需重序列化;同名仍是复用同一份(保持 F-627 的意图)。
  const bodyCache = new Map<string, string>();
  const serializedForChannel = (channel: SelectedChannelKey): string => {
    const raw =
      channel.upstreamModel && channel.upstreamModel !== body["model"]
        ? { ...body, model: channel.upstreamModel }
        : body;
    const name = channel.upstreamModel;
    if (channel.providerCode === "pollinations" && raw["stream"] !== true) {
      return JSON.stringify(
        stripFalseStreamForProvider(channel.providerCode, raw),
      );
    }
    if (!name || name === body["model"]) return serializedBody;
    const hit = bodyCache.get(name);
    if (hit !== undefined) return hit;
    const next = JSON.stringify({ ...body, model: name });
    bodyCache.set(name, next);
    return next;
  };
  // 动态成本采集(2026-11-14):OpenRouter 需显式 usage.include=true 才会在响应/末帧
  // 返回本次真实成本(USD)。按候选懒构造一次,其他渠道继续复用共享 serializedBody。
  let openrouterBody: string | null = null;
  const openrouterSerialized = (upstreamModel?: string): string => {
    if (openrouterBody !== null) return openrouterBody;
    const baseUsage =
      typeof body["usage"] === "object" && body["usage"] !== null
        ? (body["usage"] as Record<string, unknown>)
        : {};
    const baseStreamOptions =
      typeof body["stream_options"] === "object" &&
      body["stream_options"] !== null
        ? (body["stream_options"] as Record<string, unknown>)
        : {};
    openrouterBody = JSON.stringify({
      ...body,
      ...(upstreamModel && upstreamModel !== body["model"]
        ? { model: upstreamModel }
        : {}),
      usage: { ...baseUsage, include: true },
      // 流式必须 include_usage,否则末帧不带 usage ⇒ 拿不到 cost(仍会兜底 1 分/次)
      ...(body["stream"] === true
        ? { stream_options: { ...baseStreamOptions, include_usage: true } }
        : {}),
    });
    return openrouterBody;
  };

  // 插件中间件 onProvider / onAccount（2026-12-20，对标 Magpie 网关中间件）：
  // 总开关打开时取一次生效插件列表，候选循环内每个 Provider/账号尝试前分别执行。
  const middlewareEnabled = isRelayPluginMiddlewareEnabled();
  const middlewarePlugins = middlewareEnabled
    ? await getActiveMiddlewarePlugins().catch(() => [])
    : [];

  // 连接层重试(见 RELAY_NET_RETRY_BACKOFF_MS 头注):同一候选内的网络抖动重试,
  // 不立刻换号;尝试用尽后才 continue 到下一候选。其它分支一律带标签跳候选。
  // OTLP 子 span 数据源：候选循环内每次尝试（含失败/跳过）按时间顺序留一条
  const forwardAttempts: RelayForwardAttempt[] = [];
  candidatesLoop: for (const channel of candidates) {
    let netRetries = 0;
    let lanRecovered = false;
    while (true) {
      const started = startStopwatch();
      const attemptWallStart = Date.now();
      const headersTimeout = withHeadersTimeout(req.signal);
      try {
        const targetUrl = upstreamEndpointUrl(channel.baseUrl, endpoint);
        // 链路诊断(2026-12-11):RELAY_DIAG=1 时逐候选打印真实出网地址。
        // 立因:baseUrl 拼错(如多补一段 /v1)在观面上只剩「上游 404」,不看这一行
        // 无法区分「配置错」和「上游真 404」。默认关闭,零生产开销。
        if (process.env.RELAY_DIAG === "1") {
          console.log(
            `[relay-diag] model=${rawModel} provider=${channel.providerCode} base=${channel.baseUrl} target=${targetUrl}`,
          );
        }
        // 出网复检(SSRF 硬化):不安全的上游地址直接抛错,由下方 catch 走 failover 试下一候选;
        // 判不出(空串/非法 URL)一律按不安全处理(失效方向多拦一次,绝不静默放行)。
        await assertRelayEgressSafe(targetUrl);
        let requestBodyText: string | null = null;
        if (middlewarePlugins.length > 0) {
          try {
            let origin: string | undefined;
            try {
              origin = new URL(channel.baseUrl).origin;
            } catch {
              origin = undefined;
            }
            const providerResult = await runProviderMiddleware(
              body,
              {
                provider: {
                  id: channel.providerCode,
                  name: channel.groupName,
                  account: { ref: channel.keyPoolId },
                  model: channel.upstreamModel ?? rawModel,
                  ...(origin ? { origin } : {}),
                },
                model: channel.upstreamModel ?? rawModel,
                endpoint,
                userId: req.userId,
                state: middlewareState,
                ...(req.caller ? { caller: req.caller } : {}),
              },
              middlewarePlugins,
            );
            const accountResult = await runAccountMiddleware(
              { ref: channel.keyPoolId },
              {
                model: channel.upstreamModel ?? rawModel,
                endpoint,
                userId: req.userId,
                state: middlewareState,
                ...(req.caller ? { caller: req.caller } : {}),
              },
              middlewarePlugins,
            );
            if (accountResult.skip) {
              lastError = `plugin skipped account (${channel.keyPoolId})`;
              forwardAttempts.push({
                provider_code: channel.providerCode,
                account_ref: channel.keyPoolId,
                model: channel.upstreamModel ?? rawModel,
                status: "skipped",
                latency_ms: Math.max(0, Date.now() - attemptWallStart),
                error: "plugin skipped account",
              });
              continue candidatesLoop;
            }
            const candidateBody = providerResult.value;
            const withModel = stripFalseStreamForProvider(
              channel.providerCode,
              channel.upstreamModel &&
                channel.upstreamModel !== candidateBody["model"]
                ? { ...candidateBody, model: channel.upstreamModel }
                : candidateBody,
            );
            if (channel.providerCode === "openrouter") {
              const baseUsage = isPlainRecord(withModel["usage"])
                ? withModel["usage"]
                : {};
              const baseStreamOptions = isPlainRecord(
                withModel["stream_options"],
              )
                ? withModel["stream_options"]
                : {};
              requestBodyText = JSON.stringify({
                ...withModel,
                usage: { ...baseUsage, include: true },
                ...(withModel["stream"] === true
                  ? {
                      stream_options: {
                        ...baseStreamOptions,
                        include_usage: true,
                      },
                    }
                  : {}),
              });
            } else {
              requestBodyText = JSON.stringify(withModel);
            }
          } catch (err) {
            if (err instanceof MiddlewareRejectError) {
              return {
                ok: false,
                reason: err.message,
                lastHttpStatus: err.status,
              };
            }
            logger.warn(
              "[relay-upstream-forwarder] onProvider/onAccount 插件异常，已按原 body 继续",
              {
                error: err instanceof Error ? err.message : String(err),
              },
            );
          }
        }
        const init = {
          method: "POST",
          headers: applyUpstreamHeaderPlugins(plugins, {
            "Content-Type": "application/json",
            ...(channel.apiKey && channel.apiKey !== "no-key-required"
              ? { Authorization: `Bearer ${channel.apiKey}` }
              : {}),
            Accept: req.stream ? "text/event-stream" : "application/json",
          }),
          body:
            requestBodyText ??
            (channel.providerCode === "openrouter"
              ? openrouterSerialized(channel.upstreamModel)
              : serializedForChannel(channel)),
          // F-616:头阶段 deadline + 客户端断开;拿到响应头后 clear 只撤定时器,正文不受限
          signal: headersTimeout.signal,
        };
        // 守卫② 接线点(2026-10-29):①只问了一次解析,建连时 fetch 会再问一次,TTL=0 的 A 记录
        // 能让"校验时公网、连接时内网"。直连分支交带 connect.lookup 钩子的 dispatcher 才堵得住。
        // 已装配代理分流时全局 dispatcher 接管,此处不得覆盖,否则代理腿被绕掉(那一支由代理解析)。
        // 2026-12-11:风控/免费额度敏感的 provider 在此单飞(见 PACED_KEY_PROVIDERS 头注)。
        // null = 冷却中且等不起 ⇒ 本轮跳过该候选,让 failover 去下一渠道,不把用户卡在队列里。
        const releaseSlot = await acquireKeyProviderSlot(channel.providerCode);
        if (!releaseSlot) {
          lastError = `provider ${channel.providerCode} cooling down, skipped`;
          forwardAttempts.push({
            provider_code: channel.providerCode,
            account_ref: channel.keyPoolId,
            model: channel.upstreamModel ?? rawModel,
            status: "skipped",
            latency_ms: Math.max(0, Date.now() - attemptWallStart),
            wait_ms: 1000,
            error: "provider cooling down",
          });
          continue candidatesLoop;
        }
        let resp: Awaited<ReturnType<typeof fetch>>;
        channelTried = true;
        try {
          if (process.env.RELAY_DIAG === "1") {
            const hs = Object.keys(
              (init as { headers?: Record<string, unknown> }).headers ?? {},
            ).join(",");
            console.log(
              `[relay-diag] send headers=${hs} bodyLen=${String(init.body).length}`,
            );
          }
          resp = isRelayOutboundProxyInstalled()
            ? await fetch(targetUrl, init)
            : ((await undiciFetch(targetUrl, {
                ...init,
                dispatcher: directEgressDispatcher(),
              })) as unknown as Response);
        } finally {
          releaseSlot();
        }
        headersTimeout.clear();
        // 格②：到达即停表并交叉校验;不可信样本 elapsedMs=null,不喂熔断(计数在 elapsed-ms 与 router 两侧留痕)
        const sample = started.stop();
        const breakerLatency: number | null = sample.trustworthy
          ? sample.elapsedMs
          : null;
        const latencyMs = sample.perfMs;

        if (!resp.ok || !resp.body) {
          lastHttpStatus = resp.status;
          // 链路诊断(2026-12-11):非 2xx 时留上游响应体前 300 字,区分「网关默认页/限流 JSON/真错误」。
          if (process.env.RELAY_DIAG === "1") {
            const peek = await resp
              .clone()
              .text()
              .catch(() => "");
            console.log(
              `[relay-diag] upstream ${resp.status} ct=${resp.headers?.get?.("content-type") ?? ""} body=${peek.slice(0, 300).replace(/\s+/g, " ")}`,
            );
          }
          // F-678:429 的 Retry-After 原样留底(上游没给就保持 undefined,不伪造)
          if (resp.status === 429)
            lastRetryAfter = resp.headers?.get?.("retry-after") ?? undefined;
          lastError = `upstream ${resp.status}`;
          // F-618:非 2xx 的 body 必须消费/取消,否则 undici 不归还 socket(失败风暴下连接池耗尽)。
          // 2026-12-21:读取克隆体留 500 字片段,供检索端点把上游拒绝原话交还调用方。
          // 第 290 批:顺带从错误体提取厂商已计费用量，供 handed_on 独立行保留。
          let failureUsage: ReturnType<typeof extractFailureUsage> = null;
          if (typeof resp.clone === "function") {
            const errText = await resp
              .clone()
              .text()
              .catch(() => "");
            if (errText.trim()) {
              failureUsage = extractFailureUsage(errText);
              // 保留上游原文（不压缩内部空白，避免改变 JSON 字符串值），上限 2000 字。
              lastErrorBody = errText.trim().slice(0, 2000);
            }
          }
          forwardAttempts.push({
            provider_code: channel.providerCode,
            account_ref: channel.keyPoolId,
            model: channel.upstreamModel ?? rawModel,
            status: "failed",
            http_status: resp.status,
            latency_ms: Math.round(latencyMs),
            error: lastError,
            ...(failureUsage ?? {}),
          });
          // F-676:429 的退避头同样喂给渠道熔断 —— 上游说 300s 就 300s 不进 half-open,
          // 不再一律 60s 后重新 probe(那等于每 60s 主动撞一次限流)。
          const rateBackoffMs =
            resp.status === 429 ? planRateBackoff(resp.headers).ms : 0;
          await resp.body?.cancel().catch(() => {});
          // F-617:只有 5xx / 429 / 网络错误才是渠道故障;4xx 是请求本身的问题,
          // 一律计进熔断 ⇒ 3 个坏参数请求就能把全部候选打掉(自伤式熔断)。
          // 2026-12-14:402 例外 —— 上游 402 是「这个渠道/账号没钱了」,换候选可能变好,
          // 必须按渠道故障 failover;否则欠费渠道排在最前会把整族模型全部打瘫(实测
          // 硅基流动余额不足 402 抢在 SwiftAPI 前,deepseek 模型一律 402)。
          const isClientError =
            resp.status >= 400 &&
            resp.status < 500 &&
            resp.status !== 429 &&
            resp.status !== 402;
          if (!isClientError) {
            await recordChannelResult(
              channel.keyPoolId,
              false,
              breakerLatency,
              rateBackoffMs,
            ).catch(() => {});
            continue candidatesLoop; // failover:下一候选
          }
          // 401/403:该 key 凭据异常 ⇒ 换下一候选,但不计渠道熔断(不是渠道挂了)
          if (resp.status === 401 || resp.status === 403)
            continue candidatesLoop;
          // 其余 4xx(参数/未知模型/上下文超限):同样的请求换候选也不会变好 ⇒ fail-fast
          lastError = `upstream ${resp.status} (client error)`;
          channelClientError = true;
          break candidatesLoop;
        }

        // F-674:渠道腿此前只看 resp.ok,200 text/html / 错误 JSON 也记 key 健康并当成功
        // 透传,坏渠道长期判健康永不熔断(baseUrl 配成登录页/维护页即可触发)。
        // 非流式 chat 必须校验协议体可解析且含 choices,否则按 server 失败 failover
        // (与账号池腿的 JSON 解析判据对齐)。content-type 明确非 JSON 时不必再解析。
        if (!req.stream && endpoint === "chat") {
          const contentType = resp.headers?.get?.("content-type") ?? "";
          let protocolOk = contentType === "" || /json/i.test(contentType);
          // 探针走 clone(),不消费调用方要读的正文;非完整 Response 实现(降级/替身)不做解析判定
          if (protocolOk && typeof resp.clone === "function") {
            try {
              const probe = (await resp.clone().json()) as Record<
                string,
                unknown
              > | null;
              protocolOk =
                !!probe &&
                Array.isArray(probe["choices"]) &&
                probe["choices"].length > 0;
            } catch {
              protocolOk = false;
            }
          }
          if (!protocolOk) {
            lastHttpStatus = 502;
            lastError = "upstream invalid chat protocol body";
            await resp.body?.cancel().catch(() => {});
            await recordChannelResult(
              channel.keyPoolId,
              false,
              breakerLatency,
            ).catch(() => {});
            continue candidatesLoop;
          }
        }
        // 检索端点：只校验响应是合法 JSON 对象且不是空错误信封；具体字段按厂商原样透传
        // （Cohere v2 embeddings/embeddings、Voyage data、Jina/Cohere results|data 都合法）。
        if (
          !req.stream &&
          retrievalEndpoint &&
          typeof resp.clone === "function"
        ) {
          let protocolOk = true;
          try {
            const probe = (await resp.clone().json()) as unknown;
            if (!probe || typeof probe !== "object") protocolOk = false;
            else if (!Array.isArray(probe)) {
              const rec = probe as Record<string, unknown>;
              const hasPayload =
                Array.isArray(rec["data"]) ||
                Array.isArray(rec["results"]) ||
                Array.isArray(rec["embeddings"]) ||
                isPlainRecord(rec["embeddings"]) ||
                Array.isArray(rec["embeddings_by_type"]);
              if (rec["error"] && !hasPayload) protocolOk = false;
            }
          } catch {
            protocolOk = false;
          }
          if (!protocolOk) {
            lastHttpStatus = 502;
            lastError = `upstream invalid ${endpoint} protocol body`;
            await resp.body?.cancel().catch(() => {});
            await recordChannelResult(
              channel.keyPoolId,
              false,
              breakerLatency,
            ).catch(() => {});
            continue candidatesLoop;
          }
        }

        // F-617:成功只认 2xx;上面 4xx 分支不记成功也不记失败
        // F-337:流式请求若由调用方在流结束后判定成败(deferStreamSuccess),这里不预记成功——
        // 否则那记成功会把连续失败计数清零,流内错误帧永远推不开熔断。
        if (!req.deferStreamSuccess) {
          await recordChannelResult(
            channel.keyPoolId,
            true,
            breakerLatency,
          ).catch(() => {});
        }
        if (endpoint === "chat") rememberPromptText(resp, req, body);
        forwardAttempts.push({
          provider_code: channel.providerCode,
          account_ref: channel.keyPoolId,
          model: channel.upstreamModel ?? rawModel,
          status: "success",
          http_status: resp.status,
          latency_ms: Math.round(latencyMs),
          ...(netRetries > 0 ? { wait_ms: 3000 } : {}),
        });
        return {
          ok: true,
          response: resp,
          channel,
          latencyMs,
          latencyTrusted: sample.trustworthy,
          attempts: forwardAttempts,
        };
      } catch (e) {
        headersTimeout.clear();
        // F-670:客户端断开不算渠道故障 ⇒ 不计失败直接 break;仅头超时才计失败。
        if ((e as Error)?.name === "AbortError" && !headersTimeout.timedOut()) {
          clientAborted = true;
          break candidatesLoop;
        }
        lastError = headersTimeout.timedOut()
          ? `upstream headers timeout (${relayUpstreamHeadersTimeoutMs()}ms)`
          : (e as Error)?.message || "upstream network error";
        forwardAttempts.push({
          provider_code: channel.providerCode,
          account_ref: channel.keyPoolId,
          model: channel.upstreamModel ?? rawModel,
          status: "failed",
          latency_ms: Math.max(0, Date.now() - attemptWallStart),
          error: lastError,
        });
        const errSample = started.stop();
        const errBreakerLatency = errSample.trustworthy
          ? errSample.elapsedMs
          : null;
        // Remote magpie 自愈：私网 IP 漂移时同地址重试必然继续失败，先扫局域网找回再重试一次。
        if (
          !lanRecovered &&
          !headersTimeout.timedOut() &&
          !req.signal?.aborted
        ) {
          lanRecovered = true;
          const recoveredBase = await tryRediscoverRemoteMagpie(
            channel.providerCode,
          ).catch(() => null);
          if (recoveredBase && recoveredBase !== channel.baseUrl) {
            channel.baseUrl = recoveredBase;
            netRetries = 0;
            continue;
          }
        }
        // 连接层重试:只对**网络层抛错**退避重试;头阶段超时仍按 F-616 直接 failover
        // (上游已建连却不回头,再等一轮只会把用户等待拉长,换号才是正解)。
        // 客户端断开不在此列(上面已 break)。
        const backoff = RELAY_NET_RETRY_BACKOFF_MS[netRetries];
        if (
          typeof backoff === "number" &&
          !headersTimeout.timedOut() &&
          !req.signal?.aborted
        ) {
          netRetries += 1;
          await sleepMs(backoff);
          continue;
        }
        await recordChannelResult(
          channel.keyPoolId,
          false,
          errBreakerLatency,
        ).catch(() => {});
        continue candidatesLoop;
      }
    }
  }

  if (
    !retrievalEndpoint &&
    channelTried &&
    !channelClientError &&
    !clientAborted &&
    !req.signal?.aborted
  ) {
    const { poolResult, middlewareRejected } = await attemptAccountPool(
      "key_pool_failed",
      `${lastError}${lastHttpStatus ? ` (HTTP ${lastHttpStatus})` : ""}`,
    );
    if (middlewareRejected) return middlewareRejected;
    if (poolResult?.ok) {
      rememberPromptText(poolResult.response, req);
      return poolResult;
    }
  }

  return {
    ok: false,
    reason: lastError,
    lastHttpStatus,
    ...(forwardAttempts.length > 0 ? { attempts: forwardAttempts } : {}),
    ...(lastRetryAfter ? { retryAfter: lastRetryAfter } : {}),
    ...(retrievalEndpoint && lastErrorBody
      ? { upstreamError: lastErrorBody }
      : {}),
  };
}

// =============================================================================
// 流式管道:上游 OpenAI SSE → 客户端直通 + 用量聚合
// =============================================================================

export interface PipedStreamStats {
  /** 聚合的 assistant 文本(delta.content 拼接,计费/缓存估算用) */
  responseText: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  /** 上游 usage.completion_tokens_details.reasoning_tokens;0=未回分项 */
  reasoningTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
  ttftMs: number | null;
  /** 从请求开始到首个可见文本 / 首个推理增量（reasoning_content/reasoning/thinking）的毫秒耗时 */
  firstTextMs: number | null;
  firstReasoningMs: number | null;
  /** 可见正文从累计 10% 字节到 90% 字节的耗时按 10/8 外推的整段流速窗口（毫秒），样本不足为 null */
  flowMs: number | null;
  httpStatus: number;
  /**
   * 上游是否已经自己发过带 `finish_reason` 的帧（2026-10-23 加）。
   * 调用方据此决定收尾要不要补结束帧：**补了就重复**——客户端会收到两个 finish
   * （部分实现按最后一个覆盖、部分直接当协议错），且 usage 帧会被夹在两个 finish
   * 之间，偏离 OpenAI 的 finish → usage → [DONE] 顺序。
   */
  sawFinish: boolean;
  /** 上游最后一帧给出的 finish_reason（原词，如 stop/tool_calls/end_turn）；没给为 null。 */
  upstreamStop: string | null;
  /**
   * 最近一帧的 `id`（2026-10-23 加）。
   * verbatim 转发的帧带的是上游 id，而收尾的 usage/stop 帧由本服务生成——
   * 不统一就会在同一条流里出现两个 id，按 id 聚合/串联追踪的实现会把它当成两条流。
   * 调用方造收尾帧时应优先用它，缺失再回落到自己生成的 id。
   */
  lastFrameId: string | null;
  /**
   * 上游以「积分」计费且**不返回 token** 时的真实扣减量（2026-10-23 加，qoder 首用）。
   * 这类上游（Qoder）usage 的 token 字段恒 0，唯一真实计量是 credits；
   * 桥把它放在终止帧的 `x_qoder_credits` / `usage.credits` 里。
   * null = 本流未提供（或该上游本来就按 token 计费，值在 prompt/completion 上）。
   */
  upstreamCredits: number | null;
  /**
   * 动态成本采集(2026-11-14):上游回传的本次调用真实成本(USD)。
   * OpenRouter(usage.include=true)在 usage.cost / usage.total_cost 回传;
   * 桥类上游可放顶层 `x_upstream_cost_usd`。null = 本流未提供。
   */
  upstreamCostUsd: number | null;
  /**
   * F-337:上游 HTTP 200 但 SSE 内携带 `error` 帧,或整条流零 choices/零 usage
   * 且未带 finish(只发 [DONE] 的空流,额度耗尽/模型不存在常见形态)。
   * 非 null = 本次转发应判失败:调用方据此不按 success 计费、把渠道记失败、
   * 并在尚未向客户端写帧时回退到既有 ai-service 链路。
   */
  streamError: string | null;
  /**
   * 流内信封错误判据(2026-11-17):把「可重试的瞬时档」与「业务错」分开。
   * 调用方据此决定:瞬时档且 `writtenFrames === 0` ⇒ **不罚号 + 重开上游**;
   * 其余情形仍按 F-337 记失败 + 换号。
   */
  envelopeError: EnvelopeError | null;
  /** 已向客户端写出的帧数(含 SSE 注释帧之外的每一帧);0 = 一个字节都没写,重开是安全的 */
  writtenFrames: number;
  tierServed?: string | null;
}

interface PipeStreamOptions {
  /** verbatim 模式(chat flavor):原样转发上游 SSE 行(调用方补 \n\n 帧) */
  writeLine?: (line: string) => void;
  /** textMode(legacy /v1/completions):不转发原始行,改为每个 delta.content 触发一次 */
  emitText?: (text: string) => void;
  signal?: AbortSignal;
  /**
   * 请求体 messages 的序列化文本(SDB-08):usage 缺失时用于估算 promptTokens(1 token ≈ 4 字符)。
   * 未显式传入时,用 forwardToChannel 登记的「响应 → 请求体」映射还原。
   */
  promptText?: string;
  /**
   * 每处理完一帧回调当前聚合统计(2026-11-26 加)。
   * 供调用方在 pipe 中途抛错/客户端断连时拿到已产出的部分用量,避免整单按 0 结算。
   * 回调收到的是同一个可变对象,调用方只应读取、不应修改或长期保存副本。
   */
  onStats?: (stats: PipedStreamStats) => void;
  /**
   * 空闲心跳间隔(ms)。verbatim 模式下若距上次真实写出超过该时长,写一帧 SSE 注释 `: ping`;
   * 0 = 关闭。不传走 `RELAY_STREAM_HEARTBEAT_MS`,默认 5000(与 qoder2api-hub 对齐)。
   * textMode(legacy completions)没有 verbatim 写口,天然不心跳。
   */
  heartbeatMs?: number;
  /**
   * 逐帧事件变换（2026-12-20，对标 Magpie 网关中间件 onEvent）：verbatim / text 两种模式都会在
   * 解析出 data JSON 之后、写出与统计之前调用。返回 null 表示丢弃该帧（不写客户端、不计入统计）；
   * 返回新对象表示用新帧替换；抛错时保留原始帧继续。不传 = 零开销原样透传。
   */
  transformEvent?: (
    event: Record<string, unknown>,
  ) => Promise<Record<string, unknown> | null> | Record<string, unknown> | null;
}

/** 从 SSE data 行解析 JSON(忽略 [DONE] 与非 data 行)。 */
function parseSseData(line: string): Record<string, unknown> | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith("data:")) return null;
  const payload = trimmed.slice(5).trim();
  if (!payload || payload === "[DONE]") return null;
  try {
    const json = JSON.parse(payload);
    return json && typeof json === "object"
      ? (json as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function readNum(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) && v >= 0
    ? Math.floor(v)
    : 0;
}

/** 读小数（credits 是小数，不能过 readNum 的取整） */
function readFloat(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
}

/**
 * 严格判定 SSE 终止帧：payload 恰好为 `[DONE]`（正文里出现该字样不得误判）。
 * 与 relay-account-forwarder 的同名判据同构（那边是消费上游流时的内部私有函数）。
 */
function isSseDoneFrame(line: string): boolean {
  const idx = line.indexOf(":");
  if (idx < 0) return false;
  return line.slice(idx + 1).trim() === "[DONE]";
}

/**
 * 上游 OpenAI SSE 管道(双模式):
 * - verbatim(writeLine):逐行转发上游原始 data 行到客户端(OpenAI chunk 格式天然兼容,不改写)
 * - textMode(emitText):解析每个 delta.content 并回调(legacy /v1/completions 流式,由调用方自行组 text chunk)
 * 两种模式都聚合内容 + 末尾 usage chunk(prompt_tokens_details.cached_tokens / Anthropic cache 字段),
 * 返回聚合统计供调用方 recordCall 计费。
 *
 * 终止帧职责(2026-10-23 修):
 * 上游自带的 `data: [DONE]` **一律不转发**。流结束标记由调用方（统一收尾出口）发且只发一次。
 * 原实现 verbatim 转发上游 `[DONE]`，收尾又补一个 ⇒ 客户端收到**双终止帧**：
 * 严格实现（遇 [DONE] 即 dispose 流、或视二次 DONE 为协议错误）会提前截断或报错，
 * 宽松实现则白跑一轮解析。这不只影响账号池桥——任何自带 [DONE] 的 OpenAI 兼容上游都中招。
 */
export async function pipeChannelStream(
  upstream: Response,
  opts: PipeStreamOptions,
): Promise<PipedStreamStats> {
  const textMode = typeof opts.emitText === "function";
  const stats: PipedStreamStats = {
    responseText: "",
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    reasoningTokens: 0,
    cacheReadTokens: 0,
    cacheCreationTokens: 0,
    ttftMs: null,
    firstTextMs: null,
    firstReasoningMs: null,
    flowMs: null,
    httpStatus: upstream.status,
    sawFinish: false,
    upstreamStop: null,
    lastFrameId: null,
    upstreamCredits: null,
    upstreamCostUsd: null,
    streamError: null,
    envelopeError: null,
    writtenFrames: 0,
    tierServed: null,
  };
  const startedAt = Date.now();
  // 可见正文增量时间线（相对请求起点毫秒 + 字节数），收尾算 flow_ms
  const flowSamples: Array<{ at: number; bytes: number }> = [];
  const reader = upstream.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  // F-337:是否见过任何有效内容帧(choices/usage)。只发 [DONE] 的空流恒为 false。
  let sawAnyChunk = false;
  // 2026-12-04:号池桥部分上游发完 `data: [DONE]` 后不关连接(keep-alive)，
  // 原循环只认 EOF，会永久卡住、收尾 [DONE] 发不出去，CLI 侧表现为 probe 永不结束。
  // 收到终止帧即视为流结束，不再等 TCP 关闭。
  let sawDoneFrame = false;
  // 空闲心跳(见 DEFAULT_STREAM_HEARTBEAT_MS 头注):只对 verbatim 模式生效,writeLine 即写口。
  let lastWriteAt = startedAt;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  const stopHeartbeat = () => {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  };
  const abort = () => {
    stopHeartbeat();
    void reader.cancel().catch(() => {});
  };
  opts.signal?.addEventListener("abort", abort, { once: true });

  const heartbeatMs = opts.heartbeatMs ?? streamHeartbeatMs();
  if (!textMode && typeof opts.writeLine === "function" && heartbeatMs > 0) {
    const writeLine = opts.writeLine;
    heartbeatTimer = setInterval(() => {
      if (Date.now() - lastWriteAt < heartbeatMs) return;
      try {
        writeLine(": ping\n\n");
        lastWriteAt = Date.now();
      } catch {
        // 客户端已断开:写口抛错后继续定时只会刷屏,停表交给 reader 自行结束。
        stopHeartbeat();
      }
    }, heartbeatMs);
    heartbeatTimer.unref?.();
  }

  const handleLine = async (line: string) => {
    // 终止帧不转发（见函数头注释：结束标记只由调用方发一次）
    if (isSseDoneFrame(line)) {
      sawDoneFrame = true;
      return;
    }
    let json = parseSseData(line);
    const envelope = json ? detectEnvelopeError(json) : null;
    if (envelope) {
      stats.envelopeError = envelope;
      stats.streamError = `upstream SSE error: ${envelope.detail}`.slice(
        0,
        200,
      );
      // 可重试瞬时档(418/429/5xx)且尚未向客户端写出任何帧 ⇒ 这一帧不转发,
      // 交给调用方整条重开上游(对标对照站「双层重试」的信封层)。
      if (envelope.retryable && stats.writtenFrames === 0) return;
      // 其余情形保持 F-337 老行为:错误帧原样交给客户端(它会以 data: 行出现),
      // 调用方据 stats.streamError 记失败并在收尾时补一条 error 事件。
    }
    // 插件 onEvent 逐帧变换(2026-12-20):解析出普通 data 帧后、写出与统计之前过一遍变换；
    // 插件丢弃(null)则该帧不写客户端也不计统计；抛错保留原始帧继续。
    let replaced = false;
    if (json && !envelope && opts.transformEvent) {
      try {
        const next = await opts.transformEvent(json);
        if (next === null) return;
        if (next && typeof next === "object" && !Array.isArray(next)) {
          json = next;
          replaced = true;
        }
      } catch (err) {
        logger.warn("[relay-upstream] transformEvent 失败，已保留原始帧", {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
    if (!textMode) {
      const outLine = replaced && json ? `data: ${JSON.stringify(json)}` : line;
      opts.writeLine?.(`${outLine}\n\n`);
      stats.writtenFrames += 1;
      lastWriteAt = Date.now();
    }
    if (!json || envelope) return;
    // F-337 的判据已上移并扩宽:错误帧在写口之前就被 `detectEnvelopeError` 拦下
    // (`error` 字段 / `statusCodeValue` / 顶层 `code` 三种形态),这里不再重复判定。
    if (Array.isArray(json["choices"]) || json["usage"] !== undefined)
      sawAnyChunk = true;
    const servedTier = json["service_tier"] ?? json["serviceTier"]
    if (typeof servedTier === "string") {
      const normalized = servedTier.trim().toLowerCase()
      if (normalized && normalized !== "auto" && normalized !== "default") {
        stats.tierServed = normalized
      }
    }
    if (stats.ttftMs === null) stats.ttftMs = Date.now() - startedAt;
    // 记住上游帧 id，供调用方造收尾帧时复用它（同一条流只应有一个 id）
    if (typeof json["id"] === "string" && json["id"])
      stats.lastFrameId = json["id"];
    const choices = json["choices"] as
      Array<Record<string, unknown>> | undefined;
    // 上游已给结束帧**且该帧确实被转发**⇒ 记下来，调用方收尾不再补（否则出现两个 finish）。
    // textMode 不转发原始行（由调用方按 text chunk 重发），故那里不算——收尾仍须补结束帧。
    if (Array.isArray(choices)) {
      for (const c of choices) {
        const fr = c?.["finish_reason"];
        if (typeof fr === "string" && fr.trim()) stats.upstreamStop = fr.trim();
      }
    }
    if (
      !textMode &&
      Array.isArray(choices) &&
      choices.some(
        (c) =>
          c?.["finish_reason"] !== null && c?.["finish_reason"] !== undefined,
      )
    ) {
      stats.sawFinish = true;
    }
    const delta = choices?.[0]?.["delta"] as
      Record<string, unknown> | undefined;
    const eventType = typeof json["type"] === "string" ? json["type"] : "";
    let reasoningDelta: unknown =
      delta?.["reasoning_content"] ??
      delta?.["reasoning"] ??
      delta?.["thinking"];
    let content: unknown = delta?.["content"];
    // Anthropic 原生 SSE：thinking_delta / text_delta（以及 content_block_start 首块文本）
    if (eventType === "content_block_delta") {
      const blockDelta = json["delta"] as Record<string, unknown> | undefined;
      if (blockDelta?.["type"] === "thinking_delta")
        reasoningDelta = blockDelta["thinking"];
      else if (blockDelta?.["type"] === "text_delta")
        content = blockDelta["text"];
    } else if (eventType === "content_block_start") {
      const block = json["content_block"] as
        Record<string, unknown> | undefined;
      if (block?.["type"] === "thinking") reasoningDelta = block["thinking"];
      else if (block?.["type"] === "text") content = block["text"];
    } else if (eventType === "response.output_text.delta") {
      // OpenAI Responses API 流式文本增量
      content = json["delta"];
    } else if (
      eventType === "response.reasoning_summary_text.delta" ||
      eventType === "response.reasoning_text.delta"
    ) {
      reasoningDelta = json["delta"];
    } else if (typeof choices?.[0]?.["text"] === "string") {
      // legacy completions chunk：choices[0].text
      content = choices[0]["text"];
    }
    if (
      stats.firstReasoningMs === null &&
      typeof reasoningDelta === "string" &&
      reasoningDelta.length > 0
    ) {
      stats.firstReasoningMs = Date.now() - startedAt;
    }
    if (typeof content === "string" && content.length > 0) {
      if (stats.firstTextMs === null)
        stats.firstTextMs = Date.now() - startedAt;
      flowSamples.push({
        at: Date.now() - startedAt,
        bytes: Buffer.byteLength(content, "utf8"),
      });
      stats.responseText += content;
      if (textMode) {
        opts.emitText!(content);
        stats.writtenFrames += 1;
      }
    }
    const usage = json["usage"] as Record<string, unknown> | undefined;
    if (usage) {
      stats.promptTokens = readNum(usage["prompt_tokens"]);
      stats.completionTokens = readNum(usage["completion_tokens"]);
      stats.totalTokens = readNum(usage["total_tokens"]);
      const completionDetails = usage["completion_tokens_details"] as
        Record<string, unknown> | undefined;
      stats.reasoningTokens = readNum(completionDetails?.["reasoning_tokens"]);
      const details = usage["prompt_tokens_details"] as
        Record<string, unknown> | undefined;
      stats.cacheReadTokens = readNum(details?.["cached_tokens"]);
      stats.cacheReadTokens = Math.max(
        stats.cacheReadTokens,
        readNum(usage["cache_read_input_tokens"]),
      );
      stats.cacheCreationTokens = readNum(usage["cache_creation_input_tokens"]);
      // 积分计费上游（qoder）：token 恒 0，credits 才是真实扣减量
      const usageCredits = readFloat(usage["credits"]);
      if (usageCredits !== null) stats.upstreamCredits = usageCredits;
      // 动态成本(2026-11-14):OpenRouter 在 usage.cost 回传本次真实成本(USD)
      const usageCost =
        readFloat(usage["cost"]) ?? readFloat(usage["total_cost"]);
      if (usageCost !== null) stats.upstreamCostUsd = usageCost;
    }
    // 桥上把 credits 同时放在帧顶层（x_qoder_credits），usage 缺失时也能取到
    const frameCredits = readFloat(json["x_qoder_credits"]);
    if (frameCredits !== null) stats.upstreamCredits = frameCredits;
    // 通用上游成本字段:顶层 `x_upstream_cost_usd`(桥/自建网关可能透传)
    const frameCost = readFloat(json["x_upstream_cost_usd"]);
    if (frameCost !== null) stats.upstreamCostUsd = frameCost;
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, nl).replace(/\r$/, "");
        buffer = buffer.slice(nl + 1);
        await handleLine(line);
        opts.onStats?.(stats);
        if (sawDoneFrame) break;
      }
      if (sawDoneFrame) break;
    }
    if (buffer.trim()) {
      await handleLine(buffer.trim());
      opts.onStats?.(stats);
    }
  } finally {
    stopHeartbeat();
    opts.signal?.removeEventListener("abort", abort);
    if (sawDoneFrame) {
      try {
        await reader.cancel();
      } catch {
        /* 上游已结束/已断开 */
      }
    }
    reader.releaseLock();
  }
  // usage 缺失(上游未开 stream_options.include_usage)→ 按字符估算兜底(1 token ≈ 4 字符)。
  // SDB-08(2026-11-11 修):旧判据 `totalTokens === 0` 且兜底体只补 completionTokens
  // ⇒ 计费公式的 input 侧(promptTokens)永久为 0(结构性少收);而 total>0 但
  // prompt=completion=0 时旧判据又完全不触发,整单按 0 计费。现按「明细是否为 0」判定:
  //  - total>0:上游只给总量,无法拆 input/output ⇒ completion=total、prompt 记 0 并告警;
  //  - total=0:按请求体估算 prompt、按正文长度估算 completion,两部分都补;
  //  - 只有一侧为 0:缺失侧独立估算,不能因为另一侧有值就整单放过(2026-11-26 收口)。
  if (stats.promptTokens === 0 && stats.completionTokens === 0) {
    if (stats.totalTokens > 0) {
      stats.completionTokens = stats.totalTokens;
      logger.warn(
        `[relay-upstream] usage_fallback reason=total_only total=${stats.totalTokens}`,
        {
          httpStatus: stats.httpStatus,
          promptTokens: 0,
          completionTokens: stats.completionTokens,
        },
      );
    } else {
      const promptText =
        opts.promptText ?? promptTextByResponse.get(upstream) ?? "";
      stats.promptTokens = estimateTextTokens(promptText);
      stats.completionTokens = estimateTextTokens(stats.responseText);
      stats.totalTokens = stats.promptTokens + stats.completionTokens;
    }
  } else if (stats.promptTokens === 0 || stats.completionTokens === 0) {
    const promptText =
      opts.promptText ?? promptTextByResponse.get(upstream) ?? "";
    if (stats.promptTokens === 0)
      stats.promptTokens = estimateTextTokens(promptText);
    if (stats.completionTokens === 0)
      stats.completionTokens = estimateTextTokens(stats.responseText);
    stats.totalTokens = stats.promptTokens + stats.completionTokens;
    logger.warn("[relay-upstream] usage_fallback reason=one_side_missing", {
      httpStatus: stats.httpStatus,
      promptTokens: stats.promptTokens,
      completionTokens: stats.completionTokens,
    });
  }
  // F-337:整条流没有任何 choices/usage(只发 [DONE] 的空流)、且没有显式 error 帧
  // ⇒ 上游故障被伪装成成功流。留底 streamError,调用方据此不记 success/不白扣输入 token。
  if (stats.streamError === null && !sawAnyChunk) {
    stats.streamError =
      "upstream returned empty stream (no choices/usage/finish)";
  }
  const totalFlowBytes = flowSamples.reduce(
    (sum, sample) => sum + sample.bytes,
    0,
  );
  if (flowSamples.length >= 2 && totalFlowBytes >= 2) {
    const tenPercent = totalFlowBytes * 0.1;
    const ninetyPercent = totalFlowBytes * 0.9;
    let cumulative = 0;
    let atTen: number | null = null;
    let atNinety: number | null = null;
    for (const sample of flowSamples) {
      cumulative += sample.bytes;
      if (atTen === null && cumulative >= tenPercent) atTen = sample.at;
      if (atNinety === null && cumulative >= ninetyPercent)
        atNinety = sample.at;
    }
    if (atTen !== null && atNinety !== null && atNinety > atTen) {
      stats.flowMs = Math.round(((atNinety - atTen) * 10) / 8);
    }
  }
  return stats;
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
