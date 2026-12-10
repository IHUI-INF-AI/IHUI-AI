// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Toast 仲裁器 —— 同一时刻只允许一条顶部轻提示可见(2026-12-11 真机定案)。
 *
 * 为什么需要(真机实拍 bj4-back-ihui.png):根导航器让访问过的 tab 常驻挂载,
 * 每个屏自己持有一枚本地 `<FloatBox>`,App 根再挂一条 `HostToastLayer`;
 * 网关报错时「操作失败,请稍后重试」与「error code: 1033」两条同时出图,
 * 两枚 FloatBox 都 absolute 定位在同一顶距,垂直叠在一起互相遮挡一半。
 *
 * 语义 = 「后来者顶掉先前者」:新提示申请到令牌后,先前那条立即走自己的
 * `onHide` 收起(与用户点 X 同一出口,父组件状态同步复位,不留复活隐患)。
 *
 * 不改调用点:190 处 `<FloatBox visible=...>` 全部零改动,仲裁在渲染层内部完成。
 */
type ToastArbiterListener = (activeTicket: number | null) => void

let nextTicket = 1
let activeTicket: number | null = null
const listeners = new Set<ToastArbiterListener>()

/** 取一枚实例专属令牌(每个 FloatBox 挂载时取一次,生命周期内不变) */
export function createToastTicket(): number {
  const ticket = nextTicket
  nextTicket += 1
  return ticket
}

/** 申请可见权:成为当前唯一可见的那一条 */
export function claimToast(ticket: number): void {
  if (activeTicket === ticket) return
  activeTicket = ticket
  for (const listener of listeners) listener(activeTicket)
}

/** 让出可见权:只在自己仍是当前那条时才清空,避免把后来者的令牌清掉 */
export function releaseToast(ticket: number): void {
  if (activeTicket !== ticket) return
  activeTicket = null
  for (const listener of listeners) listener(activeTicket)
}

/** 订阅「当前可见的是谁」;FloatBox 用它感知自己被抢占 */
export function subscribeToastArbitration(listener: ToastArbiterListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** 测试用:复位仲裁状态(生产代码不调用) */
export function resetToastArbiterForTest(): void {
  activeTicket = null
  nextTicket = 1
  listeners.clear()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
