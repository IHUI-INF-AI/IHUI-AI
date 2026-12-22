// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「编辑智能体」共享抽屉（2026-12-17 对齐 Web 编辑器）。
 *
 * 一份抽屉承载「编辑 / 版本」两页：高级字段（角色、并发、轮次、权限档、
 * 记忆闭环、工具、技能）全量可改；版本页读历史版本并支持确认回滚（生成
 * 新版本，旧版本保留）。取数与保存由宿主注入（use-master-agents），组件
 * 本身不发请求。
 */

import { useEffect, useMemo, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { getTokens } from '../../theme/tokens'
import { EmptyState } from '../../components/ScreenStates'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'
import { createMasterStyles } from './master-styles'
import { createMasterEditorStyles } from './master-styles-editor'
import type {
  MasterAgentDraft,
  MasterAgentDraftExtras,
  MasterAgentDraftSnapshot,
  MasterAgentRollbackResult,
  MasterAgentVersionView,
  MasterAgentVersionsResult,
} from './use-master-agents'
import { MasterAgentEditorFields } from './master-agent-editor-fields'
import { useMasterT } from './master-i18n'
import { ErrorToast } from '../../components/ErrorToast'

import {
  CloseButton,
  Button,
  DIALOG_HEIGHT_RATIOS,
  Loading,
  useDialogMaxHeightStyle,
} from '@ihui/ui-native'
import { ICON_SIZES } from '@ihui/design-tokens'
import { createDateFormatter } from '@ihui/shared/utils/date-format'
interface MasterAgentEditorSheetProps {
  visible: boolean
  definitionId: string
  colorScheme?: 'light' | 'dark'
  onClose: () => void
  onSaved: () => void
  loadDraft: (definitionId: string) => Promise<MasterAgentDraftSnapshot | null>
  saveDraft: (
    definitionId: string,
    version: number,
    draft: MasterAgentDraft,
    extras?: MasterAgentDraftExtras,
  ) => Promise<boolean>
  loadVersions?: (definitionId: string) => Promise<MasterAgentVersionsResult>
  rollbackDraft?: (
    definitionId: string,
    version: number,
    targetVersion: number,
  ) => Promise<MasterAgentRollbackResult>
}

const EMPTY_DRAFT: MasterAgentDraft = {
  displayName: '',
  description: '',
  systemPrompt: '',
  model: '',
  temperature: '',
  isDispatchable: true,
  role: 'custom',
  concurrency: '2',
  maxTurns: '',
  permissionMode: '',
  memoryEnabled: true,
  tools: '',
  skills: '',
}

function formatVersionTime(value: string): string {
  const time = new Date(value)
  if (Number.isNaN(time.getTime())) return value
  return createDateFormatter('zh-CN', 'yearMonthDayTime').format(time)
}

export function MasterAgentEditorSheet({
  visible,
  definitionId,
  colorScheme,
  onClose,
  onSaved,
  loadDraft,
  saveDraft,
  loadVersions,
  rollbackDraft,
}: MasterAgentEditorSheetProps) {
  const t = useMasterT()
  const mode = colorScheme ?? 'light'
  const tk = useMemo(() => getTokens(mode), [mode])
  const styles = useMemo(
    () => ({ ...createMasterStyles(tk), ...createMasterEditorStyles(tk) }),
    [tk],
  )
  // 编辑器限高走统一比例档,不在样式表里写裸百分比
  const cardMaxStyle = useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.nearFull)

  const [tab, setTab] = useState<'edit' | 'versions'>('edit')
  const [form, setForm] = useState<MasterAgentDraft>(EMPTY_DRAFT)
  const [extras, setExtras] = useState<MasterAgentDraftExtras | undefined>(undefined)
  const [version, setVersion] = useState(0)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [versions, setVersions] = useState<MasterAgentVersionView[]>([])
  const [versionsLoading, setVersionsLoading] = useState(false)
  const [rollbackTarget, setRollbackTarget] = useState<MasterAgentVersionView | null>(null)
  const [rollingBack, setRollingBack] = useState(false)
  // 裸 TextInput 必须给出可见聚焦反馈(G-978007 普查锁):记录当前聚焦字段,换品牌色描边。
  const [focusedField, setFocusedField] = useState<string | null>(null)

  /**
   * 每次打开都重新取一次：定义可能刚在对话里被总管改过，
   * 拿旧快照保存会命中 ifVersion 冲突（服务端会拒）。
   */
  useEffect(() => {
    if (!visible || !definitionId) return
    let alive = true
    setLoading(true)
    setError('')
    setTab('edit')
    setVersions([])
    setRollbackTarget(null)
    void (async () => {
      const snapshot = await loadDraft(definitionId)
      if (!alive) return
      if (snapshot) {
        setForm(snapshot.draft)
        setExtras(snapshot.extras)
        setVersion(snapshot.version)
      } else {
        setError(t('master.agentEditor.loadFailed'))
      }
      setLoading(false)
    })()
    return () => {
      alive = false
    }
  }, [visible, definitionId, loadDraft, t])

  if (!visible) return null

  const patch = <K extends keyof MasterAgentDraft>(key: K, value: MasterAgentDraft[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const refreshVersions = async () => {
    if (!loadVersions) return
    setVersionsLoading(true)
    setError('')
    const result = await loadVersions(definitionId)
    if (result.ok) setVersions(result.items)
    else setError(result.message || t('master.agentEditor.versionsFailed'))
    setVersionsLoading(false)
  }

  const selectTab = (next: 'edit' | 'versions') => {
    setTab(next)
    setError('')
    if (next === 'versions' && versions.length === 0 && !versionsLoading) {
      void refreshVersions()
    }
  }

  const submit = async () => {
    if (saving || loading) return
    setSaving(true)
    setError('')
    const ok = await saveDraft(definitionId, version, form, extras)
    setSaving(false)
    if (ok) {
      onSaved()
      onClose()
    } else {
      setError(t('master.agentEditor.saveFailed'))
    }
  }

  const confirmRollback = async () => {
    if (!rollbackTarget || rollingBack || !rollbackDraft) return
    setRollingBack(true)
    setError('')
    const result = await rollbackDraft(definitionId, version, rollbackTarget.version)
    setRollingBack(false)
    if (result.ok) {
      onSaved()
      onClose()
      return
    }
    setRollbackTarget(null)
    setError(result.message || t('master.agentEditor.rollbackFailed'))
  }

  return (
    <View style={styles.editorMask}>
      <View style={[styles.editorCard, cardMaxStyle]}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>{t('master.agentEditor.title')}</Text>
          <CloseButton onPress={onClose} accessibilityLabel={t('master.agentEditor.closeA11y')} />
        </View>

        {!loading ? (
          <SegmentedTabs
            testID="master-agent-editor-tabs"
            items={[
              { id: 'edit', label: t('master.agentEditor.tabEdit') },
              { id: 'versions', label: t('master.agentEditor.tabVersions') },
            ]}
            value={tab}
            onChange={(id) => selectTab(id as 'edit' | 'versions')}
            colorScheme={mode}
            style={styles.editorTabs}
          />
        ) : null}

        {loading ? (
          <View style={styles.editorLoading}>
            <Loading size={ICON_SIZES.xl} color={tk.text.secondary} />
            <Text style={styles.sheetHint}>{t('master.agentEditor.loading')}</Text>
          </View>
        ) : tab === 'edit' ? (
          <MasterAgentEditorFields
            form={form}
            patch={patch}
            focusedField={focusedField}
            setFocusedField={setFocusedField}
            styles={styles}
            tk={tk}
          />
        ) : (
          <ScrollView style={styles.editorScroll} contentContainerStyle={styles.versionList}>
            {rollbackTarget ? (
              <View style={styles.versionRow}>
                <View style={styles.versionBody}>
                  <Text style={styles.versionTitle}>
                    {t('master.agentEditor.rollbackConfirmTitle', { version: rollbackTarget.version })}
                  </Text>
                  <Text style={styles.versionMeta}>{t('master.agentEditor.rollbackConfirmDesc')}</Text>
                </View>
              </View>
            ) : null}
            {versionsLoading ? (
              <View style={styles.editorLoading}>
                <Loading size={ICON_SIZES.xl} color={tk.text.secondary} />
                <Text style={styles.sheetHint}>{t('master.agentEditor.versionsLoading')}</Text>
              </View>
            ) : versions.length === 0 ? (
              <EmptyState
                bare
                title={t('master.agentEditor.versionsEmpty')}
                colorScheme={mode}
                barePadding="sm"
              />
            ) : (
              versions.map((item) => {
                const current = item.version === version
                return (
                  <View key={item.version} style={styles.versionRow}>
                    <View style={styles.versionBody}>
                      <Text style={styles.versionTitle}>
                        v{item.version}
                        {current ? t('master.agentEditor.currentSuffix') : ''}
                      </Text>
                      <Text style={styles.versionMeta}>
                        {item.changeSummary || t('master.agentEditor.noChangeSummary')}
                      </Text>
                      <Text style={styles.versionMeta}>{formatVersionTime(item.createdAt)}</Text>
                    </View>
                    {!current && rollbackDraft ? (
                      <Button
                        variant="outline"
                        size="mini"
                        onPress={() => setRollbackTarget(item)}
                        accessibilityLabel={t('master.agentEditor.rollbackVersionA11y', {
                          version: item.version,
                        })}
                      >
                        {t('master.agentEditor.rollbackVersion')}
                      </Button>
                    ) : null}
                  </View>
                )
              })
            )}
          </ScrollView>
        )}
        {error ? <ErrorToast message={error} /> : null}

        <View style={styles.editorFooter}>
          {tab === 'versions' && rollbackTarget ? (
            <>
              <Button
                variant="secondary"
                size="regular"
                style={styles.confirmButton}
                onPress={() => setRollbackTarget(null)}
                accessibilityLabel={t('master.agentEditor.cancelRollbackA11y')}
              >
                {t('common.cancel')}
              </Button>
              <Button
                onPress={() => void confirmRollback()}
                disabled={rollingBack}
                accessibilityLabel={t('master.agentEditor.confirmRollback')}
              >
                {rollingBack ? (
                  <Loading size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
                ) : (
                  t('master.agentEditor.confirmRollback')
                )}
              </Button>
            </>
          ) : tab === 'edit' ? (
            <>
              <Button
                variant="secondary"
                size="regular"
                style={styles.confirmButton}
                onPress={onClose}
                accessibilityLabel={t('common.cancel')}
              >
                {t('common.cancel')}
              </Button>
              <Button
                onPress={() => void submit()}
                disabled={loading || saving}
                accessibilityLabel={t('master.agentEditor.save')}
              >
                {saving ? (
                  <Loading size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
                ) : (
                  t('master.agentEditor.save')
                )}
              </Button>
            </>
          ) : (
            <Button onPress={onClose} accessibilityLabel={t('common.close')}>
              {t('common.close')}
            </Button>
          )}
        </View>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠