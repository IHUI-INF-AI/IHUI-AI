// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 远程电源单一真相源（RP-60/RP-64）。
 * 协议、服务端、被控端和 Web/RN/小程序统一使用这里的枚举、错误码与展示键，
 * 页面不得各自硬编码动作/状态判断或拼内部英文错误码。
 */

export const REMOTE_POWER_ACTIONS = ['lock', 'sleep', 'hibernate', 'shutdown', 'reboot'] as const
export type RemotePowerAction = (typeof REMOTE_POWER_ACTIONS)[number]

export const REMOTE_POWER_STATES = [
  'online',
  'power_pending',
  'power_countdown',
  'shutting_down',
  'rebooting',
  'sleeping',
  'waking',
  'offline',
  'wake_failed',
] as const
export type RemotePowerState = (typeof REMOTE_POWER_STATES)[number]

export const REMOTE_POWER_MODES = ['off', 'simulate', 'live'] as const
export type RemotePowerMode = (typeof REMOTE_POWER_MODES)[number]

export const REMOTE_POWER_SESSION_STATES = ['logged_in', 'locked', 'logged_out', 'unknown'] as const
export type RemotePowerSessionState = (typeof REMOTE_POWER_SESSION_STATES)[number]

export const REMOTE_POWER_ACK_STATUSES = [
  'accepted',
  'rejected',
  'executing',
  'failed',
  'cancelled',
] as const
export type RemotePowerAckStatus = (typeof REMOTE_POWER_ACK_STATUSES)[number]

export const REMOTE_POWER_INTENT_TTL_SEC = 60
export const REMOTE_POWER_DEFAULT_DELAY_SEC = 15
export const REMOTE_POWER_MIN_DELAY_SEC = 5
export const REMOTE_POWER_MAX_DELAY_SEC = 120
export const REMOTE_POWER_COOLDOWN_SEC = 30
export const REMOTE_POWER_RATE_LIMIT_PER_MIN = 6
export const REMOTE_POWER_CMD_TTL_SEC = 30
export const REMOTE_WAKE_TTL_SEC = 90
export const REMOTE_WAKE_MAX_ATTEMPTS = 3
export const REMOTE_WAKE_ACK_TIMEOUT_SEC = 10

/** 动作与状态的业务中文（RN/小程序等无 i18n 接线场景的单一来源，Web 走 i18n 同值）。 */
export const REMOTE_POWER_ACTION_LABELS_ZH: Record<RemotePowerAction, string> = {
  lock: '锁定',
  sleep: '睡眠',
  hibernate: '休眠',
  shutdown: '关机',
  reboot: '重启',
}

export const REMOTE_POWER_STATE_LABELS_ZH: Record<RemotePowerState, string> = {
  online: '在线',
  power_pending: '准备中',
  power_countdown: '倒计时中',
  shutting_down: '正在关机',
  rebooting: '正在重启',
  sleeping: '正在睡眠',
  waking: '正在唤醒',
  offline: '离线',
  wake_failed: '唤醒失败',
}

export const REMOTE_POWER_DESC_ZH: Record<RemotePowerAction, string> = {
  lock: '将立即锁定这台电脑的桌面，不会关闭运行中的程序。',
  sleep: '电脑将进入睡眠，远程连接会中断；可通过远程开机重新唤醒。',
  hibernate: '电脑将休眠并保存当前状态，远程连接会中断；需硬件支持并已启用休眠。',
  shutdown: '电脑将关机并中断远程连接；正在运行的程序未保存内容可能丢失。',
  reboot: '电脑将重启并中断远程连接；正在运行的程序未保存内容可能丢失。',
}

export const REMOTE_WAKE_UNAVAILABLE_ZH: Record<'no_mac' | 'no_relay' | 'wol_not_supported', string> = {
  no_mac: '这台设备还没有上报可唤醒网卡信息，先让它上线一次',
  no_relay: '远程开机需要一台同局域网（同一网段）的在线被控端作为中继',
  wol_not_supported: '这台设备未开启网络唤醒（WOL），请在本地开启 BIOS 与网卡唤醒',
}

export const REMOTE_POWER_CONFIRM_PHRASES: Record<RemotePowerAction, string> = {
  lock: '确认锁定',
  sleep: '确认睡眠',
  hibernate: '确认休眠',
  shutdown: '确认关机',
  reboot: '确认重启',
}

export const REMOTE_POWER_ACTION_LABEL_KEYS: Record<RemotePowerAction, string> = {
  lock: 'remote.power.action.lock',
  sleep: 'remote.power.action.sleep',
  hibernate: 'remote.power.action.hibernate',
  shutdown: 'remote.power.action.shutdown',
  reboot: 'remote.power.action.reboot',
}

export const REMOTE_POWER_STATE_LABEL_KEYS: Record<RemotePowerState, string> = {
  online: 'remote.power.state.online',
  power_pending: 'remote.power.state.powerPending',
  power_countdown: 'remote.power.state.powerCountdown',
  shutting_down: 'remote.power.state.shuttingDown',
  rebooting: 'remote.power.state.rebooting',
  sleeping: 'remote.power.state.sleeping',
  waking: 'remote.power.state.waking',
  offline: 'remote.power.state.offline',
  wake_failed: 'remote.power.state.wakeFailed',
}

/** 服务端错误码 → 界面展示键（五语由 i18n 提供）。 */
export const REMOTE_POWER_ERROR_KEYS: Record<string, string> = {
  unauthorized: 'remote.power.error.unauthorized',
  device_not_found: 'remote.power.error.deviceNotFound',
  device_offline: 'remote.power.error.deviceOffline',
  power_disabled: 'remote.power.error.powerDisabled',
  unsupported_action: 'remote.power.error.unsupportedAction',
  hibernate_not_enabled: 'remote.power.error.hibernateNotEnabled',
  intent_invalid: 'remote.power.error.intentInvalid',
  intent_expired: 'remote.power.error.intentExpired',
  intent_used: 'remote.power.error.intentUsed',
  intent_mismatch: 'remote.power.error.intentMismatch',
  device_busy: 'remote.power.error.deviceBusy',
  cooldown_active: 'remote.power.error.cooldownActive',
  rate_limited: 'remote.power.error.rateLimited',
  too_late: 'remote.power.error.tooLate',
  no_active_request: 'remote.power.error.noActiveRequest',
  host_unreachable: 'remote.power.error.hostUnreachable',
  permission_denied: 'remote.power.error.permissionDenied',
  os_command_failed: 'remote.power.error.osCommandFailed',
  privilege_required: 'remote.power.error.privilegeRequired',
  cancel_failed: 'remote.power.error.cancelFailed',
  wol_not_supported: 'remote.power.error.wolNotSupported',
  no_mac: 'remote.power.error.noMac',
  no_relay: 'remote.power.error.noRelay',
  relay_offline: 'remote.power.error.relayOffline',
  relay_failed: 'remote.power.error.relayFailed',
  target_timeout: 'remote.power.error.targetTimeout',
  invalid_request: 'remote.power.error.invalidRequest',
  network_error: 'remote.power.error.networkError',
  timeout: 'remote.power.error.timeout',
}

/** 业务中文兜底（与错误码映射一一对应；不暴露内部堆栈/路径）。 */
export const REMOTE_POWER_ERROR_MESSAGES_ZH: Record<string, string> = {
  unauthorized: '登录状态已失效，请重新登录后再操作',
  device_not_found: '没有找到这台设备，或当前账号无权操作',
  device_offline: '设备当前离线，无法执行该电源操作',
  power_disabled: '这台电脑尚未开启远程电源能力，请在本地安装脚本中显式启用',
  unsupported_action: '这台电脑不支持该电源动作',
  hibernate_not_enabled: '这台电脑尚未启用系统休眠；请在本地「电源选项」中手工启用后再试',
  intent_invalid: '操作确认已失效，请重新发起并确认',
  intent_expired: '确认已超过 60 秒，请重新发起电源操作',
  intent_used: '这次确认已经执行过，请勿重复提交',
  intent_mismatch: '确认信息与当前设备或动作不一致，请重新发起',
  device_busy: '这台设备已有电源操作正在进行，请等待完成或先取消',
  cooldown_active: '操作过于频繁，请稍候再试',
  rate_limited: '一分钟内电源操作次数过多，请稍后再试',
  too_late: '已进入系统执行阶段，无法再取消',
  no_active_request: '当前没有可取消的倒计时或电源操作',
  host_unreachable: '连接不上被控端，请确认设备在线后重试',
  permission_denied: '当前账号没有执行该操作的权限',
  os_command_failed: '系统未能执行该电源动作，请查看被控端日志或本地处理',
  privilege_required: '被控端当前权限不足，无法执行该电源动作',
  cancel_failed: '取消指令下发失败，请稍后重试',
  wol_not_supported: '这台设备未开启网络唤醒（WOL），请在本地开启 BIOS 与网卡唤醒',
  no_mac: '这台设备还没上报过网卡地址：先让它上线一次，之后关机也能在这里唤醒',
  no_relay: '远程开机需要一台同一局域网内的在线中继设备；当前没有可用的中继',
  relay_offline: '局域网中继设备已离线，请先唤醒或上线中继设备',
  relay_failed: '中继设备发送唤醒包失败，请查看中继端日志',
  target_timeout: '已发送唤醒包，但设备在 90 秒内没有上线；请检查 BIOS/网卡唤醒与供电',
  invalid_request: '请求内容不完整或格式不正确',
  network_error: '网络连接异常，请检查网络后重试',
  timeout: '请求超时，请稍后重试',
}

export const REMOTE_POWER_NO_RELAY_REASONS = ['without_lan', 'no_known_wol'] as const

export interface RemotePowerWolInfo {
  /** 该主机是否声明支持并允许远程唤醒。 */
  supported: boolean
  /** 网卡 MAC（AA:BB:CC:DD:EE:FF）；未探测到为 null。 */
  mac: string | null
  /** 定向广播地址；未探测到为 null。 */
  broadcast: string | null
  /** 有线物理网卡的 IPv4 地址；仅展示，不做外部上报。 */
  ipv4: string | null
  /** 网卡名称（去敏后展示）。 */
  adapter: string | null
  /** 是否可作为同局域网 WOL 中继端。 */
  relayEligible: boolean
}

export interface RemotePowerCapabilities {
  actions: RemotePowerAction[]
  /** 是否支持在倒计时内取消。 */
  cancellable: boolean
  sleepAvailable: boolean
  hibernationEnabled: boolean
  sessionState: RemotePowerSessionState
  powerMode: RemotePowerMode
  wol: RemotePowerWolInfo
  /** 能力探测时刻（毫秒时间戳）。 */
  probedAt: number
}

export interface RemotePowerActiveRequest {
  requestId: string
  action: RemotePowerAction
  state: RemotePowerState
  delaySec: number
  /** 倒计时到期或可取消截止时刻（毫秒时间戳）。 */
  expiresAt: number
  /** 当前状态生成时刻，供前端做本地倒计时。 */
  issuedAt: number
  cancellable: boolean
}

export interface RemotePowerDeviceFields {
  /** 当前设备电源状态（服务端由 WS 事件与请求单驱动，不靠前端猜）。 */
  powerState: RemotePowerState
  powerCapabilities: RemotePowerCapabilities
  supportsWake: boolean
  wakeRelayAvailable: boolean
  wakeUnavailableReason: 'no_mac' | 'no_relay' | 'wol_not_supported' | null
  lastSeenAt: number | null
  lastPowerAction: RemotePowerAction | null
  lastPowerErrorCode: string | null
  lastPowerFinishedAt: number | null
  activePowerRequest: RemotePowerActiveRequest | null
}

export interface RemotePowerDeviceView extends RemotePowerDeviceFields {
  deviceId: string
  name: string
  platform: string
  width: number | null
  height: number | null
  connectedAt: number
  viewers: number
  mac: string | null
  broadcast: string | null
  online: boolean
}

export interface RemotePowerIntentResult {
  intentId: string
  deviceId: string
  action: RemotePowerAction
  expiresAt: number
  confirmPhrase: string
}

export interface RemotePowerExecuteResult {
  requestId: string
  deviceId: string
  action: RemotePowerAction
  state: RemotePowerState
  delaySec: number
  expiresAt: number
  duplicate?: boolean
}

export interface RemotePowerCancelResult {
  requestId: string
  deviceId: string
  state: RemotePowerState
  status: 'cancelling' | 'cancelled'
}

export interface RemoteWakeResult {
  requestId: string
  deviceId: string
  via: string | null
  mac: string | null
  online: boolean
  status: 'online' | 'waking' | 'wake_failed'
  expiresAt: number | null
  relayDeviceId?: string | null
  attempts?: number
}

/** 被控端通过 WS 上报的 host_caps（内部字段 lanId 不进入公开设备列表）。 */
export interface RemoteHostCapsMessage {
  type: 'host_caps'
  version: 1
  actions: RemotePowerAction[]
  cancellable: boolean
  sleepAvailable: boolean
  hibernationEnabled: boolean
  sessionState: RemotePowerSessionState
  powerMode: RemotePowerMode
  wol: {
    supported: boolean
    mac: string | null
    broadcast: string | null
    ipv4: string | null
    adapter: string | null
    relayEligible: boolean
    /** 服务端同局域网匹配用的哈希标识（不落明文日志）。 */
    lanId: string | null
  }
  probedAt: number
}

export function isRemotePowerAction(value: unknown): value is RemotePowerAction {
  return typeof value === 'string' && (REMOTE_POWER_ACTIONS as readonly string[]).includes(value)
}

export function isRemotePowerState(value: unknown): value is RemotePowerState {
  return typeof value === 'string' && (REMOTE_POWER_STATES as readonly string[]).includes(value)
}

export function isRemotePowerMode(value: unknown): value is RemotePowerMode {
  return typeof value === 'string' && (REMOTE_POWER_MODES as readonly string[]).includes(value)
}

/** 把任意输入归一成 AA:BB:CC:DD:EE:FF；格式不对或全零返回 null。 */
export function normalizeRemoteMac(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const clean = raw.replace(/[^0-9A-Fa-f]/g, '').toUpperCase()
  if (clean.length !== 12 || clean === '000000000000') return null
  return clean.match(/.{2}/g)!.join(':')
}

/** 服务端内部发送魔术包用的紧凑 12 位形式；无效返回 null。 */
export function compactRemoteMac(raw: unknown): string | null {
  const normalized = normalizeRemoteMac(raw)
  return normalized ? normalized.replace(/:/g, '') : null
}

/**
 * 服务端/被控端统一的延时钳制：
 * - lock 为即时动作，延时固定 0；
 * - 其它动作默认 15 秒，钳制到 5–120 秒；非数字返回 null 由调用方报 invalid_request。
 */
export function normalizeRemotePowerDelay(action: RemotePowerAction, raw: unknown): number | null {
  if (action === 'lock') return 0
  if (raw === undefined || raw === null || raw === '') return REMOTE_POWER_DEFAULT_DELAY_SEC
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(n)) return null
  return Math.max(REMOTE_POWER_MIN_DELAY_SEC, Math.min(REMOTE_POWER_MAX_DELAY_SEC, Math.round(n)))
}

export function remotePowerConfirmPhrase(action: RemotePowerAction): string {
  return REMOTE_POWER_CONFIRM_PHRASES[action]
}

export function remotePowerErrorMessageZh(code: string | null | undefined, fallback?: string): string {
  if (code && REMOTE_POWER_ERROR_MESSAGES_ZH[code]) return REMOTE_POWER_ERROR_MESSAGES_ZH[code]
  return fallback || '电源操作失败，请稍后重试'
}

/** 默认关闭的电源能力配置：空/未知值一律按 off 处理（单一真相源）。 */
export function resolveRemotePowerMode(rawMode: unknown, legacyNoPower?: unknown): RemotePowerMode {
  if (legacyNoPower === true || legacyNoPower === '1' || legacyNoPower === 1) return 'off'
  if (isRemotePowerMode(rawMode)) return rawMode
  return 'off'
}

/** 远程电源审计动作（含 WOL 唤醒）与状态中文标签：管理端与导出共用，不在页面各写一份。 */
export const REMOTE_POWER_AUDIT_STATUSES = [
  'pending',
  'accepted',
  'countdown',
  'executing',
  'succeeded',
  'cancelled',
  'failed',
  'rejected',
  'wake_requested',
  'wake_sent',
  'wake_succeeded',
  'wake_failed',
] as const
export type RemotePowerAuditStatus = (typeof REMOTE_POWER_AUDIT_STATUSES)[number]

export const REMOTE_POWER_AUDIT_STATUS_LABELS_ZH: Record<RemotePowerAuditStatus, string> = {
  pending: '等待确认',
  accepted: '已接受',
  countdown: '倒计时中',
  executing: '执行中',
  succeeded: '已执行',
  cancelled: '已取消',
  failed: '执行失败',
  rejected: '已拒绝',
  wake_requested: '唤醒已请求',
  wake_sent: '唤醒包已发送',
  wake_succeeded: '已上线',
  wake_failed: '唤醒失败',
}

export const REMOTE_POWER_AUDIT_ACTION_LABELS_ZH: Record<RemotePowerAction | 'wake', string> = {
  ...REMOTE_POWER_ACTION_LABELS_ZH,
  wake: '远程开机',
}