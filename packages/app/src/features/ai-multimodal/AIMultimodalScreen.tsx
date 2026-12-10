// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  FONT_WEIGHTS,
  rnRadius,
  rnRadiusFor,
  rnSpacing,
  rnType,
  rnControlHeight,
} from '@ihui/design-tokens'

import { useMemo } from 'react'
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { TextField } from '../../components/TextField'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AIMultimodalScreenProps, AiMultimodalMode } from '../../types'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState } from '../../components/ScreenStates'
import { GlassPage } from '../../components/GlassPage'

/** AI 多模态对话共享屏 — props 注入式跨端组件(纯 UI,wrapper 保留 API 调用) */
export type { AIMultimodalScreenProps }

const MODE_KEYS: AiMultimodalMode[] = ['text', 'image', 'audio']

function modeLabelKey(m: AiMultimodalMode): string {
  return m === 'text'
    ? 'aiMultimodal.textMode'
    : m === 'image'
      ? 'aiMultimodal.imageMode'
      : 'aiMultimodal.audioMode'
}

export function AIMultimodalScreen({
  t,
  userName,
  mode,
  disabledModes,
  models,
  model,
  messages,
  input,
  loading,
  error,
  onModeChange,
  onModelChange,
  onInputChange,
  onSend,
  onClear,
  onBack,
  colorScheme = 'light',
}: AIMultimodalScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const canSend = input.trim().length > 0 && !loading
  const disabledSet = useMemo(() => new Set(disabledModes ?? []), [disabledModes])
  const hasDisabled = disabledSet.size > 0

  return (
    <GlassPage
      style={styles.container}
      header={
        <GlassPage.Header>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('aiMultimodal.title')}</Text>
          <Text style={styles.subtitle}>{t('aiMultimodal.subtitle')}</Text>
          {userName ? <Text style={styles.userText}>{userName}</Text> : null}
        </GlassPage.Header>
      }
    >
      <View style={styles.modeRow}>
        {MODE_KEYS.map((m) => {
          const disabled = disabledSet.has(m)
          return (
            <TouchableOpacity
              activeOpacity={0.6}
              accessibilityRole="button"
              key={m}
              style={[
                styles.modeBtn,
                mode === m && styles.modeBtnActive,
                disabled && styles.modeBtnDisabled,
              ]}
              onPress={disabled ? undefined : () => onModeChange(m)}
              disabled={disabled}
            >
              <Text
                style={[
                  styles.modeBtnText,
                  mode === m && styles.modeBtnTextActive,
                  disabled && styles.modeBtnTextDisabled,
                ]}
              >
                {t(modeLabelKey(m))}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>
      {hasDisabled ? (
        <Text style={styles.modeDisabledHint}>{t('aiMultimodal.modeDisabledHint')}</Text>
      ) : null}

      <View style={styles.modelRow}>
        <Text style={styles.modelLabel}>{t('aiMultimodal.switchModel')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {models.length === 0 ? (
            <Text style={styles.modelEmpty}>{t('aiMultimodal.noModels')}</Text>
          ) : (
            models.map((m) => (
              <TouchableOpacity
                activeOpacity={0.6}
                accessibilityRole="button"
                key={m}
                style={[styles.modelChip, model === m && styles.modelChipActive]}
                onPress={() => onModelChange(m)}
              >
                <Text style={[styles.modelChipText, model === m && styles.modelChipTextActive]}>
                  {m}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      </View>

      <FlatList
        style={styles.list}
        data={messages}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <EmptyState title={t('aiMultimodal.empty')} colorScheme={colorScheme} />
        }
        renderItem={({ item }) => (
          <View
            style={[styles.msgBubble, item.role === 'user' ? styles.msgUser : styles.msgAssistant]}
          >
            <Text style={styles.msgRole}>{item.role === 'user' ? userName || 'me' : 'AI'}</Text>
            <Text style={styles.msgContent}>{item.content}</Text>
          </View>
        )}
      />

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <View style={styles.inputRow}>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={input}
          onChangeText={onInputChange}
          placeholder={t('aiMultimodal.inputPlaceholder')}
          placeholderTextColor={tk.text.secondary}
          multiline
        />
        <TouchableOpacity
          activeOpacity={0.6}
          accessibilityRole="button"
          style={[styles.sendBtn, !canSend && styles.sendBtnDisabled]}
          onPress={onSend}
          disabled={!canSend}
        >
          {loading ? (
            <ActivityIndicator color={tk.surface.light} size="small" />
          ) : (
            <Text style={styles.sendText}>{t('aiMultimodal.send')}</Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          activeOpacity={0.6}
          style={styles.clearBtn}
          onPress={onClear}
        >
          <Text style={styles.clearText}>{t('aiMultimodal.clear')}</Text>
        </TouchableOpacity>
      </View>
    </GlassPage>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.display.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    subtitle: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.secondary },
    userText: { marginTop: rnSpacing.sm, fontSize: rnType.caption.size, color: tk.text.medium },
    modeRow: {
      flexDirection: 'row',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
      gap: rnSpacing.sm,
    },
    modeBtn: {
      flex: 1,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
    },
    modeBtnActive: { backgroundColor: tk.brand.cta },
    modeBtnDisabled: { opacity: 0.45 },
    modeBtnText: { textAlign: 'center', fontSize: rnType.body.size, color: tk.text.medium },
    modeBtnTextActive: { color: tk.surface.light, fontWeight: FONT_WEIGHTS.semibold },
    modeBtnTextDisabled: { color: tk.text.medium },
    modeDisabledHint: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.sm,
      fontSize: rnType.label.size,
      color: tk.text.medium,
    },
    modelRow: { paddingHorizontal: rnSpacing['sm-loose'], paddingBottom: rnSpacing.sm },
    modelLabel: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      marginBottom: rnSpacing.sm,
    },
    modelEmpty: {
      fontSize: rnType.body.size,
      color: tk.text.medium,
      paddingVertical: rnSpacing['xs-loose'],
    },
    modelChip: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
      marginRight: rnSpacing.sm,
    },
    modelChipActive: { backgroundColor: tk.brand.cta },
    modelChipText: { fontSize: rnType.body.size, color: tk.text.medium },
    modelChipTextActive: { color: tk.surface.light },
    list: { flex: 1, paddingHorizontal: rnSpacing['sm-loose'] },
    msgBubble: {
      padding: rnSpacing['sm-loose'],
      borderRadius: rnRadiusFor.bubble,
      marginBottom: rnSpacing.sm,
      maxWidth: '85%',
    },
    msgUser: { backgroundColor: tk.success.lighter, alignSelf: 'flex-end' },
    msgAssistant: { backgroundColor: tk.surface.card, alignSelf: 'flex-start' },
    msgRole: {
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
      marginBottom: rnSpacing.sm,
    },
    msgContent: { fontSize: rnType.title.size, color: tk.text.primary },
    errorText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.xs,
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
      gap: rnSpacing.sm,
    },
    input: {
      flex: 1,
      minHeight: 50,
      maxHeight: 100,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      fontSize: rnType.title.size,
      color: tk.text.primary,
      textAlignVertical: 'top',
      backgroundColor: tk.surface.inputBg,
    },
    sendBtn: {
      paddingHorizontal: rnSpacing.lg,
      height: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendBtnDisabled: { backgroundColor: tk.text.secondary },
    sendText: {
      color: tk.surface.light,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    clearBtn: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['sm-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
    },
    clearText: { color: tk.text.medium, fontSize: rnType.body.size },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
