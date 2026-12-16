// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { Users } from 'lucide-react-native'
import type { TFunction } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnControlHeight,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { TextField } from '../../components/TextField'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { ErrorToast } from '../../components/ErrorToast'
import { EmptyState } from '../../components/ScreenStates'

import { cardSurface, Button, buttonForeground, Loading, Refreshable } from '@ihui/ui-native'
/** 新建团队表单(对齐 web page.tsx 的 name/slug/description 三字段)。 */
export interface TeamCreateForm {
  name: string
  slug: string
  description: string
}

/** 团队列表卡片行(日期已由 wrapper 格式化,共享屏只渲染)。 */
export interface TeamCardItem {
  id: string
  name: string
  slug: string
  description: string
  memberCount: number
  createdAt: string
}

export interface TeamsScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  loading: boolean
  refreshing?: boolean
  error?: string | null
  teams: TeamCardItem[]
  onRefresh: () => void
  onEnterTeam: (teamId: string) => void
  createOpen: boolean
  onCreateOpenChange: (open: boolean) => void
  form: TeamCreateForm
  onFormChange: (patch: Partial<TeamCreateForm>) => void
  formError?: string | null
  creating?: boolean
  onCreate: () => void
  /**
   * 卡片列数。移动端不传（1 列单排）；
   * Web 端传 3 对齐原页面的 sm:2 / lg:3 网格。
   */
  numColumns?: number
  /** Web 承载器自带页头时置真,屏不画返回键与标题(2026-12-07 收编)。 */
  hideHeader?: boolean
  /** Web 承载器自带页面底色时置真:屏不铺 surface.bg,让宿主白底透出来(2026-12-07 逐像素收尾)。 */
  hideBackground?: boolean
  /** Web 承载器把「新建团队」按钮画在页头右侧时置真,屏内不再渲染 actionRow(2026-12-07 逐像素收尾)。 */
  hideActionRow?: boolean
}

/**
 * 协作团队列表共享屏 — props 注入式跨端组件(对齐 web apps/web/app/(main)/teams/)
 *
 * 平台无关:渲染 header + 新建团队表单(折叠) + 团队卡片 FlatList(下拉刷新)。
 * 平台特定(取数 / 导航 / 日期格式化)由 wrapper 通过 props 注入。
 * 注意:与 features/team(分销团友)同名不同域,本屏承载的是协作团队(/api/teams)。
 */
export function TeamsScreen({
  t,
  onBack,
  loading,
  refreshing = false,
  error = null,
  teams,
  onRefresh,
  onEnterTeam,
  createOpen,
  onCreateOpenChange,
  form,
  onFormChange,
  formError = null,
  creating = false,
  onCreate,
  numColumns = 1,
  colorScheme = 'light',
  hideHeader = false,
  hideBackground = false,
  hideActionRow = false,
}: TeamsScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PageShell
      style={[styles.container, hideBackground && styles.bgTransparent]}
      hideHeader={hideHeader}
      title={t('teamsPage.title')}
      onBack={onBack}
      subtitle={t('teamsPage.subtitle')}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('teamsPage.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="teams-hero"
      />
      {hideActionRow ? null : (
        <View style={styles.actionRow}>
          <Button size="lg" style={styles.newBtn} onPress={() => onCreateOpenChange(!createOpen)}>
            {t('teamsPage.newTeam')}
          </Button>
        </View>
      )}

      {createOpen ? (
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>{t('teamsPage.createTeamDesc')}</Text>
          {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
          <Text style={styles.fieldLabel}>{t('teamsPage.name')}</Text>
          <TextField
            colorScheme={colorScheme}
            value={form.name}
            onChangeText={(v) => onFormChange({ name: v })}
            placeholder={t('teamsPage.namePlaceholder')}
            placeholderTextColor={tk.text.secondary}
            maxLength={128}
            style={styles.input}
          />
          <Text style={styles.fieldLabel}>{t('teamsPage.slug')}</Text>
          <TextField
            colorScheme={colorScheme}
            value={form.slug}
            onChangeText={(v) => onFormChange({ slug: v })}
            placeholder={t('teamsPage.slugPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            maxLength={128}
            autoCapitalize="none"
            style={styles.input}
          />
          <Text style={styles.fieldLabel}>{t('teamsPage.description')}</Text>
          <TextField
            colorScheme={colorScheme}
            value={form.description}
            onChangeText={(v) => onFormChange({ description: v })}
            placeholder={t('teamsPage.descriptionPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            maxLength={2000}
            multiline
            style={styles.inputMultiline}
          />
          <View style={styles.formActions}>
            <Button
              variant="secondary"
              size="touch"
              style={styles.cancelBtn}
              accessibilityRole="button"
              onPress={() => onCreateOpenChange(false)}
            >
              <Text style={styles.cancelBtnText}>{t('teamsPage.cancel')}</Text>
            </Button>
            <Button
              variant="default"
              style={[styles.submitBtn, creating ? styles.btnDisabled : null]}
              disabled={creating}
              onPress={onCreate}
            >
              <Text style={styles.submitBtnText}>
                {creating ? t('teamsPage.creating') : t('teamsPage.create')}
              </Text>
            </Button>
          </View>
        </View>
      ) : null}

      <ErrorToast message={error} />

      {loading && teams.length === 0 ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.brand.DEFAULT} />
          <Text style={styles.emptyText}>{t('teamsPage.loading')}</Text>
        </View>
      ) : (
        <FlatList<TeamCardItem>
          key={`teams-cols-${numColumns}`}
          data={teams}
          numColumns={numColumns}
          columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : undefined}
          keyExtractor={(item) => item.id}
          contentContainerStyle={hideBackground ? styles.listBodyFlush : styles.listBody}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            !loading ? (
              <View style={styles.emptyBox}>
                <EmptyState
                  colorScheme={colorScheme}
                  bare
                  icon={
                    <Users size={ICON_SIZES['4xl']} color={tk.text.secondary} strokeWidth={2} />
                  }
                  title={t('teamsPage.empty')}
                  bareSize="body"
                  bareTone="medium"
                  barePadding="none"
                />
              </View>
            ) : null
          }
          renderItem={({ item }) => (
            <View style={[styles.card, numColumns > 1 ? styles.cardInRow : null]}>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.cardDesc} numberOfLines={2}>
                {item.description || item.slug}
              </Text>
              <Text style={styles.cardMeta}>
                {t('teamsPage.memberCount', { count: item.memberCount })}
              </Text>
              <View style={styles.cardFoot}>
                <Text style={styles.cardMeta}>
                  {t('teamsPage.createdAt')}: {item.createdAt}
                </Text>
                <Button
                  variant="default"
                  size="regular"
                  style={styles.enterBtn}
                  onPress={() => onEnterTeam(item.id)}
                >
                  <Text style={styles.enterBtnText}>{t('teamsPage.enter')}</Text>
                </Button>
              </View>
            </View>
          )}
        />
      )}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    /* 宿主自带底色时透出宿主底(Web 承载器白底,2026-12-07 逐像素收尾) */
    bgTransparent: { backgroundColor: 'transparent' },
    title: {
      fontSize: rnType.display.size,
      lineHeight: rnType.display.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    subtitle: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    actionRow: { paddingBottom: rnSpacing.sm },
    newBtn: { alignSelf: 'flex-end' },
    formCard: {
      ...cardSurface(tk),
      marginBottom: rnSpacing.sm,
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.sm,
    },
    formTitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    fieldLabel: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
    },
    input: {
      minHeight: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.inputBg,
      paddingHorizontal: rnSpacing.md,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    inputMultiline: {
      minHeight: 72,
      paddingTop: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing['sm-loose'],
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.inputBg,
      paddingHorizontal: rnSpacing.md,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
      textAlignVertical: 'top',
    },
    formActions: { flexDirection: 'row', gap: rnSpacing.sm, marginTop: rnSpacing.xs },
    cancelBtn: {
      flex: 1,
    },
    cancelBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: buttonForeground(tk, 'secondary'),
    },
    submitBtn: {
      flex: 1,
    },
    submitBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    btnDisabled: { opacity: 0.6 },
    errorBar: { paddingHorizontal: rnSpacing['sm-loose'], paddingVertical: rnSpacing.sm },
    errorText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
    },
    center: {
      alignItems: 'center',
      paddingVertical: rnSpacing['3xl'],
      justifyContent: 'center',
      gap: rnSpacing.sm,
    },
    emptyText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    /* 空态:对齐 web 原版虚线框 + 32px 图标 + 14px 文(2026-12-07 逐像素收尾) */
    emptyBox: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing['3xl'],
      borderRadius: rnRadiusFor.card,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: tk.stroke.default,
    },
    listBody: {
      paddingTop: rnSpacing.none, // spacing-role-exempt: 列表自身顶部归零,页头下沿呼吸由 PageFrame.pagePadTop 兜底
      paddingBottom: rnSpacingFor.pageBottom,
    },
    /* 宿主已提供四周内衬时归零(Web 承载器 px-4 py-4,2026-12-07 逐像素收尾) */
    listBodyFlush: {
      paddingTop: rnSpacing.none, // spacing-role-exempt: 宿主已提供四周内衬,顶部归零
      paddingBottom: rnSpacingFor.pageBottom,
    },
    separator: { height: rnSpacingFor.cardGap },
    columnWrapper: { gap: rnSpacing.md },
    cardInRow: { flex: 1 },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing['xs-loose'],
    },
    cardTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardDesc: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    cardMeta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    cardFoot: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    enterBtn: {
      paddingHorizontal: rnSpacing['md-loose'],
    },
    enterBtnText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brandAccent.deep,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
