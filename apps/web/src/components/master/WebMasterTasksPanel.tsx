// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useRef } from 'react'
import { RefreshCw } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { ErrorState } from '@/components/common/ErrorState'
import type {
  MasterHierarchyView,
  MasterRunStep,
  MasterRunView,
  RunFollowupKind,
} from '@ihui/shared'
import { openAiAsk } from '@ihui/shared/utils/ai-ask-bridge'

import { useTranslations } from 'next-intl'

import { MASTER_FOCUS_RING } from './master-form-fields'
import { describeRunControlError } from './master-run-control'
import { useWebMasterTasks } from './use-web-master-tasks'
import { WebMasterTaskCard } from './web-master-task-card'
import { WebMasterTasksHierarchy } from './web-master-tasks-hierarchy'
import type { TasksTranslator, WebMasterTaskStatusGroup } from './web-master-tasks-model'

export type { WebMasterTaskStatusGroup } from './web-master-tasks-model'

interface WebMasterTasksPanelProps {
  t: TasksTranslator
  runs: MasterRunView[]
  loading?: boolean
  error?: string | null
  statusGroup?: WebMasterTaskStatusGroup | null
  filteredHint?: string
  hierarchy?: MasterHierarchyView | null
  clearBusy?: boolean
  emptyAskAiLabel?: string | false
  emptyAskAiPrompt?: string | false
  showStats?: boolean
  searchable?: boolean
  grouped?: boolean
  /** 搜索无结果或按状态筛选为空时「看全部」按钮文案；宿主不传就不出按钮，保持旧调用兼容。 */
  showAllLabel?: string
  /** 按状态组筛选为空时直接清掉筛选；不传则只显示提示文字。 */
  onClearStatusGroup?: () => void
  /** 点击统计条直接切换状态筛选；不传则统计条只展示不可点。 */
  onSelectStatusGroup?: (group: WebMasterTaskStatusGroup | null) => void
  onRefresh?: () => void
  onInspect?: (run: MasterRunView) => void
  onSelectRun?: (run: MasterRunView) => void
  onClearHierarchy?: () => void
  onLoadSteps?: (runId: string) => Promise<MasterRunStep[]>
  onControlRun?: (runId: string, action: 'pause' | 'resume' | 'stop') => Promise<void> | void
  onTalkRun?: (runId: string, message: string) => Promise<void> | void
  onFollowupRun?: (run: MasterRunView, kind: RunFollowupKind, revisedGoal?: string) => void
  testID?: string
}

/** Web 原生「我的任务」列表（替代经 react-native-web 转出的 MasterTasksScreen）。 */
export function WebMasterTasksPanel({
  t,
  runs,
  loading = false,
  error = null,
  statusGroup = null,
  filteredHint,
  hierarchy = null,
  clearBusy = false,
  emptyAskAiLabel,
  emptyAskAiPrompt,
  showStats = true,
  searchable = false,
  grouped = false,
  showAllLabel,
  onClearStatusGroup,
  onSelectStatusGroup,
  onRefresh,
  onInspect,
  onSelectRun,
  onClearHierarchy,
  onLoadSteps,
  onControlRun,
  onTalkRun,
  onFollowupRun,
  testID,
}: WebMasterTasksPanelProps) {
  const controlT = useTranslations('masterRunControl')
  const model = useWebMasterTasks({
    t,
    runs,
    statusGroup,
    hierarchy,
    onControlRun,
    onTalkRun,
    onLoadSteps,
  })
  const searchInputRef = useRef<HTMLInputElement>(null)
  const clearSearch = () => {
    model.setQuery('')
    searchInputRef.current?.focus()
  }
  const renderCard = (run: MasterRunView) => (
    <WebMasterTaskCard
      key={run.id}
      run={run}
      t={t}
      expanded={model.expandedId === run.id}
      steps={model.steps[run.id] ?? []}
      stepsLoading={model.stepsLoading === run.id}
      controlBusy={model.controlBusy}
      controlError={model.controlError}
      talkBusy={model.talkBusy}
      talkError={model.talkError}
      talkingId={model.talkingId}
      talkText={model.talkText}
      setTalkText={model.setTalkText}
      setTalkingId={model.setTalkingId}
      canControl={!!onControlRun}
      canTalk={!!onTalkRun}
      onControl={(runId, action) => void model.control(runId, action)}
      onTalk={model.talk}
      onToggle={(target) => void model.toggle(target)}
      onFollowupRun={onFollowupRun}
      onRetried={onRefresh}
      describeRetryError={(error) => describeRunControlError(error, controlT).text}
      onInspect={onInspect}
      onSelectRun={onSelectRun}
    />
  )

  return (
    <div className="h-full min-h-0 overflow-y-auto" data-testid={testID}>
      <div className="space-y-4 px-5 py-4">
        {loading && runs.length === 0 ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : error && runs.length === 0 ? (
          <ErrorState message={error} onRetry={() => onRefresh?.()} />
        ) : model.empty ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-body font-medium">{t('masterTasks.empty')}</p>
            <p className="max-w-lg text-label text-muted-foreground">
              {t('masterTasks.emptyHint')}
            </p>
            {emptyAskAiLabel !== false && model.aiReady ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  openAiAsk(
                    typeof emptyAskAiPrompt === 'string'
                      ? emptyAskAiPrompt
                      : t('masterTasks.emptyHint'),
                  )
                }
              >
                {emptyAskAiLabel || t('emptyAskAiLabel')}
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            {searchable || showStats ? (
              <div className="space-y-3">
                {searchable ? (
                  <SearchInput
                    ref={searchInputRef}
                    value={model.query}
                    onChange={(e) => model.setQuery(e.target.value)}
                    placeholder={t('masterTasks.searchPlaceholder')}
                    aria-label={t('masterTasks.searchPlaceholder')}
                    wrapperClassName="max-w-sm"
                  />
                ) : null}
                {showStats ? (
                  <div className="flex flex-wrap gap-2 text-label">
                    {(
                      [
                        ['running', 'statsRunning'],
                        ['blocked', 'statsBlocked'],
                        ['succeeded', 'statsSucceeded'],
                        ['failed', 'statsFailed'],
                        ['endedOther', 'statsEndedOther'],
                      ] as const
                    ).map(([key, labelKey]) => {
                      const active = statusGroup === key
                      const content = (
                        <>
                          <span
                            className={
                              onSelectStatusGroup && active
                                ? 'text-master-ink-foreground/75'
                                : 'text-muted-foreground'
                            }
                          >
                            {t(`masterTasks.${labelKey}`)}
                          </span>
                          <span className="font-medium">{model.stats[key]}</span>
                        </>
                      )
                      return onSelectStatusGroup ? (
                        <Button
                          key={key}
                          variant="ghost"
                          size="xs"
                          type="button"
                          aria-pressed={active}
                          onClick={() => onSelectStatusGroup(active ? null : key)}
                          className={cn(
                            'items-center gap-1.5 text-label',
                            active
                              ? 'bg-master-ink text-master-ink-foreground'
                              : 'bg-muted hover:bg-master-soft',
                            MASTER_FOCUS_RING,
                          )}
                        >
                          {content}
                        </Button>
                      ) : (
                        <span
                          key={key}
                          className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1"
                        >
                          {content}
                        </span>
                      )
                    })}
                    {onSelectStatusGroup ? (
                      <Button
                        variant="ghost"
                        size="xs"
                        type="button"
                        aria-pressed={!statusGroup}
                        onClick={() => onSelectStatusGroup(null)}
                        className={cn(
                          'items-center gap-1.5 text-label',
                          !statusGroup
                            ? 'bg-master-ink text-master-ink-foreground'
                            : 'bg-muted hover:bg-master-soft',
                          MASTER_FOCUS_RING,
                        )}
                      >
                        <span
                          className={
                            !statusGroup ? 'text-master-ink-foreground/75' : 'text-muted-foreground'
                          }
                        >
                          {t('masterTasks.statsTotal')}
                        </span>
                        <span className="font-medium">{model.stats.total}</span>
                      </Button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1">
                        <span className="text-muted-foreground">{t('masterTasks.statsTotal')}</span>
                        <span className="font-medium">{model.stats.total}</span>
                      </span>
                    )}
                  </div>
                ) : null}
              </div>
            ) : null}

            {hierarchy && !model.trimmedQuery && !statusGroup ? (
              <WebMasterTasksHierarchy
                t={t}
                hierarchy={hierarchy}
                clearBusy={clearBusy}
                onClearHierarchy={onClearHierarchy}
              />
            ) : null}

            {model.trimmedQuery && model.visible.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-6 text-center">
                <p className="text-body text-muted-foreground">{t('masterTasks.noMatch')}</p>
                {showAllLabel ? (
                  <Button variant="outline" size="sm" type="button" onClick={clearSearch}>
                    {showAllLabel}
                  </Button>
                ) : null}
              </div>
            ) : null}
            {model.groupEmpty && filteredHint ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <p className="text-body text-muted-foreground">{filteredHint}</p>
                {onClearStatusGroup && showAllLabel ? (
                  <Button variant="outline" size="sm" type="button" onClick={onClearStatusGroup}>
                    {showAllLabel}
                  </Button>
                ) : null}
              </div>
            ) : null}

            {grouped ? (
              <div className="space-y-5">
                {model.groups.map((group) =>
                  group.runs.length === 0 ? null : (
                    <section key={group.key} className="space-y-2">
                      <div className="flex items-center gap-2">
                        <h3 className="text-label font-semibold text-muted-foreground">
                          {group.title}
                        </h3>
                        <span className="rounded-md bg-muted px-1.5 text-label text-muted-foreground">
                          {group.runs.length}
                        </span>
                      </div>
                      <div className="space-y-2">{group.runs.map(renderCard)}</div>
                    </section>
                  ),
                )}
              </div>
            ) : (
              <div className="space-y-2">{model.visible.map(renderCard)}</div>
            )}

            {loading ? (
              <div className="flex items-center justify-center text-label text-muted-foreground">
                <RefreshCw className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                {t('masterTasks.refresh')}
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}
