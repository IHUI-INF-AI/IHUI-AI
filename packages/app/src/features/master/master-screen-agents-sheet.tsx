// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」的「我的智能体」抽屉（2026-12-10 O76 第三十二刀），从 master-screen-sheets 拆出。
 */
import { useEffect, useMemo, useState } from 'react'
import { FlatList, Text, View } from 'react-native'
import { Plus } from 'lucide-react-native'
import { ICON_SIZES, rnSpacing } from '@ihui/design-tokens'
import { InlineAiAsk } from '../../components/InlineAiAsk'
import type { AppThemeTokens } from '../../theme/tokens'
import { EmptyState } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { MasterAgentRow } from './master-screen-items'
import { useMasterT } from './master-i18n'
import type { MasterAgentSummary } from './master-screen-types'
import type { createMasterStyles } from './master-styles'

import { Button, CloseButton, Tappable } from '@ihui/ui-native'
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
  definitionToggleError,
  canEditDefinition,
  agentDeleteBusyId,
  definitionDeleteBusyId,
  definitionToggling = false,
  createAgentLabel,
  onCreate,
  onOpenAgent,
  onToggleDefinitions,
  onOpenAgentChat,
  onDeleteAgent,
  onDeleteDefinition,
  onEditDefinition,
  onConfirmWorkspace,
  onConfirmDefinition,
  onOpenOpsHub,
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
  definitionToggleError?: string
  canEditDefinition: boolean
  agentDeleteBusyId: string | null
  definitionDeleteBusyId: string | null
  definitionToggling?: boolean
  createAgentLabel: string
  onCreate?: () => void
  onOpenAgent?: (agentId: string) => void
  onToggleDefinitions?: (
    definitionIds: string[],
    action: 'enable' | 'disable',
  ) => Promise<boolean> | void
  onOpenAgentChat?: (definitionId: string, name: string) => void
  onDeleteAgent?: (agentId: string) => void
  onDeleteDefinition?: (definitionId: string) => void
  onEditDefinition: (definitionId: string) => void
  onConfirmWorkspace: (agentId: string) => void
  onConfirmDefinition: (agentId: string) => void
  /** 2026-12-31 Q4-01：打开总管工作台（工作台智能体 / 角色 / 项目 / 待办）。 */
  onOpenOpsHub?: () => void
}) {
  const t = useMasterT()
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!open) {
      setSelectionMode(false)
      setSelectedIds(new Set())
    }
  }, [open])

  const selectableIds = useMemo(() => {
    const ids = new Set<string>()
    if (!canEditDefinition) return ids
    for (const agent of agents ?? []) {
      if (agent.source === 'registry' && agent.id) ids.add(agent.id)
    }
    return ids
  }, [agents, canEditDefinition])

  const canBatch = !!onToggleDefinitions && selectableIds.size > 0
  const selectedCount = Array.from(selectedIds).filter((id) => selectableIds.has(id)).length

  const exitSelection = () => {
    setSelectionMode(false)
    setSelectedIds(new Set())
  }

  const toggleSelect = (agentId: string) => {
    if (definitionToggling || !selectableIds.has(agentId)) return
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(agentId)) next.delete(agentId)
      else next.add(agentId)
      return next
    })
  }

  const runBatch = async (action: 'enable' | 'disable') => {
    if (!onToggleDefinitions || definitionToggling) return
    const ids = Array.from(selectedIds).filter((id) => selectableIds.has(id))
    if (ids.length === 0) return
    const ok = await onToggleDefinitions(ids, action)
    if (ok !== false) exitSelection()
  }

  if (!open) return null
  return (
    <>
      <Tappable
        style={styles.sheetBackdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('master.agentsSheet.closeA11y')}
      />
      <View style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>{t('master.agentsSheet.title')}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm }}>
            {onOpenOpsHub && !selectionMode ? (
              <Button
                variant="outline"
                size="xs"
                style={styles.headerAction}
                onPress={onOpenOpsHub}
                accessibilityLabel={t('master.opsHub.entry')}
              >
                <Text style={styles.headerActionText}>{t('master.opsHub.entry')}</Text>
              </Button>
            ) : null}
            {canBatch ? (
              <Button
                variant="outline"
                size="xs"
                style={styles.headerAction}
                onPress={() => {
                  if (selectionMode) exitSelection()
                  else setSelectionMode(true)
                }}
                accessibilityLabel={
                  selectionMode
                    ? t('master.agentsSheet.batchCancel')
                    : t('master.agentsSheet.batch')
                }
              >
                <Text style={styles.headerActionText}>
                  {selectionMode
                    ? t('master.agentsSheet.batchCancel')
                    : t('master.agentsSheet.batch')}
                </Text>
              </Button>
            ) : null}
            {onCreate && !selectionMode ? (
              <Button
                variant="outline"
                size="xs"
                style={styles.headerAction}
                onPress={onCreate}
                accessibilityLabel={createAgentLabel}
              >
                <Plus size={ICON_SIZES.md} color={tk.text.secondary} />
                <Text style={styles.headerActionText}>{createAgentLabel}</Text>
              </Button>
            ) : null}
            <CloseButton onPress={onClose} accessibilityLabel={t('common.close')} />
          </View>
        </View>
        {selectionMode ? (
          <>
            <View style={styles.sheetBatchBar}>
              <Text style={styles.sheetBatchMeta}>
                {t('master.agentsSheet.batchSelected', { count: selectedCount })}
              </Text>
              <View style={styles.sheetBatchActions}>
                <Button
                  variant="outline"
                  size="xs"
                  style={styles.headerAction}
                  disabled={selectedCount === 0 || definitionToggling}
                  onPress={() => void runBatch('disable')}
                >
                  <Text style={styles.headerActionText}>{t('master.agentsSheet.batchDisable')}</Text>
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  style={styles.headerAction}
                  disabled={selectedCount === 0 || definitionToggling}
                  onPress={() => void runBatch('enable')}
                >
                  <Text style={styles.headerActionText}>{t('master.agentsSheet.batchEnable')}</Text>
                </Button>
              </View>
            </View>
            <Text style={styles.sheetHint}>{t('master.agentsSheet.batchHint')}</Text>
          </>
        ) : null}
        {agentDeleteError || definitionDeleteError || definitionToggleError ? (
          <ErrorToast
            message={agentDeleteError || definitionDeleteError || definitionToggleError || ''}
          />
        ) : null}
        {agentsLoading && (agents?.length ?? 0) === 0 ? (
          <Text style={styles.sheetHint}>{t('master.agentsSheet.loading')}</Text>
        ) : null}
        {!agentsLoading && (agents?.length ?? 0) === 0 ? (
          <View style={styles.sheetEmpty}>
            <EmptyState
              dense
              title={t('master.agentsSheet.empty')}
              colorScheme={mode}
              askAiLabel={false}
            />
            <InlineAiAsk
              prompt={t('master.agentsSheet.emptyPrompt')}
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
                selectionMode={selectionMode}
                selected={selectedIds.has(item.id)}
                selectable={selectableIds.has(item.id)}
                onToggleSelect={toggleSelect}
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
