// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」的历史对话抽屉（2026-12-10 O76 第三十二刀），从 master-screen-sheets 拆出。
 */
import { FlatList, Text, View } from 'react-native'
import { X } from 'lucide-react-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { EmptyState } from '../../components/ScreenStates'
import { InlineAiAsk } from '../../components/InlineAiAsk'
import { MasterSessionRow } from './master-screen-items'
import type { MasterSessionSummary } from './master-screen-types'
import type { createMasterStyles } from './master-styles'

import { Tappable } from '@ihui/ui-native'
import { ICON_SIZES } from '@ihui/design-tokens'
export function MasterHistorySheet({
  open,
  onClose,
  styles,
  tk,
  mode,
  sessions,
  sessionsLoading,
  currentSessionId,
  emptySessionsLabel = '还没有可翻的对话。聊过一轮之后,这里会按时间排好。',
  onOpenSession,
  onDeleteSession,
}: {
  open: boolean
  onClose: () => void
  styles: ReturnType<typeof createMasterStyles>
  tk: AppThemeTokens
  mode: 'light' | 'dark'
  sessions?: MasterSessionSummary[]
  sessionsLoading: boolean
  currentSessionId: string | null
  emptySessionsLabel?: string
  onOpenSession?: (sessionId: string) => void
  onDeleteSession?: (sessionId: string) => void
}) {
  if (!open) return null
  return (
    <>
      <Tappable
        style={styles.sheetBackdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="关闭历史对话"
      />
      <View style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>历史对话</Text>
          <Tappable
            style={styles.headerAction}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="关闭"
          >
            <X size={ICON_SIZES.md} color={tk.text.secondary} />
          </Tappable>
        </View>
        {sessionsLoading && (sessions?.length ?? 0) === 0 ? (
          <Text style={styles.sheetHint}>正在取会话…</Text>
        ) : null}
        {!sessionsLoading && (sessions?.length ?? 0) === 0 ? (
          <View style={styles.sheetEmpty}>
            <EmptyState dense title={emptySessionsLabel} colorScheme={mode} askAiLabel={false} />
            <InlineAiAsk
              prompt="我还没有历史对话,想开始第一轮,帮我看看总管能帮我做什么"
              colorScheme={mode}
            />
          </View>
        ) : (
          <FlatList
            style={styles.sheetList}
            contentContainerStyle={styles.sheetListContent}
            data={sessions ?? []}
            keyExtractor={(s) => s.sessionId}
            renderItem={({ item }) => (
              <MasterSessionRow
                item={item}
                styles={styles}
                tk={tk}
                active={item.sessionId === currentSessionId}
                onOpen={onOpenSession}
                onDelete={onDeleteSession}
                onClose={onClose}
              />
            )}
            keyboardShouldPersistTaps="handled"
          />
        )}
      </View>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
