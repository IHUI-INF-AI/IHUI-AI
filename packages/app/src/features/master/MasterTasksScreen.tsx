// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的任务」共享屏（2026-12-09 立，同日扩容）。
 *
 * 动机：总管的任务视图原先只有 Web 一份（`MasterMyTasksPanel` 1368 行，Tailwind + zustand）；
 * RN 与小程序打开总管看不到任何"我派出去的事现在怎么样了"。这里把**看**的能力整块上收：
 * 统计徽章、搜索、五组分区、总管派发层级、步骤按需展开，全部由屏内自算，
 * 数据与回调由宿主注入，不引任何平台件（Web 侧经 react-native-web 承载）。
 *
 * 边界：
 * - 精确控制（暂停/继续/补话/重试）不进本屏，由 `onSelectRun` 交回宿主；
 * - 详情弹窗、清除记录确认、派单实况也不进屏，用 `onInspect` / `onClearHierarchy` 交回；
 * - 所有增强都是可选的：不传就不渲染，窄屏宿主可以只留列表。
 *
 * 2026-12-10 O76 第三十一刀：工具与常量搬进 master-tasks-meta，样式搬进 master-tasks-styles，
 * 任务卡与派发层级各成一个组件，本文件只剩取数、分区、搜索与页头。
 */

import { useMemo, useState } from 'react'
import { BrandHero } from '../../components/BrandHero'
import { ScrollView, Text, View } from 'react-native'
import { rnSpacing } from '@ihui/design-tokens'
import {
  type MasterHierarchyView,
  type MasterRunStep,
  type MasterRunView,
  type RunFollowupKind,
} from '@ihui/shared'
import { getTokens } from '../../theme/tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { useMasterTasksModel, type MasterTaskStatusGroup } from './use-master-tasks-model'
import { createTaskStyles } from './master-tasks-styles'
import { MasterTaskCard } from './master-tasks-card'
import { MasterTaskHierarchy } from './master-tasks-hierarchy'
import { MasterTasksHeader, MasterTasksStats } from './master-tasks-summary'
import { SearchInput } from '../../components/SearchInput'
import { Refreshable } from '@ihui/ui-native'
export interface MasterTasksScreenProps {
  t: (key: string, values?: Record<string, unknown>) => string
  colorScheme: 'light' | 'dark'
  runs: MasterRunView[]
  loading?: boolean
  error?: string | null
  /** 自定义空态说明；不传用默认文案。 */
  emptyHint?: string
  /**
   * 空态交给总管接手（2026-12-14）：只留一句「还没有任务」等于让人自己猜怎么开第一步。
   * 显式传标签才画那枚 AI 按钮；不传保持历史形态（RN 窄屏宿主可继续不传）。
   */
  emptyAskAiLabel?: string | false
  /** 点 AI 按钮时预填进对话框的那句话；不传用通用兜底。 */
  emptyAskAiPrompt?: string | false
  title?: string
  onRefresh?: () => void
  /** 页头返回键；导航栈 headerShown:false 时必须给，否则等于没有返回入口。 */
  onBack?: () => void
  /** 点某条任务：宿主决定打开抽屉还是跳详情。不传则只做内联展开。 */
  onSelectRun?: (run: MasterRunView) => void
  /** 展开时才取步骤，避免首屏 N 次请求。 */
  onLoadSteps?: (runId: string) => Promise<MasterRunStep[]>
  /** 屏内搜索框；窄屏宿主可关。 */
  searchable?: boolean
  /** 只看某一组（running/blocked/failed/succeeded/endedOther）；不传 = 全部。 */
  statusGroup?: MasterTaskStatusGroup | null
  /** 有任务但被「状态组」筛到 0 条时的说明；不传则这一行不出现。 */
  filteredHint?: string
  /** 顶部状态统计（默认开，列表为空时不显示）。 */
  showStats?: boolean
  /** 按状态五组分区；关掉则平铺。 */
  grouped?: boolean
  /** 总管派发层级：宿主取好父子与步骤后注入；不传不渲染。 */
  hierarchy?: MasterHierarchyView | null
  /** 清除这组任务记录；不传则层级区不出口子。 */
  onClearHierarchy?: () => void
  clearBusy?: boolean
  /** 打开任务详情；不传则卡片点按走 onSelectRun / 内联展开。 */
  onInspect?: (run: MasterRunView) => void
  /**
   * 急停/暂停（2026-12-09 补）：由宿主打 `/api/master/runs/{id}/pause|resume|stop`，
   * 成功后宿主负责刷新列表；屏内只管按钮与忙碌态，不自己发请求。
   * 不传则不渲染这组按钮 —— 窄屏宿主可以只保留看的能力。
   */
  onControlRun?: (runId: string, action: 'pause' | 'resume' | 'stop') => Promise<void> | void
  /** 给正在跑的任务补一句话（与 Web 在跑任务条同一条 `/talk` 控制面），不传不渲染。 */
  onTalkRun?: (runId: string, message: string) => Promise<void> | void
  /** 失败任务的三种恢复入口：宿主接住后带一句人话回总管对话。不传不渲染。 */
  onFollowupRun?: (run: MasterRunView, kind: RunFollowupKind) => void
  testID?: string
}

export function MasterTasksScreen({
  t,
  colorScheme,
  runs,
  loading = false,
  error = null,
  emptyHint,
  emptyAskAiLabel,
  emptyAskAiPrompt,
  title,
  onRefresh,
  onBack,
  onSelectRun,
  onLoadSteps,
  searchable = false,
  statusGroup = null,
  filteredHint,
  showStats = true,
  grouped = false,
  hierarchy = null,
  onClearHierarchy,
  clearBusy = false,
  onInspect,
  onControlRun,
  onTalkRun,
  onFollowupRun,
  testID,
}: MasterTasksScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createTaskStyles(tk), [tk])
  const [query, setQuery] = useState('')
  /** 相对时间只需要区分中英，取词表里有 locale 键就用它，缺省按中文。 */
  const locale = t('masterTasks.locale') === 'en' ? 'en' : 'zh'

  const {
    sorted,
    visible,
    groups,
    stats,
    trimmedQuery,
    expandedId,
    steps,
    stepsLoading,
    controlBusy,
    controlError,
    talkBusy,
    talkError,
    toggle,
    control,
    talk,
  } = useMasterTasksModel({
    runs,
    hierarchy,
    query,
    statusGroup,
    t,
    onLoadSteps,
    onControlRun,
    onTalkRun,
  })

  const renderCard = (run: MasterRunView) => (
    <MasterTaskCard
      key={run.id}
      run={run}
      t={t}
      tk={tk}
      styles={styles}
      locale={locale}
      expandedId={expandedId}
      steps={steps}
      stepsLoading={stepsLoading}
      controlBusy={controlBusy}
      controlError={controlError}
      talkBusy={talkBusy}
      talkError={talkError}
      onTalk={onTalkRun ? talk : undefined}
      onFollowupRun={onFollowupRun}
      onSelectRun={onSelectRun}
      onInspect={onInspect}
      onControlRun={onControlRun}
      onToggle={(target) => void toggle(target)}
      onControl={(runId, action) => void control(runId, action)}
    />
  )

  // 带状态组时即使一条任务都没有，也走「这一组没有」的说明，而不是「还没有任务」——
  // 后者会让用户以为任务全丢了。
  const empty = sorted.length === 0 && !statusGroup
  /** 有任务、但被状态组筛到 0 条（含一条都没有的情况）：不能画成「还没有任务」，那是另一回事。 */
  const groupEmpty = !empty && !trimmedQuery && visible.length === 0
  /** 页头之下首块是搜索/统计则包进 topArea 统一给 pagePadTop,否则由 ScrollView 列表顶部承担 */
  const hasTopMeta = !empty && (searchable || showStats)

  // 首屏取数：列表还是空的，先给骨架（别让"总管还没回来"读成"没有任务"）。
  if (loading && runs.length === 0) {
    return (
      <View style={styles.container} testID={testID}>
        <ScreenSkeleton colorScheme={colorScheme} variant="list" count={4} />
      </View>
    )
  }

  // 一条都没取到又报错：直接说失败并给重试，不要落到"没有任务"的空态。
  if (error && runs.length === 0) {
    return (
      <View style={styles.container} testID={testID}>
        <ErrorState
          message={error}
          onRetry={() => {
            onRefresh?.()
          }}
          colorScheme={colorScheme}
        />
      </View>
    )
  }

  return (
    <View style={styles.container} testID={testID}>
      <MasterTasksHeader
        t={t}
        colorScheme={colorScheme}
        tk={tk}
        styles={styles}
        title={title}
        onBack={onBack}
        onRefresh={onRefresh}
      />
      {hasTopMeta ? (
        <View style={styles.topArea}>
          {searchable ? (
            <View style={styles.searchGrow}>
              <SearchInput
                colorScheme={colorScheme}
                value={query}
                onChangeText={setQuery}
                placeholder={t('masterTasks.searchPlaceholder')}
              />
            </View>
          ) : null}
          {showStats ? <MasterTasksStats t={t} styles={styles} stats={stats} /> : null}
        </View>
      ) : null}

      {empty ? (
        <EmptyState
          glyph="◎"
          title={t('masterTasks.empty')}
          desc={emptyHint ?? t('masterTasks.emptyHint')}
          // 不传就明确关掉：EmptyState 在 AI 桥可用时会默认补一枚「问 AI」，
          // 泛化到所有宿主等于悄悄改观感，所以这里显式 false。
          askAiLabel={emptyAskAiLabel ?? false}
          aiPrompt={emptyAskAiPrompt}
          colorScheme={colorScheme}
        />
      ) : (
        <ScrollView
          contentContainerStyle={hasTopMeta ? styles.listContent : [styles.listContent, styles.listContentTop]}
          style={styles.list}
          refreshControl={
            onRefresh ? <Refreshable refreshing={loading} onRefresh={onRefresh} /> : undefined
          }
        >
          <BrandHero
            colorScheme={colorScheme}
            eyebrow="IHUI AI"
            title={title ?? t('masterTasks.title')}
            style={{ marginBottom: rnSpacing.sm }}
          />

          {hierarchy ? (
            <MasterTaskHierarchy
              hierarchy={hierarchy}
              t={t}
              tk={tk}
              styles={styles}
              locale={locale}
              clearBusy={clearBusy}
              onClearHierarchy={onClearHierarchy}
            />
          ) : null}

          {trimmedQuery && visible.length === 0 ? (
            <Text style={styles.noMatch}>{t('masterTasks.noMatch')}</Text>
          ) : null}

          {groupEmpty && filteredHint ? <Text style={styles.noMatch}>{filteredHint}</Text> : null}

          {grouped
            ? groups.map((group) =>
                group.runs.length === 0 ? null : (
                  <View key={group.key} style={styles.group}>
                    <View style={styles.groupHead}>
                      <Text style={styles.groupTitle}>{group.title}</Text>
                      <Text style={styles.groupCount}>{group.runs.length}</Text>
                    </View>
                    {group.runs.map(renderCard)}
                  </View>
                ),
              )
            : visible.map(renderCard)}
        </ScrollView>
      )}
    </View>
  )
}

export default MasterTasksScreen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
