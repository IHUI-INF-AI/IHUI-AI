// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { AppImage, Button } from '@ihui/ui-native'
import { getTokens, tokens as baseTokens, type AppThemeTokens } from '../../theme/tokens'
import { CategoryMenu } from '../../components/category/CategoryMenu'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'

import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnControlHeight,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { LabeledField } from '../../components/LabeledField'
import type { TFunction } from '../../types'
import type { StudyCategory, StudyPublishScreenProps } from '@ihui/types'
import { X as CloseIcon } from 'lucide-react-native'
export type { StudyCategory, StudyPublishScreenProps }

/** 课程分类(共享层简化类型,对齐 @ihui/types CourseCategory) */

/** 课程阶段选项 */

/** StudyPublishScreen props(平台无关,wrapper 注入数据+回调) */

const STAGE_LABEL_KEYS: Record<number, string> = {
  0: 'studyPublish.stages.rookie',
  1: 'studyPublish.stages.advanced',
  2: 'studyPublish.stages.expert',
}
const STAGE_IDS = [0, 1, 2] as const

function CoverPicker({
  t,
  label,
  uri,
  onPick,
  onClear,
  colorScheme,
}: {
  t: TFunction
  label: string
  uri: string
  onPick: () => void
  onClear: () => void
  colorScheme: 'light' | 'dark'
}) {
  const tk = getTokens(colorScheme)
  const fieldStyles = useMemo(() => createFieldStyles(tk), [tk])
  const coverStyles = useMemo(() => createCoverStyles(tk), [tk])
  if (uri) {
    return (
      <View style={fieldStyles.wrap}>
        <Text style={fieldStyles.label}>{label}</Text>
        <View style={coverStyles.previewWrap}>
          <AppImage source={{ uri }} style={coverStyles.preview} resizeMode="cover" />
          {/* 封面删除钮是绝对定位的定尺寸小圆盒,且盒上有底色/圆角 —— 属「整盒下移」那一档:
              外层只承接定位与尺寸这几条纯布局档(命中区与位置一分不动),底色/圆角/居中连盒
              一起下移到子 View 的数组形态上,并按外层定尺寸撑满,画出来的圆与改前逐像素同位。 */}
          <Button
            variant="overlay"
            size="mini"
            style={coverStyles.clearHit}
            onPress={onClear}
            accessibilityRole="button"
            accessibilityLabel={t('studyPublish.removeLabel', { label })}
          >
            <CloseIcon size={ICON_SIZES.sm} color={baseTokens.surface.light} />
          </Button>
        </View>
      </View>
    )
  }

  return (
    <View style={fieldStyles.wrap}>
      <Text style={fieldStyles.label}>{label}</Text>
      {/* 上传占位盒带虚线描边与底色 —— 属「整盒下移」那一档:函数形态的 style 落在 Pressable 上会被
          cssInterop 整份丢掉,盒子留外层又会把描边挤到 padding 内圈,所以外层只承接点击与无障碍语义,
          盒子(含按压态)下移到子 View 的数组形态上,并用撑满档把父级 stretch 给的整行宽还给盒子。 */}
      <View style={[coverStyles.boxFace, coverStyles.box]}>
        <Button
          variant="ghost"
          style={coverStyles.boxBtn}
          onPress={onPick}
          accessibilityLabel={label}
        >
          <Text style={coverStyles.icon}>+</Text>
          <Text style={coverStyles.hint}>{t('studyPublish.uploadHint')}</Text>
        </Button>
      </View>
    </View>
  )
}

function VideoPicker({
  t,
  uri,
  onPick,
  onClear,
  colorScheme,
}: {
  t: TFunction
  uri: string
  onPick: () => void
  onClear: () => void
  colorScheme: 'light' | 'dark'
}) {
  const tk = getTokens(colorScheme)
  const fieldStyles = useMemo(() => createFieldStyles(tk), [tk])
  const coverStyles = useMemo(() => createCoverStyles(tk), [tk])
  if (uri) {
    return (
      <View style={fieldStyles.wrap}>
        <Text style={fieldStyles.label}>{t('studyPublish.videoPreview')}</Text>
        <View style={coverStyles.previewWrap}>
          <View style={coverStyles.preview} />
          {/* 同上(封面那处关闭钮):定尺寸圆盒整盒下移,外层只留定位与尺寸。 */}
          <Button
            variant="overlay"
            size="mini"
            style={coverStyles.clearHit}
            onPress={onClear}
            accessibilityRole="button"
            accessibilityLabel={t('studyPublish.removeVideo')}
          >
            <CloseIcon size={ICON_SIZES.sm} color={baseTokens.surface.light} />
          </Button>
        </View>
      </View>
    )
  }

  return (
    <View style={fieldStyles.wrap}>
      <Text style={fieldStyles.label}>{t('studyPublish.videoLabel')}</Text>
      {/* 与封面上传那一处同型:整盒下移 + 撑满档保持整行宽(见封面处的说明)。 */}
      <View style={[coverStyles.boxFace, coverStyles.box]}>
        <Button
          variant="ghost"
          style={coverStyles.boxBtn}
          onPress={onPick}
          accessibilityLabel={t('studyPublish.selectVideo')}
        >
          <Text style={coverStyles.icon}>+</Text>
          <Text style={coverStyles.hint}>{t('studyPublish.uploadVideoHint')}</Text>
        </Button>
      </View>
    </View>
  )
}

function CategoryPicker({
  t,
  title,
  options,
  selectedId,
  onSelect,
  loading,
  colorScheme,
  askAiLabel,
  onAskAi,
}: {
  t: TFunction
  title: string
  options: readonly StudyCategory[]
  selectedId: string
  onSelect: (id: string) => void
  loading: boolean
  colorScheme: 'light' | 'dark'
  askAiLabel?: string
  onAskAi?: () => void
}) {
  const tk = getTokens(colorScheme)
  const fieldStyles = useMemo(() => createFieldStyles(tk), [tk])
  return (
    <View style={fieldStyles.wrap}>
      <Text style={fieldStyles.label}>{title}</Text>
      {loading ? (
        <ScreenSkeleton variant="list" count={1} colorScheme={colorScheme} />
      ) : options.length === 0 ? (
        <EmptyState
          dense
          title={t('studyPublish.noTracks')}
          askAiLabel={onAskAi && askAiLabel ? askAiLabel : false}
          onAskAi={onAskAi}
          colorScheme={colorScheme}
        />
      ) : (
        <CategoryMenu
          items={options.map((o) => ({ id: o.id, label: o.name }))}
          selectedId={selectedId}
          onSelect={onSelect}
          colorScheme={colorScheme}
        />
      )}
    </View>
  )
}

function StagePicker({
  t,
  selected,
  onSelect,
  colorScheme,
}: {
  t: TFunction
  selected: number
  onSelect: (id: number) => void
  colorScheme: 'light' | 'dark'
}) {
  const tk = getTokens(colorScheme)
  const fieldStyles = useMemo(() => createFieldStyles(tk), [tk])
  return (
    <View style={fieldStyles.wrap}>
      <Text style={fieldStyles.label}>{t('studyPublish.stageLabel')}</Text>
      <CategoryMenu
        items={STAGE_IDS.map((id) => ({
          id: String(id),
          label: t(STAGE_LABEL_KEYS[id] ?? String(id)),
        }))}
        selectedId={String(selected)}
        onSelect={(id) => onSelect(Number(id))}
        colorScheme={colorScheme}
      />
    </View>
  )
}

function SubmitButton({
  label,
  onPress,
  loading,
}: {
  label: string
  onPress: () => void
  loading: boolean
}) {
  return (
    <Button
      style={{ marginTop: rnSpacing.sm, width: '100%' }}
      onPress={onPress}
      disabled={loading}
      loading={loading}
      accessibilityLabel={label}
    >
      {label}
    </Button>
  )
}

function GroupForm({
  t,
  title,
  content,
  category,
  stage,
  coverUri,
  categories,
  loadingCategories,
  colorScheme,
  submitting,
  onTitleChange,
  onContentChange,
  onCategoryChange,
  onStageChange,
  onCoverPick,
  onCoverClear,
  onSubmit,
  askAiLabel,
  onAskAi,
}: {
  t: TFunction
  title: string
  content: string
  category: string
  stage: number
  coverUri: string
  categories: readonly StudyCategory[]
  loadingCategories: boolean
  colorScheme: 'light' | 'dark'
  submitting: boolean
  onTitleChange: (v: string) => void
  onContentChange: (v: string) => void
  onCategoryChange: (v: string) => void
  onStageChange: (v: number) => void
  onCoverPick: () => void
  onCoverClear: () => void
  onSubmit: () => void
  askAiLabel?: string
  onAskAi?: () => void
}) {
  return (
    <ScrollView style={formStyles.scroll} contentContainerStyle={formStyles.content}>
      <CoverPicker
        t={t}
        label={t('studyPublish.cover')}
        uri={coverUri}
        onPick={onCoverPick}
        onClear={onCoverClear}
        colorScheme={colorScheme}
      />
      <LabeledField
        label={t('studyPublish.groupTitleLabel')}
        value={title}
        onChangeText={onTitleChange}
        placeholder={t('studyPublish.groupTitlePlaceholder')}
        colorScheme={colorScheme}
      />
      <LabeledField
        multiline
        label={t('studyPublish.groupDescLabel')}
        value={content}
        onChangeText={onContentChange}
        placeholder={t('studyPublish.groupDescPlaceholder')}
        colorScheme={colorScheme}
      />
      <CategoryPicker
        t={t}
        title={t('studyPublish.groupTrackLabel')}
        options={categories}
        selectedId={category}
        onSelect={onCategoryChange}
        loading={loadingCategories}
        colorScheme={colorScheme}
        askAiLabel={askAiLabel}
        onAskAi={onAskAi}
      />
      <StagePicker t={t} selected={stage} onSelect={onStageChange} colorScheme={colorScheme} />
      <SubmitButton label={t('studyPublish.submit')} onPress={onSubmit} loading={submitting} />
    </ScrollView>
  )
}

function VideoForm({
  t,
  title,
  content,
  agent,
  remark,
  coverUri,
  videoUri,
  colorScheme,
  submitting,
  onTitleChange,
  onContentChange,
  onAgentChange,
  onRemarkChange,
  onCoverPick,
  onCoverClear,
  onVideoPick,
  onVideoClear,
  onSubmit,
}: {
  t: TFunction
  title: string
  content: string
  agent: string
  remark: string
  coverUri: string
  videoUri: string
  colorScheme: 'light' | 'dark'
  submitting: boolean
  onTitleChange: (v: string) => void
  onContentChange: (v: string) => void
  onAgentChange: (v: string) => void
  onRemarkChange: (v: string) => void
  onCoverPick: () => void
  onCoverClear: () => void
  onVideoPick: () => void
  onVideoClear: () => void
  onSubmit: () => void
}) {
  return (
    <ScrollView style={formStyles.scroll} contentContainerStyle={formStyles.content}>
      <CoverPicker
        t={t}
        label={t('studyPublish.cover')}
        uri={coverUri}
        onPick={onCoverPick}
        onClear={onCoverClear}
        colorScheme={colorScheme}
      />
      <VideoPicker
        t={t}
        uri={videoUri}
        onPick={onVideoPick}
        onClear={onVideoClear}
        colorScheme={colorScheme}
      />
      <LabeledField
        label={t('studyPublish.videoTitleLabel')}
        value={title}
        onChangeText={onTitleChange}
        placeholder={t('studyPublish.videoTitlePlaceholder')}
        colorScheme={colorScheme}
      />
      <LabeledField
        multiline
        label={t('studyPublish.videoDescLabel')}
        value={content}
        onChangeText={onContentChange}
        placeholder={t('studyPublish.videoDescPlaceholder')}
        colorScheme={colorScheme}
      />
      <LabeledField
        label={t('studyPublish.agentLabel')}
        value={agent}
        onChangeText={onAgentChange}
        // search-exempt: 发布表单的带 label 字段(LabeledField 统一承载),不是搜索井——换 SearchInput 会拆掉 label 布局
        placeholder={t('studyPublish.agentPlaceholder')}
        colorScheme={colorScheme}
      />
      <LabeledField
        multiline
        label={t('studyPublish.remarkLabel')}
        value={remark}
        onChangeText={onRemarkChange}
        placeholder={t('studyPublish.remarkPlaceholder')}
        colorScheme={colorScheme}
      />
      <SubmitButton label={t('studyPublish.submit')} onPress={onSubmit} loading={submitting} />
    </ScrollView>
  )
}

/**
 * 课程发布共享屏 — props 注入式跨端组件(纯 UI,不依赖平台 API)。
 *
 * 页头归属(2026-09-27,双层页头收敛,同 SettingsScreen 先例):本组件**不渲染内置页头/返回键**,
 * 页头(标题 + 返回)由宿主 NavBar 提供 —— RN 端生产页(apps/mobile-rn/src/screens/StudyPublishScreen.tsx)
 * 渲染 NavBar(标题按 mode 取「发布课程合集/发布视频」,比组件内写死一档更准)。此前组件自带
 * BackChevron + 标题,与宿主 NavBar 同屏两条返回键两个标题(守门 145 DH2 判定型)。
 * onBack 仍留在 props 契约中(可选成员),运行时不再消费。
 */
export function StudyPublishScreen({
  t,
  colorScheme = 'light',
  mode,
  onModeChange,
  groupTitle,
  groupContent,
  groupCategory,
  groupStage,
  groupCoverUri,
  groupCategories,
  groupLoadingCategories,
  onGroupTitleChange,
  onGroupContentChange,
  onGroupCategoryChange,
  onGroupStageChange,
  onGroupCoverPick,
  onGroupCoverClear,
  onGroupSubmit,
  videoTitle,
  videoContent,
  videoAgent,
  videoRemark,
  videoCoverUri,
  videoUri,
  onVideoTitleChange,
  onVideoContentChange,
  onVideoAgentChange,
  onVideoRemarkChange,
  onVideoCoverPick,
  onVideoCoverClear,
  onVideoPick,
  onVideoClear,
  onVideoSubmit,
  submitting,
  askAiLabel,
  onAskAi,
}: StudyPublishScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <View style={styles.root}>
      {/* 合集/视频发布形态切换走全仓唯一分段页签 */}
      <SegmentedTabs
        testID="study-publish-mode-switch"
        colorScheme={colorScheme}
        value={mode}
        onChange={(id) => onModeChange(id as 'group' | 'video')}
        style={styles.tabSwitch}
        items={[
          { id: 'group', label: t('studyPublish.tabGroup') },
          { id: 'video', label: t('studyPublish.tabVideo') },
        ]}
      />
      {mode === 'group' ? (
        <GroupForm
          t={t}
          title={groupTitle}
          content={groupContent}
          category={groupCategory}
          stage={groupStage}
          coverUri={groupCoverUri}
          categories={groupCategories}
          loadingCategories={groupLoadingCategories}
          colorScheme={colorScheme}
          submitting={submitting}
          onTitleChange={onGroupTitleChange}
          onContentChange={onGroupContentChange}
          onCategoryChange={onGroupCategoryChange}
          onStageChange={onGroupStageChange}
          onCoverPick={onGroupCoverPick}
          onCoverClear={onGroupCoverClear}
          onSubmit={onGroupSubmit}
          askAiLabel={askAiLabel}
          onAskAi={onAskAi}
        />
      ) : (
        <VideoForm
          t={t}
          title={videoTitle}
          content={videoContent}
          agent={videoAgent}
          remark={videoRemark}
          coverUri={videoCoverUri}
          videoUri={videoUri}
          colorScheme={colorScheme}
          submitting={submitting}
          onTitleChange={onVideoTitleChange}
          onContentChange={onVideoContentChange}
          onAgentChange={onVideoAgentChange}
          onRemarkChange={onVideoRemarkChange}
          onCoverPick={onVideoCoverPick}
          onCoverClear={onVideoCoverClear}
          onVideoPick={onVideoPick}
          onVideoClear={onVideoClear}
          onSubmit={onVideoSubmit}
        />
      )}
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: tk.surface.bg },
    tabSwitch: { marginHorizontal: rnSpacingFor.pagePadX, marginVertical: rnSpacing.md },
  })
}

const formStyles = StyleSheet.create({
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: rnSpacingFor.pagePadX,
    paddingTop: rnSpacingFor.pagePadTop,
    gap: rnSpacing['md-loose'],
    paddingBottom: rnSpacingFor.pageBottom,
  },
})

// 以下四个 StyleSheet 均含主题色,不能模块级锁浅色:按当前 colorScheme 的 tokens 动态创建(组件内 useMemo)。
function createFieldStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    wrap: { gap: rnSpacing['xs-loose'] },
    label: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    input: {
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      borderRadius: rnRadiusFor.control,
      height: rnControlHeight.touch,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['sm-loose'],
      fontSize: rnType.title.size,
      color: tk.text.primary,
      backgroundColor: tk.surface.inputBg,
    },
    textarea: {
      minHeight: rnSpacing['2xs'] * 40,
    },
  })
}

function createCoverStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    // 上传占位盒下移到子 View 后用这一档取回原来由父级 stretch 给出的整行宽;不是新的尺寸档。
    boxFace: { width: '100%' },
    box: {
      height: rnSpacing['2xs'] * 60,
      borderRadius: rnRadiusFor.panel,
      borderWidth: STROKE_WIDTH.base,
      borderColor: 'transparent',
      borderStyle: 'dashed',
      backgroundColor: tk.surface.card,
    },
    boxBtn: {
      flex: 1,
      alignSelf: 'stretch',
      gap: rnSpacing['xs-loose'],
    },
    previewWrap: {
      position: 'relative',
      borderRadius: rnRadiusFor.panel,
      overflow: 'hidden',
    },
    preview: {
      width: '100%',
      height: rnSpacing['2xs'] * 60,
      borderRadius: rnRadiusFor.panel,
    },
    // 关闭钮:绝对定位定尺寸盒 + 共享 Button overlay 变体(半透明黑底/白描边/白图标),
    // 只留定位与 24×24 尺寸,形状由唯一基座给。
    clearHit: {
      position: 'absolute',
      top: rnSpacing.xs,
      right: rnSpacing.xs,
      width: rnSpacing['2xl'],
      height: rnSpacing['2xl'],
      paddingHorizontal: 0,
    },
    // 蒙层恒为深色半透明,其上的关闭符两主题都用白色(base=不随主题翻转的浅色档,同 SearchInput 先例)
    icon: {
      fontSize: ICON_SIZES['3xl'],
      lineHeight: rnType.displayXl.lineHeight,
      color: tk.text.medium,
    },
    hint: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight, color: tk.text.medium },
  })
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
