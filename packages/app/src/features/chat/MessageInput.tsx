// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { BackChevron } from '../../components/BackChevron'
import { ErrorToast } from '../../components/ErrorToast'
import { TextField } from '../../components/TextField'
import type { MessageInputAgentVariable, MessageInputFile, MessageInputProps } from '../../types'
import {
  FileText,
  Keyboard,
  Maximize,
  Mic,
  Minimize,
  Paperclip,
  Play,
  Plus,
  X,
  X as CloseIcon,
} from 'lucide-react-native'

import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { wrapFocusInk } from '../../hooks/use-wrap-focus'

import { AppImage, Button, Input, Tappable } from '@ihui/ui-native'

const VOICE_BAR_COUNT = 30

/**
 * AI 消息输入框共享组件 — props 注入式跨端组件(纯 UI,不依赖平台 API)
 *
 * 平台无关:渲染附件预览(图片/文档/视频) + 文本输入区(textarea + 焦点态)
 * + 语音输入模式(30 根波形) + 全屏放大模式 + Agent 变量填槽
 * + 底部按钮行(语音切换 + 附件 + 发送/停止)。
 *
 * 平台特定(语音录制/文件选择/图片选择/键盘适配)由 wrapper 通过 props 注入。
 *
 * 对齐 D 盘 Ai-WXMiniVue 项目 InputArea.vue 全量能力(2026-07-29 提取)。
 */
export function MessageInput({
  t,
  text,
  placeholder,
  isStreaming,
  isSending,
  disabled,
  files,
  agentVariables,
  showAddFileBtn,
  isFocused,
  isFullscreen,
  isVoiceMode,
  isRecording,
  error,
  onTextChange,
  onSend,
  onStop,
  onFocus,
  onBlur,
  onFullscreenToggle,
  onVoiceToggle,
  onAddImage,
  onAddFile,
  onRemoveFile,
  onClear,
  onVoiceStart,
  onVoiceEnd,
  onAgentVariableTextChange,
  onAgentVariableImageChange,
  colorScheme = 'light',
}: MessageInputProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const canSend = !isStreaming && !isSending && (text.trim().length > 0 || files.length > 0)
  const showFiles = files.length > 0
  const showAgentVars = agentVariables && agentVariables.length > 0

  return (
    <View style={[styles.container, isFullscreen && styles.containerFullscreen]}>
      {/* 全屏模式 header(返回按钮 + 提示) */}
      {isFullscreen ? (
        <View style={styles.fullscreenHeader}>
          <BackChevron
            onPress={onFullscreenToggle}
            label={t('messageInput.fullscreenBack')}
            colorScheme={colorScheme}
            color={tk.text.secondary}
            style={styles.fullscreenBackBtn}
          />
          <Text style={styles.fullscreenHint}>{t('messageInput.fullscreenHint')}</Text>
        </View>
      ) : null}

      {/* Agent 变量填槽区 */}
      {showAgentVars ? (
        <View style={styles.agentVarsContainer}>
          {agentVariables.map((v: MessageInputAgentVariable, i: number) => (
            <View key={i} style={styles.agentVarItem}>
              <Text style={styles.agentVarLabel} numberOfLines={1}>
                {v.name || v.description}
              </Text>
              {v.type === 'text' ? (
                <TextField
                  colorScheme={colorScheme}
                  style={styles.agentVarInput}
                  value={v.value}
                  onChangeText={(val: string) => onAgentVariableTextChange?.(i, val)}
                  placeholder={v.description}
                  placeholderTextColor={tk.text.secondary}
                />
              ) : (
                <Button
                  variant={v.value ? 'tertiary' : 'secondary'}
                  size="auto"
                  style={styles.agentVarImageBtn}
                  onPress={() => onAgentVariableImageChange?.(i)}
                >
                  {v.value ? (
                    <AppImage
                      source={{ uri: v.value }}
                      style={styles.agentVarImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <Text style={styles.agentVarImageText}>+ {v.description}</Text>
                  )}
                </Button>
              )}
            </View>
          ))}
        </View>
      ) : null}

      {/* 附件预览区(图片/文档/视频) */}
      {showFiles ? (
        <View style={styles.filesWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filesRow}
          >
            {files.map((f: MessageInputFile) => (
              <View key={f.id} style={styles.fileItem}>
                {f.type === 'image' ? (
                  <AppImage source={{ uri: f.url }} style={styles.fileImage} resizeMode="cover" />
                ) : f.type === 'video' ? (
                  <View style={styles.fileVideoPlaceholder}>
                    <Play size={ICON_SIZES.md} color={tk.text.secondary} />
                    <Text style={styles.fileVideoText} numberOfLines={1}>
                      {f.filename || t('messageInput.video')}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.fileDocPlaceholder}>
                    <FileText size={ICON_SIZES.xl} color={tk.text.secondary} />
                    <Text style={styles.fileDocText} numberOfLines={1}>
                      {f.filename || t('messageInput.document')}
                    </Text>
                  </View>
                )}
                <Button
                  variant="destructive"
                  size="icon-xs"

                  hitSlop={15}
                  style={styles.fileRemove}
                  accessibilityLabel={t('common.remove')}
                  onPress={() => onRemoveFile(f.id)}
                >
                  <CloseIcon size={ICON_SIZES.md} color={tk.surface.onBrand} />
                </Button>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* 主输入行 */}
      <View style={[styles.inputRow, isFocused && styles.inputRowFocused]}>
        {/* 语音/键盘切换按钮 */}
        <Button
          variant="icon-muted"
          size="icon-lg"
          accessibilityLabel={
            isVoiceMode ? t('messageInput.switchToKeyboard') : t('messageInput.switchToVoice')
          }
          onPress={onVoiceToggle}
          hitSlop={{
            top: rnSpacing.xs,
            bottom: rnSpacing.xs,
            left: rnSpacing.xs,
            right: rnSpacing.xs,
          }}
        >
          {isVoiceMode ? (
            <Keyboard size={ICON_SIZES.md} color={tk.text.secondary} />
          ) : (
            <Mic size={ICON_SIZES.md} color={tk.text.secondary} />
          )}
        </Button>

        {/* 文本输入区(语音模式下隐藏) */}
        {/* pressable-exempt: 按住说话手势区，按压由长按录音状态驱动 */}
        {isVoiceMode ? (
          <Tappable
            feedback={false}
            accessibilityRole="button"
            style={styles.voiceBarWrap}
            onPressIn={onVoiceStart}
            onPressOut={onVoiceEnd}
            delayLongPress={200}
          >
            <Text style={styles.voiceBarHint}>
              {isRecording ? t('messageInput.recording') : t('messageInput.voiceHint')}
            </Text>
            {isRecording ? (
              <View style={styles.voiceBar}>
                {Array.from({ length: VOICE_BAR_COUNT }, (_, n) => (
                  <View
                    key={n}
                    style={[
                      styles.voiceBarLine,
                      {
                        height: 4 + ((n * 7) % 20),
                        backgroundColor: isRecording ? tk.success.DEFAULT : tk.line.container,
                      },
                    ]}
                  />
                ))}
              </View>
            ) : null}
          </Tappable>
        ) : (
          <Input
            plain
            style={[styles.input, isFullscreen && styles.inputFullscreen]}
            value={text}
            onChangeText={onTextChange}
            placeholder={placeholder || t('messageInput.placeholder')}
            placeholderTextColor={tk.text.secondary}
            onFocus={onFocus}
            onBlur={onBlur}
            multiline
            maxLength={50000}
            editable={!disabled}
            textAlignVertical="top"
          />
        )}

        {/* 右侧操作区(全屏切换 + 附件 + 发送/停止) */}
        <View style={styles.rightActions}>
          {isFocused ? (
            <Button
              variant="icon-muted"
              size="icon-lg"
              accessibilityLabel={
                isFullscreen ? t('messageInput.exitFullscreen') : t('messageInput.fullscreen')
              }
              onPress={onFullscreenToggle}
              hitSlop={{
                top: rnSpacing.xs,
                bottom: rnSpacing.xs,
                left: rnSpacing.xs,
                right: rnSpacing.xs,
              }}
            >
              {isFullscreen ? (
                <Minimize size={ICON_SIZES.md} color={tk.text.secondary} />
              ) : (
                <Maximize size={ICON_SIZES.md} color={tk.text.secondary} />
              )}
            </Button>
          ) : null}
          {showAddFileBtn && !isFocused ? (
            <Button
              variant="icon-muted"
              size="icon-lg"

              accessibilityLabel={t('messageInput.addImage')}
              onPress={onAddImage}
              hitSlop={{
                top: rnSpacing.xs,
                bottom: rnSpacing.xs,
                left: rnSpacing.xs,
                right: rnSpacing.xs,
              }}
            >
              <Plus size={ICON_SIZES.md} color={tk.text.secondary} />
            </Button>
          ) : null}
          {showAddFileBtn && isFocused ? (
            <Button
              variant="icon-muted"
              size="icon-lg"

              accessibilityLabel={t('messageInput.addFile')}
              onPress={onAddFile}
              hitSlop={{
                top: rnSpacing.xs,
                bottom: rnSpacing.xs,
                left: rnSpacing.xs,
                right: rnSpacing.xs,
              }}
            >
              <Paperclip size={ICON_SIZES.md} color={tk.text.secondary} />
            </Button>
          ) : null}
          {text.length > 0 && !isStreaming ? (
            <Button
              variant="icon-muted"
              size="icon-lg"

              accessibilityLabel={t('common.clear')}
              onPress={onClear}
              hitSlop={{
                top: rnSpacing.xs,
                bottom: rnSpacing.xs,
                left: rnSpacing.xs,
                right: rnSpacing.xs,
              }}
            >
              <X size={ICON_SIZES.md} color={tk.text.secondary} />
            </Button>
          ) : null}
          {isStreaming ? (
            <Button
              variant="secondary"
              size="default"
              style={styles.sendBtn}
              onPress={onStop}
              accessibilityRole="button"
            >
              {t('messageInput.stop')}
            </Button>
          ) : isSending ? (
            <Button
              variant="default"
              size="default"
              style={styles.sendBtn}
              onPress={onSend}
              disabled
              loading
              accessibilityRole="button"
              accessibilityLabel={t('messageInput.send')}
            />
          ) : (
            <Button
              variant="default"
              size="default"
              style={styles.sendBtn}
              onPress={onSend}
              disabled={!canSend}
              accessibilityRole="button"
            >
              <Text style={styles.sendBtnText}>{t('messageInput.send')}</Text>
            </Button>
          )}
        </View>
      </View>

      <ErrorToast message={error} />
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      // 与消息列表/页头同一条页面留白边线(原写 10,比列表的 12 还窄 2dp)
      paddingHorizontal: rnSpacingFor.pagePadX,
      paddingTop: rnSpacing['xs-loose'],
      paddingBottom: rnSpacing['sm-loose'],
      backgroundColor: tk.surface.bg,
    },
    containerFullscreen: {
      flex: 1,
      paddingHorizontal: rnSpacing.none,
    },
    fullscreenHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing.lg,
      paddingVertical: rnSpacing.md,
    },
    fullscreenBackBtn: { flexDirection: 'row', alignItems: 'center' },
    fullscreenHint: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    agentVarsContainer: {
      paddingVertical: rnSpacing.sm,
      paddingHorizontal: rnSpacing.xs,
    },
    agentVarItem: { paddingHorizontal: rnSpacing.sm, paddingVertical: rnSpacing.xs },
    agentVarLabel: {
      fontSize: rnType.label.size,
      color: tk.text.medium,
      marginBottom: rnSpacing.xs,
    },
    agentVarInput: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    agentVarImageBtn: {
      width: rnSpacing['2xs'] * 40,
      height: rnSpacing['2xs'] * 40,
      paddingHorizontal: 0,
    },
    agentVarImage: { width: '100%', height: '100%' },
    agentVarImageText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    filesWrap: { paddingVertical: rnSpacing.sm },
    filesRow: { gap: rnSpacing.sm, paddingHorizontal: rnSpacing.xs },
    fileItem: {
      position: 'relative',
      width: rnSpacing['2xs'] * 36,
      height: rnSpacing['2xs'] * 36,
      borderRadius: rnRadiusFor.panel,
      overflow: 'hidden',
      backgroundColor: tk.surface.muted,
    },
    fileImage: { width: '100%', height: '100%' },
    fileVideoPlaceholder: {
      width: '100%',
      height: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      padding: rnSpacing.xs,
    },
    fileVideoText: {
      color: tk.text.secondary,
      fontSize: rnType.badge.size,
      textAlign: 'center',
    },
    fileDocPlaceholder: {
      width: '100%',
      height: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      padding: rnSpacing.xs,
    },
    fileDocText: {
      fontSize: rnType.badge.size,
      color: tk.text.secondary,
      textAlign: 'center',
    },
    fileRemove: {
      position: 'absolute',
      top: rnSpacing['2xs'] * 1.25,
      right: rnSpacing['2xs'] * 1.25,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      borderRadius: rnRadius['2xl'],
      borderWidth: STROKE_WIDTH.base,
      // 静息无描边(2026-11-23):AI 输入框文字容器只留填充底,聚焦才现墨档环。
      borderColor: 'transparent',
      backgroundColor: tk.surface.card,
      paddingHorizontal: rnSpacing['md-loose'],
      paddingVertical: rnSpacing['xs-loose'],
      gap: rnSpacing['sm-loose'],
    },
    // 聚焦描边取墨档走 WRAP 唯一实现(与 SearchInput / TextField 同一出口),不在这里另挑一档
    inputRowFocused: { borderColor: wrapFocusInk(tk) },
    input: {
      flex: 1,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['xs-loose'],
      fontSize: rnType.subtitle.size,
      color: tk.text.primary,
      minHeight: rnSpacing['4xl'],
      maxHeight: rnSpacing['2xs'] * 60,
    },
    inputFullscreen: { flex: 1, minHeight: rnSpacing['2xs'] * 100, textAlignVertical: 'top' },
    voiceBarWrap: {
      flex: 1,
      height: rnSpacing['3xl'],
      alignItems: 'center',
      justifyContent: 'center',
    },
    voiceBarHint: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    voiceBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      height: rnSpacing.xl,
    },
    voiceBarLine: { width: rnSpacing['2xs'] / 2, borderRadius: rnRadiusFor.tiny },
    rightActions: { flexDirection: 'row', alignItems: 'flex-end', gap: rnSpacing.xs },
    sendBtn: {
      minWidth: rnSpacing['2xs'] * 25,
    },
    sendBtnText: {
      color: tk.surface.light,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
