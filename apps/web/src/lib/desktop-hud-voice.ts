// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 实时语音 → 桌面协作条 HUD 的窄桥(仅桌面壳生效,普通浏览器 no-op)。
 *
 * 为什么不直接放进 `tauri-bridge.ts`:
 *   实时语音 hook 每个语音会话都会加载,而 tauri-bridge 是 4500+ 行的全量桥;
 *   这里只依赖命令注册表 + Tauri 运行时探测,按需动态加载 `invoke`,避免把整包桥
 *   拖进语音 chunk,也方便单测在无 Tauri 环境下自然跳过。
 */
import { isTauriRuntime } from './api-base-url'
import { DESKTOP_COMMANDS } from './desktop-commands'

export type DesktopHudVoiceState =
  'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'error'

type TauriInvoke = <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>

let invokePromise: Promise<TauriInvoke | null> | null = null

function loadInvoke(): Promise<TauriInvoke | null> {
  if (!isTauriRuntime()) return Promise.resolve(null)
  if (!invokePromise) {
    invokePromise = import('@tauri-apps/api/core')
      .then((mod) => mod.invoke as TauriInvoke)
      .catch(() => null)
  }
  return invokePromise
}

/** 持续看屏的外显状态(来自语音流 screen_watch 帧,不是本地猜口令)。 */
export interface DesktopHudScreenWatch {
  enabled: boolean
  focusWindow?: string
  /** 显式后台看屏(无语音会话、未开麦):HUD 保持常驻指示,避免用户不知道 AI 还在看屏。 */
  background?: boolean
}

/** 把实时语音状态、0~1 音量与持续看屏状态同步到桌面 HUD;任何失败静默忽略,不影响语音主链路。 */
export async function syncDesktopHudVoice(
  state: DesktopHudVoiceState,
  volume: number,
  caption?: string,
  screenWatch?: DesktopHudScreenWatch,
): Promise<void> {
  const invoke = await loadInvoke()
  if (!invoke) return
  const safeVolume = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0
  const payload: Record<string, unknown> = {
    state,
    volume: safeVolume,
    caption: caption ?? '',
  }
  if (screenWatch?.background === true) {
    // 只在显式后台看屏时携带，旧调用与既有协议载荷保持逐字节稳定。
    payload.backgroundWatching = true
  }
  if (screenWatch) {
    payload.screenWatching = screenWatch.enabled === true
    payload.screenFocusWindow = screenWatch.enabled ? (screenWatch.focusWindow ?? '') : ''
  }
  try {
    await invoke(DESKTOP_COMMANDS.desktopHudVoiceUpdate, payload)
  } catch {
    /* 旧桌面壳没有该命令时静默降级;语音链路继续 */
  }
}

/**
 * 订阅 HUD 本地口令命中信号(仅桌面壳有事件;普通浏览器静默返回空清理函数)。
 * HUD 是本地窗口,语音口令由它就地执行;主窗口收到信号后只需打断本轮模型语音。
 */
export async function onDesktopHudVoiceQuickMatch(handler: () => void): Promise<() => void> {
  if (!isTauriRuntime()) return () => undefined
  try {
    const { listen } = await import('@tauri-apps/api/event')
    return await listen('desktop-hud-voice-quick-match', () => handler())
  } catch {
    return () => undefined
  }
}

/**
 * 订阅 HUD 本地文字框发来的文字回合(仅桌面壳有事件;普通浏览器静默返回空清理函数)。
 * 文字只在实时语音会话活跃时由 HUD 投递,主窗口按同一 VoiceStream 文字回合发送。
 */
export async function onDesktopHudVoiceText(handler: (text: string) => void): Promise<() => void> {
  if (!isTauriRuntime()) return () => undefined
  try {
    const { listen } = await import('@tauri-apps/api/event')
    return await listen<{ text?: string }>('desktop-hud-voice-text', (event) => {
      const value = event.payload?.text
      const trimmed = typeof value === 'string' ? value.trim() : ''
      if (trimmed) handler(trimmed)
    })
  } catch {
    return () => undefined
  }
}

/**
 * 订阅 HUD 麦克风静音切换(仅桌面壳有事件;普通浏览器静默返回空清理函数)。
 * handler 收到宿主给出的目标静音态;旧桌面壳不传布尔值时按 toggling 由调用方处理。
 */
export async function onDesktopHudToggleMute(
  handler: (muted?: boolean) => void,
): Promise<() => void> {
  if (!isTauriRuntime()) return () => undefined
  try {
    const { listen } = await import('@tauri-apps/api/event')
    return await listen<{ muted?: boolean }>('desktop-hud-toggle-mute', (event) => {
      const value = event.payload?.muted
      handler(typeof value === 'boolean' ? value : undefined)
    })
  } catch {
    return () => undefined
  }
}

/** 本机 Xiaofang 设置的只读快照(桌面端未连接或旧壳时返回 null,调用方按默认值处理)。 */
export interface DesktopXiaofangSettings {
  actionSpeed?: string
  actionSpeedLabel?: string
  pointerSpeed?: string
  pointerSpeedLabel?: string
  /** 模型速度（default / fastest，作用于实时语音与总管文字/单聊回答） */
  modelSpeed?: string
  modelSpeedLabel?: string
  hudCorner?: string
  hudShortcut?: string
  customInstructions?: string
}

/** 读取本机 Xiaofang 设置;实时语音/文字对话启动前取自定义长期指令用,失败不影响主链路。 */
export async function getDesktopXiaofangSettings(): Promise<DesktopXiaofangSettings | null> {
  const invoke = await loadInvoke()
  if (!invoke) return null
  try {
    return await invoke<DesktopXiaofangSettings>(DESKTOP_COMMANDS.desktopXiaofangSettingsGet)
  } catch {
    return null
  }
}

/**
 * 主窗向桌面壳发协作条动作(侧栏菜单/设置页共用同一个 `desktop_hud_action` 入口):
 * show/toggle/hide/launcher-status/wake/stop/resume/settings/timeline/stats/speed:.../pointer:.../shortcut:... 等。
 * 非桌面环境或旧壳失败返回 false,调用方按需提示,不抛异常。
 */
export async function runDesktopHudAction(action: string): Promise<boolean> {
  const invoke = await loadInvoke()
  if (!invoke) return false
  try {
    await invoke(DESKTOP_COMMANDS.desktopHudAction, { action })
    return true
  } catch {
    return false
  }
}

/** 顶部标签栏 Xiaofang 启动钮状态(打开/隐藏/停止三态)。 */
export interface DesktopXiaofangLauncherState {
  visible: boolean
  working: boolean
  shortcut: string
  /** 桌面壳是否已开启电脑控制;关闭时顶栏入口先打开本机设置页。 */
  computerEnabled: boolean
}

/** 顶栏小方入口在网页里的可视矩形(CSS 像素,相对主窗内容区左上角)。 */
export interface XiaofangPeekRect {
  left: number
  top: number
  width: number
  height: number
}

/** 把网页 CSS 坐标换算成桌面壳需要的物理像素起点所依赖的窗口环境。 */
export interface XiaofangPeekEnvironment {
  screenX: number
  screenY: number
  devicePixelRatio: number
  /** 减弱动效偏好:直接落到真实协作条,不播窗口形变动画。 */
  instant?: boolean
}

/**
 * 生成悬停唤出协作条的 `peek-start` 动作字符串:
 * 桌面壳按「起点矩形 → 真实协作条目标矩形」做窗口形变展开,两侧共用同一个真实 HUD。
 */
export function buildXiaofangPeekAction(
  rect: XiaofangPeekRect,
  env: XiaofangPeekEnvironment,
): string {
  const rawDpr =
    Number.isFinite(env.devicePixelRatio) && env.devicePixelRatio > 0 ? env.devicePixelRatio : 1
  const dpr = Math.min(4, Math.max(1, rawDpr))
  const screenX = Number.isFinite(env.screenX) ? env.screenX : 0
  const screenY = Number.isFinite(env.screenY) ? env.screenY : 0
  const x = Math.round((screenX + rect.left) * dpr)
  const y = Math.round((screenY + rect.top) * dpr)
  const width = Math.min(240, Math.max(16, Math.round(rect.width * dpr)))
  const height = Math.min(240, Math.max(16, Math.round(rect.height * dpr)))
  return `${env.instant ? 'peek-start-instant' : 'peek-start'}:${x},${y},${width},${height}`
}

function parseLauncherState(raw: unknown): DesktopXiaofangLauncherState | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  if (typeof record.visible !== 'boolean' && typeof record.working !== 'boolean') return null
  const settings =
    record.settings && typeof record.settings === 'object' && !Array.isArray(record.settings)
      ? (record.settings as Record<string, unknown>)
      : null
  const computer =
    record.computer && typeof record.computer === 'object' && !Array.isArray(record.computer)
      ? (record.computer as Record<string, unknown>)
      : null
  const shortcutValue =
    typeof record.hudShortcut === 'string' && record.hudShortcut.trim()
      ? record.hudShortcut.trim()
      : typeof settings?.hudShortcut === 'string' && settings.hudShortcut.trim()
        ? settings.hudShortcut.trim()
        : 'Ctrl+Alt+H'
  return {
    visible: record.visible === true,
    working: record.working === true,
    shortcut: shortcutValue,
    computerEnabled:
      typeof computer?.enabled === 'boolean' ? computer.enabled : record.computerEnabled !== false,
  }
}

async function invokeHudActionJson(action: string): Promise<unknown | null> {
  const invoke = await loadInvoke()
  if (!invoke) return null
  try {
    return await invoke<unknown>(DESKTOP_COMMANDS.desktopHudAction, { action })
  } catch {
    return null
  }
}

/** 读取 Xiaofang 启动钮当前状态(仅桌面壳;失败静默返回 null,不弹错)。 */
export async function getDesktopXiaofangLauncherState(): Promise<DesktopXiaofangLauncherState | null> {
  return parseLauncherState(await invokeHudActionJson('launcher-status'))
}

/**
 * 点击顶部标签栏 Xiaofang 启动钮:隐藏时打开协作条输入器(不自动开麦),可见时收起。
 * 真正开始语音仍由 HUD 内的麦克风按钮触发,避免一打开就抢麦克风。
 */
export async function toggleDesktopXiaofangLauncher(): Promise<DesktopXiaofangLauncherState | null> {
  return parseLauncherState(await invokeHudActionJson('toggle'))
}

/**
 * @deprecated 第一百二十三批起启动钮与快捷键只开关协作条,不再用本地事件直接开麦;
 * 保留兼容导出避免破坏外部引用,新代码请用 `toggleDesktopXiaofangLauncher`。
 */
export const DESKTOP_VOICE_WAKE_EVENT = 'ihui:desktop-voice-wake'

/**
 * @deprecated 保留旧调用兼容:广播本地事件并让 HUD 执行 wake。
 * 该兼容入口只开关协作条,真正开麦由 HUD 里的麦克风按钮触发。
 */
export async function wakeDesktopVoice(): Promise<boolean> {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(DESKTOP_VOICE_WAKE_EVENT))
  }
  return runDesktopHudAction('wake')
}

/**
 * 订阅 HUD 麦克风按钮发来的语音唤醒事件(仅桌面壳有事件;普通浏览器静默返回空清理函数)。
 * 主窗口收到后打开既有实时语音胶囊并自动开始,不重复实现语音协议。
 */
export async function onDesktopHudVoiceWake(handler: () => void): Promise<() => void> {
  if (!isTauriRuntime()) return () => undefined
  try {
    const { listen } = await import('@tauri-apps/api/event')
    return await listen('desktop-hud-voice-wake', () => handler())
  } catch {
    return () => undefined
  }
}

/** 连续看屏单帧直读结果(只含变化帧,画面未变不传大图)。 */
export interface DesktopWatchFrame {
  changed: boolean
  image?: string
  displayIndex?: number
  changedRatio?: number
  /** 桌面壳回执里的活动显示器总数,用于多屏轮询;旧壳不返回。 */
  displayCount?: number
  /** 原生引擎是否仍活跃;`false` 表示已因无人取帧自动停采,网页层据此限流重启。 */
  engineActive?: boolean
  /** 视频流编码格式:优先 NVENC 硬件 H.264,硬件不可用时回落逐帧 JPEG。 */
  codec?: 'h264'
  /** H.264 帧是否为带 SPS/PPS 的关键帧,供服务端重置解码器。 */
  keyframe?: boolean
}

/** 原生后台看屏引擎状态(第七十六批,第七十七批增加持续帧流诊断字段):只用于诊断/单测,不落任何画面内容。 */
export interface DesktopBackgroundWatchEngineStatus {
  active: boolean
  privacyPaused: boolean
  queuedFrames: number
  displayCount: number
  captures: number
  changedFrames: number
  /** 原生持续帧流引擎标记(旧壳不返回时为 undefined)。 */
  streamMode?: boolean
  /** 30fps 连续视频流模式标记(旧壳不返回时为 undefined)。 */
  videoMode?: boolean
  sampleFps?: number
  drainedFrames?: number
  activeCaptures?: number
  lastError?: string
}

/** 持续看屏最多轮询前 4 块屏,与按需多屏观察上限保持一致,避免无限扩张采集。 */
export const MAX_DESKTOP_WATCH_DISPLAYS = 4

/**
 * 根据本帧回执的显示器序号与总数,算出下一拍要轮询的显示器序号。
 * 单屏或旧壳没有屏幕总数时返回 undefined,保持原有"跟随前台屏幕"行为。
 */
export function nextDesktopWatchDisplayIndex(
  lastDisplayIndex: number | undefined,
  displayCount: number | undefined,
): number | undefined {
  if (typeof displayCount !== 'number' || !Number.isInteger(displayCount) || displayCount <= 1) {
    return undefined
  }
  const count = Math.min(displayCount, MAX_DESKTOP_WATCH_DISPLAYS)
  const base =
    typeof lastDisplayIndex === 'number' &&
    Number.isInteger(lastDisplayIndex) &&
    lastDisplayIndex >= 0
      ? lastDisplayIndex % count
      : 0
  return (base + 1) % count
}

function safeDisplayIndex(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : undefined
}

/**
 * 统一解析桌面壳看屏帧回执:兼容旧壳 `displays` 数组长度与原生后台看屏引擎的
 * 数字 `displayCount`,两处消费共用这一份解析,避免字段漂移。
 */
function parseDesktopWatchFrame(raw: unknown): DesktopWatchFrame | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  const rawIndex = safeDisplayIndex(record.displayIndex)
  const displaysCount = Array.isArray(record.displays) ? record.displays.length : 0
  const numericCount =
    typeof record.displayCount === 'number' &&
    Number.isInteger(record.displayCount) &&
    record.displayCount > 0
      ? record.displayCount
      : 0
  const countValue = numericCount || displaysCount
  const displayCount = countValue > 0 ? countValue : undefined
  const engineActive = typeof record.engineActive === 'boolean' ? record.engineActive : undefined
  const meta: Pick<DesktopWatchFrame, 'displayIndex' | 'displayCount' | 'engineActive'> = {}
  if (rawIndex !== undefined) meta.displayIndex = rawIndex
  if (displayCount !== undefined) meta.displayCount = displayCount
  if (engineActive !== undefined) meta.engineActive = engineActive
  if (record.changed === false) return { changed: false, ...meta }
  const screenshot = typeof record.screenshot === 'string' ? record.screenshot : ''
  if (!screenshot || screenshot.length > 5_000_000) return { changed: true, ...meta }
  const ratio = typeof record.changedRatio === 'number' ? record.changedRatio : 0
  // 30fps 视频流帧优先 NVENC 硬件 H.264,硬件不可用时回落 JPEG;旧壳/变化帧流固定 PNG。
  const mime =
    record.mime === 'video/h264'
      ? 'video/h264'
      : record.mime === 'image/jpeg'
        ? 'image/jpeg'
        : 'image/png'
  const codec = mime === 'video/h264' && record.codec === 'h264' ? ('h264' as const) : undefined
  const keyframe = typeof record.keyframe === 'boolean' ? record.keyframe : undefined
  return {
    changed: true,
    image: `data:${mime};base64,${screenshot}`,
    displayIndex: rawIndex ?? 0,
    changedRatio: ratio,
    ...(displayCount !== undefined ? { displayCount } : {}),
    ...(engineActive !== undefined ? { engineActive } : {}),
    ...(codec !== undefined ? { codec } : {}),
    ...(keyframe !== undefined ? { keyframe } : {}),
  }
}

function parseEngineStatus(raw: unknown): DesktopBackgroundWatchEngineStatus | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  if (typeof record.active !== 'boolean') return null
  const numberOrZero = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0
  const lastError = typeof record.lastError === 'string' ? record.lastError : undefined
  const optionalNumber = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined
  const streamMode = typeof record.streamMode === 'boolean' ? record.streamMode : undefined
  const videoMode = typeof record.videoMode === 'boolean' ? record.videoMode : undefined
  const sampleFps = optionalNumber(record.sampleFps)
  const drainedFrames = optionalNumber(record.drainedFrames)
  const activeCaptures = optionalNumber(record.activeCaptures)
  return {
    active: record.active,
    privacyPaused: record.privacyPaused === true,
    queuedFrames: numberOrZero(record.queuedFrames),
    displayCount: numberOrZero(record.displayCount),
    captures: numberOrZero(record.captures),
    changedFrames: numberOrZero(record.changedFrames),
    ...(streamMode !== undefined ? { streamMode } : {}),
    ...(videoMode !== undefined ? { videoMode } : {}),
    ...(sampleFps !== undefined ? { sampleFps } : {}),
    ...(drainedFrames !== undefined ? { drainedFrames } : {}),
    ...(activeCaptures !== undefined ? { activeCaptures } : {}),
    ...(lastError ? { lastError } : {}),
  }
}

async function invokeWatchAction(action: string): Promise<unknown | null> {
  const invoke = await loadInvoke()
  if (!invoke) return null
  try {
    return await invoke<unknown>(DESKTOP_COMMANDS.desktopHudAction, { action })
  } catch {
    return null
  }
}

/**
 * 取一帧桌面变化画面:复用 `desktop_hud_action` 的 `watch-frame[:显示器序号]` 窄桥,
 * 由 Rust 侧走既有截图安全门/隐私屏蔽/变化帧门控;普通浏览器或旧壳返回 null。
 */
export async function captureDesktopWatchFrame(
  displayIndex?: number,
): Promise<DesktopWatchFrame | null> {
  const index = safeDisplayIndex(displayIndex)
  const action = index !== undefined ? `watch-frame:${index}` : 'watch-frame'
  return parseDesktopWatchFrame(await invokeWatchAction(action))
}

/**
 * 显式开启后台看屏的原生引擎(第七十六批):WebView 只提交开启意图,采集节拍、
 * 多屏轮询与最新变化帧缓存由 Rust 线程负责;同一会话标识重复开启保持原队列。
 */
export async function startDesktopBackgroundWatch(
  sessionId?: string,
  options?: { video?: boolean },
): Promise<DesktopBackgroundWatchEngineStatus | null> {
  const trimmed = typeof sessionId === 'string' ? sessionId.trim() : ''
  const suffix = /^[A-Za-z0-9_-]{1,128}$/.test(trimmed) ? `:${trimmed}` : ''
  // 30fps 连续视频流模式(原生 33ms 采样/发布 + JPEG);旧壳不认 video-start 时回执 null,
  // 调用方按 streamMode 缺失回落到原变化帧轮询节拍。
  const verb = options?.video ? 'video-start' : 'start'
  return parseEngineStatus(await invokeWatchAction(`watch-engine:${verb}${suffix}`))
}

/** 停止后台看屏原生引擎:关闭开关或进入语音会话时调用,只清原生缓存与开关状态。 */
export async function stopDesktopBackgroundWatch(): Promise<DesktopBackgroundWatchEngineStatus | null> {
  return parseEngineStatus(await invokeWatchAction('watch-engine:stop'))
}

/**
 * 续约原生后台看屏引擎租约(跨网络重连心跳):只续期、不取走最新帧,
 * 断网期间原生引擎继续采集且把最后一帧留在帧槽;页面卸载后心跳停止,15 秒租约仍会自动停采。
 */
export async function touchDesktopBackgroundWatch(): Promise<DesktopBackgroundWatchEngineStatus | null> {
  return parseEngineStatus(await invokeWatchAction('watch-engine:touch'))
}

/** 从原生后台看屏引擎取走某块屏(或自动最新一块屏)的最新变化帧;旧壳返回 null。 */
export async function takeDesktopBackgroundWatchFrame(
  displayIndex?: number,
): Promise<DesktopWatchFrame | null> {
  const index = safeDisplayIndex(displayIndex)
  const action = index !== undefined ? `watch-engine:next:${index}` : 'watch-engine:next'
  return parseDesktopWatchFrame(await invokeWatchAction(action))
}

/** 语音会话结束/组件卸载时收起协作条;电脑控制仍在急停/接管时由 Rust 侧保留 HUD。 */
export async function closeDesktopHudVoice(): Promise<void> {
  const invoke = await loadInvoke()
  if (!invoke) return
  try {
    await invoke(DESKTOP_COMMANDS.desktopHudVoiceClose)
  } catch {
    /* 同上:旧壳降级 */
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
