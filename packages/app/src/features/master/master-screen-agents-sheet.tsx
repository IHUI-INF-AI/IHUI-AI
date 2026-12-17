// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」的「我的智能体」抽屉（2026-12-10 O76 第三十二刀），从 master-screen-sheets 拆出。
 */
import { FlatList, Text, View } from 'react-native'
import { Plus, X } from 'lucide-react-native'
import { ICON_SIZES, rnSpacing } from '@ihui/design-tokens'
import { InlineAiAsk } from '../../components/InlineAiAsk'
import type { AppThemeTokens } from '../../theme/tokens'
import { EmptyState } from '../../components/ScreenStates'
import { MasterAgentRow } from './master-screen-items'
import type { MasterAgentSummary } from './master-screen-types'
import type { createMasterStyles } from './master-styles'

import { Tappable } from '@ihui/ui-native'
export function MasterAgentsSheet({
  open,
  onClose,
  styles,
  tk,
  mode,
  agents,
  agentsLoading,
  agentDeleteError,
  definitionDeleteError,
  canEditDefinition,
  agentDeleteBusyId,
  definitionDeleteBusyId,
  createAgentLabel,
  onCreate,
  onOpenAgent,
  onOpenAgentChat,
  onDeleteAgent,
  onDeleteDefinition,
  onEditDefinition,
  onConfirmWorkspace,
  onConfirmDefinition,
}: {
  open: boolean
  onClose: () => void
  styles: ReturnType<typeof createMasterStyles>
  tk: AppThemeTokens
  mode: 'light' | 'dark'
  agents?: MasterAgentSummary[]
  agentsLoading: boolean
  agentDeleteError: string
  definitionDeleteError: string
  canEditDefinition: boolean
  agentDeleteBusyId: string | null
  definitionDeleteBusyId: string | null
  createAgentLabel: string
  onCreate?: () => void
  onOpenAgent?: (agentId: string) => void
  onOpenAgentChat?: (definitionId: string, name: string) => void
  onDeleteAgent?: (agentId: string) => void
  onDeleteDefinition?: (definitionId: string) => void
  onEditDefinition: (definitionId: string) => void
  onConfirmWorkspace: (agentId: string) => void
  onConfirmDefinition: (agentId: string) => void
}) {
  if (!open) return null
  return (
    <>
      <Tappable
        style={styles.sheetBackdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="关闭智能体"
      />
      <View style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>我的智能体</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm }}>
            {onCreate ? (
              <Tappable
                style={styles.headerAction}
                onPress={onCreate}
                accessibilityRole="button"
                accessibilityLabel={createAgentLabel}
              >
                <Plus size={ICON_SIZES.sm} color={tk.text.secondary} />
                <Text style={styles.headerActionText}>{createAgentLabel}</Text>
              </Tappable>
            ) : null}
            <Tappable
              style={styles.headerAction}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="关闭"
            >
              <X size={ICON_SIZES.md} color={tk.text.secondary} />
            </Tappable>
          </View>
        </View>
        {agentDeleteError || definitionDeleteError ? (
          <Text style={styles.sheetError}>{agentDeleteError || definitionDeleteError}</Text>
        ) : null}
        {agentsLoading && (agents?.length ?? 0) === 0 ? (
          <Text style={styles.sheetHint}>正在取智能体…</Text>
        ) : null}
        {!agentsLoading && (agents?.length ?? 0) === 0 ? (
          <View style={styles.sheetEmpty}>
            <EmptyState
              dense
              title="还没有智能体。跟总管说一句就能建一个,建好会出现在这里。"
              colorScheme={mode}
              askAiLabel={false}
            />
            <InlineAiAsk
              prompt="我还没有智能体,帮我看看怎么让总管给我建一个、它能做什么"
              colorScheme={mode}
            />
          </View>
        ) : (
          <FlatList
            style={styles.sheetList}
            contentContainerStyle={styles.sheetListContent}
            data={agents ?? []}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <MasterAgentRow
                item={item}
                styles={styles}
                tk={tk}
                canEditDefinition={canEditDefinition}
                agentDeleteBusyId={agentDeleteBusyId}
                definitionDeleteBusyId={definitionDeleteBusyId}
                onOpenAgent={onOpenAgent}
                onOpenAgentChat={onOpenAgentChat}
                onDeleteAgent={onDeleteAgent}
                onDeleteDefinition={onDeleteDefinition}
                onEditDefinition={onEditDefinition}
                onConfirmWorkspace={onConfirmWorkspace}
                onConfirmDefinition={onConfirmDefinition}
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
