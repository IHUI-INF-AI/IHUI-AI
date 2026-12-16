// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** Web「我的任务」宿主的界面文案（2026-12-10 O76 第十四刀）：取 shared 语言包同一份中文，避免 Web 另写一套。 */
'use client'

export const HIDDEN_RUNS_KEY = 'ihui.master.hiddenRunIds'
export const TERMINAL = new Set(['succeeded', 'failed', 'canceled', 'timeout'])

/**
 * 共享屏（`@ihui/rn-app` 的 MasterTasksScreen）在 Web 上用的 `t`。
 *
 * 为什么留一份而不是直接 import shared 词包：整份 `shared/zh-CN.json` 有 272KB，
 * 而这里只需要 `masterTasks` 下的几十条；整包静态 import 会把它塞进客户端 chunk。
 *
 * 代价是这份表会漂移 —— 2026-12-14 就漏了 `taskCount`，任务分解卡右上角直出
 * `masterTasks.taskCount` 给用户看。防漂移不靠自觉：
 * `__tests__/shared-master-tasks-texts.test.ts` 会扫全仓 `t('masterTasks.*')` 调用点，
 * 任何调用点的键在这张表里取不到，测试即红。
 */
export const TEXTS: Record<string, string> = {
  'masterTasks.title': '我的任务',
  'masterTasks.refresh': '刷新',
  'masterTasks.empty': '还没有派出去的任务',
  // 2026-12-15 改：实测派了「查账本」「建智能体」两件事，这一屏仍空 —— 它只装"派给别的智能体"的单。
  // 原话「交代一件事就会出现」会让用户以为漏记了，改成把派单边界说清楚。
  'masterTasks.emptyHint':
    '总管把活派给某个智能体时（比如「让代码助手…」），这里会显示它的执行过程；它自己查数据、建智能体不算派单',
  'masterTasks.loadingSteps': '正在读步骤…',
  'masterTasks.noSteps': '这一步还没有记录',
  'masterTasks.steps': '执行步骤',
  'masterTasks.agentFallback': '未署名',
  'masterTasks.artifacts': '产物 {count}',
  'masterTasks.open': '点卡片处理',
  'masterTasks.expand': '展开步骤',
  'masterTasks.collapse': '收起步骤',
  'masterTasks.locale': 'zh',
  'masterTasks.loadFailed': '任务列表没取回来，检查网络后重试',
  'masterTasks.searchPlaceholder': '搜索任务',
  'masterTasks.groupBlocked': '等你确认',
  'masterTasks.groupRunning': '进行中',
  'masterTasks.groupFailed': '失败',
  'masterTasks.groupSucceeded': '已成功',
  'masterTasks.groupEndedOther': '已取消 / 超时',
  'masterTasks.statsRunning': '进行中',
  'masterTasks.statsBlocked': '等你确认',
  'masterTasks.statsSucceeded': '已成功',
  'masterTasks.statsFailed': '失败',
  'masterTasks.statsEndedOther': '取消/超时',
  'masterTasks.statsTotal': '共',
  'masterTasks.hierarchyTitle': '总管派发 · 任务分解',
  'masterTasks.hierarchyClear': '清除记录',
  'masterTasks.clearBusy': '正在清除…',
  'masterTasks.hierarchyWaiting': '总管任务已建立，等待拆出任务…',
  // 2026-12-15 补：父牌已经跑完却还挂着「等待拆出任务…」，读起来像卡住了。
  // 已结束且没拆出子任务时改说这两种话。
  'masterTasks.hierarchyNoChildren': '这次没拆出子任务',
  'masterTasks.hierarchySelfDone': '这次没拆出子任务，总管自己干完了',
  'masterTasks.inspect': '详情',
  'masterTasks.noMatch': '没有匹配的任务',
  'masterTasks.stepCount': '已回报 {count} 步',
  // 2026-12-14 补：共享屏用它显示「总管派发 · 任务分解」卡右上角的子任务数，
  // 之前漏了这一条，页面直接把键名印出来。
  'masterTasks.taskCount': '{count} 个任务',
  // 2026-12-14 补：运行中任务行上的三个控制钮。库里一直有这三条，
  // 但 Web 宿主传下去的 t 取不到，跑到一半的任务会显示成键名。
  'masterTasks.pause': '暂停',
  'masterTasks.resume': '继续',
  'masterTasks.stop': '停止',
  // 2026-12-16 补：在跑任务卡「补一句话」与失败卡恢复三选一，与 shared/zh-CN 同字。
  'masterTasks.talk': '补一句话',
  'masterTasks.talkPlaceholder': '补一句话，比如：先别改样式，把接口接上',
  'masterTasks.talkSend': '发出去',
  'masterTasks.talkFailed': '话没带到，稍后再试',
  'masterTasks.retry': '原样重试',
  'masterTasks.reassign': '换人重跑',
  'masterTasks.takeover': '我接手',
}

export function t(key: string, values?: Record<string, unknown>): string {
  const template = TEXTS[key] ?? key
  if (!values) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    values[name] === undefined ? match : String(values[name]),
  )
}
