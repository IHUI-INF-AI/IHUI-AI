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
 *
 * 2026-12-12 收编:原来自画一份贴底弹层(overlay flex-end / 顶部 xl 圆角 / 标题行 / 关闭 X /
 * 键盘避让容器 / businessForm 固定高度),与 BottomPops 逐段重复。现整件委托底座:
 * 遮罩、抓手、标题、关闭钮、300ms 滑入、键盘避让、高度封顶全部由底座提供;
 * 本件只留搜索框 + 结果计数 + FlatList(scroll=false,内层自己滚)。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import type { TextInput } from 'react-native'
import { rnControlHeight, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { escapeRegExp, searchMessages } from '@ihui/shared/utils/message-search'
import { Tappable } from '@ihui/ui-native'
import { currentRnTheme, tokens } from '../../theme/active-tokens'
import { DIALOG_HEIGHT_RATIOS } from '../../lib/dialog-geometry'
import type { TFunction } from '@ihui/types'
import { EmptyState, TextField } from '@ihui/rn-app'
import BottomPops from '../BottomPops'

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
  const inputRef = useRef<TextInput>(null)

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
    <BottomPops
      visible={visible}
      onClose={onClose}
      title={t('chat.searchMessages')}
      scroll={false}
      heightRatio={DIALOG_HEIGHT_RATIOS.businessForm}
    >
      <View style={styles.body}>
        <TextField
          ref={inputRef}
          colorScheme={currentRnTheme()}
          style={styles.searchField}
          value={query}
          onChangeText={setQuery}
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
                colorScheme={currentRnTheme()}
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
    </BottomPops>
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
  // 底座 scroll=false 分支给的是裸 View(不加内边距),内距由本件自己补齐;
  // flex:1 让 FlatList 在底座封顶高度内拿到确定测量边界。
  body: {
    flex: 1,
    paddingHorizontal: rnSpacing.md,
    paddingTop: rnSpacing.xs,
    paddingBottom: rnSpacing.lg,
  },
  searchField: {
    height: rnControlHeight.touch,
    flexShrink: 0,
    borderRadius: rnRadiusFor.control,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: tokens.surface.inputBg,
    paddingHorizontal: rnSpacing.sm,
    fontSize: rnType.body.size,
    color: tokens.text.primary,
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
