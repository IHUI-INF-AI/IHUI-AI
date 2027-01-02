// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 实时语音对话 hook(web 端) —— 把 `VoiceStreamClient` 接上「麦克风采集 / 分句播放 / 打断」。
 *
 * 立因(观察):仓里 web 侧已有的是三件**分步**能力 —— `voice-input.tsx` 是 MediaRecorder
 * 整段录音后打 `/api/voice/stt`(语音输入,不是对话);`voice-stream-speaker.tsx` 是回复
 * 完成后流式朗读(TTS);`voice-record.tsx` 只是录音文件管理。**没有任何一处把
 * 「音频上行 → 服务端编排 → 分句音频下发」连成一轮**,所以 web 上也做不到
 * 「说一句、马上就有人接话、随时能打断」。
 *
 * 本 hook 只做三件事,不新增播放栈、不动既有朗读链路:
 *   ① 采集:getUserMedia → AudioContext(16000Hz) → ScriptProcessor 取 Float32 →
 *      Int16LE,按 20ms(320 样本 = 640 字节)组帧上行。
 *   ② 播放:服务端逐段下发 mp3 → decodeAudioData → 按到达顺序排队播(段间自然衔接,
 *      不重排、不丢段)。
 *   ③ 打断:立即停掉所有在播源并清队,再向服务端发 interrupt —— 先静音再说话,
 *      避免"服务端还在推、客户端已经停了"的那半秒空转。
 *
 * 另外提供一个**不依赖麦克风**的入口 `feedAudioBlob`(上传一段音频按 20ms 实时喂):
 * 本机没有可用的录音环境时,用它验证整条链路与首响指标,不假装"已经测过真麦克风"。
 */
import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'

import * as React from 'react'
import { VoiceStreamClient, type VoiceStreamEvent, type VoiceTurnMetrics } from '@ihui/api-client'
import { AUDIO_ANALYSER_SMOOTHING } from '@ihui/shared'
import { resolveWsApiBaseUrl } from '@/lib/api-base-url'
import {
  captureDesktopWatchFrame,
  closeDesktopHudVoice,
  getDesktopXiaofangSettings,
  MAX_DESKTOP_WATCH_DISPLAYS,
  nextDesktopWatchDisplayIndex,
  onDesktopHudToggleMute,
  onDesktopHudVoiceQuickMatch,
  onDesktopHudVoiceText,
  startDesktopBackgroundWatch,
  stopDesktopBackgroundWatch,
  syncDesktopHudVoice,
  takeDesktopBackgroundWatchFrame,
  touchDesktopBackgroundWatch,
  type DesktopHudScreenWatch,
} from '@/lib/desktop-hud-voice'
import { useAuthStore } from '@/stores/auth'

/** 采集/播放状态(UI 只需这五态) */
export type RealtimeVoiceState =
  'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'error'

interface RealtimeVoiceApi {
  state: RealtimeVoiceState
  /** 本轮用户话语转写(服务端 stt 事件) */
  transcript: string
  /** 本轮助手回复全文(服务端 final 事件) */
  reply: string
  /** 最近一轮实测指标(含 firstAudioMs) */
  metrics: VoiceTurnMetrics | null
  errorText: string
  /** 0~1 实时音量(10Hz),给呼吸球/波形用 */
  volume: number
  /** 当前正在播的那一句(segment_start 下发) */
  speakingText: string
  /** 麦克风是否已静音(静音只停上行,不断开语音会话/任务状态) */
  muted: boolean
  /** 切换麦克风静音(对话胶囊与桌面 HUD 共用同一状态出口) */
  toggleMute: () => void
  /** 开始(建连 + 开麦 + start) */
  start: () => Promise<void>
  /** 结束(收尾会话;不销毁 hook,可再次 start) */
  stop: () => void
  /** 打断当前回复(先静音再通知服务端) */
  interrupt: () => void
  /** 提交当前缓冲(麦克风模式下由静音自动提交,手动模式用这个) */
  commit: () => void
  /** 语音会话内发一轮文字:跳过转写直接生成并语音回复(与说话共用同一上下文) */
  sendText: (text: string) => boolean
  /** 无麦克风自测:把一段音频按 20ms 实时喂进去,走完整条链路 */
  feedAudioBlob: (blob: Blob) => Promise<void>
  /**
   * 显式后台看屏总开关(默认关闭;只有用户主动点开才生效)。
   * 开启后即使没开麦/关闭语音胶囊也保持看屏连接;按当前登录账号记住这次选择,页面重载/应用重启后自动恢复;
   * 隐私界面由既有隐私屏蔽与服务端门控自动暂停;再次点击关闭即清除记住的选择并断开看屏。
   */
  backgroundWatchEnabled: boolean
  /** 后台看屏是否已得到服务端确认(真正在看屏为 true;连接中/隐私暂停/重试中为 false) */
  backgroundWatchWatching: boolean
  /** 切换后台看屏(默认关闭;再次点击关闭并立即断开后台看屏连接) */
  toggleBackgroundWatch: () => void
  /** 后台主动动作是否已手动开启(默认关闭;只在画面摘要满足条件时执行安全动作) */
  backgroundActionEnabled: boolean
  /** 后台主动动作的触发条件与动作(最多 200 字) */
  backgroundActionGoal: string
  /** 服务端回执的后台主动动作状态提示(不持久化) */
  backgroundActionNotice: string
  /** 手动开启/关闭后台主动动作(条件为空不会开启;修改条件会自动取消授权) */
  toggleBackgroundAction: () => void
  setBackgroundActionGoal: (goal: string) => void
}

/** 全局唯一实时语音控制器上下文:根布局 Provider 持有唯一实例,语音胶囊开关/切页不打断后台看屏。 */
const RealtimeVoiceContext = React.createContext<RealtimeVoiceApi | null>(null)

const TARGET_SAMPLE_RATE = 16000
/** 推荐上行帧长:20ms 更细粒度让末帧残余静音从最多 50ms 降到 20ms,断句/快提交检查也更及时(协议按实际字节兼容旧 50/100ms 帧) */
export const REALTIME_VOICE_FRAME_MS = 20
const FRAME_SAMPLES = (TARGET_SAMPLE_RATE * REALTIME_VOICE_FRAME_MS) / 1000 // 320 @16k
const FRAME_BYTES = FRAME_SAMPLES * 2
/** ScriptProcessor 回调粒度:256 样本 = 16ms,和 20ms 组帧配合把发送延迟压在约 1 个回调内 */
const CAPTURE_CALLBACK_SAMPLES = 256
/** 语音异常断开自动重连退避(毫秒):最多三次,仍失败才交由用户手动重开 */
export const VOICE_RECONNECT_DELAYS_MS = [500, 1500, 3000] as const
/** 重连期间最多缓存 10 秒语音帧(20ms/帧),超出丢最旧,防止断网期间内存无限增长 */
export const VOICE_RECONNECT_AUDIO_MAX_FRAMES = 500
/** 持续看屏连续取帧节拍:画面有变化时下一拍不设固定等待(立即续拍,节奏由桌面桥取帧耗时决定),静态画面保持 2.5 秒低开销轮询 */
export const VOICE_WATCH_ACTIVE_INTERVAL_MS = 0
export const VOICE_WATCH_IDLE_INTERVAL_MS = 2500
/** 第七十七批:原生持续帧流最多 5 帧/秒发布变化帧,网页按 200ms 取最新帧;没变化不发送。 */
export const VOICE_WATCH_STREAM_POLL_MS = 200
/** 第一百零四批:30fps 连续视频流模式下按 33ms 节拍从原生引擎取最新帧并上送。 */
export const VOICE_WATCH_VIDEO_POLL_MS = 33
/** 第七十八批:原生引擎无人取帧 15 秒自动停采,网页发现失活后按 3 秒节流重拉同一看屏会话。 */
export const VOICE_WATCH_ENGINE_RESTART_MS = 3000
/** 第九十八批:后台看屏租约心跳间隔;断网/重连期间只续约不取帧,跨重连保持原生采集。 */
export const VOICE_WATCH_LEASE_HEARTBEAT_MS = 3000

/**
 * 本地打断阈值(与服务端 `voice_barge_in.py` 的 VOICED_RMS_THRESHOLD 同值)。
 * 为什么前端也要判一遍:服务端判要等音频上行 + 断句窗口,实测端到端 600~800ms;
 * 本地判在采集回调上直接停播,手感从"它愣一下才停"变成"我一开口它就闭嘴"。
 */
const INTERRUPT_RMS = 0.02
/** 连续高能量累计达到 300ms 才算"真开口",挡掉咳嗽、键盘、回声(按回调真实时长累计,不依赖 buffer 大小) */
const INTERRUPT_VOICED_MS = 300
/** 一次打断后的冷却,避免自己话音刚落又被自己的回声再打断一次 */
const INTERRUPT_COOLDOWN_MS = 900

export function floatToPcm16(input: ArrayLike<number>): Int16Array {
  const out = new Int16Array(input.length)
  for (let i = 0; i < input.length; i += 1) {
    const s = Math.max(-1, Math.min(1, input[i] ?? 0))
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff
  }
  return out
}

/**
 * 把任意采样率的单声道浮点样本降到 16kHz。
 *
 * 立因(观察):`new AudioContext({sampleRate:16000})` 在桌面 Chrome 上生效,但手机浏览器
 * (小米/夸克/部分 Android WebView)会**静默忽略**这个参数,仍旧按硬件的 48kHz 出数据。
 * 原来直接 `floatToPcm16` 就发走 ⇒ 服务端按 16k 解释 48k 数据 ⇒ 音调变快三倍、语速失真,
 * 转写结果基本是废的。所以采集侧必须自己按实际采样率降到 16k,不能指望构造参数。
 *
 * 用分桶均值而非线性插值:语音只要 8kHz 带宽,均值本身就是低通,还顺带压掉高频混叠。
 */
export function downsampleTo16k(input: Float32Array, fromRate: number): Float32Array {
  if (fromRate === TARGET_SAMPLE_RATE) return input
  const ratio = fromRate / TARGET_SAMPLE_RATE
  if (!Number.isFinite(ratio) || ratio < 1) return input
  const outLen = Math.max(1, Math.floor(input.length / ratio))
  const out = new Float32Array(outLen)
  for (let i = 0; i < outLen; i += 1) {
    const start = Math.floor(i * ratio)
    const end = Math.min(Math.floor((i + 1) * ratio), input.length)
    let sum = 0
    for (let j = start; j < end; j += 1) sum += input[j] ?? 0
    out[i] = sum / Math.max(1, end - start)
  }
  return out
}

/** 单帧 RMS(0~1),用于本地打断判定与呼吸波形 */
function frameRms(input: Float32Array): number {
  let sum = 0
  for (let i = 0; i < input.length; i += 1) {
    const s = input[i] ?? 0
    sum += s * s
  }
  return Math.sqrt(sum / Math.max(1, input.length))
}

/** 看屏续接令牌:只标识同一场看屏会话,跨断线重连沿用;关闭/停止后换新,避免不同会话共享服务端暂存摘要 */
function createWatchContinuityId(): string {
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') return cryptoObj.randomUUID()
  return `wc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`
}

/** 显式后台看屏偏好本地存储键:只保存开关、续接令牌与所属账号标识,不保存画面或文字摘要 */
export const REALTIME_VOICE_BACKGROUND_WATCH_STORAGE_KEY = 'ihui-realtime-voice-background-watch'
/** 第八十批:后台主动动作条件最长 200 字(与服务端 BACKGROUND_ACTION_GOAL_MAX_CHARS 同值) */
export const REALTIME_VOICE_BACKGROUND_ACTION_GOAL_MAX_CHARS = 200

interface StoredBackgroundWatchPreference {
  v: 1
  enabled: boolean
  continuityId: string
  ownerId: string
  /** 第八十批:显式手动开启的后台主动动作授权(默认关闭) */
  actionEnabled?: boolean
  /** 第八十批:后台主动动作触发条件;为空时授权强制关闭 */
  actionGoal?: string
}

function currentAuthOwnerId(): string {
  const user = useAuthStore.getState().user
  return typeof user?.id === 'string' ? user.id : ''
}

function readStoredBackgroundWatchPreference(): {
  enabled: boolean
  continuityId: string | null
  actionEnabled: boolean
  actionGoal: string
} {
  const off = { enabled: false, continuityId: null, actionEnabled: false, actionGoal: '' }
  if (typeof window === 'undefined') return off
  try {
    const raw = window.localStorage.getItem(REALTIME_VOICE_BACKGROUND_WATCH_STORAGE_KEY)
    if (!raw) return off
    const parsed = JSON.parse(raw) as Partial<StoredBackgroundWatchPreference> | null
    const continuityId = typeof parsed?.continuityId === 'string' ? parsed.continuityId.trim() : ''
    if (parsed?.v !== 1 || parsed.enabled !== true || continuityId.length < 8) {
      return off
    }
    const ownerId = currentAuthOwnerId()
    // 偏好按账号隔离:换账号/未登录时不恢复上一位用户的看屏,避免误开。
    if (!ownerId || parsed.ownerId !== ownerId) return off
    const actionGoal =
      typeof parsed.actionGoal === 'string'
        ? parsed.actionGoal.trim().slice(0, REALTIME_VOICE_BACKGROUND_ACTION_GOAL_MAX_CHARS)
        : ''
    // 主动动作必须同时有手动授权和非空条件;历史记录没有这两项时默认关闭。
    const actionEnabled = parsed.actionEnabled === true && actionGoal.length > 0
    return { enabled: true, continuityId, actionEnabled, actionGoal: actionEnabled ? actionGoal : '' }
  } catch {
    return off
  }
}

function writeStoredBackgroundWatchPreference(
  continuityId: string,
  actionEnabled = false,
  actionGoal = '',
): void {
  if (typeof window === 'undefined') return
  const ownerId = currentAuthOwnerId()
  if (!ownerId) return
  try {
    const cleanGoal =
      typeof actionGoal === 'string'
        ? actionGoal.trim().slice(0, REALTIME_VOICE_BACKGROUND_ACTION_GOAL_MAX_CHARS)
        : ''
    const enabled = actionEnabled === true && cleanGoal.length > 0
    const payload: StoredBackgroundWatchPreference = {
      v: 1,
      enabled: true,
      continuityId,
      ownerId,
      actionEnabled: enabled,
      actionGoal: enabled ? cleanGoal : '',
    }
    window.localStorage.setItem(
      REALTIME_VOICE_BACKGROUND_WATCH_STORAGE_KEY,
      JSON.stringify(payload),
    )
  } catch {
    /* 隐私模式/存储配额不可用时只保留本次会话内存态 */
  }
}

function clearStoredBackgroundWatchPreference(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(REALTIME_VOICE_BACKGROUND_WATCH_STORAGE_KEY)
  } catch {
    /* 无法写存储时忽略,内存态仍已关闭 */
  }
}

/** 实时语音静音偏好本地存储键前缀:按账号记住上次选择,跨语音会话/页面重载恢复 */
export const REALTIME_VOICE_MUTED_STORAGE_PREFIX = 'ihui-realtime-voice-muted:'

function readStoredVoiceMutedPreference(ownerId: string = currentAuthOwnerId()): boolean {
  if (typeof window === 'undefined' || !ownerId) return false
  try {
    return window.localStorage.getItem(`${REALTIME_VOICE_MUTED_STORAGE_PREFIX}${ownerId}`) === '1'
  } catch {
    return false
  }
}

function writeStoredVoiceMutedPreference(
  muted: boolean,
  ownerId: string = currentAuthOwnerId(),
): void {
  if (typeof window === 'undefined' || !ownerId) return
  try {
    const key = `${REALTIME_VOICE_MUTED_STORAGE_PREFIX}${ownerId}`
    window.localStorage.setItem(key, muted ? '1' : '0')
  } catch {
    /* 存储不可用时只保留当前内存态,不阻断静音切换 */
  }
}

function useRealtimeVoiceController(
  options: {
    onTurnEnd?: (metrics: VoiceTurnMetrics) => void
    /** 测试与特殊宿主可覆盖自动重连退避间隔;不传用默认 500/1500/3000ms */
    reconnectDelaysMs?: readonly number[]
    /** 根布局 Provider 已持有共享控制器时,useRealtimeVoice 传给本地备用实例的 enabled=false,停掉全部副作用。 */
    enabled?: boolean
  } = {},
): RealtimeVoiceApi {
  const { onTurnEnd, reconnectDelaysMs: customReconnectDelaysMs, enabled = true } = options
  const [state, setState] = React.useState<RealtimeVoiceState>('idle')
  const [transcript, setTranscript] = React.useState('')
  const [reply, setReply] = React.useState('')
  const [metrics, setMetrics] = React.useState<VoiceTurnMetrics | null>(null)
  const [errorText, setErrorText] = React.useState('')
  /** 0~1 实时音量(10Hz 上报),UI 用它做呼吸/波形;不做逐帧 setState,否则手机掉帧 */
  const [volume, setVolume] = React.useState(0)
  /** 当前正在播的那一句(segment_start 下发),用于"它正在说什么" */
  const [speakingText, setSpeakingText] = React.useState('')
  const authOwnerId = useAuthStore((s) => (typeof s.user?.id === 'string' ? s.user.id : ''))
  const [muted, setMuted] = React.useState(() => readStoredVoiceMutedPreference(authOwnerId))
  const [screenWatch, setScreenWatch] = React.useState<DesktopHudScreenWatch>({
    enabled: false,
    focusWindow: '',
  })
  // 只恢复当前登录账号显式记住的后台看屏偏好;默认仍关闭,没有存储记录时不会自动开启。
  const [initialBackgroundWatch] = React.useState(() =>
    enabled
      ? readStoredBackgroundWatchPreference()
      : { enabled: false, continuityId: null, actionEnabled: false, actionGoal: '' },
  )
  const [backgroundWatchEnabled, setBackgroundWatchEnabled] = React.useState(
    initialBackgroundWatch.enabled,
  )
  const backgroundWatchRef = React.useRef(initialBackgroundWatch.enabled)
  const screenWatchRef = React.useRef(false)
  const [backgroundActionEnabled, setBackgroundActionEnabled] = React.useState(
    initialBackgroundWatch.actionEnabled,
  )
  const [backgroundActionGoal, setBackgroundActionGoalState] = React.useState(
    initialBackgroundWatch.actionGoal,
  )
  const [backgroundActionNotice, setBackgroundActionNotice] = React.useState('')
  const backgroundActionEnabledRef = React.useRef(initialBackgroundWatch.actionEnabled)
  const backgroundActionGoalRef = React.useRef(initialBackgroundWatch.actionGoal)
  /** 把当前显式授权与条件折成 watch_start 载荷;未开后台看屏或条件为空时强制关闭。 */
  const backgroundActionPayload = React.useCallback(() => {
    const goal = backgroundActionGoalRef.current
      .trim()
      .slice(0, REALTIME_VOICE_BACKGROUND_ACTION_GOAL_MAX_CHARS)
    return {
      enabled:
        backgroundWatchRef.current &&
        backgroundActionEnabledRef.current === true &&
        goal.length > 0,
      goal,
    }
  }, [])
  /** 当前看屏会话的续接令牌:后台看屏重连/语音自动重连沿用同一令牌,显式停止或关闭后台看屏后清空 */
  const watchContinuityIdRef = React.useRef<string | null>(initialBackgroundWatch.continuityId)
  const ensureWatchContinuityId = React.useCallback(() => {
    if (!watchContinuityIdRef.current) {
      watchContinuityIdRef.current = createWatchContinuityId()
      if (backgroundWatchRef.current) {
        writeStoredBackgroundWatchPreference(
          watchContinuityIdRef.current,
          backgroundActionEnabledRef.current,
          backgroundActionGoalRef.current,
        )
      }
    }
    return watchContinuityIdRef.current
  }, [])
  /**
   * 页面/桌面端重启时,鉴权用户可能晚于首帧水合:首个 useState 初始化读不到 ownerId,
   * 会把已记住的后台看屏偏好误判为关闭。等真实账号标识就绪后补读一次;期间用户已手动
   * 开关或恢复过则不覆盖。
   */
  const backgroundPreferenceRestoredRef = React.useRef(initialBackgroundWatch.enabled)
  React.useEffect(() => {
    if (!enabled || !authOwnerId || backgroundPreferenceRestoredRef.current) return
    backgroundPreferenceRestoredRef.current = true
    if (backgroundWatchRef.current) return
    const stored = readStoredBackgroundWatchPreference()
    if (!stored.enabled) return
    backgroundWatchRef.current = true
    watchContinuityIdRef.current = stored.continuityId
    backgroundActionEnabledRef.current = stored.actionEnabled
    backgroundActionGoalRef.current = stored.actionGoal
    setBackgroundWatchEnabled(true)
    setBackgroundActionEnabled(stored.actionEnabled)
    setBackgroundActionGoalState(stored.actionGoal)
  }, [enabled, authOwnerId])
  const stateRef = React.useRef<RealtimeVoiceState>('idle')
  const backgroundStartingRef = React.useRef(false)
  const connectPromiseRef = React.useRef<Promise<void> | null>(null)
  React.useEffect(() => {
    stateRef.current = state
  }, [state])
  React.useEffect(() => {
    screenWatchRef.current = screenWatch.enabled
  }, [screenWatch.enabled])

  const clientRef = React.useRef<VoiceStreamClient | null>(null)
  const captureCtxRef = React.useRef<AudioContext | null>(null)
  const playCtxRef = React.useRef<AudioContext | null>(null)
  const streamRef = React.useRef<MediaStream | null>(null)
  const procRef = React.useRef<ScriptProcessorNode | null>(null)
  const pendingRef = React.useRef<Int16Array[]>([])
  const pendingSamplesRef = React.useRef(0)
  /** 播放队列:每段音频解成 AudioBuffer 后按到达顺序接龙 */
  const playQueueRef = React.useRef<AudioBuffer[]>([])
  const playHeadRef = React.useRef(0)
  const sourcesRef = React.useRef<Set<AudioBufferSourceNode>>(new Set())
  /** 播放代次:打断/收尾时递增,让仍在解码的旧音频完成后直接丢弃,不污染新会话 */
  const playGenerationRef = React.useRef(0)
  /** 解码串行链:decodeAudioData 异步完成顺序不保证,串行解码确保各段严格按到达序排队 */
  const decodeChainRef = React.useRef<Promise<void>>(Promise.resolve())
  const stoppedRef = React.useRef(false)
  /** 正在等待桌面设置/建连的 start 进行中标记:挡住连点造成的双连接、双麦克风采集与监听泄漏 */
  const startingRef = React.useRef(false)
  /** 本连接是否已由用户发起语音会话(区分后台看屏只连接不开麦:服务端 ready 不能把待命态误切成聆听)。 */
  const voiceActivatedRef = React.useRef(false)
  const reconnectTimerRef = React.useRef<number | null>(null)
  const reconnectAttemptRef = React.useRef(0)
  /** 用户是否在断线前明确开启了持续看屏;重连成功后据此自动恢复看屏 */
  const wantScreenWatchRef = React.useRef(false)
  /** 服务端回执的语音对话线程标识;断线重连带回以续接服务端多轮上下文,全新会话/最终收尾时清空 */
  const voiceThreadIdRef = React.useRef('')
  /** 重连期间保持采集不断开:未发出的语音帧暂存到有界队列,建连成功后按序补发 */
  const reconnectingRef = React.useRef(false)
  const audioOutboxRef = React.useRef<Uint8Array[]>([])
  const startRef = React.useRef<(opts?: { reconnect?: boolean }) => Promise<void>>(async () => {})
  const reconnectDelaysMs = React.useMemo(() => {
    const custom = customReconnectDelaysMs
    return custom && custom.length > 0 ? custom : VOICE_RECONNECT_DELAYS_MS
  }, [customReconnectDelaysMs])
  const volumeRef = React.useRef(0)
  /** 镜像"正在播",给采集回调读(采集回调拿不到最新的 React state 闭包) */
  const speakingRef = React.useRef(false)
  const loudVoicedMsRef = React.useRef(0)
  const lastInterruptAtRef = React.useRef(0)
  const volumeTimerRef = React.useRef<number | null>(null)
  const voiceQuickUnlistenRef = React.useRef<(() => void) | null>(null)
  const voiceMuteUnlistenRef = React.useRef<(() => void) | null>(null)
  const voiceTextUnlistenRef = React.useRef<(() => void) | null>(null)
  const watchFrameBusyRef = React.useRef(false)
  /** 第七十七批:原生后台看屏引擎上报持续帧流模式后,待命/语音活跃均按短间隔取最新帧。 */
  const watchStreamModeRef = React.useRef(false)
  /** 第一百零四批:原生引擎处于 30fps 连续视频流模式时按 33ms 节拍取帧。 */
  const watchVideoModeRef = React.useRef(false)
  /** 第七十八批:引擎失活后限流重拉的时间戳,避免 200ms 轮询把 start 打成风暴。 */
  const watchEngineRestartAtRef = React.useRef(0)
  /** 多屏持续看屏轮询:记录活动屏总数与下一拍要取的显式序号(undefined=跟随前台屏)。 */
  const watchDisplayCountRef = React.useRef<number | undefined>(undefined)
  const watchNextDisplayRef = React.useRef<number | undefined>(undefined)
  const mutedRef = React.useRef(muted)
  const applyMuted = React.useCallback(
    (next: boolean) => {
      mutedRef.current = next
      setMuted(next)
      writeStoredVoiceMutedPreference(next, authOwnerId)
      if (next) {
        volumeRef.current = 0
        loudVoicedMsRef.current = 0
      }
    },
    [authOwnerId],
  )
  React.useEffect(() => {
    const stored = readStoredVoiceMutedPreference(authOwnerId)
    mutedRef.current = stored
    setMuted(stored)
    if (stored) {
      volumeRef.current = 0
      loudVoicedMsRef.current = 0
    }
  }, [authOwnerId])
  /** 播放侧电平表:它说话时球要跟着自己的声音起伏,不能读麦克风(那时用户是静默的) */
  const analyserRef = React.useRef<AnalyserNode | null>(null)

  const ensureCaptureCtx = React.useCallback((): AudioContext => {
    if (!captureCtxRef.current) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      captureCtxRef.current = new Ctor({ sampleRate: TARGET_SAMPLE_RATE })
    }
    return captureCtxRef.current
  }, [])

  const ensurePlayCtx = React.useCallback((): AudioContext => {
    if (!playCtxRef.current) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new Ctor()
      // 电平表串在"音频源 → 目的地"之间,只观测不改声;一次建好复用
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      analyser.smoothingTimeConstant = AUDIO_ANALYSER_SMOOTHING
      analyser.connect(ctx.destination)
      analyserRef.current = analyser
      playCtxRef.current = ctx
    }
    return playCtxRef.current
  }, [])

  const sendFrame = React.useCallback((samples: Int16Array) => {
    const pcm = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength)
    const client = clientRef.current
    if (client && client.getStatus() === 'open') {
      client.sendAudio(pcm)
      return
    }
    if (!reconnectingRef.current) return
    const queue = audioOutboxRef.current
    queue.push(pcm.slice())
    if (queue.length > VOICE_RECONNECT_AUDIO_MAX_FRAMES) queue.shift()
  }, [])

  /** 把累积样本凑满 20ms 才发一帧(不足留着,不硬拆) */
  const enqueueSamples = React.useCallback(
    (samples: Int16Array) => {
      pendingRef.current.push(samples)
      pendingSamplesRef.current += samples.length
      while (pendingSamplesRef.current >= FRAME_SAMPLES) {
        const flat = new Int16Array(FRAME_SAMPLES)
        let filled = 0
        while (filled < FRAME_SAMPLES) {
          const head = pendingRef.current[0]
          if (!head) break
          const need = FRAME_SAMPLES - filled
          if (head.length <= need) {
            flat.set(head, filled)
            filled += head.length
            pendingRef.current.shift()
          } else {
            flat.set(head.subarray(0, need), filled)
            pendingRef.current[0] = head.subarray(need)
            filled += need
          }
        }
        pendingSamplesRef.current -= FRAME_SAMPLES
        sendFrame(flat)
      }
    },
    [sendFrame],
  )

  const stopAllAudio = React.useCallback(() => {
    playGenerationRef.current += 1
    for (const src of sourcesRef.current) {
      try {
        src.stop()
      } catch {
        /* 已停 */
      }
    }
    sourcesRef.current.clear()
    playQueueRef.current = []
    playHeadRef.current = 0
  }, [])

  const clearReconnectTimer = React.useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current)
      reconnectTimerRef.current = null
    }
  }, [])

  /** 统一收尾语音会话:本地 stop、服务端 closed 或底层异常断开都走这一份清理,保证可再次 start。 */
  const cleanupVoiceSession = React.useCallback((keepReconnectIntent = false, keepScreenContinuity = false) => {
    const keepCapture =
      keepReconnectIntent &&
      !stoppedRef.current &&
      streamRef.current !== null &&
      procRef.current !== null
    if (!keepReconnectIntent) {
      clearReconnectTimer()
      reconnectAttemptRef.current = 0
      wantScreenWatchRef.current = false
      voiceThreadIdRef.current = ''
      audioOutboxRef.current = []
      voiceActivatedRef.current = false
    }
    reconnectingRef.current = keepReconnectIntent
    if (!keepCapture) stoppedRef.current = true
    voiceQuickUnlistenRef.current?.()
    voiceQuickUnlistenRef.current = null
    voiceMuteUnlistenRef.current?.()
    voiceMuteUnlistenRef.current = null
    voiceTextUnlistenRef.current?.()
    voiceTextUnlistenRef.current = null
    // 静音偏好跨会话保留,不在结束时强制取消静音;下次开语音仍按上次选择。
    clientRef.current?.close({ keepScreenContinuity })
    clientRef.current = null
    if (!keepCapture) {
      procRef.current?.disconnect()
      procRef.current = null
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
      if (volumeTimerRef.current !== null) {
        window.clearInterval(volumeTimerRef.current)
        volumeTimerRef.current = null
      }
      pendingRef.current = []
      pendingSamplesRef.current = 0
    }
    if (!keepReconnectIntent) {
      stopAllAudio()
      speakingRef.current = false
      setSpeakingText('')
    }
    volumeRef.current = 0
    loudVoicedMsRef.current = 0
    watchFrameBusyRef.current = false
    watchDisplayCountRef.current = undefined
    watchNextDisplayRef.current = undefined
    setVolume(0)
    setScreenWatch({ enabled: false, focusWindow: '' })
    if (!keepReconnectIntent) {
      stateRef.current = 'idle'
      setState('idle')
    }
  }, [clearReconnectTimer, stopAllAudio])

  /** 异常断开后的有界自动重连:保留用户开启看屏的意图与当前对话文本,退避耗尽才报错。 */
  const scheduleReconnect = React.useCallback(() => {
    const attemptIndex = reconnectAttemptRef.current
    if (attemptIndex >= reconnectDelaysMs.length) {
      watchContinuityIdRef.current = null
      cleanupVoiceSession(false)
      setErrorText('语音连接已断开，请重新开始语音')
      setState('error')
      return
    }
    reconnectAttemptRef.current = attemptIndex + 1
    cleanupVoiceSession(true)
    setState('connecting')
    setErrorText(`网络波动，正在重连语音（${attemptIndex + 1}/${reconnectDelaysMs.length}）…`)
    clearReconnectTimer()
    const delay = Math.max(0, reconnectDelaysMs[attemptIndex] ?? 0)
    reconnectTimerRef.current = window.setTimeout(() => {
      reconnectTimerRef.current = null
      void startRef.current({ reconnect: true })
    }, delay)
  }, [cleanupVoiceSession, clearReconnectTimer, reconnectDelaysMs])

  /**
   * 一次性排完当前队列：所有已解码段按游标连续排到 AudioContext 时间轴上。
   * 旧实现等前一段 onended 回调才排下一段，段间至少空 20ms + 主线程回调延迟，
   * 句子越短越像“一顿一顿”；这里提前排程，前段未播完时下一段已无缝接上。
   */
  const scheduleQueuedAudio = React.useCallback(() => {
    const ctx = playCtxRef.current
    if (!ctx) return
    const queue = playQueueRef.current
    if (queue.length === 0) return
    let startAt = Math.max(ctx.currentTime + 0.02, playHeadRef.current)
    while (queue.length > 0) {
      const next = queue.shift()
      if (!next) break
      const src = ctx.createBufferSource()
      src.buffer = next
      // 段头 6ms 淡入:piper 的 WAV 首样本不在零点,硬接上一段尾巴会有"哒"的爆音;
      // 摊到连续时间轴上只处理段头，不再等前段播完，避免段间出现人为静默。
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0, startAt)
      gain.gain.linearRampToValueAtTime(1, startAt + 0.006)
      src.connect(gain)
      gain.connect(analyserRef.current ?? ctx.destination)
      src.start(startAt)
      playHeadRef.current = startAt + next.duration
      startAt = playHeadRef.current
      sourcesRef.current.add(src)
      src.onended = () => {
        sourcesRef.current.delete(src)
        if (sourcesRef.current.size === 0) {
          playHeadRef.current = 0
          speakingRef.current = false
          setState((prev) =>
            prev === 'speaking' ? (reconnectingRef.current ? 'connecting' : 'listening') : prev,
          )
        }
      }
    }
    speakingRef.current = true
    setState((prev) => (prev === 'speaking' ? prev : 'speaking'))
  }, [])

  const handleEvent = React.useCallback(
    (ev: VoiceStreamEvent) => {
      switch (ev.type) {
        case 'ready':
          // 后台看屏只连接不开麦:服务端就绪帧不能把待命态误切成“我在听”。
          if (!voiceActivatedRef.current) break
          // 重连时上一轮已缓冲的回复可能还在播,不能让 ready 把 speaking 压回 listening。
          setState((prev) => (prev === 'speaking' ? prev : 'listening'))
          break
        case 'started':
          if (typeof ev.threadId === 'string' && ev.threadId) voiceThreadIdRef.current = ev.threadId
          break
        case 'stt':
          setTranscript(ev.text)
          setState(ev.text ? 'thinking' : 'listening')
          break
        case 'final':
          setReply(ev.text)
          break
        case 'segment_start':
          // 服务端逐段下发时先给这一句的文本,UI 才能"它说到哪、屏幕上就到哪"
          setSpeakingText(ev.text)
          break
        case 'turn_end':
          setMetrics(ev.metrics)
          setSpeakingText('')
          onTurnEnd?.(ev.metrics)
          setState((prev) => (prev === 'speaking' ? prev : 'listening'))
          break
        case 'interrupted':
          // 服务端打断(用户又开口/提交了新一句)时,浏览器这边必须**立刻闭嘴**。
          // 2026-12-03:原先只把 state 改回 listening,已经收到的音频还在播 ——
          // 表现就是"我说了新的话,它还在念上一句",这是最刺耳的一种错。
          stopAllAudio()
          speakingRef.current = false
          setSpeakingText('')
          setState((prev) => (prev === 'listening' ? prev : 'listening'))
          break
        case 'screen_watch':
          wantScreenWatchRef.current = ev.enabled === true
          setScreenWatch({
            enabled: ev.enabled === true,
            focusWindow: typeof ev.focusWindow === 'string' ? ev.focusWindow : '',
          })
          // 后台看屏在鉴权水合完成前重试时可能先写入“请先登录”提示;真正的看屏连接
          // 建立成功后该提示已过期,必须同步清掉,否则面板会一直红字挂着未登录。
          if (ev.enabled === true) {
            setErrorText('')
          } else if (ev.reason === 'unavailable') {
            const reason = typeof ev.message === 'string' ? ev.message.trim() : ''
            setErrorText(reason || '现在读不到你的屏幕，请确认桌面端在线且已开启电脑控制。')
          }
          break
        case 'background_action':
          setBackgroundActionNotice(typeof ev.message === 'string' ? ev.message : '')
          // 第八十六批:服务端收回/暂停后台主动动作授权(enabled:false)时同步关掉本地开关并清持久化授权,
          // 否则语音口令停止或安全暂停后,看屏重连仍会带着旧授权自动重新武装。
          if (ev.enabled === false && backgroundActionEnabledRef.current) {
            backgroundActionEnabledRef.current = false
            setBackgroundActionEnabled(false)
            if (backgroundWatchRef.current) {
              writeStoredBackgroundWatchPreference(
                ensureWatchContinuityId(),
                false,
                backgroundActionGoalRef.current,
              )
            }
          }
          break
        case 'error':
          setErrorText(toUserFriendlyMessage(ev.message))
          // 后台看屏只连接时不出语音错误态(待命/胶囊不因单帧提示变成错误态),由重试定时器自动恢复。
          if (stateRef.current === 'idle' && backgroundWatchRef.current) break
          setState('error')
          break
        case 'closed':
          if (ev.reason === 'transport') {
            // 后台看屏连接掉线:清掉旧连接,由后台看屏重试 effect 在待命态自动重连,不申请麦克风。
            if (stateRef.current === 'idle' && backgroundWatchRef.current) {
              cleanupVoiceSession()
              break
            }
            // 对端异常断开/网络掉线:先保留用户意图走有界自动重连;三次都失败才报错让用户手动重开。
            scheduleReconnect()
          } else {
            watchContinuityIdRef.current = null
            cleanupVoiceSession()
          }
          break
        default:
          break
      }
    },
    [cleanupVoiceSession, ensureWatchContinuityId, onTurnEnd, scheduleReconnect, stopAllAudio],
  )

  const sendText = React.useCallback(
    (text: string): boolean => {
      const trimmed = text.trim()
      const client = clientRef.current
      if (!trimmed || !client || client.getStatus() !== 'open') return false
      // 说/播到一半改打字:先本地闭嘴并清队,再交给服务端取消上一轮、开新文字回合
      stopAllAudio()
      speakingRef.current = false
      setSpeakingText('')
      setErrorText('')
      setReply('')
      setTranscript(trimmed)
      const sent = client.sendTextTurn(trimmed)
      if (!sent) return false
      setState('thinking')
      return true
    },
    [stopAllAudio],
  )

  /**
   * 唯一语音连接建连出口:语音会话与显式后台看屏共用同一条 VoiceStreamClient 连接,
   * 已在后台看屏建立连接时直接复用,避免双连接/双份看屏摘要。
   */
  const ensureClient = React.useCallback(async (): Promise<VoiceStreamClient> => {
    const existing = clientRef.current
    if (existing) {
      const status = existing.getStatus()
      if (status === 'open') return existing
      if (status === 'connecting' && connectPromiseRef.current) {
        await connectPromiseRef.current
        if (existing.getStatus() === 'open') return existing
      }
    }
    voiceQuickUnlistenRef.current?.()
    voiceQuickUnlistenRef.current = null
    voiceMuteUnlistenRef.current?.()
    voiceMuteUnlistenRef.current = null
    voiceTextUnlistenRef.current?.()
    voiceTextUnlistenRef.current = null
    const client = new VoiceStreamClient({
      baseUrl: resolveWsApiBaseUrl(),
      tokenProvider: () => useAuthStore.getState().token,
    })
    clientRef.current = client
    client.onEvent((ev) => {
      // 旧连接的迟到事件不能影响已经重新开启的新会话。
      if (clientRef.current !== client) return
      handleEvent(ev)
    })
    // 语音口令被 HUD 本地确定层命中时,HUD 已开始执行;这里立刻静音并打断本轮模型回复。
    void onDesktopHudVoiceQuickMatch(() => {
      if (stoppedRef.current || clientRef.current !== client) return
      if (stateRef.current === 'idle' || stateRef.current === 'error') return
      stopAllAudio()
      speakingRef.current = false
      setSpeakingText('')
      client.interrupt()
      setState((prev) => (prev === 'thinking' || prev === 'speaking' ? 'listening' : prev))
    }).then((unlisten) => {
      if (stoppedRef.current || clientRef.current !== client) {
        unlisten()
        return
      }
      voiceQuickUnlistenRef.current?.()
      voiceQuickUnlistenRef.current = unlisten
    })
    void onDesktopHudToggleMute((next) => {
      if (stoppedRef.current || clientRef.current !== client) return
      if (stateRef.current === 'idle' || stateRef.current === 'error') return
      applyMuted(typeof next === 'boolean' ? next : !mutedRef.current)
    }).then((unlisten) => {
      if (stoppedRef.current || clientRef.current !== client) {
        unlisten()
        return
      }
      voiceMuteUnlistenRef.current?.()
      voiceMuteUnlistenRef.current = unlisten
    })
    // HUD 本地文字框发来的话复用同一条 VoiceStream 文字回合,与说话共用上下文。
    void onDesktopHudVoiceText((text) => {
      if (stoppedRef.current || clientRef.current !== client) return
      if (stateRef.current === 'idle' || stateRef.current === 'error') return
      sendText(text)
    }).then((unlisten) => {
      if (stoppedRef.current || clientRef.current !== client) {
        unlisten()
        return
      }
      voiceTextUnlistenRef.current?.()
      voiceTextUnlistenRef.current = unlisten
    })
    client.onAudio((chunk) => {
      const ctx = ensurePlayCtx()
      // 浏览器自动播放策略:没被用户手势"解锁"过的 AudioContext 处于 suspended,
      // 解码照常但不出声,这里顺手唤一次。
      void ctx.resume().catch(() => undefined)
      const copy = new Uint8Array(chunk.data)
      const generation = playGenerationRef.current
      // 串行解码:前一段解完再解下一段，保证入队与排程顺序严格等于服务端下发顺序。
      decodeChainRef.current = decodeChainRef.current
        .then(async () => {
          if (stoppedRef.current || generation !== playGenerationRef.current) return
          try {
            const buffer = await ctx.decodeAudioData(copy.buffer as ArrayBuffer)
            if (stoppedRef.current || generation !== playGenerationRef.current) return
            playQueueRef.current.push(buffer)
            scheduleQueuedAudio()
          } catch {
            /* 单段解码失败:跳过,不阻断后续段 */
          }
        })
        .catch(() => undefined)
    })
    const connectPromise = client.connect().finally(() => {
      if (connectPromiseRef.current === connectPromise) connectPromiseRef.current = null
    })
    connectPromiseRef.current = connectPromise
    await connectPromise
    return client
  }, [applyMuted, ensurePlayCtx, handleEvent, scheduleQueuedAudio, sendText, stopAllAudio])

  const start = React.useCallback(
    async (opts?: { reconnect?: boolean }) => {
      const isReconnect = opts?.reconnect === true
      // 后台看屏可能已持有同一条连接:只在正在启动/语音会话已激活时挡连点,不因后台连接存在而拒绝开语音。
      // 自动重连本身发生在语音会话已激活期间,必须放行。
      if (startingRef.current || (voiceActivatedRef.current && !isReconnect)) return
      startingRef.current = true
      try {
        voiceActivatedRef.current = true
        const keepBackgroundWatch = backgroundWatchRef.current
        if (!isReconnect) {
          clearReconnectTimer()
          reconnectAttemptRef.current = 0
          wantScreenWatchRef.current = keepBackgroundWatch
          voiceThreadIdRef.current = ''
          reconnectingRef.current = false
          audioOutboxRef.current = []
          setErrorText('')
          setTranscript('')
          setReply('')
          if (!keepBackgroundWatch) setScreenWatch({ enabled: false, focusWindow: '' })
        } else {
          setErrorText('')
        }
        setState('connecting')
        stoppedRef.current = false
        watchFrameBusyRef.current = false
        watchDisplayCountRef.current = undefined
        watchNextDisplayRef.current = undefined
        const token = useAuthStore.getState().token
        if (!token) {
          voiceActivatedRef.current = false
          setErrorText('请先登录')
          stateRef.current = 'error'
          setState('error')
          return
        }
        let customInstructions = ''
        let modelSpeed: 'default' | 'fastest' = 'default'
        try {
          const settings = await getDesktopXiaofangSettings()
          customInstructions = (settings?.customInstructions ?? '').trim()
          modelSpeed = settings?.modelSpeed === 'fastest' ? 'fastest' : 'default'
        } catch {
          /* 读不到设置时按空指令继续,语音主链路不能被桌面设置拖住 */
        }
        if (stoppedRef.current) return
        if (!isReconnect && !keepBackgroundWatch) {
          // 全新语音会话不复用上一场看屏的续接令牌;后台看屏/自动重连沿用同一令牌。
          watchContinuityIdRef.current = null
        }
        const watchContinuityId = ensureWatchContinuityId()
        try {
          const client = await ensureClient()
          client.start({
            autoCommit: true,
            speculativeDesktop: true,
            continuityId: watchContinuityId,
            ...(isReconnect && voiceThreadIdRef.current
              ? { threadId: voiceThreadIdRef.current }
              : {}),
            ...(customInstructions ? { customInstructions } : {}),
            ...(modelSpeed === 'fastest' ? { modelSpeed } : {}),
          })
          if (isReconnect) {
            const queued = audioOutboxRef.current
            audioOutboxRef.current = []
            reconnectingRef.current = false
            for (const frame of queued) client.sendAudio(frame)
          }
          if ((isReconnect && wantScreenWatchRef.current) || backgroundWatchRef.current) {
            // 断线前已明确开启持续看屏、或用户已显式开启后台看屏:用幂等控制帧保持/恢复看屏。
            client.startScreenWatch(watchContinuityId, backgroundActionPayload())
          }
        } catch (e) {
          if (isReconnect) {
            // 重连这一次没成功:保留用户意图继续按退避表尝试下一次,不先闪错让用户手动重开。
            scheduleReconnect()
            return
          }
          // 首次建连失败也走统一收尾:解绑 HUD 监听、关闭半开客户端、清空看屏/音频状态,再保留错误提示
          cleanupVoiceSession(false, keepBackgroundWatch)
          setErrorText(toFriendlyOr(e, '连接失败'))
          setState('error')
          return
        }
        reconnectAttemptRef.current = 0
    if (streamRef.current && procRef.current) {
      // 重连期间采集未中断:不重复申请麦克风,继续用同一条采集管线。
      setState(speakingRef.current ? 'speaking' : 'listening')
      return
    }
    // 开麦(失败则退回"仅自测"模式,不强行要求权限)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      streamRef.current = stream
      const ctx = ensureCaptureCtx()
      // 不能假设构造参数生效:手机浏览器常把 16k 静默忽略,按实际采样率降频
      const captureRate = ctx.sampleRate
      const source = ctx.createMediaStreamSource(stream)
      const proc = ctx.createScriptProcessor(CAPTURE_CALLBACK_SAMPLES, 1, 1)
      proc.onaudioprocess = (e: AudioProcessingEvent) => {
        if (stoppedRef.current) return
        if (mutedRef.current) {
          volumeRef.current = 0
          loudVoicedMsRef.current = 0
          return
        }
        const raw = e.inputBuffer.getChannelData(0)
        const pcm16k = downsampleTo16k(raw, captureRate)
        const rms = frameRms(pcm16k)
        volumeRef.current = rms
        // 本地打断:它正在说 + 用户真开口(累计 ≥300ms)⇒ 立刻闭嘴,不等服务端那 600~800ms
        if (speakingRef.current) {
          const callbackMs = (raw.length / Math.max(1, captureRate)) * 1000
          if (rms >= INTERRUPT_RMS) loudVoicedMsRef.current += callbackMs
          else loudVoicedMsRef.current = 0
          const now = Date.now()
          if (
            loudVoicedMsRef.current >= INTERRUPT_VOICED_MS &&
            now - lastInterruptAtRef.current > INTERRUPT_COOLDOWN_MS
          ) {
            lastInterruptAtRef.current = now
            loudVoicedMsRef.current = 0
            // 先本地静音(立即生效),再通知服务端停推(下一跳才生效),顺序不能反
            stopAllAudio()
            speakingRef.current = false
            clientRef.current?.interrupt()
            setState('listening')
          }
        } else {
          loudVoicedMsRef.current = 0
        }
        enqueueSamples(floatToPcm16(pcm16k))
      }
      source.connect(proc)
      proc.connect(ctx.destination)
      procRef.current = proc
      setState(speakingRef.current ? 'speaking' : 'listening')
      // 音量 10Hz 上报给 UI(逐帧 setState 会让手机在语音时掉帧)
      if (volumeTimerRef.current === null) {
        volumeTimerRef.current = window.setInterval(() => {
          // 默认取麦克风电平(聆听态);它说话时改取播放侧电平,否则那几秒球是僵的
          let rms = volumeRef.current
          const analyser = analyserRef.current
          if (speakingRef.current && analyser) {
            const buf = new Uint8Array(analyser.fftSize)
            analyser.getByteTimeDomainData(buf)
            let sum = 0
            for (let i = 0; i < buf.length; i += 1) {
              const v = ((buf[i] ?? 128) - 128) / 128
              sum += v * v
            }
            rms = Math.sqrt(sum / buf.length)
          }
          const next = Math.min(1, rms * 4)
          setVolume((prev) => (Math.abs(next - prev) < 0.02 ? prev : next))
        }, 100)
      }
    } catch (e) {
      setErrorText(
        e instanceof Error && e.name === 'NotAllowedError'
          ? '麦克风权限被拒绝，请在系统或浏览器设置里允许后重试'
          : '没有检测到可用的麦克风，请检查设备后重试',
      )
      // 连接还在,允许走 feedAudioBlob 自测
      setState(speakingRef.current ? 'speaking' : 'listening')
    }
  } finally {
        startingRef.current = false
      }
    },
    [
      applyMuted,
      cleanupVoiceSession,
      clearReconnectTimer,
      enqueueSamples,
      ensureCaptureCtx,
      ensureClient,
      ensureWatchContinuityId,
      backgroundActionPayload,
      scheduleReconnect,
    ],
  )
  startRef.current = start

  const stop = React.useCallback(() => {
    const keepBackgroundWatch = backgroundWatchRef.current
    // 显式后台看屏仍开启时,停语音只是切回免开麦待命:保留同一续接令牌与摘要;
    // 未开启后台看屏才是真正结束看屏会话,清令牌并让服务端按显式关闭丢弃暂存。
    if (!keepBackgroundWatch) watchContinuityIdRef.current = null
    cleanupVoiceSession(false, keepBackgroundWatch)
  }, [cleanupVoiceSession])

  /**
   * 显式后台看屏开关(默认关闭):开启后无需开麦/打开语音胶囊也保持看屏;
   * 关闭时若当前没有语音会话立即断开看屏连接;语音会话进行中则只关后台意图,不打断当前语音。
   */
  const toggleBackgroundWatch = React.useCallback(() => {
    const next = !backgroundWatchRef.current
    if (next) {
      backgroundWatchRef.current = true
      writeStoredBackgroundWatchPreference(
        ensureWatchContinuityId(),
        backgroundActionEnabledRef.current,
        backgroundActionGoalRef.current,
      )
      setErrorText('')
      stoppedRef.current = false
    } else {
      // 关闭后台看屏同时收回主动动作授权与条件,避免下次重开沿用旧授权。
      backgroundWatchRef.current = false
      backgroundActionEnabledRef.current = false
      backgroundActionGoalRef.current = ''
      setBackgroundActionEnabled(false)
      setBackgroundActionGoalState('')
      setBackgroundActionNotice('')
      clearStoredBackgroundWatchPreference()
    }
    setBackgroundWatchEnabled(next)
    if (!next && stateRef.current === 'idle') {
      watchContinuityIdRef.current = null
      cleanupVoiceSession()
    }
  }, [cleanupVoiceSession, ensureWatchContinuityId])

  /** 后台主动动作开关:默认关闭;必须已有后台看屏和非空条件才允许手动开启。 */
  const toggleBackgroundAction = React.useCallback(() => {
    const next = !backgroundActionEnabledRef.current
    if (next) {
      if (!backgroundWatchRef.current) return
      const goal = backgroundActionGoalRef.current
        .trim()
        .slice(0, REALTIME_VOICE_BACKGROUND_ACTION_GOAL_MAX_CHARS)
      if (!goal) return
      backgroundActionGoalRef.current = goal
      setBackgroundActionGoalState(goal)
      backgroundActionEnabledRef.current = true
      setBackgroundActionEnabled(true)
    } else {
      backgroundActionEnabledRef.current = false
      setBackgroundActionEnabled(false)
    }
    setBackgroundActionNotice('')
    if (backgroundWatchRef.current) {
      writeStoredBackgroundWatchPreference(
        ensureWatchContinuityId(),
        backgroundActionEnabledRef.current,
        backgroundActionGoalRef.current,
      )
    }
    const client = clientRef.current
    if (client && client.getStatus() === 'open') {
      client.startScreenWatch(ensureWatchContinuityId(), backgroundActionPayload())
    }
  }, [backgroundActionPayload, ensureWatchContinuityId])

  /** 修改后台条件会自动取消授权,必须重新手动点开,避免旧授权误按新条件执行。 */
  const setBackgroundActionGoal = React.useCallback(
    (raw: string) => {
      const next = raw.slice(0, REALTIME_VOICE_BACKGROUND_ACTION_GOAL_MAX_CHARS)
      const wasEnabled = backgroundActionEnabledRef.current
      backgroundActionGoalRef.current = next
      setBackgroundActionGoalState(next)
      if (wasEnabled) {
        backgroundActionEnabledRef.current = false
        setBackgroundActionEnabled(false)
      }
      setBackgroundActionNotice('')
      if (!backgroundWatchRef.current) return
      writeStoredBackgroundWatchPreference(
        ensureWatchContinuityId(),
        backgroundActionEnabledRef.current,
        backgroundActionGoalRef.current,
      )
      const client = clientRef.current
      if (wasEnabled && client && client.getStatus() === 'open') {
        client.startScreenWatch(ensureWatchContinuityId(), backgroundActionPayload())
      }
    },
    [backgroundActionPayload, ensureWatchContinuityId],
  )

  const toggleMute = React.useCallback(() => {
    applyMuted(!mutedRef.current)
  }, [applyMuted])

  const interrupt = React.useCallback(() => {
    stopAllAudio()
    clientRef.current?.interrupt()
    setState('listening')
  }, [stopAllAudio])

  const commit = React.useCallback(() => {
    clientRef.current?.commit()
  }, [])

  const feedAudioBlob = React.useCallback(
    async (blob: Blob) => {
      // 必须用 16k 的采集上下文解码:播放上下文的 sampleRate 通常是 44.1k,
      // 解出来直接喂服务端会把时长和音调全弄错。
      const ctx = ensureCaptureCtx()
      // 自动播放策略下 AudioContext 可能停在 suspended,resume() 要等用户手势才 resolve;
      // 解码本身不依赖上下文 running,不能 await 它把文件自测按钮永久卡在忙碌态。
      void ctx.resume().catch(() => {})
      const buf = await blob.arrayBuffer()
      const decoded = await ctx.decodeAudioData(buf)
      const f32 = decoded.getChannelData(0)
      // 按 20ms 实时节拍喂,模拟真实说话(不能一次灌完:服务端 VAD 依赖帧间隔)
      for (let i = 0; i < f32.length; i += FRAME_SAMPLES) {
        if (stoppedRef.current) return
        const slice = f32.subarray(i, Math.min(i + FRAME_SAMPLES, f32.length))
        clientRef.current?.sendAudio(new Uint8Array(floatToPcm16(slice).buffer))
        await new Promise((r) => setTimeout(r, REALTIME_VOICE_FRAME_MS))
      }
      clientRef.current?.commit()
    },
    [ensureCaptureCtx],
  )

  // 显式后台看屏(默认关闭):待命且没有语音会话时建立/恢复看屏连接;服务端 screen_watch
  // 未确认(连接失败/隐私界面读不到前台窗口)时每 4 秒重试,确认后停表由取帧循环接管。
  React.useEffect(() => {
    if (!enabled || !backgroundWatchEnabled || state !== 'idle' || screenWatch.enabled) return
    let cancelled = false
    const attempt = async () => {
      if (cancelled || !backgroundWatchRef.current || stateRef.current !== 'idle') return
      const existing = clientRef.current
      if (existing && existing.getStatus() === 'open') {
        if (!screenWatchRef.current) {
          existing.startScreenWatch(ensureWatchContinuityId(), backgroundActionPayload())
        }
        return
      }
      if (backgroundStartingRef.current) return
      backgroundStartingRef.current = true
      stoppedRef.current = false
      try {
        const token = useAuthStore.getState().token
        if (!token) throw new Error('请先登录')
        const client = await ensureClient()
        if (cancelled || !backgroundWatchRef.current || stateRef.current !== 'idle') {
          if (!backgroundWatchRef.current) {
            client.close()
            if (clientRef.current === client) clientRef.current = null
          }
          return
        }
        client.startScreenWatch(ensureWatchContinuityId(), backgroundActionPayload())
      } catch (e) {
        if (!cancelled) setErrorText(toFriendlyOr(e, '后台看屏连接失败'))
      } finally {
        backgroundStartingRef.current = false
      }
    }
    void attempt()
    const timer = window.setInterval(() => {
      void attempt()
    }, 4000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [
    enabled,
    backgroundWatchEnabled,
    state,
    screenWatch.enabled,
    ensureClient,
    ensureWatchContinuityId,
    backgroundActionPayload,
  ])

  // 第七十七批:显式后台看屏由 Rust 原生持续帧流引擎负责(持久 WGC 会话逐帧签名采样);
  // 无论语音待命还是语音会话活跃都保持同一采集流,待命与语音活跃均从引擎取最新帧;
  // 仅关闭后台看屏或退出登录时停引擎并释放 WGC 会话。页面卸载不主动停,保留原生队列
  // 跨 WebView 重载;旧桌面壳没有引擎时 start 返回 null,仍保持不主动抓屏。
  React.useEffect(() => {
    if (!enabled) return
    if (!backgroundWatchEnabled) {
      watchStreamModeRef.current = false
      watchVideoModeRef.current = false
      void stopDesktopBackgroundWatch()
      return
    }
    let cancelled = false
    // 先按持续流短间隔调度,旧壳 start 返回 null 后快速回落 2.5 秒静态节拍。
    watchStreamModeRef.current = true
    void startDesktopBackgroundWatch(ensureWatchContinuityId(), { video: true }).then((status) => {
      if (!cancelled) {
        watchStreamModeRef.current = status?.streamMode === true
        watchVideoModeRef.current = status?.videoMode === true
      }
    })
    return () => {
      cancelled = true
    }
  }, [enabled, backgroundWatchEnabled, ensureWatchContinuityId, backgroundActionPayload])

  // 跨网络重连租约心跳(第九十八批):显式后台看屏期间,即使 WS 正在重连/离线、页面不取帧,
  // 也定期只续约不消费最新帧,原生引擎跨重连持续采集且保留断线前最后一帧;页面卸载/崩溃后
  // 心跳停止,15 秒消费者租约仍自动停采。若引擎因休眠已失活则顺带按同一会话标识重启。
  React.useEffect(() => {
    if (!enabled || !backgroundWatchEnabled) return
    let cancelled = false
    const keepAlive = async () => {
      if (cancelled) return
      const status = await touchDesktopBackgroundWatch()
      if (cancelled || status === null) return
      if (status.active) return
      const restarted = await startDesktopBackgroundWatch(ensureWatchContinuityId(), { video: true })
      if (!cancelled && restarted) {
        watchStreamModeRef.current = restarted.streamMode === true
        watchVideoModeRef.current = restarted.videoMode === true
      }
    }
    void keepAlive()
    const timer = window.setInterval(() => {
      void keepAlive()
    }, VOICE_WATCH_LEASE_HEARTBEAT_MS)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [enabled, backgroundWatchEnabled, ensureWatchContinuityId])

  // 连续看屏帧流:服务端确认进入“开始看屏”后向桌面壳取当前所有屏幕的变化画面并走既有
  // VoiceStream 文本帧上送;桌面壳自己做了变化帧门控与隐私屏蔽,画面没变时不传大图。
  // 多屏时同一拍遍历最多前 16 块屏(按桌面壳回执的 displays 数量或引擎数字 displayCount),
  // 每块屏每拍都会刷新;单屏或旧壳仍只取一次并跟随前台屏幕。自适应节拍:本拍有变化帧
  // 上送则下一拍立即续拍;显式后台看屏且原生持续帧流模式开启时,待命与语音会话活跃都从
  // 原生引擎最新帧槽取帧并按 200ms 取最新;普通浏览器/未开后台看屏仍走直读 `watch-frame`,
  // 无变化时恢复 2.5 秒低开销轮询。
  const voiceSessionActive = state !== 'idle'
  React.useEffect(() => {
    const client = clientRef.current
    if (!enabled || !screenWatch.enabled || (!voiceSessionActive && !backgroundWatchEnabled) || !client) return
    let cancelled = false
    let timer: number | null = null
    watchDisplayCountRef.current = undefined
    watchNextDisplayRef.current = undefined
    const scheduleNext = (delayMs: number) => {
      if (cancelled) return
      timer = window.setTimeout(() => {
        timer = null
        void tick()
      }, delayMs)
    }
    const tick = async () => {
      if (cancelled || stoppedRef.current) return
      if (clientRef.current !== client || client.getStatus() !== 'open') return
      const videoPolling = backgroundWatchEnabled && watchVideoModeRef.current
      if (watchFrameBusyRef.current) {
        scheduleNext(
          videoPolling
            ? VOICE_WATCH_VIDEO_POLL_MS
            : backgroundWatchEnabled && watchStreamModeRef.current
              ? VOICE_WATCH_STREAM_POLL_MS
              : VOICE_WATCH_IDLE_INTERVAL_MS,
        )
        return
      }
      watchFrameBusyRef.current = true
      let sawChanged = false
      const capturedDisplays = new Set<number>()
      let requestedDisplay = watchNextDisplayRef.current
      watchNextDisplayRef.current = undefined
      try {
        for (let attempt = 0; attempt < MAX_DESKTOP_WATCH_DISPLAYS + 1; attempt += 1) {
          if (cancelled || stoppedRef.current) break
          if (clientRef.current !== client || client.getStatus() !== 'open') break
          const frame = backgroundWatchEnabled
            ? await takeDesktopBackgroundWatchFrame(requestedDisplay)
            : await captureDesktopWatchFrame(requestedDisplay)
          if (
            frame &&
            frame.engineActive === false &&
            backgroundWatchEnabled &&
            watchStreamModeRef.current
          ) {
            // 页面休眠/断网超过租约后原生引擎自动停采:网页恢复取帧时按 3 秒节流重拉同一会话。
            const nowMs = Date.now()
            if (nowMs - watchEngineRestartAtRef.current >= VOICE_WATCH_ENGINE_RESTART_MS) {
              watchEngineRestartAtRef.current = nowMs
              void startDesktopBackgroundWatch(ensureWatchContinuityId(), { video: true }).then(
                (status) => {
                  if (status) {
                    watchStreamModeRef.current = status.streamMode === true
                    watchVideoModeRef.current = status.videoMode === true
                  }
                },
              )
            }
          }
          if (!frame) {
            // 取帧失败(如 WGC 临时失败):已请求的屏计入本轮避免原地打转;总数未知就收拍。
            if (requestedDisplay === undefined) break
            capturedDisplays.add(requestedDisplay)
          } else {
            const count = frame.displayCount ?? watchDisplayCountRef.current
            if (frame.displayCount !== undefined) {
              watchDisplayCountRef.current = count
            }
            const bounded =
              typeof count === 'number' && Number.isInteger(count) && count > 1
                ? Math.min(count, MAX_DESKTOP_WATCH_DISPLAYS)
                : undefined
            const seenDisplay = frame.displayIndex ?? requestedDisplay
            if (seenDisplay !== undefined && (bounded === undefined || seenDisplay < bounded)) {
              capturedDisplays.add(seenDisplay)
            }
            if (
              !cancelled &&
              frame.changed &&
              frame.image &&
              clientRef.current === client &&
              client.getStatus() === 'open'
            ) {
              if (
                client.sendScreenFrame({
                  image: frame.image,
                  displayIndex: frame.displayIndex,
                  changedRatio: frame.changedRatio,
                  ...(typeof count === 'number' && Number.isInteger(count) && count > 0
                    ? { displayCount: count }
                    : {}),
                  ...(frame.keyframe !== undefined ? { keyframe: frame.keyframe } : {}),
                })
              ) {
                sawChanged = true
              }
            }
            if (bounded === undefined) {
              watchNextDisplayRef.current = undefined
              break
            }
            if (capturedDisplays.size >= bounded) {
              watchNextDisplayRef.current = nextDesktopWatchDisplayIndex(seenDisplay, count)
              break
            }
            const nextDisplay = nextDesktopWatchDisplayIndex(seenDisplay, count)
            if (nextDisplay === undefined || capturedDisplays.has(nextDisplay)) break
            requestedDisplay = nextDisplay
            continue
          }
          const count = watchDisplayCountRef.current
          if (typeof count !== 'number' || !Number.isInteger(count) || count <= 1) break
          const bounded = Math.min(count, MAX_DESKTOP_WATCH_DISPLAYS)
          if (capturedDisplays.size >= bounded) {
            watchNextDisplayRef.current = nextDesktopWatchDisplayIndex(requestedDisplay, count)
            break
          }
          const nextDisplay = nextDesktopWatchDisplayIndex(requestedDisplay, count)
          if (nextDisplay === undefined || capturedDisplays.has(nextDisplay)) break
          requestedDisplay = nextDisplay
        }
      } finally {
        watchFrameBusyRef.current = false
      }
      const streamPolling = backgroundWatchEnabled && watchStreamModeRef.current
      scheduleNext(
        videoPolling
          ? VOICE_WATCH_VIDEO_POLL_MS
          : sawChanged
            ? VOICE_WATCH_ACTIVE_INTERVAL_MS
            : streamPolling
              ? VOICE_WATCH_STREAM_POLL_MS
              : VOICE_WATCH_IDLE_INTERVAL_MS,
      )
    }
    void tick()
    return () => {
      cancelled = true
      if (timer !== null) {
        window.clearTimeout(timer)
        timer = null
      }
    }
  }, [
    enabled,
    screenWatch.enabled,
    voiceSessionActive,
    backgroundWatchEnabled,
    ensureWatchContinuityId,
  ])

  // 桌面端协作条:与语音状态/实时音量同源同步,不另建第二套状态机;字幕取当前说话方那一句。
  // 后台看屏(无语音会话)也常驻显示,让用户明确知道 AI 还在看屏,可直接在语音胶囊关闭。
  const hudCaption = state === 'speaking' ? speakingText || reply : transcript
  React.useEffect(() => {
    if (!enabled) return
    if (state === 'idle') {
      if (backgroundWatchEnabled) {
        void syncDesktopHudVoice('idle', 0, '', {
          enabled: screenWatch.enabled,
          focusWindow: screenWatch.focusWindow,
          background: true,
        })
      } else {
        void closeDesktopHudVoice()
      }
      return
    }
    void syncDesktopHudVoice(state, volume, hudCaption, screenWatch)
  }, [enabled, state, volume, hudCaption, screenWatch, backgroundWatchEnabled])

  React.useEffect(() => {
    if (!enabled) return
    return () => {
      stoppedRef.current = true
      // 不在卸载清理里改写后台看屏意图与续接令牌:组件销毁时 ref 自然回收,恢复态留给下一次挂载读取。
      clearReconnectTimer()
      voiceQuickUnlistenRef.current?.()
      voiceQuickUnlistenRef.current = null
      voiceMuteUnlistenRef.current?.()
      voiceMuteUnlistenRef.current = null
      voiceTextUnlistenRef.current?.()
      voiceTextUnlistenRef.current = null
      void closeDesktopHudVoice()
      clientRef.current?.close()
      streamRef.current?.getTracks().forEach((t) => t.stop())
      if (volumeTimerRef.current !== null) {
        window.clearInterval(volumeTimerRef.current)
        volumeTimerRef.current = null
      }
      void captureCtxRef.current?.close().catch(() => undefined)
      void playCtxRef.current?.close().catch(() => undefined)
    }
  }, [enabled])

  return {
    state,
    transcript,
    reply,
    metrics,
    errorText,
    volume,
    speakingText,
    muted,
    toggleMute,
    start,
    stop,
    interrupt,
    commit,
    sendText,
    feedAudioBlob,
    backgroundWatchEnabled,
    backgroundWatchWatching: backgroundWatchEnabled && screenWatch.enabled,
    toggleBackgroundWatch,
    backgroundActionEnabled,
    backgroundActionGoal,
    backgroundActionNotice,
    toggleBackgroundAction,
    setBackgroundActionGoal,
  }
}

/**
 * 全局唯一实时语音控制器宿主:挂在根布局,语音胶囊打开/关闭/切页都不销毁看屏与后台连接;
 * 同一时刻全站只存在这一条语音连接与一份看屏摘要。
 */
export function RealtimeVoiceProvider({ children }: { children: React.ReactNode }) {
  const voice = useRealtimeVoiceController({})
  return React.createElement(RealtimeVoiceContext.Provider, { value: voice }, children)
}

export function useRealtimeVoice(
  options: {
    onTurnEnd?: (metrics: VoiceTurnMetrics) => void
    /** 测试与特殊宿主可覆盖自动重连退避间隔;不传用默认 500/1500/3000ms */
    reconnectDelaysMs?: readonly number[]
  } = {},
): RealtimeVoiceApi {
  const shared = React.useContext(RealtimeVoiceContext)
  // 根布局 Provider 存在时共享唯一控制器;单测/独立渲染没有 Provider 时退回本地实例,保持原 API 不变。
  const local = useRealtimeVoiceController({ ...options, enabled: shared === null })
  return shared ?? local
}

export const REALTIME_VOICE_FRAME_BYTES = FRAME_BYTES
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
