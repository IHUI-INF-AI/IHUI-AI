// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」的历史对话抽屉（2026-12-10 O76 第三十二刀），从 master-screen-sheets 拆出。
 */
import { FlatList, Text, View } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { EmptyState } from '../../components/ScreenStates'
import { InlineAiAsk } from '../../components/InlineAiAsk'
import { MasterSessionRow } from './master-screen-items'
import { useMasterT } from './master-i18n'
import type { MasterSessionSummary } from './master-screen-types'
import type { createMasterStyles } from './master-styles'

import { CloseButton, Tappable } from '@ihui/ui-native'
export function MasterHistorySheet({
  open,
  onClose,
  styles,
  tk,
  mode,
  sessions,
  sessionsLoading,
  currentSessionId,
  emptySessionsLabel,
  onOpenSession,
  onDeleteSession,
  onRenameSession,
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
  onRenameSession?: (
    sessionId: string,
    title: string,
  ) => Promise<{ ok: boolean; message?: string }>
}) {
  const t = useMasterT()
  if (!open) return null
  return (
    <>
      <Tappable
        style={styles.sheetBackdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('master.historySheet.closeA11y')}
      />
      <View style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>{t('master.historySheet.title')}</Text>
          <CloseButton onPress={onClose} accessibilityLabel={t('common.close')} />
        </View>
        {sessionsLoading && (sessions?.length ?? 0) === 0 ? (
          <Text style={styles.sheetHint}>{t('master.historySheet.loading')}</Text>
        ) : null}
        {!sessionsLoading && (sessions?.length ?? 0) === 0 ? (
          <View style={styles.sheetEmpty}>
            <EmptyState
              dense
              title={emptySessionsLabel ?? t('master.historySheet.empty')}
              colorScheme={mode}
              askAiLabel={false}
            />
            <InlineAiAsk
              prompt={t('master.historySheet.emptyPrompt')}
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
                onRename={onRenameSession}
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
