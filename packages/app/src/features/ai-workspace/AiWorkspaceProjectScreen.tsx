// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import {
  Calendar,
  CheckCircle2,
  FileText,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react-native'
import { ICON_SIZES, FONT_WEIGHTS, rnSpacing, rnType, rnSpacingFor } from '@ihui/design-tokens'
import type {
  AiWorkspaceConvertResult,
  AiWorkspaceFile,
  AiWorkspaceMember,
  AiWorkspaceProject,
  AiWorkspaceProjectScreenProps,
  AiWorkspaceTask,
} from '@ihui/types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { PageShell } from '../../components/PageShell'
import { CloseButton, badgeBox, cardSurface, buttonForeground, Button } from '@ihui/ui-native'
import { formatDateYmd } from '@ihui/shared/utils/date-utils'
import { formatFileSize as formatFileSizeShared } from '@ihui/shared/utils/format'
import { EDITABLE_COPY_TARGET_EXTS, fileExtOf } from '@ihui/shared/utils'
export type { AiWorkspaceConvertResult, AiWorkspaceFile, AiWorkspaceMember, AiWorkspaceProject }

/** ISO → `YYYY-MM-DD`（与 KnowledgeEntryReadingScreen 的 formatDate 同口径，RN 端统一短日期） */

/** 字节 → 人类可读（web FileList 显示格式化后的大小，这里同口径，>1MB 保留一位小数） */
function formatSize(bytes?: number | null): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return '-'
  return formatFileSizeShared(bytes)
}

/**
 * AiWorkspaceProjectScreen AI 工作台项目详情屏（共享层）
 *
 * 2026-10-28 补屏立，承载 web `/workspace/[id]`
 * （apps/web/app/(main)/workspace/[id]/PageClient.tsx）：
 * - 结构：顶栏（返回 / 标题）→ 项目头（名称 + 描述 + 文件数/成员数/更新时间）
 *   → 成员卡 → 任务卡 → 文件卡（上传 / 逐行转 Markdown、转可编辑副本、删除）→ 转换结果卡
 * - 平台无关：取数、上传选择器、二次确认、转换结果的生命周期全在 wrapper；
 *   本屏只吃 props + 触发回调（与 AgentEditScreen 同一「受控屏幕」口径）
 * - 成员 / 任务后端无端点（见 @ihui/types/ai-workspace.ts 头注）：数组为空即渲染空态，
 *   绝不拿 web 的 `AI_MOCK` 假任务充数
 * - 文件下载：web 走 blob + a[download]，RN 需落盘后再分享，本屏不承诺下载能力，
 *   只保留上传 / 删除 / 转 Markdown 三个真有人调的动作
 * - 样式：getTokens(colorScheme) 语义 token，零 hex，间距走 rnSpacing/rnType/rnRadius
 * - i18n：`aiWorkspace.*` 新增 + 复用 `common.back` / `common.retry` / `common.delete` / `common.close`
 */
export function AiWorkspaceProjectScreen({
  t,
  project,
  members = [],
  tasks = [],
  files = [],
  loading,
  error,
  filesLoading = false,
  filesError = '',
  uploading = false,
  uploadError = '',
  uploadExtra = null,
  deleteError = '',
  removingFileId = null,
  convertingFileId = null,
  convertError = '',
  convertResult = null,
  onBack,
  onRetry,
  onRetryFiles,
  onUpload,
  onRemove,
  onConvert,
  onPreviewOfficeFile,
  onConvertEditableCopy,
  editableCopyFileId = null,
  editableCopyError = '',
  onCreateOfficeFile,
  onCloseConvertResult,
  colorScheme = 'light',
}: AiWorkspaceProjectScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading && !project) {
    return (
      <PageShell
        style={styles.container}
        onBack={onBack}
        backLabel={t('common.back')}
        title={t('aiWorkspace.title')}
        actions={<View style={styles.headerSpacer} />}
        colorScheme={colorScheme}
      >
        <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
      </PageShell>
    )
  }

  if (error && !project) {
    return (
      <PageShell
        style={styles.container}
        onBack={onBack}
        backLabel={t('common.back')}
        title={t('aiWorkspace.title')}
        actions={<View style={styles.headerSpacer} />}
        colorScheme={colorScheme}
      >
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      </PageShell>
    )
  }

  if (!project) {
    return (
      <PageShell
        style={styles.container}
        onBack={onBack}
        backLabel={t('common.back')}
        title={t('aiWorkspace.title')}
        actions={<View style={styles.headerSpacer} />}
        colorScheme={colorScheme}
      >
        <ErrorState
          message={t('aiWorkspace.notFound')}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      </PageShell>
    )
  }

  const fileCount = project.fileCount ?? files.length
  const memberCount = project.memberCount ?? members.length

  return (
    <PageShell
      style={styles.container}
      onBack={onBack}
      backLabel={t('common.back')}
      title={t('aiWorkspace.title')}
      actions={<View style={styles.headerSpacer} />}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* 项目头 —— 对齐 web ProjectHeader（名称 + 描述，描述空则回退到「项目描述」） */}
        <View style={styles.projectCard}>
          <Text style={styles.projectName}>{project.name}</Text>
          <Text style={styles.projectDesc}>
            {project.description || t('aiWorkspace.noDescription')}
          </Text>
          <View style={styles.metaRow}>
            <View style={styles.metaInline}>
              <FileText size={ICON_SIZES.sm} color={tk.text.secondary} strokeWidth={2} />
              <Text style={styles.metaText}>
                {t('aiWorkspace.fileCount', { count: fileCount })}
              </Text>
            </View>
            <View style={styles.metaInline}>
              <Users size={ICON_SIZES.sm} color={tk.text.secondary} strokeWidth={2} />
              <Text style={styles.metaText}>
                {t('aiWorkspace.memberCount', { count: memberCount })}
              </Text>
            </View>
            <View style={styles.metaInline}>
              <Calendar size={ICON_SIZES.sm} color={tk.text.secondary} strokeWidth={2} />
              <Text style={styles.metaText}>{formatDateYmd(project.updatedAt)}</Text>
            </View>
          </View>
        </View>

        {/* 成员 —— 后端无端点，空数组即空态；不编造成员 */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHead}>
            <Users size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
            <Text style={styles.sectionTitle}>{t('aiWorkspace.members')}</Text>
            <Text style={styles.sectionCount}>({members.length})</Text>
          </View>
          {members.length === 0 ? (
            <EmptyState
              bare
              bareSize="body"
              barePadding="none"
              colorScheme={colorScheme}
              title={t('aiWorkspace.emptyMembers')}
            />
          ) : (
            members.map((member: AiWorkspaceMember) => (
              <View key={member.id} style={styles.row}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {member.name || member.id}
                </Text>
                {member.role ? <Text style={styles.rowMeta}>{member.role}</Text> : null}
              </View>
            ))
          )}
        </View>

        {/* 任务 —— 由宿主注入真实任务数据，不传则显示空态 */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHead}>
            <CheckCircle2 size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
            <Text style={styles.sectionTitle}>{t('aiWorkspace.tasks')}</Text>
            <Text style={styles.sectionCount}>({tasks.length})</Text>
          </View>
          {tasks.length === 0 ? (
            <EmptyState
              bare
              bareSize="body"
              barePadding="none"
              colorScheme={colorScheme}
              title={t('aiWorkspace.emptyTasks')}
            />
          ) : (
            tasks.map((task: AiWorkspaceTask) => (
              <View key={task.id} style={styles.row}>
                <Text style={styles.rowTitle} numberOfLines={2}>
                  {task.title || task.id}
                </Text>
                <View style={styles.rowBadges}>
                  {task.status ? <Text style={styles.badge}>{task.status}</Text> : null}
                  {task.priority ? <Text style={styles.badge}>{task.priority}</Text> : null}
                  {task.assignee ? <Text style={styles.rowMeta}>{task.assignee}</Text> : null}
                </View>
              </View>
            ))
          )}
        </View>

        {/* 文件 —— web FilesSection：上传区 + 错误行 + 文件列表（转 Markdown / 删除） */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHead}>
            <FileText size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
            <Text style={styles.sectionTitle}>{t('aiWorkspace.files')}</Text>
            <Text style={styles.sectionCount}>({files.length})</Text>
          </View>

          {onUpload ? (
            <Button
              variant="default"
              size="default"
              style={[styles.uploadBtn, uploading ? styles.btnDisabled : null]}
              onPress={onUpload}
              disabled={uploading}
            >
              <Upload size={ICON_SIZES.md} color={tk.brand.ctaForeground} strokeWidth={2} />
              <Text style={styles.uploadBtnText}>
                {uploading ? t('aiWorkspace.uploading') : t('aiWorkspace.upload')}
              </Text>
            </Button>
          ) : null}

          {onCreateOfficeFile ? (
            <View style={styles.fileActions}>
              {(
                [
                  { kind: 'mindnote', labelKey: 'aiWorkspace.mindnote' },
                  { kind: 'board', labelKey: 'aiWorkspace.board' },
                  { kind: 'ibase', labelKey: 'aiWorkspace.ibase' },
                ] as const
              ).map((item) => (
                <Button
                  key={item.kind}
                  variant="outline"
                  size="sm"
                  style={styles.actionBtn}
                  onPress={() => onCreateOfficeFile(item.kind)}
                  disabled={uploading}
                >
                  <Text style={styles.actionBtnText}>{'＋ ' + t(item.labelKey)}</Text>
                </Button>
              ))}
            </View>
          ) : null}

          <ErrorToast message={uploadError} />
          <ErrorToast message={deleteError} />
          <ErrorToast message={convertError} />
          <ErrorToast message={editableCopyError} />
          {uploadExtra ? <View style={styles.uploadPlanExtra}>{uploadExtra}</View> : null}

          {filesError ? (
            <ErrorState
              dense
              message={filesError}
              onRetry={onRetryFiles}
              retryLabel={t('common.retry')}
              colorScheme={colorScheme}
            />
          ) : filesLoading ? (
            <Text style={styles.loadingText}>{t('common.loading')}</Text>
          ) : files.length === 0 ? (
            <EmptyState
              bare
              bareSize="body"
              barePadding="none"
              colorScheme={colorScheme}
              title={t('aiWorkspace.emptyFiles')}
            />
          ) : (
            files.map((file: AiWorkspaceFile) => {
              const converting = convertingFileId === file.id
              const removing = removingFileId === file.id
              const editableCopying = editableCopyFileId === file.id
              const busy = converting || removing || editableCopying
              const editableTargetExt = onConvertEditableCopy
                ? EDITABLE_COPY_TARGET_EXTS.get(fileExtOf(file.name))
                : undefined
              return (
                <View key={file.id} style={styles.fileRow}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {file.name || file.id}
                  </Text>
                  <Text style={styles.rowMeta}>
                    {formatSize(file.size)} · {formatDateYmd(file.createdAt)}
                  </Text>
                  <View style={styles.fileActions}>
                    {/* 只读预览入口：自研档(imind/iboard/ibase) + RN 只读预览承接的 docx/pptx/xlsx */}
                    {onPreviewOfficeFile && /\.(imind|iboard|ibase|docx|pptx|xlsx)$/i.test(file.name) ? (
                      <Button
                        variant="outline"
                        size="sm"
                        style={[styles.actionBtn, busy ? styles.btnDisabled : null]}
                        onPress={() => onPreviewOfficeFile(file)}
                        disabled={busy}
                      >
                        <Text style={styles.actionBtnText}>{t('aiWorkspace.preview')}</Text>
                      </Button>
                    ) : null}
                    {onConvertEditableCopy && editableTargetExt ? (
                      <Button
                        variant="outline"
                        size="sm"
                        style={[styles.actionBtn, busy ? styles.btnDisabled : null]}
                        onPress={() => onConvertEditableCopy(file)}
                        disabled={busy}
                      >
                        <Text style={styles.actionBtnText}>
                          {editableCopying
                            ? t('aiWorkspace.officeEditableCopyConverting')
                            : t('aiWorkspace.officeEditableCopyButton')}
                        </Text>
                      </Button>
                    ) : null}
                    {onConvert ? (
                      <Button
                        variant="outline"
                        size="sm"
                        style={[styles.actionBtn, busy ? styles.btnDisabled : null]}
                        onPress={() => onConvert(file)}
                        disabled={busy}
                      >
                        <Sparkles size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
                        <Text style={styles.actionBtnText}>
                          {converting
                            ? t('aiWorkspace.converting')
                            : t('aiWorkspace.convertToMarkdown')}
                        </Text>
                      </Button>
                    ) : null}
                    {onRemove ? (
                      <Button
                        variant="outline"
                        size="sm"
                        style={[styles.actionBtn, busy ? styles.btnDisabled : null]}
                        onPress={() => onRemove(file)}
                        disabled={busy}
                      >
                        <Trash2 size={ICON_SIZES.md} color={tk.error.onBg} strokeWidth={2} />
                        <Text style={[styles.actionBtnText, styles.actionBtnDanger]}>
                          {removing ? t('aiWorkspace.removing') : t('common.delete')}
                        </Text>
                      </Button>
                    ) : null}
                  </View>
                  {onConvertEditableCopy && editableTargetExt ? (
                    <Text style={styles.rowMeta} numberOfLines={1}>
                      {t('aiWorkspace.officeEditableCopyHint')}
                    </Text>
                  ) : null}
                </View>
              )
            })
          )}
        </View>

        {/* 转换结果 —— web 用弹窗（MarkdownResultDialog），RN 落到同屏卡片，长按可复制 */}
        {convertResult ? (
          <View style={styles.sectionCard}>
            <View style={styles.sectionHead}>
              <Sparkles size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
              <Text style={styles.sectionTitle} numberOfLines={1}>
                {t('aiWorkspace.convertResult')}
              </Text>
              {onCloseConvertResult ? (
                <CloseButton
                  style={styles.closeBtn}
                  onPress={onCloseConvertResult}
                  accessibilityLabel={t('common.close')}
                />
              ) : null}
            </View>
            <Text style={styles.convertFileName} numberOfLines={1}>
              {convertResult.fileName}
            </Text>
            <Text style={styles.convertBody} selectable>
              {convertResult.markdown || t('aiWorkspace.convertEmpty')}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    },
    /* 顶部导航行 */
    headerSpacer: {
      width: rnSpacing['3xl'],
    },
    scroll: {
      paddingBottom: rnSpacingFor.pageBottom,
    },
    /* 项目头 */
    projectCard: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
      gap: rnSpacing.xs,
    },
    projectName: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    projectDesc: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    metaRow: {
      marginTop: rnSpacing.xs,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.md,
    },
    metaInline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    metaText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    /* 通用卡片区 */
    sectionCard: {
      ...cardSurface(tk),
      marginTop: rnSpacingFor.cardGap,
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    sectionTitle: {
      flexShrink: 1,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    sectionCount: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    loadingText: {
      fontSize: rnType.label.size,
      color: tk.text.medium,
    },
    row: {
      gap: rnSpacing.xs,
      /* 行间分隔靠间距,不用单边描边(AGENTS §4 禁分割线) */
      paddingTop: rnSpacing.sm,
    },
    rowTitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    rowMeta: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    rowBadges: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    badge: {
      ...badgeBox,
      backgroundColor: tk.surface.card,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.brandAccent.deep,
    },
    /* 上传 */
    uploadBtn: {},
    uploadBtnText: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    btnDisabled: {
      opacity: 0.5,
    },
    /* 上传失败修复计划插槽（非错误条，成功后仍展示回执） */
    uploadPlanExtra: {
      marginTop: rnSpacing.sm,
    },
    /* 文件行 */
    fileRow: {
      gap: rnSpacing.xs,
      /* 同上:间距代替行间线 */
      paddingTop: rnSpacing.md,
    },
    fileActions: {
      marginTop: rnSpacing.xs,
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
    },
    actionBtn: {},
    actionBtnText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    actionBtnDanger: {
      color: tk.error.onBg,
    },
    /* 转换结果 */
    closeBtn: {
      marginLeft: 'auto',
    },
    convertFileName: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    convertBody: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.primary,
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
