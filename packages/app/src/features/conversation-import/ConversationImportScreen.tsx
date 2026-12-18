// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 跨端共享 UI:不含平台 API。文件选择 / multipart 上传由调用端(RN)以 props 注入。
import { useCallback, useEffect, useMemo, useState } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import {
  AlertTriangle,
  CheckCircle2,
  FileUp,
  History,
  ListChecks,
  Sparkles,
} from 'lucide-react-native'
import { getTokens, type AppThemeMode, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'

import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { ImportAnalysisSheet } from './ImportAnalysisSheet'
import type { ImportSource } from '@ihui/shared/import-analysis'

import { badgeBox, cardSurface, Button, buttonForeground, Loading, Tappable } from '@ihui/ui-native'
import { BrandHero } from '../../components/BrandHero'
import { ErrorToast } from '../../components/ErrorToast'
import { FieldError } from '../../components/FieldError'
/**
 * 外部会话导入共享屏(D28 多端同步,2026-09-21 立)
 *
 * 对应 web 端 apps/web/app/(main)/settings/import 的「会话导入」Tab。
 * 流程:选来源 → 选文件 → 解析预览(勾选) → 逐会话串行提交 → 导入历史。
 *
 * 隐私约束:预览只渲染会话元信息(标题 / 消息数 / 模型 / 时间),
 * **不渲染消息正文**,正文只留在调用端内存里用于提交。
 *
 * 平台无关:UI + 选择/进度状态机;文件选择、multipart 上传、commit、
 * 历史拉取全部通过 props 注入(见 ConversationImportScreenProps)。
 */

/** 注入式翻译函数(与 mobile-rn useI18n 的 t 同签名) */
export type ConversationImportTFunction = (
  key: string,
  params?: Record<string, string | number>,
) => string

/** 来源选项:value 为端侧持有的后端枚举字面量,UI 只做透传不解释 */
export interface ConversationImportSourceOption {
  value: string
  label: string
  hint: string
}

/** 已选文件(平台 adapter 返回;size 在部分平台不可得) */
export interface PickedImportFile {
  name: string
  uri: string
  mimeType: string
  size?: number
}

/** 解析预览的一行会话元信息 */
export interface ImportPreviewRow {
  /** 稳定标识,commit 时回传 */
  id: number
  title: string
  messageCount: number
  model: string
  createdAt: string
}

export type ImportParseResult =
  | { ok: true; rows: ImportPreviewRow[]; truncated: boolean; warnings: string[] }
  | { ok: false; error: string; errorKind?: 'field' | 'toast' }

/**
 * D28 补齐层(2026-10-03):`committed` 是一份成功落库的会话清单。
 *
 * 声明为**可选**而非联合类型的第二分支:联合会让消费侧在 `typeof result === 'string'`
 * 的 else 分支里仍拿到 `committed` 不存在的报错(实测 TS2339),而可选字段一条就够 ——
 * 端侧还没回带清单时(RN 端接的是既有 onCommit 契约)结果区不渲染,而不是报错。
 */
export interface ImportCommitResult {
  imported: number
  failed: number
  readonly committed?: readonly CommittedImportConversation[]
  /**
   * 部分失败时的可展示文案(可选)。
   *
   * 端侧一次提交里既有落库成功也有失败时,只返回 string 会让结果区整块消失
   * (共享屏的 string 分支只 setError),而端侧原本是"失败红字 + 结果区"并存。
   * 故把失败文案挂在结果对象上:共享屏 success 分支仍渲染 committed,同时把这段
   * 原文落进 error。端侧不回带该字段时行为与从前一致。
   */
  readonly errorMessage?: string
}

/**
 * D28 补齐层(2026-10-03):一条成功落库的会话 —— 结果区渲染与两个出口的载荷。
 *
 * `source` 必带且**取落库时那一份**:用户导完可能顺手点了别的来源卡,若分析弹窗去读
 * 当前 source 状态,一个微信导入的会话会拿到 codex 的推荐场景 ——
 * 恰好毁掉"wechat 默认推荐聊天记录类"这条判据(web 端同款注)。
 */
export interface CommittedImportConversation {
  readonly conversationId: string
  readonly title: string
  readonly messageCount: number
  readonly source: ImportSource
}

/** 导入历史状态(未知状态端侧归一为 'unknown',UI 直接显示原文) */
export type ConversationImportHistoryStatus = 'success' | 'partial' | 'failed' | 'unknown'

export interface ConversationImportHistoryRow {
  id: string
  fileName: string
  status: ConversationImportHistoryStatus
  statusLabel: string
  parsedCount: number
  importedCount: number
  importedAt: string
  /** 该批次失败条数(后端 failedCount;端侧不传时不渲染这一格) */
  failedCount?: number
  /** 该批次失败原文(后端 errorMessage;端侧不传时不渲染这一格) */
  errorMessage?: string
}

export interface ConversationImportScreenProps {
  t: ConversationImportTFunction
  colorScheme?: AppThemeMode
  sources: ConversationImportSourceOption[]
  /** 打开平台文件选择器;取消返回 null */
  onPickFile: (sourceValue: string) => Promise<PickedImportFile | null>
  /** 上传并解析导出文件 */
  onParse: (file: PickedImportFile, sourceValue: string) => Promise<ImportParseResult>
  /** 逐会话串行提交(第一个参数为当前来源,端侧据此映射后端枚举);通过 reportProgress 回灌进度 */
  onCommit: (
    sourceValue: string,
    rowIds: readonly number[],
    reportProgress: (progress: { done: number; total: number }) => void,
  ) => Promise<ImportCommitResult | string>
  onLoadHistory: () => Promise<ConversationImportHistoryRow[]>
  /**
   * 「打开会话」:跳到该导入会话的详情/消息区(端侧导航,RN 走 Chat 路由)。
   * 不给时结果区只渲染「用场景分析」一个出口(不给点不动的按钮)。
   */
  onOpenConversation?: (conversationId: string) => void
  /**
   * 「用场景分析」发起:收到拼好的分析指令,端侧接**既有**聊天通道发出
   * (RN 接 ChatScreen 的 streamChat,与 P1.4 网页链接同一出口),不新造 LLM 调用链。
   */
  onAnalyze?: (params: { conversationId: string; source: ImportSource; prompt: string }) => void
}

export function ConversationImportScreen({
  t,
  colorScheme = 'light',
  sources,
  onPickFile,
  onParse,
  onCommit,
  onLoadHistory,
  onOpenConversation,
  onAnalyze,
}: ConversationImportScreenProps) {
  const tk = useMemo(() => getTokens(colorScheme), [colorScheme])
  const styles = useMemo(() => createStyles(tk), [tk])

  const [source, setSource] = useState('')
  const [file, setFile] = useState<PickedImportFile | null>(null)
  const [rows, setRows] = useState<ImportPreviewRow[]>([])
  const [truncated, setTruncated] = useState(false)
  const [warnings, setWarnings] = useState<string[]>([])
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [picking, setPicking] = useState(false)
  const [committing, setCommitting] = useState(false)
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [fieldError, setFieldError] = useState('')
  const [toastError, setToastError] = useState('')
  const [doneMessage, setDoneMessage] = useState('')
  const [history, setHistory] = useState<ConversationImportHistoryRow[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyError, setHistoryError] = useState('')
  // D28 补齐层(2026-10-03):导入**结果区**。
  // 此前 commit 完只有一句 toast,用户看不到"导进来几个、哪个成功了、接下来能干什么";
  // 导完最想要的下一步(用场景分析)没有落点。端侧在 onCommit 的返回值里回带
  // committed 清单(RN 侧由 commitConversationImport 的 conversationId 攒),
  // 不给时结果区不渲染 —— 没有会话 id 就给不出可点的出口,画个空结果区是假 affordance。
  const [committed, setCommitted] = useState<readonly CommittedImportConversation[]>([])
  // 「用场景分析」弹层的目标会话(null = 关闭)
  const [analysisTarget, setAnalysisTarget] = useState<CommittedImportConversation | null>(null)

  const resetPreview = useCallback((): void => {
    setFile(null)
    setRows([])
    setTruncated(false)
    setWarnings([])
    setSelected(new Set())
    setProgress({ done: 0, total: 0 })
  }, [])

  const loadHistory = useCallback(async (): Promise<void> => {
    setHistoryLoading(true)
    setHistoryError('')
    try {
      setHistory(await onLoadHistory())
    } catch (e) {
      setHistoryError(t('conversationImport.historyFailed', { error: toMessage(e) }))
    } finally {
      setHistoryLoading(false)
    }
  }, [onLoadHistory, t])

  useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  /** 选文件 → 解析(两步串联,失败只提示不落预览) */
  const pickAndParse = async (): Promise<void> => {
    if (!source) {
      setFieldError(t('conversationImport.errorNoSource'))
      return
    }
    setFieldError('')
    setToastError('')
    setDoneMessage('')
    setPicking(true)
    try {
      const picked = await onPickFile(source)
      if (!picked) return
      const parsed = await onParse(picked, source)
      if (!parsed.ok) {
        resetPreview()
        if (parsed.errorKind === 'field') setFieldError(parsed.error)
        else setToastError(parsed.error)
        return
      }
      if (parsed.rows.length === 0) {
        resetPreview()
        setFile(picked)
        setFieldError(t('conversationImport.parseEmpty'))
        return
      }
      setFile(picked)
      setRows(parsed.rows)
      setTruncated(parsed.truncated)
      setWarnings(parsed.warnings)
      setSelected(new Set(parsed.rows.map((r) => r.id)))
    } catch (e) {
      setToastError(t('conversationImport.parseFailed', { error: toMessage(e) }))
    } finally {
      setPicking(false)
    }
  }

  const toggleRow = (id: number): void => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAll = (): void => {
    setSelected((prev) => (prev.size === rows.length ? new Set() : new Set(rows.map((r) => r.id))))
  }

  const commit = async (): Promise<void> => {
    if (selected.size === 0 || committing) return
    setFieldError('')
    setToastError('')
    setDoneMessage('')
    setCommitting(true)
    try {
      const result = await onCommit(source, [...selected], setProgress)
      if (typeof result === 'string') {
        setToastError(result)
      } else {
        setDoneMessage(
          t('conversationImport.commitDone', { imported: result.imported, failed: result.failed }),
        )
        // 部分失败:端侧回带的失败原文与结果区并存(空串清掉上一轮的红字)
        setToastError(result.errorMessage ?? '')
        // 结果区取代"导完就没下文":清单来自端侧回带,端侧没给就不渲染
        setCommitted(result.committed ?? [])
        resetPreview()
        void loadHistory()
      }
    } catch (e) {
      setToastError(t('conversationImport.commitFailed', { error: toMessage(e) }))
    } finally {
      setCommitting(false)
    }
  }

  const allSelected = rows.length > 0 && selected.size === rows.length

  return (
    <>
      <ScrollView style={styles.container} contentContainerStyle={styles.body}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('conversationImport.pageTitle')}
          subtitle={t('conversationImport.desc')}
          style={{ marginBottom: rnSpacing.sm }}
        />
        {/* Step 1:来源 */}
        <Text style={styles.sectionTitle}>{t('conversationImport.sourcesTitle')}</Text>
        <View style={styles.sourceGrid}>
          {sources.map((s) => {
            const active = s.value === source
            return (
              <Tappable
                key={s.value}
                accessibilityRole="button"
                style={[styles.sourceCard, active ? styles.sourceCardActive : null]}
                onPress={() => {
                  setSource(s.value)
                  resetPreview()
                  setFieldError('')
                  setToastError('')
                }}
              >
                <Text style={[styles.sourceLabel, active ? styles.sourceLabelActive : null]}>
                  {s.label}
                </Text>
                <Text style={styles.sourceHint}>{s.hint}</Text>
              </Tappable>
            )
          })}
        </View>

        {/* Step 2:选文件 + 解析 */}
        <Button
          variant="default"
          style={styles.pickButton}
          onPress={() => void pickAndParse()}
          disabled={picking || committing}
        >
          {picking ? (
            <Loading size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
          ) : (
            <FileUp size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
          )}
          <Text style={styles.pickButtonText}>
            {picking ? t('conversationImport.parsing') : t('conversationImport.pickFile')}
          </Text>
        </Button>
        {file ? (
          <Text style={styles.fileLine}>
            {t('conversationImport.fileSelected', { name: file.name })}
          </Text>
        ) : (
          <Text style={styles.hint}>{t('conversationImport.uploadHint')}</Text>
        )}

        {fieldError ? <FieldError colorScheme={colorScheme} message={fieldError} /> : null}
        {toastError ? <ErrorToast message={toastError} /> : null}
        {doneMessage ? <Text style={styles.doneText}>{doneMessage}</Text> : null}

        {/* Step 3:解析预览 */}
        {rows.length > 0 ? (
          <View style={styles.card}>
            <View style={styles.cardHead}>
              <Text style={styles.sectionTitle}>{t('conversationImport.previewTitle')}</Text>
              <Button variant="ghost" size="mini" onPress={toggleAll}>
                <Text style={styles.linkText}>
                  {allSelected
                    ? t('conversationImport.deselectAll')
                    : t('conversationImport.selectAll')}
                </Text>
              </Button>
            </View>
            <Text style={styles.hint}>
              {t('conversationImport.selected', { count: selected.size, total: rows.length })}
            </Text>

            {truncated ? (
              <View style={styles.warningBox}>
                <AlertTriangle size={ICON_SIZES.sm} color={tk.warning.amberText} />
                <Text style={styles.warningText}>{t('conversationImport.truncatedWarning')}</Text>
              </View>
            ) : null}
            {warnings.map((w, i) => (
              <View key={`${i}-${w}`} style={styles.warningBox}>
                <AlertTriangle size={ICON_SIZES.sm} color={tk.warning.amberText} />
                <Text style={styles.warningText}>{w}</Text>
              </View>
            ))}

            {rows.map((row) => {
              const checked = selected.has(row.id)
              return (
                <Tappable
                  key={row.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  style={[styles.rowCard, checked ? styles.rowCardActive : null]}
                  onPress={() => toggleRow(row.id)}
                >
                  <View style={styles.rowTitleLine}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {row.title || t('conversationImport.conversationUntitled')}
                    </Text>
                    {checked ? (
                      <CheckCircle2 size={ICON_SIZES.md} color={tk.brand.DEFAULT} />
                    ) : null}
                  </View>
                  <Text style={styles.rowMeta} numberOfLines={2}>
                    {t('conversationImport.messagesCount', { count: row.messageCount })}
                    {` · ${row.model || '—'} · ${row.createdAt || '—'}`}
                  </Text>
                </Tappable>
              )
            })}

            <Button
              variant="default"
              style={styles.commitButton}
              onPress={() => void commit()}
              disabled={selected.size === 0 || committing}
            >
              <ListChecks size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
              <Text style={styles.commitButtonText}>
                {committing
                  ? t('conversationImport.committing', {
                      done: progress.done,
                      total: progress.total,
                    })
                  : t('conversationImport.commit')}
              </Text>
            </Button>
          </View>
        ) : null}

        {/* D28 补齐层:导入结果区。每个成功落库的会话给两个出口 ——
            打开会话看原始记录 / 直接用场景分析。这是"导入 → 拿来分析"在导入屏的落点。
            没有 onAnalyze 的端(本组件不接聊天通道时)只给「打开会话」,不画点不动的按钮。 */}
        {committed.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHead}>
              <CheckCircle2 size={ICON_SIZES.md} color={tk.success.deep} />
              <Text style={styles.sectionTitle}>
                {t('conversationImport.resultTitle', { count: committed.length })}
              </Text>
            </View>
            {committed.map((c) => (
              <View key={c.conversationId} style={styles.resultRow}>
                <View style={styles.historyMain}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {c.title || t('conversationImport.conversationUntitled')}
                  </Text>
                  <Text style={styles.rowMeta}>
                    {t('conversationImport.messagesCount', { count: c.messageCount })}
                  </Text>
                </View>
                <View style={styles.resultActions}>
                  {onOpenConversation && (
                    <Button
                      variant="outline"
                      size="sm"
                      onPress={() => onOpenConversation(c.conversationId)}
                    >
                      <Text style={styles.resultBtnOutlineText}>
                        {t('conversationImport.resultOpen')}
                      </Text>
                    </Button>
                  )}
                  {onAnalyze && (
                    <Button
                      variant="default"
                      size="sm"
                      style={styles.resultBtn}
                      onPress={() => setAnalysisTarget(c)}
                    >
                      <Sparkles size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
                      <Text style={styles.resultBtnText}>
                        {t('conversationImport.analysisOpen')}
                      </Text>
                    </Button>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Step 4:导入历史 */}
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <History size={ICON_SIZES.md} color={tk.text.secondary} />
            <Text style={styles.sectionTitle}>{t('conversationImport.historyTitle')}</Text>
          </View>
          {historyLoading ? (
            <ScreenSkeleton variant="list" count={2} colorScheme={colorScheme} />
          ) : historyError ? (
            <ErrorState
              message={historyError}
              onRetry={() => void loadHistory()}
              colorScheme={colorScheme}
              dense
            />
          ) : history.length === 0 ? (
            <EmptyState
              bare
              title={t('conversationImport.historyEmpty')}
              colorScheme={colorScheme}
              barePadding="sm"
            />
          ) : (
            history.map((h) => (
              <View key={h.id} style={styles.historyRow}>
                <View style={styles.historyMain}>
                  <Text style={styles.historyFile} numberOfLines={1}>
                    {h.fileName || '—'}
                  </Text>
                  {/* error-presentation-exempt: 导入历史记录的解析/失败条数统计，属于历史数据摘要而非请求提示 */}
                  <Text style={styles.rowMeta}>
                    {`${t('conversationImport.historyParsed')} ${h.parsedCount} · ${t(
                      'conversationImport.historyImported',
                    )} ${h.importedCount}${
                      h.failedCount !== undefined
                        ? ` · ${t('conversationImport.failedCountLabel')} ${h.failedCount}`
                        : ''
                    } · ${h.importedAt || '—'}`}
                  </Text>
                  {h.errorMessage ? (
                    /* error-presentation-exempt: 导入历史记录里保存的失败原因原文，属于历史记录数据而非请求提示 */
                    <Text style={styles.rowMeta} numberOfLines={2}>
                      {h.errorMessage}
                    </Text>
                  ) : null}
                </View>
                <Text
                  style={[
                    styles.statusBadge,
                    h.status === 'success'
                      ? styles.statusSuccess
                      : h.status === 'failed'
                        ? styles.statusDanger
                        : styles.statusPartial,
                  ]}
                >
                  {h.statusLabel}
                </Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* 「用场景分析」弹层:按需挂载(analysisTarget 为 null 时不渲染)。
        场景目录 chunk 由弹层内部的动态 import 在挂载后才拉,RN 首屏不等它。
        关闭时清 target —— 留着一个已关闭的目标会让下次开弹窗显示上一个会话的标题。
        source 取**该条目落库时那一份**,不读当前来源选择状态。 */}
      {analysisTarget && onAnalyze && (
        <ImportAnalysisSheet
          visible
          colorScheme={colorScheme}
          t={t}
          source={analysisTarget.source}
          onClose={() => setAnalysisTarget(null)}
          onSubmit={(prompt) => {
            const target = analysisTarget
            setAnalysisTarget(null)
            onAnalyze({
              conversationId: target.conversationId,
              source: target.source,
              prompt,
            })
          }}
        />
      )}
    </>
  )
}

/** 把 unknown 异常收敛成可展示文本(不打印堆栈) */
function toMessage(e: unknown): string {
  return e instanceof Error && e.message ? e.message : String(e)
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    body: {
      paddingHorizontal: rnSpacingFor.pagePadX,
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacingFor.cardGap,
    },
    sectionTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    hint: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    fileLine: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    doneText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.success.deepText,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing.sm,
    },
    cardHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      justifyContent: 'space-between',
    },
    sourceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
    sourceCard: {
      ...cardSurface(tk),
      flexGrow: 1,
      flexBasis: '46%',
      padding: rnSpacing['sm-loose'],
      gap: rnSpacing['2xs'],
    },
    sourceCardActive: { borderColor: tk.stroke.selected, backgroundColor: tk.surface.muted },
    sourceLabel: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
    },
    sourceLabelActive: { color: tk.text.primary },
    sourceHint: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.medium,
    },
    pickButton: {
      gap: rnSpacing['xs-loose'],
    },
    pickButtonText: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    linkText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.success.deepText,
    },
    rowCard: {
      padding: rnSpacing['sm-loose'],
      gap: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: 'transparent',
    },
    rowCardActive: { borderColor: tk.stroke.selected, backgroundColor: tk.surface.muted },
    rowTitleLine: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    rowTitle: {
      flex: 1,
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    rowMeta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    commitButton: {
      gap: rnSpacing['xs-loose'],
    },
    commitButtonText: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    warningBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing['xs-loose'],
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.warning.light,
    },
    warningText: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.warning.amberText,
    },
    historyRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    resultRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
    },
    resultActions: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    resultBtn: {
      gap: rnSpacing.xs,
    },
    resultBtnText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    resultBtnOutlineText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    historyMain: { flex: 1, gap: rnSpacing['2xs'] },
    historyFile: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    statusBadge: {
      ...badgeBox,
      fontSize: rnType.badge.size,
      fontWeight: FONT_WEIGHTS.semibold,
      overflow: 'hidden',
    },
    statusSuccess: { color: tk.success.deepText, backgroundColor: tk.success.light },
    statusPartial: { color: tk.warning.amberText, backgroundColor: tk.warning.light },
    statusDanger: { color: tk.error.onBg, backgroundColor: tk.error.bg },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
