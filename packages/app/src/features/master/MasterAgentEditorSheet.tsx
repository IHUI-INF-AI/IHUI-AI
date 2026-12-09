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
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { Check, X } from 'lucide-react-native'
import { getTokens } from '../../theme/tokens'
import { createMasterStyles } from './master-styles'
import type { MasterAgentDraft, MasterAgentDraftSnapshot } from './use-master-agents'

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
      <View style={styles.editorCard}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>提示词与模型</Text>
          <TouchableOpacity
            activeOpacity={0.6}
            style={styles.headerAction}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="关闭编辑"
          >
            <X size={16} color={tk.text.secondary} />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.editorLoading}>
            <ActivityIndicator color={tk.text.secondary} />
            <Text style={styles.sheetHint}>正在读这条定义…</Text>
          </View>
        ) : (
          <ScrollView
            style={styles.editorScroll}
            contentContainerStyle={styles.editorContent}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.editorLabel}>显示名</Text>
            <TextInput
              style={[
                styles.editorInput,
                focusedField === 'displayName' ? styles.inputFocused : null,
              ]}
              value={form.displayName}
              onChangeText={(text) => patch('displayName', text)}
              onFocus={() => setFocusedField('displayName')}
              onBlur={() => setFocusedField(null)}
              placeholder="这个名字会出现在总管和清单里"
              placeholderTextColor={tk.text.secondary}
              accessibilityLabel="显示名"
            />

            <Text style={styles.editorLabel}>一句话描述</Text>
            <TextInput
              style={[
                styles.editorInput,
                focusedField === 'description' ? styles.inputFocused : null,
              ]}
              value={form.description}
              onChangeText={(text) => patch('description', text)}
              onFocus={() => setFocusedField('description')}
              onBlur={() => setFocusedField(null)}
              placeholder="它是干什么的（可留空）"
              placeholderTextColor={tk.text.secondary}
              accessibilityLabel="描述"
            />

            <Text style={styles.editorLabel}>系统提示词</Text>
            <TextInput
              style={[
                styles.editorInput,
                styles.editorPromptInput,
                focusedField === 'systemPrompt' ? styles.inputFocused : null,
              ]}
              value={form.systemPrompt}
              onChangeText={(text) => patch('systemPrompt', text)}
              onFocus={() => setFocusedField('systemPrompt')}
              onBlur={() => setFocusedField(null)}
              placeholder="告诉它：你是谁、擅长什么、按什么格式交付"
              placeholderTextColor={tk.text.secondary}
              multiline
              textAlignVertical="top"
              accessibilityLabel="系统提示词"
            />

            <Text style={styles.editorLabel}>模型</Text>
            <TextInput
              style={[styles.editorInput, focusedField === 'model' ? styles.inputFocused : null]}
              value={form.model}
              onChangeText={(text) => patch('model', text)}
              onFocus={() => setFocusedField('model')}
              onBlur={() => setFocusedField(null)}
              placeholder="留空用默认模型"
              placeholderTextColor={tk.text.secondary}
              autoCapitalize="none"
              accessibilityLabel="模型"
            />

            <Text style={styles.editorLabel}>温度（0 到 2，越大越发散）</Text>
            <TextInput
              style={[
                styles.editorInput,
                focusedField === 'temperature' ? styles.inputFocused : null,
              ]}
              value={form.temperature}
              onChangeText={(text) => patch('temperature', text)}
              onFocus={() => setFocusedField('temperature')}
              onBlur={() => setFocusedField(null)}
              placeholder="留空用默认值"
              placeholderTextColor={tk.text.secondary}
              keyboardType="decimal-pad"
              accessibilityLabel="温度"
            />

            <TouchableOpacity
              activeOpacity={0.6}
              style={styles.editorSwitchRow}
              onPress={() => patch('isDispatchable', !form.isDispatchable)}
              accessibilityRole="button"
              accessibilityLabel={form.isDispatchable ? '关闭接调度' : '打开接调度'}
            >
              <View
                style={[
                  styles.editorSwitchBox,
                  form.isDispatchable ? styles.editorSwitchBoxOn : null,
                ]}
              >
                {form.isDispatchable ? <Check size={12} color={tk.brand.ctaForeground} /> : null}
              </View>
              <View style={styles.sessionBody}>
                <Text style={styles.editorSwitchTitle}>接进总管调度</Text>
                <Text style={styles.agentMeta}>
                  打开后总管能直接派活给它；关掉只是停用派发，提示词都保留。
                </Text>
              </View>
            </TouchableOpacity>

            {error ? <Text style={styles.sheetError}>{error}</Text> : null}
          </ScrollView>
        )}

        <View style={styles.editorFooter}>
          <TouchableOpacity
            activeOpacity={0.6}
            style={styles.confirmButton}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="取消"
          >
            <Text style={styles.confirmButtonText}>取消</Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.6}
            style={[styles.confirmButton, styles.editorSaveButton]}
            onPress={() => void submit()}
            disabled={loading || saving}
            accessibilityRole="button"
            accessibilityLabel="保存"
          >
            {saving ? (
              <ActivityIndicator color={tk.brand.ctaForeground} size="small" />
            ) : (
              <Text style={styles.confirmButtonDangerText}>保存</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
