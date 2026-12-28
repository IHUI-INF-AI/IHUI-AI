// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 端侧模型门面(2026-11-28 立):三用例 + 状态机,对业务侧只暴露同步判据与异步兜底。
 *
 * 纪律:
 *   - 发送链只读 `peekIntentSignals`(同步,零 await),预热在输入停顿期完成;
 *   - 模型不可用/超时/加载失败一律回落关键词,**绝不增加首字延迟**;
 *   - 每次分类/兜底都打一条诊断(仅 __DEV__),线上不刷日志。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { canvasToolsFor, detectAppControlIntent } from '@ihui/shared/utils/app-control-intent'
import { probeDeviceCapability } from './device'
import { createOnDeviceEngine } from './engine'
import {
  combineSignals,
  buildIntentPrompt,
  labelToSignals,
  parseIntentLabel,
  signalsToTools,
} from './intent'
import { DEFAULT_ON_DEVICE_MODEL } from './model-catalog'
import { getModelBytes, hasModelFile, modelFilePath } from './model-store'
import {
  INTENT_CACHE_LIMIT,
  INTENT_MAX_TOKENS,
  INTENT_TIMEOUT_MS,
  OFFLINE_MAX_TOKENS,
  ON_DEVICE_DISABLED,
} from './policy'
import { redactText, type RedactOptions } from './redact'
import type { OnDeviceEngine, OnDeviceIntentSignals, OnDeviceStatus } from './types'
import { log as rlog } from '@ihui/ui-native'

const MODEL = DEFAULT_ON_DEVICE_MODEL

let engine: OnDeviceEngine | null = null
let status: OnDeviceStatus = {
  state: 'idle',
  engineId: null,
  modelId: MODEL.id,
  modelPath: null,
  modelBytes: null,
  deviceSupported: false,
  reason: 'not_initialized',
}
let inFlight: Promise<boolean> | null = null
/** 引擎正在推理。单独一个布尔而不是读 status.state:后者会被 TS 的控制流收窄成旧类型。 */
let engineBusy = false
/** 语义缓存:key = 输入原文,value = 信号。Map 插入序天然 LRU(超限删最早的)。 */
const intentCache = new Map<string, OnDeviceIntentSignals>()

function log(message: string, data?: Record<string, unknown>): void {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    rlog.info(`[on-device] ${message}`, data ?? '')
  }
}

function setStatus(patch: Partial<OnDeviceStatus>): void {
  status = { ...status, ...patch }
}

function cacheSet(text: string, signals: OnDeviceIntentSignals): void {
  if (intentCache.size >= INTENT_CACHE_LIMIT) {
    const oldest = intentCache.keys().next().value
    if (typeof oldest === 'string') intentCache.delete(oldest)
  }
  intentCache.delete(text)
  intentCache.set(text, signals)
}

function cacheGet(text: string): OnDeviceIntentSignals | null {
  const hit = intentCache.get(text)
  if (!hit) return null
  intentCache.delete(text)
  intentCache.set(text, hit)
  return hit
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('on_device_timeout')), ms)
  })
  try {
    return await Promise.race([promise, timeout])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export function getOnDeviceStatus(): OnDeviceStatus {
  return { ...status }
}

export function isOnDeviceReady(): boolean {
  return status.state === 'ready' && Boolean(engine?.isLoaded())
}

/**
 * 幂等初始化。失败不缓存(用户可能刚下载完模型,下一次调用要能重试)。
 * 返回 true 表示“引擎已加载,可以推理”。
 */
export function ensureOnDeviceReady(): Promise<boolean> {
  if (isOnDeviceReady()) return Promise.resolve(true)
  if (inFlight) return inFlight
  inFlight = doEnsure().finally(() => {
    inFlight = null
  })
  return inFlight
}

async function doEnsure(): Promise<boolean> {
  if (ON_DEVICE_DISABLED) {
    setStatus({ state: 'unsupported', reason: 'disabled_by_env', deviceSupported: false })
    return false
  }
  let capability
  try {
    capability = await probeDeviceCapability()
  } catch {
    setStatus({ state: 'unsupported', reason: 'probe_failed', deviceSupported: false })
    return false
  }
  if (!capability.supported) {
    setStatus({
      state: 'unsupported',
      reason: capability.reason ?? 'device_unsupported',
      deviceSupported: false,
      modelBytes: getModelBytes(),
    })
    return false
  }
  setStatus({ deviceSupported: true, modelBytes: getModelBytes() })

  if (!engine) engine = createOnDeviceEngine()
  if (!engine) {
    setStatus({ state: 'no_engine', reason: 'engine_not_registered' })
    return false
  }
  if (!hasModelFile()) {
    setStatus({ state: 'no_model', reason: 'model_file_missing', modelPath: modelFilePath() })
    return false
  }

  setStatus({
    state: 'loading',
    reason: null,
    modelPath: modelFilePath(),
    modelBytes: getModelBytes(),
  })
  try {
    await engine.load(modelFilePath(), MODEL)
    setStatus({ state: 'ready', engineId: engine.id, reason: null, modelBytes: getModelBytes() })
    log('ready', { engineId: engine.id, modelBytes: status.modelBytes ?? undefined })
    return true
  } catch (err) {
    setStatus({ state: 'error', reason: toFriendlyOr(err, 'load_failed') })
    log('load failed', { reason: status.reason ?? undefined })
    return false
  }
}

/**
 * 输入期预热:关键词已命中就直接缓存(零成本),否则跑一次端侧分类。
 * 调用方必须做防抖(见 use-on-device-intent),这里不做节流。
 */
export async function warmIntent(text: string): Promise<void> {
  const trimmed = text.trim()
  if (!trimmed || trimmed.length > 1200) return
  const keyword = detectAppControlIntent(trimmed)
  if (keyword.ui || keyword.api) {
    cacheSet(trimmed, keyword)
    return
  }
  if (!(await ensureOnDeviceReady())) return
  if (!engine || engineBusy) return

  engineBusy = true
  setStatus({ state: 'busy' })
  try {
    const raw = await withTimeout(
      engine.generate(buildIntentPrompt(trimmed), {
        maxTokens: INTENT_MAX_TOKENS,
        temperature: 0,
        stop: ['\n', '<|im_end|>'],
        timeoutMs: INTENT_TIMEOUT_MS,
      }),
      INTENT_TIMEOUT_MS,
    )
    const label = parseIntentLabel(raw)
    const signals = combineSignals(keyword, labelToSignals(label))
    cacheSet(trimmed, signals)
    log('intent', { label, ui: signals.ui, api: signals.api })
  } catch (err) {
    log('intent failed', { reason: toFriendlyOr(err, 'unknown') })
  } finally {
    engineBusy = false
    setStatus({ state: 'ready' })
  }
}

/**
 * 发送时同步读判据:关键词 → 缓存 → 关键词(空)。
 * 绝不能在这里 await:ChatScreen / AgentChatScreen 的 send 是首字延迟的起点。
 */
function peekIntentSignals(text: string): OnDeviceIntentSignals {
  const keyword = detectAppControlIntent(text)
  if (keyword.ui || keyword.api) return keyword
  return cacheGet(text) ?? keyword
}

/** ChatScreen / AI 助手聊天页 的 agentTools 入口(替换 uiControlToolsFor)。 */
export function resolveAgentToolsFor(text: string): string[] {
  const base = signalsToTools(peekIntentSignals(text))
  const canvas = canvasToolsFor(text)
  if (canvas.length === 0) return base
  const merged = [...base]
  for (const tool of canvas) {
    if (!merged.includes(tool)) merged.push(tool)
  }
  return merged
}

interface OutboundPayload {
  text: string
  redacted: boolean
  hits: ReturnType<typeof redactText>['hits']
}

/** 发送前脱敏。默认只掩身份证/银行卡,手机号与邮箱只统计。 */
export function prepareOutbound(text: string, options?: RedactOptions): OutboundPayload {
  const result = redactText(text, options)
  if (result.changed) log('redacted', { hits: result.hits })
  return { text: result.text, redacted: result.changed, hits: result.hits }
}

function buildOfflinePrompt(text: string): string {
  return [
    '<|im_start|>system',
    '你是离线兜底助手。当前设备无网络，模型在手机本地运行。',
    '用两三句话回应，先说明当前处于离线状态，再给出你能确定的内容；不确定就直说需要联网。',
    '<|im_end|>',
    '<|im_start|>user',
    text.trim().slice(0, 600),
    '<|im_end|>',
    '<|im_start|>assistant',
  ].join('\n')
}

/** 去掉 Qwen3 等模型的思考块，避免把 <think> 推理过程直接显示给用户。 */
function stripThink(raw: string): string {
  return raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<think>[\s\S]*$/i, '')
    .trim()
}

/**
 * 断网兜底:仅当引擎已加载时生成短答。返回 null = 调用方继续走原有的错误提示,
 * 不改变任何既有失败面。
 */
export async function tryOfflineReply(text: string): Promise<string | null> {
  rlog.warn('[on-device] offline start', { ready: isOnDeviceReady(), busy: engineBusy })
  const ready = isOnDeviceReady() ? true : await ensureOnDeviceReady()
  if (!ready || !engine) {
    rlog.warn('[on-device] offline skip: not ready', { ready, hasEngine: !!engine })
    return null
  }
  if (engineBusy) {
    rlog.warn('[on-device] offline skip: engine busy')
    return null
  }
  engineBusy = true
  setStatus({ state: 'busy' })
  try {
    const raw = await engine.generate(buildOfflinePrompt(text), {
      maxTokens: OFFLINE_MAX_TOKENS,
      temperature: 0.3,
      stop: ['<|im_end|>'],
      timeoutMs: 45_000,
    })
    const reply = stripThink(raw)
    rlog.warn('[on-device] offline done', { chars: reply.length })
    return reply || null
  } catch (err) {
    rlog.warn('[on-device] offline failed', {
      reason: toFriendlyOr(err, 'unknown'),
    })
    return null
  } finally {
    engineBusy = false
    setStatus({ state: 'ready' })
  }
}

/** 仅测试用:清空单例状态与缓存,避免用例之间串味。 */
export function __resetOnDeviceForTests(): void {
  engine = null
  inFlight = null
  engineBusy = false
  intentCache.clear()
  status = {
    state: 'idle',
    engineId: null,
    modelId: MODEL.id,
    modelPath: null,
    modelBytes: null,
    deviceSupported: false,
    reason: 'not_initialized',
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
