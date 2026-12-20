// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useTranslations } from 'next-intl'
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Pause,
  Pencil,
  Play,
  Plus,
  Target,
  X,
  Zap,
} from 'lucide-react'

import { toast } from '@/components/common'
import { cn } from '@/lib/utils'
import { MyQuestsBoard } from '@/components/quests/my-quests-board'
import { resumeSessionGoal, controlGoalState } from '@ihui/api-client'
import { useChatStore } from '@/stores/chat'
import { useGoalStore, type GoalStatus } from '@/stores/goal'
import { Button, TapTarget, Input } from '@ihui/ui-react'

/**
 * GoalCard — /goal 会话目标卡片(W24,2026-09-14 立)。
 *
 * 展示当前会话目标的状态机全貌:目标文本 / 六态状态徽章 / 进度条 / 阻塞原因列表。
 * 状态词汇的唯一来源是 `@ihui/types` 的 `GOAL_STATUSES`(D152 起四态扩到六态),
 * 而这一份卡读的是 `stores/goal` 的**本地缓存** —— 服务端主副本经 `goal_updated`
 * 帧到达即覆盖(见该 store 的 applyServerGoal)。
 * 操作:
 * - 进度 ±10(到达 100 自动提示标记完成)
 * - 添加 / 移除阻塞原因(首条阻塞自动切 blocked,清空自动恢复 active)
 * - 自动续跑:把续跑指令写入 draftInput + draftAutoSend,由 MessageInput 自动发送
 * - 暂停 / 继续 / 标记完成 / 清除
 */

const STATUS_BADGE: Record<GoalStatus, string> = {
  active: 'bg-emerald-500/15 text-emerald-600',
  paused: 'bg-amber-500/15 text-amber-600',
  blocked: 'bg-destructive/10 text-destructive',
  done: 'bg-primary/15 text-primary',
  // D152(2026-09-29 拍板六态):两档"受限"各占一色,不与 paused 的琥珀混档 ——
  // 同一屏同时出现"已暂停"和"额度受限"时,同色就是同义,而它们的原因完全不同。
  usageLimited: 'bg-orange-500/15 text-orange-600',
  budgetLimited: 'bg-violet-500/15 text-violet-600',
}

/**
 * 六档 → 取词位置。D152 把状态机从四态扩到六态,而两档新词住在 **跨端共享命名空间**
 * `chat.goal.status.*`(§19 五语言同批):小程序端读不到本端的 `goalCard` 命名空间,
 * 同一句话不得在两个语包里各写一遍。四档旧词按现读**沿用** `goalCard.status*`,
 * 不另起第二套键名。
 *
 * 类型是 `Record<GoalStatus, …>`,而 `GoalStatus` 取自 `@ihui/types` 的 `GOAL_STATUSES`
 * ⇒ 服务端加一档时本组件**编译期**红,而不是运行时念出裸键名(AGENTS §30)。
 */
const STATUS_LABEL: Record<GoalStatus, readonly ['goalCard' | 'chat.goal.status', string]> = {
  active: ['goalCard', 'statusActive'],
  paused: ['goalCard', 'statusPaused'],
  blocked: ['goalCard', 'statusBlocked'],
  done: ['goalCard', 'statusDone'],
  usageLimited: ['chat.goal.status', 'usageLimited'],
  budgetLimited: ['chat.goal.status', 'budgetLimited'],
}

/**
 * D89 ③(2026-09-24):goal 成就耗时条格式化。
 * 数据面:`useGoalStore` 的 `createdAt`(setGoal 时落定)与 `updatedAt`
 * (setStatus('done') 时刷新,见 stores/goal.ts)——`updatedAt - createdAt`
 * 即"达成目标耗时",无需新契约字段。单位串语言中立(h/m/s)。
 */
function formatGoalDuration(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000))
  const min = Math.floor(sec / 60)
  const h = Math.floor(min / 60)
  if (h > 0) return `${h}h ${min % 60}m`
  if (min > 0) return `${min}m ${sec % 60}s`
  return `${sec}s`
}

export function GoalCard() {
  const t = useTranslations('goalCard')
  // D152:两档新词的取词面在跨端共享命名空间(小程序端念同一份文案),四档旧词照本端 goalCard
  const tShared = useTranslations('chat.goal.status')
  const goal = useGoalStore((s) => s.goal)
  // D64 ⑥:折叠态(持久化于 goal store,遵循统一工程规范)+ 编辑目标通道(renameGoal)
  const expanded = useGoalStore((s) => s.expanded)
  const setExpanded = useGoalStore((s) => s.setExpanded)
  const renameGoal = useGoalStore((s) => s.renameGoal)
  const advance = useGoalStore((s) => s.advance)
  const setProgress = useGoalStore((s) => s.setProgress)
  const addBlocker = useGoalStore((s) => s.addBlocker)
  const removeBlocker = useGoalStore((s) => s.removeBlocker)
  const setStatus = useGoalStore((s) => s.setStatus)
  const clear = useGoalStore((s) => s.clear)

  const [blockerDraft, setBlockerDraft] = React.useState('')
  // D64 ⑥:编辑目标(内联;E1 对齐 composer.threadGoal.editDialog 的 编辑目标/保存/取消)
  const [editDraft, setEditDraft] = React.useState('')
  const [editing, setEditing] = React.useState(false)

  if (!goal) {
    return (
      <div
        data-testid="goal-card-empty"
        className="rounded-lg px-3 py-6 text-center text-body text-muted-foreground"
      >
        <p>{t('empty')}</p>
        <p className="mt-1 text-label">{t('emptyHint')}</p>
      </div>
    )
  }

  const startEditing = () => {
    setEditDraft(goal.text)
    setEditing(true)
  }

  const saveEditing = () => {
    renameGoal(editDraft)
    setEditing(false)
  }

  /** 自动续跑:复用首页 CTA 的 draftAutoSend 通道,由 MessageInput 消费后自动发送 */
  const handleContinue = () => {
    const blockersText =
      goal.blockers.length > 0 ? `，${t('blockers')}: ${goal.blockers.join('; ')}` : ''
    const prompt = t('continuePrompt', {
      goal: goal.text,
      progress: goal.progress,
      blockers: blockersText,
    })
    useChatStore.setState({ draftInput: prompt, draftAutoSend: true })
    toast.success(t('continueQueued'))
  }

  const handleAddBlocker = () => {
    if (!blockerDraft.trim()) return
    addBlocker(blockerDraft)
    setBlockerDraft('')
  }

  /**
   * 控制帧 `resume_goal`(2026-10-28 立):恢复走**服务端主副本**。
   *
   * 三条纪律逐条对应:
   * - **差额必须可见**:服务端回了确定的 reason 码(没有目标 / 已结束 / 本来就在进行中)
   *   就把那句话显示出来 —— 只回一句「已恢复」等于把静默失败包装成成功态。
   * - **失败必须给可见原因**:网络/HTTP 失败时把原因显示出来,不许静默。
   * - **回退口径**:`ok:false` = 服务端这一轮没有这条会话的主副本(不存在 / 不属于本主体,
   *   两种情形服务端同形回包,不给存在性预言机)⇒ 退回纯本地态、**不弹错**。
   *
   * 本地态先乐观改(status 变更即刻可见),服务端给出否定结论时**回滚**到原档 ——
   * 乐观改完不回滚 = 界面停在「恢复好了」而服务端压根没这回事。
   */
  const handleResume = async () => {
    const previousStatus = goal.status
    setStatus('active')
    // 控制帧 `resume_goal`(2026-10-28 立):恢复要落到**服务端主副本**,才谈得上
    // 「换浏览器/换端仍看得见」——只改本地缓存的那一下,服务端那份仍停在 paused。
    // 会话 id 取 chat store 的 conversationId(它就是端点路径里的 {session_id})。
    const conversationId = useChatStore.getState()?.conversationId
    if (!conversationId) {
      // 没有会话 id ⇒ 发不出去(猜一个地址发出去的表现是「点了什么都没发生且不报错」)
      return
    }
    try {
      const ack = await resumeSessionGoal(conversationId)
      if (ack.ok && ack.accepted) {
        toast.success(t('resumeServerOk'))
        return
      }
      if (!ack.ok) {
        // 同形拒绝 ⇒ 退回纯本地态,功能不中断(不弹「恢复失败」)
        return
      }
      // ok 但没恢复 ⇒ 有确定原因:回滚本地态并把原因显示出来
      setStatus(previousStatus)
      if (ack.reason === 'already_active') {
        toast.info(t('resumeAlreadyActive'))
      } else if (ack.reason === 'terminal') {
        toast.error(t('resumeTerminal'))
      } else if (ack.reason === 'no_goal') {
        toast.error(t('resumeNoGoal'))
      } else {
        toast.error(t('resumeFailed', { message: ack.reason ?? '' }))
      }
    } catch (e) {
      setStatus(previousStatus)
      toast.error(t('resumeFailed', { message: (e as Error)?.message ?? '' }))
    }
  }

  /**
   * 暂停必须落到**评估账本**:只改本地缓存时,服务端自动续跑仍在跑,界面却显示
   * 「已暂停」—— 两边各说各话。成功/无账本保持本地暂停;网络失败或服务端拒绝
   * 则回滚,不把「没停住」包装成「停住了」。
   *
   * 404 = 该会话没有 goal 评估账本(没有自动续跑可停),本地暂停仍然成立。
   */
  const handlePause = async () => {
    const previousStatus = goal.status
    setStatus('paused')
    const conversationId = useChatStore.getState()?.conversationId
    if (!conversationId) return
    const ack = await controlGoalState(conversationId, 'pause')
    if (ack.ok) return
    if (ack.status === 404) {
      toast.info(t('pauseLocalOnly'))
      return
    }
    setStatus(previousStatus)
    toast.error(t('pauseFailed', { message: ack.error ?? `HTTP ${ack.status}` }))
  }

  /** 六档取词:旧四档走本端 goalCard,新两档走跨端共享 chat.goal.status(见 STATUS_LABEL 注释) */
  const statusLabel = (status: GoalStatus): string => {
    const [ns, key] = STATUS_LABEL[status]
    return ns === 'goalCard' ? t(key) : tShared(key)
  }

  /**
   * D152:耗时优先取**服务端计量**的 elapsedMs(下行帧带来),没有它才退回端内
   * createdAt/updatedAt 差值(D89 旧口径)。服务端那一份是跨端同值的主副本计量,
   * 端内差值只在"这台机器什么时候点的按钮"上成立 —— 两个都留着时不得让后者盖掉前者。
   */
  const achievedMs = goal.elapsedMs ?? goal.updatedAt - goal.createdAt

  return (
    <div data-testid="goal-card" className="space-y-3 rounded-lg p-3 text-body">
      {/* 目标文本 + 状态徽章 + 编辑/折叠(D64 ⑥) */}
      <div className="flex items-start gap-2">
        <Target className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        {editing ? (
          <Input
            data-testid="goal-edit-input"
            value={editDraft}
            onChange={(e) => setEditDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                saveEditing()
              } else if (e.key === 'Escape') {
                e.preventDefault()
                setEditing(false)
              }
            }}
            aria-label={t('editAriaLabel')}
            className="min-w-0 flex-1 rounded-md border border-line-container bg-transparent px-2 py-1 text-body outline-none focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus h-auto"
          />
        ) : (
          <p className="min-w-0 flex-1 break-words font-medium">{goal.text}</p>
        )}
        <span
          data-testid="goal-status-badge"
          className={cn(
            'shrink-0 rounded-md px-2 py-0.5 text-size-badge font-medium',
            STATUS_BADGE[goal.status],
          )}
        >
          {statusLabel(goal.status)}
        </span>
        {editing ? (
          <>
            <Button
              type="button"
              data-testid="goal-edit-save"
              aria-label={t('editSave')}
              onClick={saveEditing}
              className="shrink-0 rounded-md bg-cta px-2 py-1 text-label font-medium text-cta-foreground transition-colors hover:bg-cta/90"
            >
              {t('editSave')}
            </Button>
            <Button
              variant="outline"
              type="button"
              data-testid="goal-edit-cancel"
              aria-label={t('editCancel')}
              onClick={() => setEditing(false)}
              className="shrink-0 rounded-md border border-line-container px-2 py-1 text-label text-muted-foreground transition-colors hover:bg-accent"
            >
              {t('editCancel')}
            </Button>
          </>
        ) : (
          <>
            <TapTarget
              type="button"
              data-testid="goal-edit"
              aria-label={t('editAriaLabel')}
              onClick={startEditing}
              className="shrink-0 rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <Pencil className="h-3.5 w-3.5" />
            </TapTarget>
            <TapTarget
              type="button"
              data-testid="goal-collapse-toggle"
              aria-label={expanded ? t('collapse') : t('expand')}
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
              className="shrink-0 rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </TapTarget>
          </>
        )}
      </div>

      {/* D64 ⑥:折叠态只保留头部一行(目标文本 + 徽章),与 Trae isGoalExpanded 同件 */}
      {expanded && (
        <div data-testid="goal-card-body" className="space-y-3">
          {/* D89 ③:done 态成就耗时条(数据面=createdAt/updatedAt 差值) */}
          {goal.status === 'done' && (
            <div
              data-testid="goal-achieved-time"
              className="flex items-center gap-1.5 rounded-md bg-cta/5 px-2 py-1 text-label text-primary"
            >
              <CheckCircle2 className="h-3 w-3 shrink-0" />
              <span>
                {t('achievedInTime', {
                  totalTime: formatGoalDuration(achievedMs),
                })}
              </span>
            </div>
          )}

          {/* 进度条 + ±10 */}
          <div className="space-y-1.5" data-testid="goal-progress">
            <div className="flex items-center justify-between text-label text-muted-foreground">
              <span>{t('progress')}</span>
              <span data-testid="goal-progress-value">{goal.progress}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-xs bg-muted">
              <div
                data-testid="goal-progress-bar"
                className="h-full rounded-md bg-cta transition-all"
                style={{ width: `${goal.progress}%` }}
              />
            </div>
            <div className="flex gap-1.5">
              <Button
                variant="outline"
                type="button"
                data-testid="goal-progress-dec"
                onClick={() => advance(-10)}
                className="rounded-md border border-line-container px-2 py-1 text-label transition-colors hover:bg-accent"
              >
                -10
              </Button>
              <Button
                variant="outline"
                type="button"
                data-testid="goal-progress-inc"
                onClick={() => advance(10)}
                className="rounded-md border border-line-container px-2 py-1 text-label transition-colors hover:bg-accent"
              >
                +10
              </Button>
              <Button
                variant="outline"
                type="button"
                data-testid="goal-progress-set"
                onClick={() => setProgress(goal.progress >= 100 ? 0 : 100)}
                className="rounded-md border border-line-container px-2 py-1 text-label text-muted-foreground transition-colors hover:bg-accent"
              >
                {goal.progress >= 100 ? t('resetProgress') : t('fullProgress')}
              </Button>
            </div>
          </div>

          {/* 阻塞原因 */}
          <div className="space-y-1.5" data-testid="goal-blockers">
            <p className="text-label text-muted-foreground">
              {t('blockers')}
              {goal.blockers.length === 0 && <span className="ml-1">({t('noBlockers')})</span>}
            </p>
            {goal.blockers.map((b, i) => (
              <div
                key={`${i}-${b}`}
                data-testid={`goal-blocker-item-${i}`}
                className="flex items-center gap-1.5 rounded-md bg-destructive/5 px-2 py-1 text-label"
              >
                <span className="min-w-0 flex-1 break-words text-destructive">{b}</span>
                <TapTarget
                  type="button"
                  data-testid={`goal-blocker-remove-${i}`}
                  aria-label={t('blockerRemove')}
                  onClick={() => removeBlocker(i)}
                  className="shrink-0 rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                </TapTarget>
              </div>
            ))}
            <div className="flex gap-1.5">
              <Input
                data-testid="goal-blocker-input"
                value={blockerDraft}
                onChange={(e) => setBlockerDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddBlocker()
                  }
                }}
                placeholder={t('blockerPlaceholder')}
                className="min-w-0 flex-1 rounded-md border border-line-container bg-transparent px-2 py-1 text-label outline-none placeholder:text-muted-foreground focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus h-auto"
              />
              <Button
                variant="outline"
                type="button"
                data-testid="goal-blocker-add"
                onClick={handleAddBlocker}
                className="flex shrink-0 items-center gap-0.5 rounded-md border border-line-container px-2 py-1 text-label transition-colors hover:bg-accent"
              >
                <Plus className="h-3 w-3" />
                {t('blockerAdd')}
              </Button>
            </div>
          </div>

          {/* 操作按钮行 */}
          <div className="flex flex-wrap gap-1.5 pt-2">
            <Button
              type="button"
              data-testid="goal-continue"
              onClick={handleContinue}
              className="flex items-center gap-1 rounded-md bg-cta px-2.5 py-1.5 text-label font-medium text-cta-foreground transition-colors hover:bg-cta/90"
            >
              <Zap className="h-3 w-3" />
              {t('continue')}
            </Button>
            {goal.status === 'paused' ? (
              <Button
                variant="outline"
                type="button"
                data-testid="goal-resume"
                onClick={() => {
                  void handleResume()
                }}
                className="flex items-center gap-1 rounded-md border border-line-container px-2.5 py-1.5 text-label transition-colors hover:bg-accent"
              >
                <Play className="h-3 w-3" />
                {t('resume')}
              </Button>
            ) : (
              <Button
                variant="outline"
                type="button"
                data-testid="goal-pause"
                onClick={() => {
                  void handlePause()
                }}
                className="flex items-center gap-1 rounded-md border border-line-container px-2.5 py-1.5 text-label transition-colors hover:bg-accent"
              >
                <Pause className="h-3 w-3" />
                {t('pause')}
              </Button>
            )}
            <Button
              variant="outline"
              type="button"
              data-testid="goal-done"
              onClick={() => setStatus('done')}
              className="flex items-center gap-1 rounded-md border border-line-container px-2.5 py-1.5 text-label transition-colors hover:bg-accent"
            >
              <CheckCircle2 className="h-3 w-3" />
              {t('done')}
            </Button>
            <RowDeleteButton
              variant="bare"
              type="button"
              data-testid="goal-clear"
              onClick={() => {
                clear()
                toast.success(t('cleared'))
              }}
              className="h-auto ml-auto flex items-center gap-1 rounded-md border border-line-container px-2.5 py-1.5 text-label text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              tone="default"
              iconClassName="h-3 w-3"
            >
              {t('clear')}
            </RowDeleteButton>
          </div>

          {/* 票77:My Quests 跨 workspace 全局看板(登记表=stores/quests.ts,goal 生命周期自动登记) */}
          <MyQuestsBoard />
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
