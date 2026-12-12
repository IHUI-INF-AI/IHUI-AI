// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「编辑提示词与模型」共享抽屉（2026-12-06 立）。
 *
 * Web 端这份能力住在 `components/master/MasterAgentEditor.tsx`（面板内弹层），
 * 移动端此前完全没有 —— 手机上想把某个智能体的提示词改一句，只能去电脑。
 * 本组件把同一批后端字段（displayName/description/systemPrompt/model/temperature/
 * isDispatchable）搬到共享层，RN 与小程序直渲同一份。
 *
 * 刻意不做工具/技能/角色/并发：这些是桌面端的精细配置，PATCH 是部分更新，
 * 不带就不动 —— 手机上少几个开关，不会把电脑上配好的东西冲掉。
 *
 * 取数与保存由宿主注入（use-master-agents 的 loadDraft/saveDraft），
 * 组件本身不发请求，三端共用同一套口径。
 */

import { useEffect, useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { X } from 'lucide-react-native'
import { getTokens } from '../../theme/tokens'
import { createMasterStyles } from './master-styles'
import type { MasterAgentDraft, MasterAgentDraftSnapshot } from './use-master-agents'
import { MasterAgentEditorFields } from './master-agent-editor-fields'

import { DIALOG_HEIGHT_RATIOS, Loading, Tappable, useDialogMaxHeightStyle } from '@ihui/ui-native'
export interface MasterAgentEditorSheetProps {
  visible: boolean
  definitionId: string
  colorScheme?: 'light' | 'dark'
  onClose: () => void
  onSaved: () => void
  loadDraft: (definitionId: string) => Promise<MasterAgentDraftSnapshot | null>
  saveDraft: (definitionId: string, version: number, draft: MasterAgentDraft) => Promise<boolean>
}

const EMPTY_DRAFT: MasterAgentDraft = {
  displayName: '',
  description: '',
  systemPrompt: '',
  model: '',
  temperature: '',
  isDispatchable: true,
}

export function MasterAgentEditorSheet({
  visible,
  definitionId,
  colorScheme,
  onClose,
  onSaved,
  loadDraft,
  saveDraft,
}: MasterAgentEditorSheetProps) {
  const mode = colorScheme ?? 'light'
  const tk = useMemo(() => getTokens(mode), [mode])
  const styles = useMemo(() => createMasterStyles(tk), [tk])
  // 编辑器限高走统一比例档,不在样式表里写裸百分比
  const cardMaxStyle = useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.nearFull)

  const [form, setForm] = useState<MasterAgentDraft>(EMPTY_DRAFT)
  const [version, setVersion] = useState(0)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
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
    void (async () => {
      const snapshot = await loadDraft(definitionId)
      if (!alive) return
      if (snapshot) {
        setForm(snapshot.draft)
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

  const submit = async () => {
    if (saving || loading) return
    setSaving(true)
    setError('')
    const ok = await saveDraft(definitionId, version, form)
    setSaving(false)
    if (ok) {
      onSaved()
      onClose()
    } else {
      setError('保存没成功。若刚在别处改过，关掉重开再试。')
    }
  }

  return (
    <View style={styles.editorMask}>
      <View style={[styles.editorCard, cardMaxStyle]}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>提示词与模型</Text>
          <Tappable
            style={styles.headerAction}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="关闭编辑"
          >
            <X size={16} color={tk.text.secondary} />
          </Tappable>
        </View>

        {loading ? (
          <View style={styles.editorLoading}>
            <Loading size={20} color={tk.text.secondary} />
            <Text style={styles.sheetHint}>正在读这条定义…</Text>
          </View>
        ) : (
          <MasterAgentEditorFields
            form={form}
            patch={patch}
            focusedField={focusedField}
            setFocusedField={setFocusedField}
            styles={styles}
            tk={tk}
            error={error}
          />
        )}
        <View style={styles.editorFooter}>
          <Tappable
            style={styles.confirmButton}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="取消"
          >
            <Text style={styles.confirmButtonText}>取消</Text>
          </Tappable>
          <Tappable
            style={[styles.confirmButton, styles.editorSaveButton]}
            onPress={() => void submit()}
            disabled={loading || saving}
            accessibilityRole="button"
            accessibilityLabel="保存"
          >
            {saving ? (
              <Loading size={20} color={tk.brand.ctaForeground} />
            ) : (
              <Text style={styles.confirmButtonDangerText}>保存</Text>
            )}
          </Tappable>
        </View>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
