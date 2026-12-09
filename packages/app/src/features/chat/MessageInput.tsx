// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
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
  ChevronLeft,
} from 'lucide-react-native'

import { FONT_WEIGHTS, rnGeometry, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { wrapFocusInk } from '../../hooks/use-wrap-focus'

export type { MessageInputAgentVariable, MessageInputFile, MessageInputProps }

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
          <TouchableOpacity
            accessibilityRole="button"
            activeOpacity={0.6}
            onPress={onFullscreenToggle}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.fullscreenBackBtn}
            accessibilityLabel={t('messageInput.fullscreenBack')}
          >
            <ChevronLeft size={16} color={tk.text.secondary} />
          </TouchableOpacity>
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
                <TouchableOpacity
                  accessibilityRole="button"
                  style={styles.agentVarImageBtn}
                  onPress={() => onAgentVariableImageChange?.(i)}
                  activeOpacity={0.7}
                >
                  {v.value ? (
                    <Image
                      source={{ uri: v.value }}
                      style={styles.agentVarImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <Text style={styles.agentVarImageText}>+ {v.description}</Text>
                  )}
                </TouchableOpacity>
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
                  <Image source={{ uri: f.url }} style={styles.fileImage} resizeMode="cover" />
                ) : f.type === 'video' ? (
                  <View style={styles.fileVideoPlaceholder}>
                    <Play size={16} color={tk.text.secondary} />
                    <Text style={styles.fileVideoText} numberOfLines={1}>
                      {f.filename || t('messageInput.video')}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.fileDocPlaceholder}>
                    <FileText size={20} color={tk.text.secondary} />
                    <Text style={styles.fileDocText} numberOfLines={1}>
                      {f.filename || t('messageInput.document')}
                    </Text>
                  </View>
                )}
                <TouchableOpacity
                  accessibilityRole="button"
                  activeOpacity={0.6}
                  hitSlop={15}
                  style={styles.fileRemove}
                  accessibilityLabel={t('common.remove')}
                  onPress={() => onRemoveFile(f.id)}
                >
                  <Text style={styles.fileRemoveText}>×</Text>
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* 主输入行 */}
      <View style={[styles.inputRow, isFocused && styles.inputRowFocused]}>
        {/* 语音/键盘切换按钮 */}
        <TouchableOpacity
          activeOpacity={0.6}
          accessibilityRole="button"
          style={styles.iconBtn}
          accessibilityLabel={isVoiceMode ? '切换到键盘' : '切换到语音'}
          onPress={onVoiceToggle}
          hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
        >
          {isVoiceMode ? (
            <Keyboard size={20} color={tk.text.secondary} />
          ) : (
            <Mic size={20} color={tk.text.secondary} />
          )}
        </TouchableOpacity>

        {/* 文本输入区(语音模式下隐藏) */}
        {isVoiceMode ? (
          <Pressable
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
                        backgroundColor: isRecording ? tk.success.DEFAULT : tk.border.light,
                      },
                    ]}
                  />
                ))}
              </View>
            ) : null}
          </Pressable>
        ) : (
          <TextInput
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
            <TouchableOpacity
              activeOpacity={0.6}
              accessibilityRole="button"
              style={styles.iconBtn}
              accessibilityLabel={isFullscreen ? '退出全屏' : '全屏'}
              onPress={onFullscreenToggle}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            >
              {isFullscreen ? (
                <Minimize size={20} color={tk.text.secondary} />
              ) : (
                <Maximize size={20} color={tk.text.secondary} />
              )}
            </TouchableOpacity>
          ) : null}
          {showAddFileBtn && !isFocused ? (
            <TouchableOpacity
              activeOpacity={0.6}
              accessibilityRole="button"
              style={styles.iconBtn}
              accessibilityLabel="添加图片"
              onPress={onAddImage}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            >
              <Plus size={20} color={tk.text.secondary} />
            </TouchableOpacity>
          ) : null}
          {showAddFileBtn && isFocused ? (
            <TouchableOpacity
              activeOpacity={0.6}
              accessibilityRole="button"
              style={styles.iconBtn}
              accessibilityLabel={t('messageInput.addFile')}
              onPress={onAddFile}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            >
              <Paperclip size={20} color={tk.text.secondary} />
            </TouchableOpacity>
          ) : null}
          {text.length > 0 && !isStreaming ? (
            <TouchableOpacity
              activeOpacity={0.6}
              accessibilityRole="button"
              style={styles.iconBtn}
              accessibilityLabel={t('common.clear')}
              onPress={onClear}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            >
              <X size={20} color={tk.text.secondary} />
            </TouchableOpacity>
          ) : null}
          {isStreaming ? (
            <TouchableOpacity
              activeOpacity={0.6}
              accessibilityRole="button"
              style={[styles.sendBtn, styles.sendBtnStop]}
              onPress={onStop}
            >
              <Text style={styles.sendBtnText}>{t('messageInput.stop')}</Text>
            </TouchableOpacity>
          ) : isSending ? (
            <View style={[styles.sendBtn, styles.sendBtnDisabled]}>
              <ActivityIndicator color={tk.surface.light} size="small" />
            </View>
          ) : (
            <TouchableOpacity
              accessibilityRole="button"
              activeOpacity={0.6}
              style={[styles.sendBtn, !canSend && styles.sendBtnDisabled]}
              onPress={onSend}
              disabled={!canSend}
            >
              <Text style={styles.sendBtnText}>{t('messageInput.send')}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  const primary = tk.brand.DEFAULT
  return StyleSheet.create({
    container: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingTop: 5,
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
    fullscreenHint: { fontSize: rnType.label.size, color: tk.text.medium },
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
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      fontSize: rnType.body.size,
      color: tk.text.primary,
      backgroundColor: tk.surface.light,
    },
    agentVarImageBtn: {
      width: 80,
      height: 80,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      borderStyle: 'dashed',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    agentVarImage: { width: '100%', height: '100%' },
    agentVarImageText: { fontSize: rnType.caption.size, color: tk.text.medium },
    filesWrap: { paddingVertical: rnSpacing.sm },
    filesRow: { gap: rnSpacing.sm, paddingHorizontal: rnSpacing.xs },
    fileItem: {
      position: 'relative',
      width: 72,
      height: 72,
      borderRadius: rnRadius.xl,
      overflow: 'hidden',
      backgroundColor: tk.border.light,
    },
    fileImage: { width: '100%', height: '100%' },
    fileVideoPlaceholder: {
      width: '100%',
      height: '100%',
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
      padding: rnSpacing.xs,
    },
    fileVideoBadge: {
      color: tk.text.secondary,
      fontSize: rnType.title.size,
      marginBottom: rnSpacing['2xs'],
    },
    fileVideoText: {
      color: tk.text.secondary,
      fontSize: rnType.badge.size,
      textAlign: 'center',
    },
    fileDocPlaceholder: {
      width: '100%',
      height: '100%',
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
      padding: rnSpacing.xs,
    },
    fileDocIcon: { fontSize: rnType.heading.size, marginBottom: rnSpacing['2xs'] },
    fileDocText: {
      fontSize: rnType.badge.size,
      color: tk.text.secondary,
      textAlign: 'center',
    },
    fileRemove: {
      position: 'absolute',
      top: 2.5,
      right: 2.5,
      width: 15,
      height: 15,
      borderRadius: 7.5,
      backgroundColor: tk.danger.DEFAULT,
      alignItems: 'center',
      justifyContent: 'center',
    },
    fileRemoveText: {
      color: tk.surface.onBrand,
      fontSize: rnType.label.size,
      lineHeight: rnType.badge.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      borderRadius: rnRadius['2xl'],
      borderWidth: 1,
      // 静息无描边(2026-11-23):AI 输入框文字容器只留填充底,聚焦才现墨档环。
      borderColor: 'transparent',
      backgroundColor: tk.surface.light,
      paddingHorizontal: rnSpacing['md-loose'],
      paddingVertical: rnSpacing['xs-loose'],
      gap: rnSpacing['sm-loose'],
    },
    // 聚焦描边取墨档走 WRAP 唯一实现(与 SearchInput / TextField 同一出口),不在这里另挑一档
    inputRowFocused: { borderColor: wrapFocusInk(tk) },
    iconBtn: {
      width: rnGeometry.tapBox,
      height: rnGeometry.tapBox,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconBtnText: { fontSize: rnType.heading.size, color: tk.text.secondary },
    input: {
      flex: 1,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['xs-loose'],
      fontSize: rnType.subtitle.size,
      color: tk.text.primary,
      minHeight: 40,
      maxHeight: 120,
    },
    inputFullscreen: { flex: 1, minHeight: 200, textAlignVertical: 'top' },
    voiceBarWrap: {
      flex: 1,
      height: 32,
      alignItems: 'center',
      justifyContent: 'center',
    },
    voiceBarHint: { fontSize: rnType.label.size, color: tk.text.medium },
    voiceBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      height: 20,
    },
    voiceBarLine: { width: 1, borderRadius: rnRadius.xs },
    rightActions: { flexDirection: 'row', alignItems: 'flex-end', gap: rnSpacing.xs },
    sendBtn: {
      paddingHorizontal: rnSpacing['md-loose'],
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: primary,
      minWidth: 50,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendBtnStop: {
      backgroundColor: tk.surface.muted,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    sendBtnDisabled: { backgroundColor: tk.text.secondary },
    sendBtnText: {
      color: tk.surface.light,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    errorText: { marginTop: rnSpacing.xs, fontSize: rnType.body.size, color: tk.danger.deepText },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
