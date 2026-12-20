// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { badgeTextStyle, Refreshable, Tappable, badgeBox, cardSurface } from '@ihui/ui-native'
import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, ListChecks, ScrollText } from 'lucide-react-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  rnSpacingFor,
  FONT_WEIGHTS,
  RN_FONT_FAMILIES,
  rnRadius,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import {
  INST_STATUS_KEYS,
  instBadgeBg,
  instBadgeFg,
  type WfInstanceStatus,
} from './instance-status'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { CategoryMenu } from '../../components/category/CategoryMenu'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'

import { formatDateByTemplate } from '@ihui/shared/utils/date-utils'
/** 实例/任务状态(与后端 instance status 同域)。 */
export type { WfInstanceStatus } from './instance-status'

/** 日志级别。 */
export type WfLogLevel = 'debug' | 'info' | 'warn' | 'error'

/** 运行实例行(形状对齐 @ihui/api-client WorkflowInstanceRow)。 */
export interface WorkflowInstanceRow {
  id: string
  status: WfInstanceStatus
  workflowId?: string
  workflowName?: string
  startedAt?: string
  completedAt?: string
  input?: unknown
  output?: unknown
  error?: string
}

/** 实例任务行(形状对齐 @ihui/api-client WorkflowTaskRow)。 */
export interface WorkflowTaskRow {
  id: string
  step: number
  name: string
  type: string
  status: WfInstanceStatus
  input?: unknown
  output?: unknown
  error?: string
}

/** 实例日志行(形状对齐 @ihui/api-client WorkflowLogRow)。 */
export interface WorkflowLogRow {
  id: string
  timestamp: string
  level: WfLogLevel
  message: string
}

export interface WorkflowInstanceDetailScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  loading: boolean
  error: string | null
  instance?: WorkflowInstanceRow
  tasks: WorkflowTaskRow[]
  logs: WorkflowLogRow[]
  onRefresh: () => void
}

const LOG_LEVELS: Array<'all' | WfLogLevel> = ['all', 'debug', 'info', 'warn', 'error']

function formatDateTime(iso?: string): string {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return formatDateByTemplate(d, 'YYYY-MM-DD HH:mm:ss')
}

function jsonText(value: unknown): string {
  return JSON.stringify(value ?? null, null, 2)
}

type Tk = ReturnType<typeof getTokens>

// 实例状态徽章配色与 web 端 STATUS_BADGE 同源语义(pending=muted / running=amber /
// completed=emerald / failed=red / cancelled=orange),全部走既有 token。
function logLevelColor(tk: Tk, level: WfLogLevel): string {
  if (level === 'debug') return tk.text.secondary
  if (level === 'info') return tk.brandAccent.deep
  if (level === 'warn') return tk.warning.amberText
  return tk.danger.DEFAULT
}

/**
 * 工作流实例详情共享屏(对齐 web /workflows/instances/[id] 三件套):
 * 头部状态徽章 + 工作流名 + 起止时间 + 错误;任务区可展开行(#step/name/type/status + input/output/error JSON);
 * 日志区级别过滤 chips(all/debug/info/warn/error)+ timestamp/level/message 行。
 */
export function WorkflowInstanceDetailScreen({
  t,
  colorScheme = 'light',
  onBack,
  loading,
  error,
  instance,
  tasks,
  logs,
  onRefresh,
}: WorkflowInstanceDetailScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [logLevel, setLogLevel] = useState<'all' | WfLogLevel>('all')
  const [openTasks, setOpenTasks] = useState<Record<string, boolean>>({})

  if (error && !loading) {
    return (
      <PageShell
        style={styles.container}
        onBack={onBack}
        backLabel={t('common.back')}
        title={t('workflowsPage.instanceTitle')}
        actions={
          instance ? (
            <CategoryMenu
              items={LOG_LEVELS.map((lv) => ({
                id: lv,
                label: lv === 'all' ? t('workflowsPage.allLevels') : lv,
              }))}
              selectedId={logLevel}
              onSelect={(id) => setLogLevel(id as 'all' | WfLogLevel)}
              colorScheme={colorScheme}
              testID="workflow-instance-log-filter"
            />
          ) : null
        }
        colorScheme={colorScheme}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('workflowsPage.instanceTitle')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="workflow-instance-detail-hero"
        />
        <ErrorState
          message={error}
          onRetry={onRefresh}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      </PageShell>
    )
  }

  if (loading && !instance) {
    return (
      <PageShell
        style={styles.container}
        onBack={onBack}
        backLabel={t('common.back')}
        title={t('workflowsPage.instanceTitle')}
        actions={
          instance ? (
            <CategoryMenu
              items={LOG_LEVELS.map((lv) => ({
                id: lv,
                label: lv === 'all' ? t('workflowsPage.allLevels') : lv,
              }))}
              selectedId={logLevel}
              onSelect={(id) => setLogLevel(id as 'all' | WfLogLevel)}
              colorScheme={colorScheme}
              testID="workflow-instance-log-filter"
            />
          ) : null
        }
        colorScheme={colorScheme}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('workflowsPage.instanceTitle')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="workflow-instance-detail-hero"
        />
        <ScrollView contentContainerStyle={styles.scroll}>
          <ScreenSkeleton variant="list" count={2} colorScheme={colorScheme} />
        </ScrollView>
      </PageShell>
    )
  }

  const inst = instance!
  const filteredLogs = logs.filter((l) => logLevel === 'all' || l.level === logLevel)

  return (
    <PageShell
      style={styles.container}
      onBack={onBack}
      backLabel={t('common.back')}
      title={t('workflowsPage.instanceTitle')}
      actions={
        instance ? (
          <CategoryMenu
            items={LOG_LEVELS.map((lv) => ({
              id: lv,
              label: lv === 'all' ? t('workflowsPage.allLevels') : lv,
            }))}
            selectedId={logLevel}
            onSelect={(id) => setLogLevel(id as 'all' | WfLogLevel)}
            colorScheme={colorScheme}
            testID="workflow-instance-log-filter"
          />
        ) : null
      }
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('workflowsPage.instanceTitle')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="workflow-instance-detail-hero"
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<Refreshable refreshing={loading} onRefresh={onRefresh} />}
      >
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <View style={[styles.badge, { backgroundColor: instBadgeBg(tk, inst.status) }]}>
              <Text style={[styles.badgeText, { color: instBadgeFg(tk, inst.status) }]}>
                {t(INST_STATUS_KEYS[inst.status])}
              </Text>
            </View>
            {inst.workflowName ? (
              <Text style={styles.wfName} numberOfLines={1}>
                {inst.workflowName}
              </Text>
            ) : null}
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaText}>
              {t('workflowsPage.startedAt')}: {formatDateTime(inst.startedAt)}
            </Text>
            <Text style={styles.metaText}>
              {t('workflowsPage.completedAt')}: {formatDateTime(inst.completedAt)}
            </Text>
          </View>
          {inst.error ? (
            <Text
              style={styles.detailIssueText}
            >{`${t('workflowsPage.error')}: ${inst.error}`}</Text>
          ) : null}
        </View>

        <View style={styles.card}>
          <View style={styles.sectionHead}>
            <ListChecks size={ICON_SIZES.md} color={tk.brandAccent.deep} strokeWidth={2} />
            <Text style={styles.sectionTitle}>{t('workflowsPage.tasks')}</Text>
          </View>
          {tasks.length === 0 ? (
            <EmptyState
              colorScheme={colorScheme}
              bare
              title={t('workflowsPage.noTasks')}
              bareSize="body"
              bareTone="secondary"
              barePadding="none"
            />
          ) : (
            tasks.map((task) => {
              const open = Boolean(openTasks[task.id])
              return (
                <View key={task.id} style={styles.taskBox}>
                  <Tappable
                    style={styles.taskHead}
                    accessibilityRole="button"
                    onPress={() => setOpenTasks((prev) => ({ ...prev, [task.id]: !open }))}
                  >
                    {open ? (
                      <ChevronDown size={ICON_SIZES.sm} color={tk.text.secondary} strokeWidth={2} />
                    ) : (
                      <ChevronRight
                        size={ICON_SIZES.sm}
                        color={tk.text.secondary}
                        strokeWidth={2}
                      />
                    )}
                    <Text style={styles.taskStep}>{`#${task.step}`}</Text>
                    <Text style={styles.taskName} numberOfLines={1}>
                      {task.name}
                    </Text>
                    <View style={styles.typeTag}>
                      <Text style={styles.typeTagText}>{task.type}</Text>
                    </View>
                    <View style={[styles.badge, { backgroundColor: instBadgeBg(tk, task.status) }]}>
                      <Text style={[styles.badgeText, { color: instBadgeFg(tk, task.status) }]}>
                        {t(INST_STATUS_KEYS[task.status])}
                      </Text>
                    </View>
                  </Tappable>
                  {open ? (
                    <View style={styles.taskBody}>
                      {task.error ? (
                        <View style={styles.taskIssueBox}>
                          <Text style={styles.jsonLabel}>{t('workflowsPage.error')}</Text>
                          <Text style={styles.detailIssueText}>{task.error}</Text>
                        </View>
                      ) : null}
                      <Text style={styles.jsonLabel}>{t('workflowsPage.input')}</Text>
                      <View style={styles.jsonBox}>
                        <Text style={styles.jsonText}>{jsonText(task.input)}</Text>
                      </View>
                      <Text style={styles.jsonLabel}>{t('workflowsPage.output')}</Text>
                      <View style={styles.jsonBox}>
                        <Text style={styles.jsonText}>{jsonText(task.output)}</Text>
                      </View>
                    </View>
                  ) : null}
                </View>
              )
            })
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.sectionHead}>
            <ScrollText size={ICON_SIZES.md} color={tk.brandAccent.deep} strokeWidth={2} />
            <Text style={styles.sectionTitle}>{t('workflowsPage.logs')}</Text>
          </View>
          {filteredLogs.length === 0 ? (
            <EmptyState
              colorScheme={colorScheme}
              bare
              title={t('workflowsPage.noLogs')}
              bareSize="body"
              bareTone="secondary"
              barePadding="none"
            />
          ) : (
            filteredLogs.map((l) => (
              <View key={l.id} style={styles.logRow}>
                <Text style={styles.logTime}>{formatDateTime(l.timestamp)}</Text>
                <Text style={[styles.logLevel, { color: logLevelColor(tk, l.level) }]}>
                  {l.level}
                </Text>
                <Text style={styles.logMsg}>{l.message}</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: ReturnType<typeof getTokens>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    scroll: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacingFor.cardGap,
    },
    card: {
      ...cardSurface(tk),
      paddingVertical: rnSpacing.md,
      gap: rnSpacing['sm-loose'],
    },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    wfName: {
      flex: 1,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['md-loose'] },
    metaText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    badge: {
      ...badgeBox,
    },
    badgeText: {
      ...badgeTextStyle,
    },
    detailIssueText: {
      fontSize: rnType.label.size,
      color: tk.danger.deepText,
      lineHeight: rnType.label.lineHeight,
    },
    sectionHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    sectionTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    // emptyText 已收编到共享 EmptyState bare 档(2026-12-14:body/secondary,卡片内零内边距)。
    taskBox: {
      borderWidth: STROKE_WIDTH.hairline,
      borderColor: tk.line.container,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.inputBg,
    },
    taskHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing['sm-loose'],
    },
    taskStep: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
      width: 28,
    },
    taskName: {
      flex: 1,
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    typeTag: {
      paddingHorizontal: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
    },
    typeTagText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    taskBody: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing['sm-loose'],
      gap: rnSpacing['xs-loose'],
    },
    taskIssueBox: { gap: rnSpacing['2xs'] },
    jsonLabel: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    jsonBox: {
      borderRadius: rnRadius.md,
      padding: rnSpacing.sm,
    },
    jsonText: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
      fontFamily: RN_FONT_FAMILIES.mono,
      lineHeight: rnType.caption.lineHeight,
    },
    logRow: { flexDirection: 'row', alignItems: 'flex-start', gap: rnSpacing.sm },
    logTime: {
      fontSize: rnType.badge.size,
      color: tk.text.medium,
      fontFamily: RN_FONT_FAMILIES.mono,
    },
    logLevel: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      width: 44,
    },
    logMsg: {
      flex: 1,
      fontSize: rnType.caption.size,
      color: tk.text.primary,
      lineHeight: rnType.caption.lineHeight,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
