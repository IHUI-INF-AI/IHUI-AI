// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, FlatList, StyleSheet } from 'react-native'
import { TextField } from '../../components/TextField'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { NoteItem, NoteScreenProps } from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'

import { cardSurface, Button, Dialog, Tappable, Refreshable } from '@ihui/ui-native'
/** 笔记管理共享屏(含编辑 Modal)— props 注入式跨端组件 */
export type { NoteItem, NoteScreenProps }

export function NoteScreen({
  t,
  userLabel,
  notes,
  loading,
  refreshing,
  error,
  toast,
  modalVisible,
  editing,
  title,
  content,
  saving,
  onRefresh,
  onBack,
  onOpenCreate,
  onOpenEdit,
  onTitleChange,
  onContentChange,
  onSave,
  onDelete,
  onCloseModal,
  onRetry,
  colorScheme = 'light',
}: NoteScreenProps & { onRetry?: () => void }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      </View>
    )
  }

  if (error && notes.length === 0) {
    return (
      <View style={styles.container}>
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('common.back')}
          colorScheme={colorScheme}
        />
      </View>
    )
  }

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('note.title')}</Text>
          <Text style={styles.subtitle}>{t('note.subtitle')}</Text>
          {userLabel ? <Text style={styles.userText}>{userLabel}</Text> : null}
        </PageShell.Header>
      }
    >
      <View style={styles.actionRow}>
        <Button onPress={onOpenCreate} hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}>
          {t('note.add')}
        </Button>
      </View>

      {toast ? <Text style={styles.toastText}>{toast}</Text> : null}
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <FlatList<NoteItem>
        style={styles.list}
        data={notes}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={<EmptyState title={t('note.empty')} colorScheme={colorScheme} />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.title}
            </Text>
            {item.content ? (
              <Text style={styles.cardContent} numberOfLines={3}>
                {item.content}
              </Text>
            ) : null}
            <Text style={styles.cardMeta}>
              {t('note.updatedAt')}: {item.updatedAt}
            </Text>
            <View style={styles.cardActions}>
              <Button
                variant="ghost"
                className="h-auto px-0"
                style={styles.editBtn}
                onPress={() => onOpenEdit(item)}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              >
                <Text style={styles.editBtnText}>{t('note.edit')}</Text>
              </Button>
              <Tappable
                accessibilityRole="button"
                style={styles.deleteBtn}
                onPress={() => onDelete(item)}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              >
                <Text style={styles.deleteBtnText}>{t('common.delete')}</Text>
              </Tappable>
            </View>
          </View>
        )}
      />

      <Dialog
        visible={modalVisible}
        onClose={onCloseModal}
        title={editing ? t('note.edit') : t('note.add')}
        padding={20}
        maxWidth={400}
        className="rounded-xl border-0"
      >
        <TextField
          colorScheme={colorScheme}
          style={styles.titleInput}
          value={title}
          onChangeText={onTitleChange}
          placeholder={t('note.titlePlaceholder')}
          placeholderTextColor={tk.text.secondary}
        />
        <TextField
          colorScheme={colorScheme}
          style={styles.contentInput}
          value={content}
          onChangeText={onContentChange}
          placeholder={t('note.placeholder')}
          placeholderTextColor={tk.text.secondary}
          multiline
          textAlignVertical="top"
        />
        <View style={styles.modalActions}>
          <Button
            variant="ghost"
            className="h-auto px-0"
            style={styles.cancelBtn}
            onPress={onCloseModal}
            disabled={saving}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          >
            <Text style={styles.cancelBtnText}>{t('common.cancel')}</Text>
          </Button>
          <Button
            style={styles.saveBtn}
            onPress={onSave}
            disabled={saving}
            loading={saving}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          >
            {t('common.save')}
          </Button>
        </View>
      </Dialog>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    subtitle: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight, color: tk.text.secondary },
    userText: { marginTop: rnSpacing.sm, fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.medium },
    actionRow: { paddingHorizontal: rnSpacing['sm-loose'], paddingVertical: rnSpacing.sm },
    toastText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.xs,
      fontSize: rnType.body.size,
      color: tk.brand.DEFAULT,
    },
    errorText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.xs,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
    },
    list: { flex: 1, paddingHorizontal: rnSpacing['sm-loose'] },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      marginBottom: rnSpacing.md,
    },
    cardTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardContent: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight, color: tk.text.medium },
    cardMeta: { marginTop: rnSpacing.sm, fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.medium },
    cardActions: { flexDirection: 'row', gap: rnSpacing.sm, marginTop: rnSpacing['sm-loose'] },
    editBtn: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
    },
    editBtnText: { color: tk.text.medium, fontSize: rnType.body.size },
    deleteBtn: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.danger.light,
    },
    deleteBtnText: { color: tk.danger.deepText, fontSize: rnType.body.size },
    titleInput: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.primary,
      backgroundColor: tk.surface.inputBg,
    },
    contentInput: {
      marginTop: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.primary,
      backgroundColor: tk.surface.inputBg,
      minHeight: 120,
      maxHeight: 200,
    },
    modalActions: { flexDirection: 'row', gap: rnSpacing.sm, marginTop: rnSpacing.md },
    cancelBtn: {
      flex: 1,
      paddingVertical: rnSpacing['sm-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
      alignItems: 'center',
    },
    cancelBtnText: { color: tk.text.medium, fontSize: rnType.title.size },
    saveBtn: { flex: 1 },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
