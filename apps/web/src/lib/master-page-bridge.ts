// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 主窗口 → AI 总管悬浮窗的页面广播(2026-12-05 立)。
 *
 * 问题:桌面端悬浮窗(`/master-float`)是一个独立 BrowserWindow,它读不到主窗口的
 * `location.pathname` —— 同一个 Next 应用,两个窗口各有自己的路由状态。结果就是
 * 用户在「订单」页按 Ctrl+Shift+U 叫出总管,总管却不知道他站在哪一页,只能反问。
 *
 * 解法:同源跨窗口三通道,按可靠性从快到慢叠起来 ——
 *   ① BroadcastChannel:同源窗口间即时投递,正常路径;
 *   ② storage 事件:`localStorage` 的跨窗口通知,WebView2 上比 BroadcastChannel
 *      更老的实现也认,作为 ① 失效时的兜底;
 *   ③ 首次读 `localStorage`:悬浮窗是后开的那一个,主窗口早就广播过了 —— 只订阅
 *      事件会永远等不到第一条,所以挂载时先同步读一次当前值。
 * 三条道写的是同一份载荷、同一把 key,谁先到用谁,不产生第二套口径。
 *
 * 不做的:不传 query 串。搜索词、筛选条件、记录号之外的参数里可能有手机号或
 * 会话令牌,悬浮窗不需要它们也能回答"这一页怎么了";要精确定位到某条记录,
 * 路径末段已经够了。
 */

/** 频道名带版本号:以后改载荷形状时换版本,老窗口读不懂新消息也不会误读。 */
export const MASTER_PAGE_CHANNEL = 'ihui.master.page.v1'
/** 兜底存储键,与频道同名同版本。 */
export const MASTER_PAGE_STORAGE_KEY = 'ihui.master.page.v1'

export interface MasterPageSnapshot {
  /** 主窗口算好的页面名(路由词典命中;未命中取末段可读化) */
  pageName: string
  /** 页面主标题(<main> 内 h1,退回全页 h1 / document.title) */
  heading: string | null
  /** 页面当前可见的错误/提示原文(role=alert 或 data-ai-error,截断) */
  alert: string | null
  /** 正在查看的记录 ID(如 /orders/12345 的 12345) */
  entityId: string | null
  /** 非敏感查询参数(敏感键已在采集侧剔除) */
  query: Record<string, string>
}

export interface MasterPageView {
  /** 只含 origin 之后的部分,如 `/orders/12345` */
  pathname: string
  /** 广播发生的时刻(毫秒),用于丢掉比手上更旧的迟到消息 */
  at: number
  /**
   * 页面快照(2026-12-05 补)。悬浮窗读不到主窗口的 DOM,所以"这一页报了什么错"
   * 只能由主窗口采好一起带过来;没有快照(采集时 DOM 还没就绪)时为 null,
   * 接收端退回只报页名,不编造内容。
   */
  snapshot?: MasterPageSnapshot | null
}

function isRecordOfStrings(value: unknown): value is Record<string, string> {
  if (!value || typeof value !== 'object') return false
  return Object.values(value as Record<string, unknown>).every((v) => typeof v === 'string')
}

function isSnapshot(value: unknown): value is MasterPageSnapshot {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return (
    typeof v.pageName === 'string' &&
    (v.heading === null || typeof v.heading === 'string') &&
    (v.alert === null || typeof v.alert === 'string') &&
    (v.entityId === null || typeof v.entityId === 'string') &&
    isRecordOfStrings(v.query)
  )
}

function isMasterPageView(value: unknown): value is MasterPageView {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  if (typeof v.pathname !== 'string' || typeof v.at !== 'number') return false
  // snapshot 可以不出现(老窗口的载荷);出现了就必须是完整形状,不半信半疑地读
  if (v.snapshot === undefined) return true
  return v.snapshot === null || isSnapshot(v.snapshot)
}

/** 把当前页面写进两条通道。广播端调它,接收端永不调。 */
export function publishMasterPage(
  pathname: string,
  snapshot?: MasterPageSnapshot | null,
): void {
  if (typeof window === 'undefined') return
  const view: MasterPageView = { pathname, at: Date.now() }
  if (snapshot) view.snapshot = snapshot
  try {
    window.localStorage.setItem(MASTER_PAGE_STORAGE_KEY, JSON.stringify(view))
  } catch {
    // 隐私模式/配额满:存储通道不可用不是错误,还有 ①
  }
  try {
    // 每次现建现关:长连着一个频道对象会在 HMR 里叠出多条,关掉最省事
    const channel = new BroadcastChannel(MASTER_PAGE_CHANNEL)
    channel.postMessage(view)
    channel.close()
  } catch {
    // 老 WebView 没有 BroadcastChannel:storage 事件兜住
  }
}

/** 读一次当前值(后开窗口的冷启动入口)。 */
export function readMasterPage(): MasterPageView | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(MASTER_PAGE_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isMasterPageView(parsed) ? parsed : null
  } catch {
    return null
  }
}

/**
 * 订阅主窗口的页面变化。
 *
 * 返回取消订阅函数。首次同步值由调用方用 `readMasterPage()` 取 —— 这里刻意不代取:
 * 订阅函数的语义是"以后发生了什么",把"现在是什么"混进来会让调用方以为事件必到。
 */
export function subscribeMasterPage(onChange: (view: MasterPageView) => void): () => void {
  if (typeof window === 'undefined') return () => undefined

  let closed = false
  let channel: BroadcastChannel | null = null

  const emit = (view: MasterPageView) => {
    if (closed) return
    onChange(view)
  }

  try {
    channel = new BroadcastChannel(MASTER_PAGE_CHANNEL)
    channel.onmessage = (event: MessageEvent<unknown>) => {
      if (isMasterPageView(event.data)) emit(event.data)
    }
  } catch {
    channel = null
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key !== MASTER_PAGE_STORAGE_KEY || !event.newValue) return
    try {
      const parsed: unknown = JSON.parse(event.newValue)
      if (isMasterPageView(parsed)) emit(parsed)
    } catch {
      // 别人往里塞了非 JSON:不是本通道的消息,忽略
    }
  }
  window.addEventListener('storage', onStorage)

  return () => {
    closed = true
    window.removeEventListener('storage', onStorage)
    if (channel) {
      channel.onmessage = null
      channel.close()
    }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
