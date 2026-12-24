// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 自动控制路由(2026-07-22 立,跨端:ai-service ↔ api ↔ extension/desktop/web)
 *
 * 设计:
 *  - extension/desktop/web 启动时上报能力(POST /capability)
 *  - ai-service MCP tool 调用 POST /execute,api 通过 WebSocket 推送给对应端
 *  - extension/desktop/web 执行后通过 POST /result 回传结果
 *  - api 用 pending Map 等待结果,超时 30s
 *
 * category 与执行端一一对应(见 CATEGORY_ENDPOINT):
 *  - browser  → extension(外部网页 DOM 操作 + 截图)
 *               2026-09-25 补:该 category 下并列两族动词 —— 选择器族(`BrowserControlActionType`)
 *               与句柄族(`BrowserPageControlActionType`,页内语义快照的活引用)。两族走同一条
 *               `agent.action` 通道、由端内 `isDomAction` 一并认下,但能力申报分两栏
 *               (`browserActions` / `browserPageActions`),因为错误码与定位方式不同形。
 *               只有 extension 申报句柄族:web 靠自家注册表七动词、RN/小程序无 DOM、
 *               desktop 只执行 computer 族,四端都没有 `@ihui/dom-actions` 的调用点。
 *  - computer → desktop(操作系统级鼠标键盘/剪贴板)
 *  - ext_ui   → extension(2026-09-21 立,扩展自有界面 sidepanel/popup:与 web 同七动词,
 *               靠同源 DOM 定位;与 browser 同 endpoint 但不同 category,互不抢指令)
 *  - ui       → web(2026-09-20 立,只操控自家应用页面:站内导航 / 按钮点击 / 表单填写 /
 *               命令面板调用。目标靠前端的 web_ui_describe 返回的 actionId 定位,而非任意
 *               CSS 选择器或系统级输入,因此无需 OS 权限也不触及第三方站点)
 *
 * 投递定址与回执身份(2026-09-26 立,让"同 category 第二宿主"有资格上线的前置安全件):
 *  WS 会话模型只有 userId→连接集合,pushNotification 结构上按用户广播(本票不得为此改
 *  ws-notifications)。三层收口:① 载荷自带 assignment{endpoint,instanceId,token}(服务端
 *  派发时写);② 非目标端自行忽略并记可诊断日志(**客户端自律** —— extension/desktop 桥已装,
 *  web/rn/miniapp 桥未在本票文件清单内,升级前其 category 通道仍是"先回者定终");
 *  ③ /result 带 responded 的回执由服务端对账(token + 被指派实例),不匹配不 resolve、
 *  计入 droppedResults(**服务端强制**,能拦"诚实但错配"的回执;同用户内恶意伪造身份声明
 *  需按实例凭证绑定 HTTP 回执通道,属后续票,本票在报告第 6 条如实划界)。
 *
 * 端点:
 *  - POST   /capability   上报端能力(extension/desktop/web 启动时调用)
 *  - POST   /execute      执行控制指令(ai-service 调用)
 *  - POST   /result       回传执行结果(extension/desktop/web 调用)
 *  - GET    /status       查询已注册的端(管理/调试用)
 */

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { secretsEqual } from '../plugins/internal-service-token.js'
import type {
  AgentActionAssignment,
  AgentActionErrorCode,
  AgentActionRequest,
  AgentActionResponse,
  AgentControlCapability,
  DesktopBrowserActionType,
} from '@ihui/types'
import { authenticate, checkAuth, checkAuthOrInternalService } from '../plugins/auth.js'
import { isVerifiedAgentControlInternalCall } from '../utils/internal-principal.js'
import { success, error } from '../utils/response.js'
import { toUserFriendlyMessage } from '@ihui/shared'
// 规则级审批引擎:computer-use 应用白名单走同一套规则/授权记忆/过期校验(纯函数)
import { evaluateComputerUse } from '@ihui/shared/permission'

// 内部服务密钥的校验住在唯一出口 utils/internal-principal.ts
// (isVerifiedAgentControlInternalCall,#23):本路由与 CSRF 钩子(plugins/csrf.ts 的
// onRequest)必须问**同一份实现** —— 钩子需要在鉴权之前认出"已通过内部密钥自证的
// 机器调用",而两处各写一份密钥比较正是本仓反复登记的漂移源。密钥比较本身又是
// plugins/internal-service-token.ts 的 secretsEqual(定长散列 + timingSafeEqual),
// 全仓仅此一份;fail-closed:AGENT_CONTROL_INTERNAL_SECRET 未配置时一律 false。

// ---------------------------------------------------------------------------
// 状态:已注册的端 + pending requests
// ---------------------------------------------------------------------------

// 导出供下方 __test__ 断言用(tsc declaration 阶段要求公共签名可命名)
interface RegisteredEndpoint {
  capability: AgentControlCapability
  userId: string
  lastSeen: number
}

/** instanceId → RegisteredEndpoint */
const _endpoints = new Map<string, RegisteredEndpoint>()

// ---------------------------------------------------------------------------
// 协议派发序号(G-86,拍板@2026-10-09:AgentActionRequest 增协议 ordinal 字段)
// ---------------------------------------------------------------------------

/**
 * 进程级单调递增、以 Date.now() 为下限:重启后时钟已前进 ⇒ 序号仍高于端侧水位里的旧值,
 * 新指令不会被误判 stale。全局递增蕴含"对每个目标实例单调"(子序列保序)。
 * 同 (instanceId, requestId) 再派发复用已发序号(FIFO 限量记忆,与端侧台账同款淘汰),
 * 重投帧因此被端侧重放水位判 duplicate —— 这正是"有界 id 集淘汰后重放复活"的协议级出口。
 */
let _dispatchOrdinal = 0
const _ordinalMemo = new Map<string, number>()
const ORDINAL_MEMO_MAX = 200

function ordinalForDispatch(instanceId: string, requestId: string): number {
  const key = `${instanceId}\u0000${requestId}`
  const seen = _ordinalMemo.get(key)
  if (seen !== undefined) return seen
  _dispatchOrdinal = Math.max(_dispatchOrdinal + 1, Date.now())
  _ordinalMemo.set(key, _dispatchOrdinal)
  if (_ordinalMemo.size > ORDINAL_MEMO_MAX) {
    const oldest = _ordinalMemo.keys().next().value
    if (oldest !== undefined) _ordinalMemo.delete(oldest)
  }
  return _dispatchOrdinal
}

export interface PendingRequest {
  resolve: (response: AgentActionResponse) => void
  reject: (err: Error) => void
  timer: NodeJS.Timeout
  startedAt: number
  /**
   * 派发目标用户(端点属主,2026-11-08 F-08)。/result 的归属基准:
   * 回执者必须与目标端点同属主,仅凭登录态不得结算他人的待处理动作。
   */
  userId: string
  /**
   * 派发时写入的期望身份(2026-09-26 定址投递票)。回执身份校验的唯一基准:
   * 客户端只回显,不在两端各算一份。
   */
  assignment: AgentActionAssignment
}

/** requestId → PendingRequest */
const _pending = new Map<string, PendingRequest>()

/**
 * 路由插件注册时绑定的推送出口(异步进程内调用). 为空表示 API 尚未完成
 * agent-control 路由装配,内部派发应明确返回未连接,不静默丢指令.
 */
let _agentControlPush: ((userId: string, payload: unknown) => void) | null = null

/**
 * 被丢弃/无身份回执的计数(必须可见,不得静默):
 * - tokenMismatch:回显的 assignment token 与本次派发不符(没收到过这条投递的外包/串单)
 * - instanceMismatch:token 对但应答者自报实例 ≠ 被指派实例(同用户另一端试图顶结果)
 * - unattributed:存量客户端不带 `responded` —— 按旧语义放行,但计数如实登记,
 *   这条数字归零之前,"回执身份"只覆盖已升级的端(报告第 6 条的"纸面/强制"分界)。
 * - ownerMismatch:回执的登录用户不是该 pending 的属主(F-08,2026-11-08)—— 一律拒(对外 404),
 *   且不得销毁 pending(真正的属主稍后仍可回)。含"pending 自身缺 userId"的历史在途条目:
 *   缺失即按不匹配处理(fail-closed),不得因两侧缺省相等而放行。
 */
const _droppedResults = {
  tokenMismatch: 0,
  instanceMismatch: 0,
  unattributed: 0,
  ownerMismatch: 0,
}

/** token 定长比较(经全仓唯一比较出口 secretsEqual:定长散列,无长度泄漏) */
function tokenEquals(a: string, b: string): boolean {
  return secretsEqual(a, b)
}

/** 清理超过 5 分钟未上报的端 */
const ENDPOINT_TTL_MS = 5 * 60 * 1000

/**
 * 钉定实例的"活性容差":前端每 60s 保活上报一次,落后超过一个周期即视为该页面
 * 已被重载/关闭留下(注册表要到 5min TTL 才清,中间这段时间它仍然"存在")。
 */
const PIN_STALE_GAP_MS = 60 * 1000

/**
 * 原生桌面桥的实例前缀(`desktop_agent_bridge.rs` 的 instance_id 固定形态)。
 * 同一桌面壳会同时有两条桌面 WS:页面 `useAgentControl` 桥和 Rust 原生桥。页面桥也会
 * 申报 `desktopBrowserActions`,但它的 WS 可能先断;若按最近心跳择端,真实模型的连续
 * 两次工具调用会被 60s 心跳交替送去两条桥,表现为 navigate 成功、screenshot 超时。
 */
const NATIVE_DESKTOP_INSTANCE_PREFIX = 'desktop-native-'

/**
 * 原生桥优先窗口:原生桥也按 60s 保活,留 30s 抖动余量。超过该窗口仍未心跳才回落
 * 到页面桥,避免原生桥进程已死时把指令钉在一条死 socket 上。
 */
const NATIVE_DESKTOP_PREFERENCE_GAP_MS = 90 * 1000

/**
 * category → 执行端映射(穷举 Record,新增 category 必须同步登记,
 * 否则 tsc 直接报错)。此前是 `category === 'browser' ? 'extension' : 'desktop'`
 * 三元硬编码,加入第三种 category='ui' 后会把 web 指令误配到 desktop。
 */
const CATEGORY_ENDPOINT: Record<
  AgentActionRequest['category'],
  AgentControlCapability['endpoint']
> = {
  browser: 'extension',
  computer: 'desktop',
  // 桌面端原生内置浏览器(2026-11-30 立):与 computer 同 endpoint('desktop'),
  // 但执行面完全不同(页面 DOM vs 键鼠/屏幕),单开 category 才不会互抢指令。
  desktop_browser: 'desktop',
  ui: 'web',
  app_ui: 'rn',
  // 扩展自有界面:与 browser 共用 endpoint='extension',但 category 必须分开
  // (同一 endpoint 上两类执行面 —— 外部网页 DOM 与扩展面板 DOM —— 若同类就会互抢指令)
  ext_ui: 'extension',
  miniapp_ui: 'miniapp',
}

/** TARGET_NOT_CONNECTED 回执文案按 category 取(同样避免三元硬编码) */
const CATEGORY_LABEL: Record<AgentActionRequest['category'], string> = {
  browser: '浏览器扩展',
  computer: '桌面端',
  desktop_browser: '桌面端内置浏览器',
  ui: 'Web 前端',
  app_ui: '移动端',
  miniapp_ui: '小程序端',
  ext_ui: '扩展面板',
}

function cleanupStaleEndpoints(): void {
  const now = Date.now()
  for (const [id, ep] of _endpoints) {
    if (now - ep.lastSeen > ENDPOINT_TTL_MS) {
      _endpoints.delete(id)
    }
  }
}

/**
 * category 对应的端是否**真的申报了**这一族动作,给了 action 时还要**逐项**申报了它。
 *
 * 只对 `desktop_browser` 严格:这是 2026-11-30 新加的族,旧桌面壳的
 * `/capability` 不会带 `desktopBrowserActions`。若按"最近活跃的 desktop 端"
 * 直接投递,指令会落到旧壳:它整条 WS 过滤器不认这个 category,既不执行也不回执,
 * API 只能等到整单超时 —— 表现是"AI 调了但一直转到 TIMEOUT",根因却藏在混部里。
 * 因此宁可提前返回"未连接",让用户升级桌面端,也不把指令投进黑洞。
 *
 * 2026-12-03 收紧为逐动作匹配:这一族在长,旧壳(15 动作)没有
 * `handoff/resume/control`,只判"这一族非空"会把交权指令投给一个根本不认识它的端,
 * 回执是 `UNSUPPORTED_ACTION`,AI 交权交不出去还以为是自己错了。逐项匹配后
 * 这种端会被跳过,由调用方给出"版本过旧,请升级"的准确提示。
 */
function endpointSupportsCategory(
  ep: RegisteredEndpoint,
  category: AgentActionRequest['category'],
  action?: string,
): boolean {
  if (category === 'desktop_browser') {
    const actions = ep.capability.desktopBrowserActions
    if (!actions || actions.length === 0) return false
    // 没给 action(describe 这类"先看看这一族能不能跑")只要求非空。
    // 收窄成 string[] 再比:capability 里的元素类型是 DesktopBrowserActionType 联合,
    // 而调用方传进来的是请求里的自由字符串(可能是端根本不认识的值)。
    return action ? (actions as readonly string[]).includes(action) : true
  }
  if (category === 'computer') {
    // 2026-12-23:与 desktop_browser 同口径逐项匹配。原生桥在电脑控制总开关
    // 未开时主动上报空数组,旧壳/未升级端也不会被误投进黑洞。
    const actions = ep.capability.computerActions
    if (!actions || actions.length === 0) return false
    return action ? (actions as readonly string[]).includes(action) : true
  }
  return true
}

/** 是否为 Rust 原生桌面桥实例(`desktop-native-<pid>`)。 */
function isNativeDesktopEndpoint(ep: RegisteredEndpoint): boolean {
  return ep.capability.instanceId.startsWith(NATIVE_DESKTOP_INSTANCE_PREFIX)
}

/** 根据 category 找到最近活跃的端(可选按实例 ID 钉定、可选按动作逐项匹配) */
function findEndpointByCategory(
  category: AgentActionRequest['category'],
  userId?: string,
  targetInstanceId?: string,
  action?: string,
): RegisteredEndpoint | null {
  cleanupStaleEndpoints()
  const targetEndpoint = CATEGORY_ENDPOINT[category]
  // 显式钉定实例:describe 与后续动作必须落在同一个页面(元素 id 是该页私有映射)。
  // 钉定失败(该端已断开/不属此用户)时不报错,回落"最近活跃端",由前端回执说明。
  if (targetInstanceId) {
    const pinned = _endpoints.get(targetInstanceId)
    if (
      pinned &&
      pinned.capability.endpoint === targetEndpoint &&
      endpointSupportsCategory(pinned, category, action) &&
      (!userId || pinned.userId === userId)
    ) {
      // **必须再验活性**:页面重载/关闭后该 instance 不会再来心跳,但注册表按
      // ENDPOINT_TTL_MS(5min) 仍留着它 —— 直接返回 pinned 会把每一条后续动作推到
      // 一条已死的 socket 上,表现为完全看不出根因的 20s TIMEOUT(2026-09-21 真实
      // 聊天 round-trip 复现:describe 53ms 就回,而钉住旧实例的那次 invoke 走了满超时)。
      // 判据用"相对落后量"而非绝对时限:活页面每 60s 保活一次,所以落后不足一个保活周期
      // 就是真活着(多标签页并存时不得降级,否则又回到命令散射的老问题)。
      let newestSeen = pinned.lastSeen
      for (const ep of _endpoints.values()) {
        if (ep.capability.endpoint !== targetEndpoint) continue
        if (userId && ep.userId !== userId) continue
        if (ep.lastSeen > newestSeen) newestSeen = ep.lastSeen
      }
      if (newestSeen - pinned.lastSeen < PIN_STALE_GAP_MS) return pinned
    }
  }
  // 先收集全部合法候选,再按"原生桥优先、否则最近心跳"定序。
  // 不能边走边只留 best:原生桥可能比页面桥晚 3s 心跳,只比较 lastSeen 会把它丢掉。
  const candidates: RegisteredEndpoint[] = []
  for (const ep of _endpoints.values()) {
    if (ep.capability.endpoint !== targetEndpoint) continue
    // 2026-08-16 修复:多用户隔离——指令带 userId 时只匹配该用户的端点,
    // 避免同一 api 实例上 LLM 指令被推送到其他用户的 desktop/extension/web。
    if (userId && ep.userId !== userId) continue
    if (!endpointSupportsCategory(ep, category, action)) continue
    candidates.push(ep)
  }
  if (candidates.length === 0) return null

  const newestSeen = Math.max(...candidates.map((ep) => ep.lastSeen))
  if (category === 'desktop_browser' || category === 'computer') {
    const freshestNative = candidates
      .filter(
        (ep) =>
          isNativeDesktopEndpoint(ep) &&
          newestSeen - ep.lastSeen <= NATIVE_DESKTOP_PREFERENCE_GAP_MS,
      )
      .sort((a, b) => b.lastSeen - a.lastSeen)[0]
    // 原生桥是独立 Rust WS,不依赖页面 hydration/ACL;同族两个宿主演申报时优先它。
    // 页面桥只在原生桥已超出优先窗口(疑似进程已死)时兜底。
    if (freshestNative) return freshestNative
  }
  return candidates.sort((a, b) => b.lastSeen - a.lastSeen)[0] ?? null
}

// ---------------------------------------------------------------------------
// Zod schemas
// ---------------------------------------------------------------------------

const capabilitySchema = z.object({
  endpoint: z.enum(['extension', 'desktop', 'web', 'rn', 'miniapp']),
  instanceId: z.string().min(1).max(100),
  browserActions: z.array(z.string()).max(100).optional(),
  /**
   * 桌面端原生内置浏览器动作(2026-11-30 立,category='desktop_browser')。
   * 与 browserActions 分列:后者是扩展操纵用户 Chrome 的网页,本栏是 App 自己的
   * WebView2 窗口(登录态不同源)。上限同档 100。
   */
  desktopBrowserActions: z.array(z.string()).max(100).optional(),
  // 句柄族(页内语义快照)动词单独一栏:与 browserActions 分列的原因见
  // packages/types/src/agent-control.ts 的 BrowserPageControlActionType 注释。
  // 上限与 uiActions/extUiActions 同档(20):当前 7 条,留余量给下一次扩动词,
  // 否则端上多报一条就是整条 capability 上报 400(静默失去该端全部能力)。
  browserPageActions: z.array(z.string()).max(20).optional(),
  computerActions: z.array(z.string()).max(100).optional(),
  uiActions: z.array(z.string()).max(20).optional(),
  appUiActions: z.array(z.string()).max(10).optional(),
  taroUiActions: z.array(z.string()).max(10).optional(),
  // 上限按 web 同档(20):七动词已用掉 7,留 10 的上限会让下一次扩动词整条上报 400
  extUiActions: z.array(z.string()).max(20).optional(),
  version: z.string().optional(),
  reportedAt: z.string(),
})

export interface DesktopBrowserActionDispatchInput {
  userId: string
  action: DesktopBrowserActionType
  params?: Record<string, unknown>
  timeoutMs?: number
  targetInstanceId?: string
}

function failedActionResponse(
  requestId: string,
  errorMessage: string,
  errorCode: AgentActionErrorCode,
  durationMs = 0,
): AgentActionResponse {
  return {
    requestId,
    success: false,
    error: errorMessage,
    errorCode,
    durationMs,
    executedBy: 'unknown',
  }
}

/**
 * 派发一条 agent.action 并等待端侧回执. API 路由 /execute 与内部调用(如财税自动打开
 * 电子税务局)共用此实现,避免两套择端/回执/超时口径漂移.
 */
async function dispatchAgentActionWithPush(
  req: AgentActionRequest,
  push: (userId: string, payload: unknown) => void,
): Promise<AgentActionResponse> {
  const ep = findEndpointByCategory(req.category, req.userId, req.targetInstanceId, req.action)
  if (!ep) {
    const anyEp = findEndpointByCategory(req.category, req.userId, req.targetInstanceId)
    const staleEndpoint = !!anyEp && req.category === 'desktop_browser'
    return failedActionResponse(
      req.requestId,
      staleEndpoint
        ? `${CATEGORY_LABEL[req.category]}版本过旧,不支持动作 ${req.action},请升级桌面端;或让用户手动完成这一步`
        : `${CATEGORY_LABEL[req.category]}未连接`,
      staleEndpoint ? 'UNSUPPORTED_ACTION' : 'TARGET_NOT_CONNECTED',
    )
  }
  const assignment: AgentActionAssignment = {
    endpoint: ep.capability.endpoint,
    instanceId: ep.capability.instanceId,
    token: randomUUID(),
  }
  const payload = {
    type: 'agent.action',
    request: { ...req, ordinal: ordinalForDispatch(ep.capability.instanceId, req.requestId) },
    assignment,
  }
  try {
    push(ep.userId, payload)
  } catch (err) {
    return failedActionResponse(
      req.requestId,
      `Failed to push notification: ${toUserFriendlyMessage(err)}`,
      'EXECUTION_FAILED',
    )
  }
  const timeoutMs = req.timeout ?? 30000
  return new Promise<AgentActionResponse>((resolve, reject) => {
    const timer = setTimeout(() => {
      if (_pending.has(req.requestId)) {
        _pending.delete(req.requestId)
        resolve(failedActionResponse(req.requestId, `执行超时(${timeoutMs} 毫秒)`, 'TIMEOUT', timeoutMs))
      }
    }, timeoutMs)
    _pending.set(req.requestId, {
      resolve,
      reject,
      timer,
      startedAt: Date.now(),
      userId: ep.userId,
      assignment,
    })
  })
}

/** 供 API 内部服务调用桌面端内置浏览器动作(只用于已鉴权的服务端流程,不替代 HTTP /execute 鉴权). */
export async function dispatchDesktopBrowserAction(
  input: DesktopBrowserActionDispatchInput,
): Promise<AgentActionResponse> {
  const requestId = randomUUID()
  if (!_agentControlPush) {
    return failedActionResponse(requestId, '桌面端内置浏览器未连接', 'TARGET_NOT_CONNECTED')
  }
  const timeoutMs = Math.min(120000, Math.max(1000, Math.trunc(input.timeoutMs ?? 20000)))
  const req: AgentActionRequest = {
    requestId,
    category: 'desktop_browser',
    action: input.action,
    params: input.params ?? {},
    userId: input.userId,
    timeout: timeoutMs,
    ...(input.targetInstanceId ? { targetInstanceId: input.targetInstanceId } : {}),
  }
  return dispatchAgentActionWithPush(req, _agentControlPush)
}

const executeSchema = z.object({
  requestId: z.string().min(1).max(100),
  category: z.enum([
    'browser',
    'computer',
    'ui',
    'app_ui',
    'miniapp_ui',
    'ext_ui',
    'desktop_browser',
  ]),
  action: z.string().min(1).max(100),
  params: z.record(z.string(), z.unknown()).default({}),
  toolCallId: z.string().optional(),
  userId: z.string().optional(),
  sessionId: z.string().optional(),
  targetInstanceId: z.string().min(1).max(100).optional(),
  timeout: z.number().int().min(1000).max(120000).default(30000),
})

const resultSchema = z.object({
  requestId: z.string().min(1).max(100),
  success: z.boolean(),
  error: z.string().optional(),
  errorCode: z.string().optional(),
  data: z.record(z.string(), z.unknown()).optional(),
  durationMs: z.number(),
  executedBy: z.enum(['extension', 'desktop', 'web', 'rn', 'miniapp', 'unknown']),
  // 回执身份回显(2026-09-26 定址投递票):缺省 = 存量客户端,按旧语义接受并计 unattributed。
  responded: z
    .object({
      instanceId: z.string().min(1).max(100),
      assignmentToken: z.string().min(1).max(64),
    })
    .optional(),
})

// ---------------------------------------------------------------------------
// 路由
// ---------------------------------------------------------------------------

export const agentControlRoutes: FastifyPluginAsync = async (server) => {
  _agentControlPush = (userId, payload) => server.pushNotification(userId, payload)

  // -------------------------------------------------------------------------
  // POST /capability - 上报端能力
  // -------------------------------------------------------------------------
  server.post('/capability', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!

    const result = capabilitySchema.safeParse(request.body)
    if (!result.success) {
      return reply.status(400).send(error(400, '控制指令参数无效'))
    }
    const cap = result.data as AgentControlCapability

    _endpoints.set(cap.instanceId, {
      capability: cap,
      userId,
      lastSeen: Date.now(),
    })

    return reply.send(success({ registered: true, instanceId: cap.instanceId }))
  })

  // -------------------------------------------------------------------------
  // POST /execute - 执行控制指令(ai-service 调用)
  // -------------------------------------------------------------------------
  server.post('/execute', async (request, reply) => {
    // fail-closed 认证(2026-09-01 安全修复):此前 authenticate 失败即放行 +
    // userId 取自请求体,任何可达 8802 的进程可伪造 userId 越权控制已连接端。
    // 现要求:① Authorization: Bearer == AGENT_CONTROL_INTERNAL_SECRET(ai-service
    // 内部调用,ai-service 侧已带该 header);② 或携带合法用户 JWT(兼容历史)。
    // 两者皆无 → 401 拒绝。api 侧未配置密钥时仅 JWT 路径可用。
    // (密钥校验走唯一出口 isVerifiedAgentControlInternalCall,与 CSRF 钩子同一份实现;
    //  #23 修复前该形态的 Bearer 会被上游 CSRF 403 拦死,永远走不到这一行。)
    let authed = await isVerifiedAgentControlInternalCall(request)
    let viaJwt = false
    if (!authed) {
      try {
        await authenticate(request)
        authed = true
        viaJwt = true
      } catch {
        authed = false
      }
    }
    if (!authed) {
      return reply.status(401).send(error(401, '未授权:缺少有效的内部密钥'))
    }

    const result = executeSchema.safeParse(request.body)
    if (!result.success) {
      return reply.status(400).send(error(400, '执行参数无效'))
    }
    const req = result.data as AgentActionRequest

    // 身份只认令牌主体(2026-11-08,与 F-07 同族):JWT 路径下 body.userId 不得决定
    // 投递目标 —— 此前 `/execute` 直接把它交给 findEndpointByCategory,任何登录用户
    // 换个 userId 就能把指令推到他人端(或省略 userId 时命中"最近活跃端")。
    // 内部服务调用(持 AGENT_CONTROL_INTERNAL_SECRET)保留 body.userId:ai-service
    // 本就是代用户派发,且该密钥不出服务端。
    if (viaJwt) {
      if (req.userId && req.userId !== request.userId) {
        return reply.status(403).send(error(403, '无权代他人执行控制指令'))
      }
      req.userId = request.userId
    }

    // computer-use 应用白名单(2026-11-04):
    // 调用方声明了目标应用(req.params.appName)时,必须命中授权记忆才放行 ——
    // 非白名单应用一律以 PERMISSION_DENIED 回执(语义等同"转人工"),绝不默认全放。
    // 未声明应用名的旧调用不在此拦(它们仍受 desktop 端既有的 plan 级审批约束);
    // 这条边界写在这里是为了不把"无法确认目标"误当成"已授权"。
    if (req.category === 'computer') {
      const rawApp = req.params?.appName
      const appName = typeof rawApp === 'string' ? rawApp.trim() : ''
      if (appName) {
        const { loadPermissionGrants } = await import('../services/permission-grants.js')
        const grants = req.userId ? await loadPermissionGrants(req.userId) : []
        const decision = evaluateComputerUse({
          tool: `computer_use.${String(req.action)}`,
          args: { ...req.params, appName },
          context: {
            workspaceId: null,
            agentId: req.sessionId ?? null,
            userId: req.userId ?? null,
            now: Date.now(),
            grants,
          },
        })
        if (decision.decision !== 'allow') {
          const response: AgentActionResponse = {
            requestId: req.requestId,
            success: false,
            error: `应用未授权: ${appName}(${decision.matchedRule})`,
            errorCode: 'PERMISSION_DENIED',
            durationMs: 0,
            executedBy: 'unknown',
          }
          return reply.send(success(response))
        }
      }
    }

    try {
      const response = await dispatchAgentActionWithPush(
        req,
        (userId, payload) => server.pushNotification(userId, payload),
      )
      return reply.send(success(response))
    } catch (err) {
      return reply.status(500).send(error(500, toUserFriendlyMessage(err)))
    }
  })

  // -------------------------------------------------------------------------
  // POST /result - 回传执行结果(extension/desktop/web 调用)
  // -------------------------------------------------------------------------
  server.post('/result', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return

    const result = resultSchema.safeParse(request.body)
    if (!result.success) {
      return reply.status(400).send(error(400, 'Invalid result payload'))
    }
    const res = result.data as AgentActionResponse

    const pending = _pending.get(res.requestId)
    if (!pending) {
      // 已经超时或已被处理,静默丢弃
      return reply.send(success({ accepted: false, reason: 'request not found or timed out' }))
    }

    // 归属校验(F-08,2026-11-08):只有 pending 的属主能结算。带不带 `responded` 都先过这一关;
    // 不匹配不 resolve、不删 pending(真正的属主稍后仍可回)。对外与"不存在"同形(404),
    // 不泄漏"他人有一条同名 pending"。
    // fail-closed(2026-11-11):升级前写入的在途条目没有 userId,两侧都可能"缺省相等"而放行,
    // 故先单独判一次并留痕(计数 + 警告日志),再走常规不匹配分支。
    if (!pending.userId) {
      request.log.warn(
        { requestId: res.requestId },
        'agent-control result 收到无属主的待处理条目(缺 userId),按 fail-closed 拒绝',
      )
    }
    if (!pending.userId || pending.userId !== request.userId) {
      _droppedResults.ownerMismatch++
      return reply.status(404).send(error(404, 'request 不存在或已失效'))
    }

    // 回执身份对账(2026-09-26 定址投递票)——服务端强制的那一层:
    // 带 `responded` 的回执必须"令牌来自本次派发 + 自报实例 = 被指派实例"才 resolve;
    // 不匹配不 resolve、不删 pending(真被指派者稍后仍可回,慢到的真结果不再被丢弃)。
    // 不带 `responded` = 存量客户端:旧语义放行,但 droppedResults.unattributed 如实计数。
    if (res.responded) {
      if (!tokenEquals(res.responded.assignmentToken, pending.assignment.token)) {
        _droppedResults.tokenMismatch++
        return reply.send(
          success({
            accepted: false,
            reasonCode: 'ASSIGNMENT_TOKEN_MISMATCH',
            reason: '回执令牌与本次派发不符(应答者未收到该投递)',
          }),
        )
      }
      if (res.responded.instanceId !== pending.assignment.instanceId) {
        _droppedResults.instanceMismatch++
        return reply.send(
          success({
            accepted: false,
            reasonCode: 'RESPONDER_INSTANCE_MISMATCH',
            reason: '应答实例与被指派实例不符(未指派端不得顶掉指派端的执行结论)',
          }),
        )
      }
    } else {
      _droppedResults.unattributed++
    }

    clearTimeout(pending.timer)
    _pending.delete(res.requestId)
    pending.resolve(res)

    return reply.send(success({ accepted: true }))
  })

  // -------------------------------------------------------------------------
  // 授权记忆:computer-use 应用白名单 / 工具级授权的创建、列举与撤销(2026-11-04)
  // 持久化在 user_preferences(group='permission'),判定侧校验 scope + expiresAt
  // -------------------------------------------------------------------------
  const grantBodySchema = z.object({
    tool: z.string().min(1).max(120),
    matchPattern: z.string().min(1).max(200),
    scope: z.enum(['workspace', 'agent', 'global']),
    workspaceId: z.string().min(1).max(1000).optional(),
    agentId: z.string().min(1).max(200).optional(),
    ttlSeconds: z.number().int().positive().optional(),
  })

  server.get('/permission/grants', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未授权'))
    const { loadPermissionGrants } = await import('../services/permission-grants.js')
    const grants = await loadPermissionGrants(userId)
    return reply.send(success({ grants }))
  })

  server.post('/permission/grants', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未授权'))
    const parsed = grantBodySchema.safeParse(request.body)
    if (!parsed.success) return reply.status(400).send(error(400, '授权参数无效'))
    const { createPermissionGrant } = await import('../services/permission-grants.js')
    try {
      const grant = await createPermissionGrant(userId, parsed.data)
      return reply.send(success({ grant }))
    } catch (err) {
      return reply.status(400).send(error(400, toUserFriendlyMessage(err)))
    }
  })

  server.delete('/permission/grants/:id', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未授权'))
    const grantId = (request.params as { id?: string }).id
    if (!grantId) return reply.status(400).send(error(400, '缺少授权 id'))
    const { revokePermissionGrant } = await import('../services/permission-grants.js')
    const removed = await revokePermissionGrant(userId, grantId)
    if (!removed) return reply.status(404).send(error(404, '授权不存在或已失效'))
    return reply.send(success({ revoked: grantId }))
  })

  // -------------------------------------------------------------------------
  // GET /status - 查询已注册的端(管理/调试用)
  // -------------------------------------------------------------------------
  server.get('/status', async (request, reply) => {
    // 两条凭据都收:①用户 JWT(前端/端侧自查);②内部服务凭据(ai-service 在 tool loop 前
    // 要问"这个用户此刻哪些端在线",据此决定该自主注入哪一族工具 —— 不依赖客户端关键词命中)。
    if (!(await checkAuthOrInternalService(request, reply))) return

    cleanupStaleEndpoints()
    // **按用户过滤**(2026-09-21 修):原先返回全表,等于任何登录用户都能读到别人端点的
    // instanceId / 版本 / 动作数。多用户部署下这是跨租户信息泄漏,与 /execute 早先的
    // userId 越权修复同源,一并收口。
    const endpoints = Array.from(_endpoints.values())
      .filter((ep) => ep.userId === request.userId)
      .map((ep) => ({
        endpoint: ep.capability.endpoint,
        instanceId: ep.capability.instanceId,
        version: ep.capability.version,
        lastSeen: new Date(ep.lastSeen).toISOString(),
        browserActions: ep.capability.browserActions?.length ?? 0,
        desktopBrowserActions: ep.capability.desktopBrowserActions?.length ?? 0,
        browserPageActions: ep.capability.browserPageActions?.length ?? 0,
        computerActions: ep.capability.computerActions?.length ?? 0,
        uiActions: ep.capability.uiActions?.length ?? 0,
        appUiActions: ep.capability.appUiActions?.length ?? 0,
        taroUiActions: ep.capability.taroUiActions?.length ?? 0,
        extUiActions: ep.capability.extUiActions?.length ?? 0,
      }))

    return reply.send(
      success({
        endpoints,
        pendingRequests: _pending.size,
        // 被丢弃/无身份回执数必须"能被看见"(2026-09-26):归零前身份保障只覆盖已升级的端
        droppedResults: { ..._droppedResults },
      }),
    )
  })
}

/**
 * 测试面(2026-09-20 立):_endpoints / _pending 是进程内 Map,用例需要
 * ① 每个用例前复位状态,② 直接断言 category → endpoint 命中结果
 * (走 HTTP 只能观测 pushNotification 的 userId,分不清同一用户的多个端)。
 * 只暴露状态引用与纯查询函数,不额外开放写接口。
 *
 * `categoryEndpoint`(2026-09-25 加):把择端表本身也交出去,供用例做**反向断言**
 * (钉"同一 category 只有一个候选端")。此前只能断言命中结果,而那是对 1:1 的
 * **正向**取证 —— 表若被改成 `Record<category, endpoint[]>`,命中结果照样落在正确
 * 的那一端,测试全绿,而语义已破。判据必须能看见表自己的形状。
 */
export const __test__ = {
  endpoints: _endpoints,
  pending: _pending,
  findEndpointByCategory,
  categoryEndpoint: CATEGORY_ENDPOINT,
  /** 回执丢弃/无身份计数(用例断言"被拒数"必须可见) */
  droppedResults: _droppedResults,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
