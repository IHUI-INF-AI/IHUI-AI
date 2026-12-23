// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Artifacts 页面事件总线（2026-12-23 第 304 批）。
 *
 * 同一进程内的数据写入（artifactData）与版本发布（publishArtifact）向订阅者广播：
 * - { paths: string[] } 表示这些文档路径发生变化，页面重新读取 onSnapshot；
 * - { version: number } 表示发布了新版本，跟随最新版的页面自行重载；
 * - {} 表示其他进程写入了 data.json，页面全部重读。
 * 跨进程变化由 SSE 路由每 2 秒比对 data.json 的 rev 发现，不依赖本进程内存。
 */
interface ArtifactEvent {
  paths?: string[]
  version?: number
  deleted?: boolean
  shareStopped?: boolean
  shareAccessChanged?: boolean
  comments?: boolean
}

type Listener = (event: ArtifactEvent) => void

const listeners = new Map<string, Set<Listener>>()

export function subscribeArtifactEvents(id: string, listener: Listener): () => void {
  let set = listeners.get(id)
  if (!set) {
    set = new Set()
    listeners.set(id, set)
  }
  set.add(listener)
  return () => {
    set!.delete(listener)
    if (!set!.size) listeners.delete(id)
  }
}

function emitArtifactEvent(id: string, event: ArtifactEvent): void {
  const set = listeners.get(id)
  if (!set) return
  for (const listener of [...set]) {
    try {
      listener(event)
    } catch {
      // 单个订阅者异常不影响其它页面
    }
  }
}

export function emitArtifactPaths(id: string, paths: string[]): void {
  const unique = [...new Set(paths.filter(Boolean))]
  if (unique.length) emitArtifactEvent(id, { paths: unique })
}

export function emitArtifactVersion(id: string, version: number): void {
  if (Number.isInteger(version) && version > 0) emitArtifactEvent(id, { version })
}

/** 制品被删除：页面事件流与页面房间据此结束连接（WebSocket 4001）。 */
export function emitArtifactDeleted(id: string): void {
  emitArtifactEvent(id, { deleted: true })
}

/** 评论线程发生变化：外壳事件流据此重读评论列表。 */
export function emitArtifactComments(id: string): void {
  emitArtifactEvent(id, { comments: true })
}

/** 分享被取消：分享页 SSE 等已打开的访客连接据此收尾。 */
export function emitArtifactShareStopped(id: string): void {
  emitArtifactEvent(id, { shareStopped: true })
}

/** 分享访问权限变化（ACL/访问模式/邀请链接撤销）：已打开的访客 SSE、房间据此重新校验并收尾。 */
export function emitArtifactShareAccessChanged(id: string): void {
  emitArtifactEvent(id, { shareAccessChanged: true })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
