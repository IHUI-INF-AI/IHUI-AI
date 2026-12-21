// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'
import { useChatStore } from '@/stores/chat'
import { useStreamingThrottledStoreMessages } from '@/hooks/use-streaming-throttled-messages'
import { TaskContentGroupsView } from './d175-task-content-groups'
import type { ToolTabKey } from './ai-side-panel-tools'
// D179:监控区「关联 Issue」条(新文件组件,与本文件同挂 results 区首先例)
import { LinkedIssueStrip } from '@/components/chat/issue-bind-dialog'
import { TapTarget } from '@ihui/ui-react'

/** 任务监控页签样式(平铺/分区共用):选中只加粗变色,不铺底色,保持面板画布点阵透出 */
export function taskMonitorTabClass(active: boolean): string {
  return cn(
    'shrink-0 rounded-md px-2.5 py-1 text-label transition-colors',
    active ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
  )
}

/** 任务监控四区标识(G-63 遵循统一工程规范) */
export type TaskZone = 'progress' | 'activity' | 'results' | 'auxiliary'

/**
 * 分区映射表(zone → ToolTabKey[]):D52 分组层唯一事实源。
 * 归区依据 = 逐个 Tab 读 ai-side-panel-tools.tsx renderTab 各 case 的实挂组件,非按命名猜测:
 *  - progress 进度与上下文:会话侧任务状态与长期上下文 —— goal(目标卡片)/memory(记忆卡片)/
 *    memorygraph(记忆图谱)/plan(计划)/tasks(任务列表)/unified(任务中心,四源聚合看板)/
 *    kanban(任务看板)
 *  - activity 执行活动:agent 执行过程的实时监控与留痕 —— progress(子代理活动流)/
 *    agents(代理派发+AgentManager)/background(后台代理)/swarm(集群拓扑)/
 *    orchestration(编排中心)/trace(执行轨迹)/checkpoints(检查点)/runtime(运行时)/
 *    hooks(钩子事件)。agenttasks 已收进 unified 任务中心，不再单独成 tab。
 *  - results 结果与来源:产出物、对照与出处 —— bestof(择优对比)/worlds(世界线对比)/
 *    atomicrollback(整栈回滚)/tokens(token 用量)/spec(规格)/wiki(知识库来源)。
 *    区首另挂 D175「任务内容聚合」三分组(产出/网页查阅/来源,`TaskContentGroupsView`):
 *    取本区的依据就是区义"产出物与出处";它刻意不做成 ToolTabKey —— 挂成 Tab 要改
 *    ai-side-panel-tools.tsx 的 Tab 联合与 renderTab 分支(不在本票射程),故走区内分区这条加法通道
 *  - auxiliary 辅助入口:配置与外围能力 —— routines(例行调度)/integrations(集成)/
 *    workspace(工作区文件夹选择)
 */
export const TASK_MONITOR_ZONES: Readonly<Record<TaskZone, readonly ToolTabKey[]>> = {
  progress: ['goal', 'memory', 'memorygraph', 'plan', 'tasks', 'unified', 'kanban'],
  activity: [
    'progress',
    'agents',
    'background',
    'swarm',
    'orchestration',
    'trace',
    'checkpoints',
    'runtime',
    'hooks',
  ],
  results: ['bestof', 'worlds', 'atomicrollback', 'tokens', 'spec', 'wiki'],
  auxiliary: ['routines', 'integrations', 'workspace', 'inspector'],
}

const ZONE_ORDER: readonly TaskZone[] = ['progress', 'activity', 'results', 'auxiliary']

interface TaskMonitorZonesViewProps {
  /** 当前激活 Tab(激活逻辑与状态源全部复用 ai-side-panel-tools 现有实现) */
  activeTab: ToolTabKey
  onSelectTab: (key: ToolTabKey) => void
  /** 复用既有 renderTab,不另建第二套 Tab 体系 */
  renderTab: (key: ToolTabKey) => React.ReactNode
}

/**
 * TaskMonitorZonesView — 以任务为中心的分区视图(D52)。
 *
 * 每区一条可折叠分区:区头(区名 + 区内 Tab 数)→ 区内 Tab 子导航(role=tab,复用既有
 * id/testid 约定)→ 若激活 Tab 属于本区,在区内渲染其内容(与平铺模式同一 tabpanel 契约)。
 */
/**
 * 性能(2026-12-17 对标 Chrome):任务内容聚合的取数层单独下沉。
 * 旧实现 TaskMonitorZonesView 顶层订阅整份 messages,流式每个 token 都会让整个
 * 四分区/Tab 导航重渲染(尽管只有 results 区里的内容组真正用消息);现在父层只订阅
 * conversationId,消息订阅仅存在于 results 区已展开的子树,并做 250ms 流式采样。
 */
function TaskContentGroupsFromStore() {
  const messages = useStreamingThrottledStoreMessages(
    useChatStore,
    (s) => s.messages,
    (s) => s.isStreaming,
  )
  return <TaskContentGroupsView messages={messages} />
}

export function TaskMonitorZonesView({
  activeTab,
  onSelectTab,
  renderTab,
}: TaskMonitorZonesViewProps) {
  const tZone = useTranslations('taskMonitor')
  const tTab = useTranslations('aiToolsPanel')
  // 默认只展开激活页签所在区,其余区先收起:抽屉一打开先看到当前工具,不被 27 个页签铺满。
  const [collapsed, setCollapsed] = React.useState<ReadonlySet<TaskZone>>(() => {
    const activeZone = ZONE_ORDER.find((zone) => TASK_MONITOR_ZONES[zone].includes(activeTab))
    return new Set(ZONE_ORDER.filter((zone) => zone !== activeZone))
  })
  // D179:监控区「关联 Issue」条的取数面 = 当前会话 ID(条内自行取会话详情解析绑定)
  const conversationId = useChatStore((s) => s.conversationId)

  const toggleZone = React.useCallback((zone: TaskZone) => {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(zone)) {
        next.delete(zone)
      } else {
        next.add(zone)
      }
      return next
    })
  }, [])

  return (
    <div data-testid="task-monitor-zones">
      {ZONE_ORDER.map((zone) => {
        const keys = TASK_MONITOR_ZONES[zone]
        const zoneLabel = tZone(`sections.${zone}`)
        const containsActive = keys.includes(activeTab)
        // 含激活 Tab 的区始终展开,保证当前内容可见
        const expanded = containsActive || !collapsed.has(zone)
        return (
          <div key={zone} data-testid={`task-monitor-zone-${zone}`}>
            <TapTarget
              type="button"
              aria-expanded={expanded}
              data-testid={`task-monitor-zone-toggle-${zone}`}
              onClick={() => toggleZone(zone)}
              className="flex w-full items-center gap-1.5 px-3 py-1.5 text-left text-label font-medium text-foreground/80 transition-colors hover:text-foreground"
            >
              <span>{zoneLabel}</span>
              <span className="text-size-badge font-normal text-muted-foreground">
                {keys.length}
              </span>
            </TapTarget>
            {expanded && (
              <>
                {/* D175 任务内容聚合:挂在 results「结果与来源」区首,区内 Tab 子导航之前。
                    三组清单(产出/网页查阅/来源)+ 各组空态 + 全空时的汇总描述,随任务持续更新 */}
                {zone === 'results' && <TaskContentGroupsFromStore />}
                {/* D179:会话绑定的「关联 Issue」展示 + url 跳转挂载(竞品 highlights.linkedIssue;
                    取数链:conversationId → getConversation → metadata.issueBinding,未绑定不渲染) */}
                {zone === 'results' && <LinkedIssueStrip conversationId={conversationId} />}
                <div
                  role="tablist"
                  aria-label={zoneLabel}
                  className="flex flex-wrap gap-1 px-3 pb-1.5"
                >
                  {keys.map((key) => (
                    <TapTarget
                      key={key}
                      type="button"
                      role="tab"
                      id={`ai-tools-tab-${key}`}
                      aria-selected={activeTab === key}
                      aria-controls={`ai-tools-panel-${key}`}
                      data-testid={`ai-panel-tab-${key}`}
                      onClick={() => onSelectTab(key)}
                      className={taskMonitorTabClass(activeTab === key)}
                    >
                      {tTab(`tabs.${key}`)}
                    </TapTarget>
                  ))}
                </div>
                {containsActive && (
                  <div
                    role="tabpanel"
                    id={`ai-tools-panel-${activeTab}`}
                    aria-labelledby={`ai-tools-tab-${activeTab}`}
                    data-testid={`ai-panel-content-${activeTab}`}
                    className="p-3"
                  >
                    {renderTab(activeTab)}
                  </div>
                )}
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
