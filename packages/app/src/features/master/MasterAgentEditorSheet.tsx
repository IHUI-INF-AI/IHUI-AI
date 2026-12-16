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
import { X } from 'lucide-react-native'
import { getTokens } from '../../theme/tokens'
import { createMasterStyles } from './master-styles'
import type {
  MasterAgentDraft,
  MasterAgentDraftExtras,
  MasterAgentDraftSnapshot,
  MasterAgentRollbackResult,
  MasterAgentVersionView,
  MasterAgentVersionsResult,
} from './use-master-agents'
import { MasterAgentEditorFields } from './master-agent-editor-fields'

import {
  Button,
  DIALOG_HEIGHT_RATIOS,
  Loading,
  Tappable,
  useDialogMaxHeightStyle,
} from '@ihui/ui-native'
import { ICON_SIZES } from '@ihui/design-tokens'
export interface MasterAgentEditorSheetProps {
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
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(time)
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
  const mode = colorScheme ?? 'light'
  const tk = useMemo(() => getTokens(mode), [mode])
  const styles = useMemo(() => createMasterStyles(tk), [tk])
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
        setError('这条定义没读出来，关掉重开再试。')
      }
      setLoading(false)
    })()
    return () => {
      alive = false
    }
  }, [visible, definitionId, loadDraft])

  if (!visible) return null

  const patch = <K extends keyof MasterAgentDraft>(key: K, value: MasterAgentDraft[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const refreshVersions = async () => {
    if (!loadVersions) return
    setVersionsLoading(true)
    setError('')
    const result = await loadVersions(definitionId)
    if (result.ok) setVersions(result.items)
    else setError(result.message || '版本历史读取失败，稍后再试。')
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
      setError('保存没成功。若刚在别处改过，关掉重开再试。')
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
    setError(result.message || '回滚没成功，稍后再试。')
  }

  return (
    <View style={styles.editorMask}>
      <View style={[styles.editorCard, cardMaxStyle]}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>编辑智能体</Text>
          <Tappable
            style={styles.headerAction}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="关闭编辑"
          >
            <X size={ICON_SIZES.md} color={tk.text.secondary} />
          </Tappable>
        </View>

        {!loading ? (
          <View style={styles.editorTabs}>
            <Tappable
              style={[styles.editorTab, tab === 'edit' ? styles.editorTabActive : null]}
              onPress={() => selectTab('edit')}
              accessibilityRole="button"
              accessibilityLabel="编辑"
            >
              <Text style={[styles.editorTabText, tab === 'edit' ? styles.editorTabTextActive : null]}>
                编辑
              </Text>
            </Tappable>
            <Tappable
              style={[styles.editorTab, tab === 'versions' ? styles.editorTabActive : null]}
              onPress={() => selectTab('versions')}
              accessibilityRole="button"
              accessibilityLabel="版本"
            >
              <Text
                style={[styles.editorTabText, tab === 'versions' ? styles.editorTabTextActive : null]}
              >
                版本
              </Text>
            </Tappable>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.editorLoading}>
            <Loading size={ICON_SIZES.xl} color={tk.text.secondary} />
            <Text style={styles.sheetHint}>正在读这条定义…</Text>
          </View>
        ) : tab === 'edit' ? (
          <MasterAgentEditorFields
            form={form}
            patch={patch}
            focusedField={focusedField}
            setFocusedField={setFocusedField}
            styles={styles}
            tk={tk}
            error={error}
          />
        ) : (
          <ScrollView style={styles.editorScroll} contentContainerStyle={styles.versionList}>
            {rollbackTarget ? (
              <View style={styles.versionRow}>
                <View style={styles.versionBody}>
                  <Text style={styles.versionTitle}>回到 v{rollbackTarget.version}？</Text>
                  <Text style={styles.versionMeta}>
                    会把这一版的内容复制成新的一版，当前版本和中间版本都保留，不会丢。
                  </Text>
                </View>
              </View>
            ) : null}
            {versionsLoading ? (
              <View style={styles.editorLoading}>
                <Loading size={ICON_SIZES.xl} color={tk.text.secondary} />
                <Text style={styles.sheetHint}>正在读取版本…</Text>
              </View>
            ) : versions.length === 0 ? (
              <Text style={styles.editorEmptyText}>还没有历史版本。</Text>
            ) : (
              versions.map((item) => {
                const current = item.version === version
                return (
                  <View key={item.version} style={styles.versionRow}>
                    <View style={styles.versionBody}>
                      <Text style={styles.versionTitle}>
                        v{item.version}
                        {current ? ' · 当前' : ''}
                      </Text>
                      <Text style={styles.versionMeta}>{item.changeSummary || '无变更说明'}</Text>
                      <Text style={styles.versionMeta}>{formatVersionTime(item.createdAt)}</Text>
                    </View>
                    {!current && rollbackDraft ? (
                      <Tappable
                        style={styles.versionAction}
                        onPress={() => setRollbackTarget(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`回到 v${item.version}`}
                      >
                        <Text style={styles.versionActionText}>回到这版</Text>
                      </Tappable>
                    ) : null}
                  </View>
                )
              })
            )}
            {error ? <Text style={styles.sheetError}>{error}</Text> : null}
          </ScrollView>
        )}

        <View style={styles.editorFooter}>
          {tab === 'versions' && rollbackTarget ? (
            <>
              <Tappable
                style={styles.confirmButton}
                onPress={() => setRollbackTarget(null)}
                accessibilityRole="button"
                accessibilityLabel="取消回滚"
              >
                <Text style={styles.confirmButtonText}>取消</Text>
              </Tappable>
              <Button
                onPress={() => void confirmRollback()}
                disabled={rollingBack}
                accessibilityLabel="确认回滚"
              >
                {rollingBack ? (
                  <Loading size={ICON_SIZES.xl} color={tk.brand.ctaForeground} />
                ) : (
                  '确认回滚'
                )}
              </Button>
            </>
          ) : tab === 'edit' ? (
            <>
              <Tappable
                style={styles.confirmButton}
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="取消"
              >
                <Text style={styles.confirmButtonText}>取消</Text>
              </Tappable>
              <Button
                onPress={() => void submit()}
                disabled={loading || saving}
                accessibilityLabel="保存"
              >
                {saving ? <Loading size={ICON_SIZES.xl} color={tk.brand.ctaForeground} /> : '保存'}
              </Button>
            </>
          ) : (
            <Button onPress={onClose} accessibilityLabel="关闭">
              关闭
            </Button>
          )}
        </View>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
