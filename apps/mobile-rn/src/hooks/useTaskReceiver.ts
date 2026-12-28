// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

import type { TaskDispatch } from '@ihui/shared/tasks/dispatch'
// 2026-10-26 立:审批跟人判据 —— 审批卡只推给提问方(origin)与执行方(target),
// 同一用户的第三台设备看得见任务在跑,但拿不到答票权。

// mobile-rn 通知 WS 薄包装(已注入 WS_BASE_URL + tokenProvider)。

// 复用 api-client 的 fetchApi:已通过 initApi() 注入 API_BASE_URL + UA + 自动续期。

import { createClientId } from '@ihui/shared/utils/client-id'

const DEVICE_ID_STORAGE_KEY = 'ihui-device-id'
/** 最近一次见到任务的 updatedAt 时间戳(ms),用于 WS 重连后增量补拉 */
const LAST_SEEN_TS_KEY = 'task-last-seen-ts'
const HEARTBEAT_INTERVAL_MS = 30_000

export interface UseTaskReceiverReturn {
  /** 已接收的任务列表(按到达时间倒序) */
  tasks: TaskDispatch[]
  /** WebSocket 连接状态 */
  isConnected: boolean
  /** 当前设备持久化 ID(供 UI 显示 + 对外标识) */
  deviceId: string
  /**
   * 待我拍板的委派(2026-10-26 立)。**审批跟人**:仅当本设备是提问方或执行方时才出现,
   * 且票仍在 `awaiting`。同一用户的第三台设备此处恒为空集(它无权替人拍板)。
   */
  pendingApprovals: TaskDispatch[]
  /**
   * 回答一张审批票。**先答者胜由服务端判据裁定**,本端只提交并如实回传裁定结果 ——
   * 双端同时点也不会执行两次(后到者被判 duplicate)。
   */
  answerApproval: (taskId: string, decision: boolean) => Promise<{ ok: boolean; message: string }>
}

/** 生成内存级设备 ID(降级路径,优先用 AsyncStorage 里持久化的那份) */
function generateDeviceId(): string {
  return createClientId('m')
}

/** 把增量补拉的任务 upsert 进本地数组(尊重 toDevice 过滤 + seenIds 去重) */
function upsertIncremental(
  prev: TaskDispatch[],
  incoming: TaskDispatch[],
  deviceId: string,
  seenIds: Set<string>,
): TaskDispatch[] {
  const byId = new Map<string, TaskDispatch>()
  for (const t of prev) byId.set(t.id, t)
  let changed = false
  for (const task of incoming) {
    // 设备寻址过滤:只处理给自己的任务
    if (task.toDevice !== deviceId && task.toDevice !== 'all') continue
    const existing = byId.get(task.id)
    if (!existing) {
      byId.set(task.id, task)
      seenIds.add(task.id)
      changed = true
    } else if (Date.parse(task.updatedAt) > Date.parse(existing.updatedAt)) {
      byId.set(task.id, task)
      changed = true
    }
  }
  if (!changed) return prev
  const prevIds = new Set(prev.map((t) => t.id))
  const fresh = [...byId.values()].filter((t) => !prevIds.has(t.id))
  const updatedPrev = prev.map((t) => byId.get(t.id) ?? t)
  return [...fresh, ...updatedPrev]
}
