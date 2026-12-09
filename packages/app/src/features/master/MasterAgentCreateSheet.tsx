// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「新建智能体」共享抽屉（2026-12-09 立）。
 *
 * 为什么有这一层：Web 的 `MasterAgentCreateForm` 一直只有桌面一份，移动端此前
 * 想加一个能干活的智能体只能去电脑 —— 而用户对总管的核心要求恰恰是「随时新增
 * 智能体」。本组件把新建的最小必需字段搬到共享层，RN 与小程序直渲同一份。
 *
 * 刻意不做团队下拉/模板/工具多选：手机先建个人智能体（scope=personal），
 * 团队归属、角色微调、技能模板这些高级配置去 Web 面板补；后端 POST 的缺省
 * 语义与 Web 一致（role 缺省 custom、model 缺省用默认）。
 *
 * 取数与提交由宿主注入（use-master-agents 的 createDefinition）；
 * 机器名（name）由 @ihui/shared 的 masterAgentSlug 生成，组件与端内都不自算。
 */

import { useMemo, useState } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { X } from 'lucide-react-native'
import { getTokens } from '../../theme/tokens'
import { createMasterStyles } from './master-styles'
import type { MasterAgentCreateInput } from './use-master-agents'

export interface MasterAgentCreateSheetProps {
  visible: boolean
  colorScheme?: 'light' | 'dark'
  /** 宿主正在提交（按钮转圈、禁止重复点）。 */
  busy?: boolean
  /** 上一次提交失败的回执（宿主传入）。 */
  error?: string
  onClose: () => void
  onSubmit: (input: MasterAgentCreateInput) => void | Promise<void>
}

interface CreateForm {
  displayName: string
  role: string
  description: string
  systemPrompt: string
  model: string
  tools: string
  skills: string
}

const EMPTY_FORM: CreateForm = {
  displayName: '',
  role: '',
  description: '',
  systemPrompt: '',
  model: '',
  tools: '',
  skills: '',
}

/** 逗号/顿号/空白都能当分隔符；空项过滤掉，不把 "" 当工具名提交。 */
function splitList(text: string): string[] {
  return text
    .split(/[,，、\s]+/)
    .map((item) => item.trim())
    .filter(Boolean)
}

export function MasterAgentCreateSheet({
  visible,
  colorScheme,
  busy = false,
  error = '',
  onClose,
  onSubmit,
}: MasterAgentCreateSheetProps) {
  const mode = colorScheme ?? 'light'
  const tk = useMemo(() => getTokens(mode), [mode])
  const styles = useMemo(() => createMasterStyles(tk), [tk])
  const [form, setForm] = useState<CreateForm>(EMPTY_FORM)
  const [localError, setLocalError] = useState('')
  // 裸 TextInput 必须给出可见聚焦反馈(G-978007 普查锁):记录当前聚焦字段,换品牌色描边。
  const [focusedField, setFocusedField] = useState<string | null>(null)

  if (!visible) return null

  const patch = <K extends keyof CreateForm>(key: K, value: CreateForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const submit = async () => {
    if (busy) return
    if (!form.displayName.trim()) {
      setLocalError('先给智能体起个名字。')
      return
    }
    setLocalError('')
    await onSubmit({
      displayName: form.displayName,
      role: form.role,
      description: form.description,
      systemPrompt: form.systemPrompt,
      model: form.model,
      tools: splitList(form.tools),
      skills: splitList(form.skills),
    })
  }

  return (
    <View style={styles.editorMask}>
      <View style={styles.editorCard}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>新建智能体</Text>
          <TouchableOpacity
            activeOpacity={0.6}
            style={styles.headerAction}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="关闭新建"
          >
            <X size={16} color={tk.text.secondary} />
          </TouchableOpacity>
        </View>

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
            placeholder="比如「周报助手」——这个名字会出现在总管和清单里"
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
            placeholder="它是干什么的（总管按这句话找人，可留空）"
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
            placeholder="告诉它：你是谁、擅长什么、按什么格式交付（可留空）"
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

          <Text style={styles.editorLabel}>工具（逗号分隔，可留空）</Text>
          <TextInput
            style={[styles.editorInput, focusedField === 'tools' ? styles.inputFocused : null]}
            value={form.tools}
            onChangeText={(text) => patch('tools', text)}
            onFocus={() => setFocusedField('tools')}
            onBlur={() => setFocusedField(null)}
            placeholder="比如 read_file, write_file"
            placeholderTextColor={tk.text.secondary}
            autoCapitalize="none"
            accessibilityLabel="工具"
          />

          <Text style={styles.editorLabel}>技能（逗号分隔，可留空）</Text>
          <TextInput
            style={[styles.editorInput, focusedField === 'skills' ? styles.inputFocused : null]}
            value={form.skills}
            onChangeText={(text) => patch('skills', text)}
            onFocus={() => setFocusedField('skills')}
            onBlur={() => setFocusedField(null)}
            placeholder="比如 周报, 摘要"
            placeholderTextColor={tk.text.secondary}
            accessibilityLabel="技能"
          />

          {localError || error ? (
            <Text style={styles.sheetError}>{localError || error}</Text>
          ) : null}
        </ScrollView>

        <View style={styles.editorFooter}>
          <TouchableOpacity
            activeOpacity={0.6}
            style={styles.confirmButton}
            onPress={onClose}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="取消新建"
          >
            <Text style={styles.confirmButtonText}>取消</Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.6}
            style={[styles.confirmButton, styles.editorSaveButton]}
            onPress={() => void submit()}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="创建"
          >
            {busy ? (
              <ActivityIndicator color={tk.brand.ctaForeground} size="small" />
            ) : (
              <Text style={styles.confirmButtonDangerText}>创建</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
