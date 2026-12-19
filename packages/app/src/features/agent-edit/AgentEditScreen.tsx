// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { FieldError } from '../../components/FieldError'
import type { AgentEditScreenProps } from '../../types'

import { STROKE_WIDTH, FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { TextField } from '../../components/TextField'
import { CategoryMenu } from '../../components/category/CategoryMenu'

import { Button, buttonForeground, Switch } from '@ihui/ui-native'
/**
 * Agent 编辑共享屏 — 跨端唯一功能源(props 注入式，业务状态与取数全在宿主 wrapper)。
 *
 * 立因(2026-10-29 P0 跨端对齐):web 有 `/agents/edit/[id]`，RN 端此前只能新建、不能编辑，
 * 而 RN 的 AgentCreateScreen 提交的是 POST /api/agents 另一套契约(model/systemPrompt)，
 * 与 PUT /api/agents/:agentId 的市场形字段集(name/avatar/cover/categoryId/status/price/isFree/sort/remark)
 * **不是同一物** ⇒ 不能给创建屏硬挂 editId 复用，否则会把"编辑"写成"用另一套字段重建"。
 *
 * 字段取舍逐条对齐基准端 apps/web/app/(main)/agents/edit/[id]/PageClient.tsx:79-90 的提交 body:
 * 不承载 workspaceId / skillIds(基准端亦不提交)。分类与状态的候选集由宿主注入
 * (禁在模块求值期调 t，状态标签经 statusKeyOf 折成键名后在渲染处解析)。
 *
 * 安卓返回键:分类/状态下拉统一走 CategoryMenu(dropdown),其弹层自带 onRequestClose。
 */
export type { AgentEditScreenProps }

export function AgentEditScreen({
  t,
  form,
  loading,
  saving,
  error,
  loadError,
  onRetry,
  categories,
  statusOptions,
  statusKeyOf,
  onChange,
  onSubmit,
  onBack,
  colorScheme = 'light',
}: AgentEditScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return (
      <View style={styles.center}>
        <ScreenSkeleton variant="list" count={3} colorScheme={colorScheme} />
      </View>
    )
  }

  if (loadError) {
    return (
      <PageShell
        style={styles.root}
        title={t('agentEdit.title')}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('agentEdit.title')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="agent-edit-hero"
        />
        <View style={styles.center}>
          <ErrorState
            message={loadError}
            onRetry={onRetry}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
          />
        </View>
      </PageShell>
    )
  }

  return (
    <PageShell
      style={styles.root}
      title={t('agentEdit.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('agentEdit.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="agent-edit-hero"
      />
      <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.muted}>{t('agentEdit.subtitle')}</Text>

        <FieldError message={error} colorScheme={colorScheme} />

        <Text style={styles.label}>{t('agentEdit.fieldName')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={form.name}
          onChangeText={(v) => onChange('name', v)}
          placeholder={t('agentEdit.namePlaceholder')}
          placeholderTextColor={tk.text.secondary}
          maxLength={100}
        />

        <Text style={styles.label}>{t('agentEdit.fieldDescription')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={[styles.input, styles.inputMultiline]}
          value={form.description}
          onChangeText={(v) => onChange('description', v)}
          placeholder={t('agentEdit.descPlaceholder')}
          placeholderTextColor={tk.text.secondary}
          multiline
          textAlignVertical="top"
        />

        <Text style={styles.label}>{t('agentEdit.fieldAvatar')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={form.avatar}
          onChangeText={(v) => onChange('avatar', v)}
          placeholder={t('agentEdit.avatarPlaceholder')}
          placeholderTextColor={tk.text.secondary}
          autoCapitalize="none"
        />

        <Text style={styles.label}>{t('agentEdit.fieldCover')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={form.cover}
          onChangeText={(v) => onChange('cover', v)}
          placeholder={t('agentEdit.coverPlaceholder')}
          placeholderTextColor={tk.text.secondary}
          autoCapitalize="none"
        />

        <Text style={styles.label}>{t('agentEdit.fieldCategory')}</Text>
        {/* 分类/状态选择统一走 CategoryMenu 下拉形态(自带触发器+弹层+返回键收口) */}
        <CategoryMenu
          items={categories.map((c) => ({ id: c.id, label: c.name }))}
          selectedId={form.categoryId || null}
          onSelect={(id) => onChange('categoryId', id)}
          placeholder={t('agentEdit.categoryPlaceholder')}
          colorScheme={colorScheme}
          testID="agent-edit-category-dropdown"
        />

        <Text style={styles.label}>{t('agentEdit.fieldStatus')}</Text>
        <CategoryMenu
          items={statusOptions.map((s) => ({ id: s, label: t(statusKeyOf(s)) }))}
          selectedId={form.status}
          onSelect={(id) => onChange('status', id)}
          colorScheme={colorScheme}
          testID="agent-edit-status-dropdown"
        />

        <View style={styles.rowTwo}>
          <View style={styles.rowCell}>
            <Text style={styles.label}>{t('agentEdit.fieldPrice')}</Text>
            <TextField
              colorScheme={colorScheme}
              style={[styles.input, form.isFree ? styles.inputDisabled : null]}
              value={form.price}
              onChangeText={(v) => onChange('price', v)}
              placeholder="0"
              placeholderTextColor={tk.text.secondary}
              keyboardType="numeric"
              editable={!form.isFree}
            />
          </View>
          <View style={styles.rowCell}>
            <Text style={styles.label}>{t('agentEdit.fieldSort')}</Text>
            <TextField
              colorScheme={colorScheme}
              style={styles.input}
              value={form.sort}
              onChangeText={(v) => onChange('sort', v)}
              placeholder="0"
              placeholderTextColor={tk.text.secondary}
              keyboardType="numeric"
            />
          </View>
        </View>

        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>{t('agentEdit.fieldIsFree')}</Text>
          <Switch checked={form.isFree} onCheckedChange={(v) => onChange('isFree', v)} />
        </View>

        <Text style={styles.label}>{t('agentEdit.fieldRemark')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={[styles.input, styles.inputMultiline]}
          value={form.remark}
          onChangeText={(v) => onChange('remark', v)}
          placeholder={t('agentEdit.remarkPlaceholder')}
          placeholderTextColor={tk.text.secondary}
          multiline
          textAlignVertical="top"
        />

        <Button
          variant="default"
          style={[styles.submitBtn, saving ? styles.submitBtnDisabled : null]}
          onPress={onSubmit}
          disabled={saving}
        >
          <Text style={styles.submitBtnText}>
            {saving ? t('agentEdit.saving') : t('common.save')}
          </Text>
        </Button>
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: tk.surface.bg },
    container: { flex: 1, backgroundColor: tk.surface.bg },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: rnSpacing.lg,
      backgroundColor: tk.surface.bg,
    },
    muted: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    label: {
      marginTop: rnSpacing.md,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    input: {
      marginTop: rnSpacing.sm,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      fontSize: rnType.title.size,
      color: tk.text.primary,
      backgroundColor: tk.surface.inputBg,
    },
    inputMultiline: { minHeight: 72, maxHeight: 160 },
    inputDisabled: { opacity: 0.5 },
    rowTwo: { flexDirection: 'row', gap: rnSpacing.sm },
    rowCell: { flex: 1, minWidth: 140 },
    toggleRow: {
      marginTop: rnSpacing.md,
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      backgroundColor: tk.surface.card,
    },
    toggleLabel: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.primary,
    },
    submitBtn: {
      marginTop: rnSpacing.xl,
    },
    submitBtnDisabled: { opacity: 0.5 },
    submitBtnText: {
      color: buttonForeground(tk, 'primary'),
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
