// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 会话内消息搜索(2026-12-05 补,对齐 Web `useChatSearch` 的结果预览列表)。
 *
 * 只做三件事:
 *  - 把当前查询投影成命中消息的摘要列表(匹配规则走 @ihui/shared 的 searchMessages,不另写一套);
 *  - 点结果回传 messageId,由 ChatScreen 负责滚动定位;
 *  - 空查询/无结果显示明确空态,不把"还没输入"画成"没有结果"。
 *
 * 不接管 Web 的 Ctrl+F、上一个/下一个、高亮 2 秒这些桌面机制;移动端以弹层+点选定位为准。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { FONT_WEIGHTS, rnControlHeight, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { escapeRegExp, searchMessages } from '@ihui/shared/utils/message-search'
import { X } from 'lucide-react-native'
import { Tappable } from '@ihui/ui-native'
import { tokens } from '../../theme/active-tokens'
import { DIALOG_HEIGHT_RATIOS } from '../../lib/dialog-geometry'
import { useDialogHeightStyle } from '../../lib/use-dialog-height'
import type { TFunction } from '@ihui/types'
import { EmptyState } from '@ihui/rn-app'

export interface ChatSearchMessage {
  id: string
  content: string
}

export interface ChatSearchModalProps {
  visible: boolean
  messages: readonly ChatSearchMessage[]
  t: TFunction
  onClose: () => void
  onSelectMessage: (messageId: string) => void
}

const PREVIEW_MAX = 120

export function ChatSearchModal({
  visible,
  messages,
  t,
  onClose,
  onSelectMessage,
}: ChatSearchModalProps) {
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const inputRef = useRef<TextInput>(null)
  // 有滚动列表的弹层:固定高度 + 上限配对,给 FlatList 确定测量边界。
  const dialogHeightStyle = useDialogHeightStyle(DIALOG_HEIGHT_RATIOS.businessForm)

  useEffect(() => {
    if (!visible) setQuery('')
    else {
      const timer = setTimeout(() => inputRef.current?.focus(), 120)
      return () => clearTimeout(timer)
    }
    return undefined
  }, [visible])

  const results = useMemo(() => {
    const q = query.trim()
    if (!q) return []
    const hitIds = new Set(searchMessages(messages, q))
    return messages
      .filter((m) => hitIds.has(m.id))
      .map((m) => ({ id: m.id, content: (m.content ?? '').slice(0, PREVIEW_MAX) }))
  }, [messages, query])

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.sheet, dialogHeightStyle]}>
          <View style={styles.header}>
            <Text style={styles.title}>{t('chat.searchMessages')}</Text>
            <Tappable
              hitSlop={8}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
            >
              <X size={rnType.title.size} color={tokens.text.medium} />
            </Tappable>
          </View>

          <TextInput
            ref={inputRef}
            style={[styles.input, focused && styles.inputFocused]}
            value={query}
            onChangeText={setQuery}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={t('chat.searchPlaceholder')}
            placeholderTextColor={tokens.text.secondary}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
          />

          <Text style={styles.count}>
            {query.trim()
              ? t('chat.searchResultCount', { count: results.length })
              : t('chat.searchHint')}
          </Text>

          <FlatList
            data={results}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => (
              <Tappable
                style={styles.result}
                onPress={() => {
                  onSelectMessage(item.id)
                  onClose()
                }}
                accessibilityRole="button"
              >
                <Text style={styles.resultText} numberOfLines={3}>
                  <HighlightedText text={item.content} query={query} />
                </Text>
              </Tappable>
            )}
            ListEmptyComponent={
              query.trim() ? (
                <EmptyState
                  title={t('chat.searchEmpty')}
                  bare
                  bareSize="bodySm"
                  bareTone="secondary"
                  barePadding="xl"
                />
              ) : null
            }
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const q = query.trim()
  if (!q) return <>{text}</>
  const pattern = new RegExp(`(${escapeRegExp(q)})`, 'gi')
  const parts = text.split(pattern)
  return (
    <>
      {parts.map((part, index) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <Text key={`${part}-${index}`} style={styles.mark}>
            {part}
          </Text>
        ) : (
          part
        ),
      )}
    </>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: tokens.overlay.modal,
  },
  sheet: {
    maxHeight: undefined,
    backgroundColor: tokens.surface.card,
    borderTopLeftRadius: rnRadius.xl,
    borderTopRightRadius: rnRadius.xl,
    paddingHorizontal: rnSpacing.md,
    paddingTop: rnSpacing.md,
    paddingBottom: rnSpacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: rnSpacing.sm,
    flexShrink: 0,
  },
  title: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  input: {
    height: rnControlHeight.touch,
    flexShrink: 0,
    borderRadius: rnRadius.md,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: tokens.surface.inputBg,
    paddingHorizontal: rnSpacing.sm,
    fontSize: rnType.body.size,
    color: tokens.text.primary,
  },
  inputFocused: {
    borderColor: tokens.text.primary,
  },
  count: {
    marginTop: rnSpacing.xs,
    marginBottom: rnSpacing.xs,
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
    flexShrink: 0,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: rnSpacing.sm,
  },
  result: {
    paddingVertical: rnSpacing.sm,
  },
  resultText: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    color: tokens.text.primary,
  },
  mark: {
    backgroundColor: tokens.warning.light,
    color: tokens.text.primary,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
