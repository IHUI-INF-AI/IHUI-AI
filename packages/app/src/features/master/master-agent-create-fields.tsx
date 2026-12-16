// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「新建智能体」共享抽屉的字段区（2026-12-10 O76 第二十三刀）。
 *
 * 六个输入行与聚焦态描边从抽屉原样抽出，宿主只负责滚动容器与底部按钮。
 */
import { ScrollView, Text, View } from 'react-native'
import { AGENT_ROLE_VALUES, masterRoleLabel } from '@ihui/shared'
import type { createMasterStyles } from './master-styles'
import type { getTokens } from '../../theme/tokens'
import type { CreateForm } from './master-agent-create-form-model'

import { Input, Tappable } from '@ihui/ui-native'
type MasterStyles = ReturnType<typeof createMasterStyles>
type MasterTokens = ReturnType<typeof getTokens>

export function MasterAgentCreateFields({
  form,
  patch,
  focusedField,
  setFocusedField,
  styles,
  tk,
  error,
}: {
  form: CreateForm
  patch: <K extends keyof CreateForm>(key: K, value: CreateForm[K]) => void
  focusedField: string | null
  setFocusedField: (value: string | null) => void
  styles: MasterStyles
  tk: MasterTokens
  error: string
}) {
  return (
    <ScrollView
      style={styles.editorScroll}
      contentContainerStyle={styles.editorContent}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.editorLabel}>显示名</Text>
      <Input
        plain
        style={[styles.editorInput, focusedField === 'displayName' ? styles.inputFocused : null]}
        value={form.displayName}
        onChangeText={(text) => patch('displayName', text)}
        onFocus={() => setFocusedField('displayName')}
        onBlur={() => setFocusedField(null)}
        placeholder="比如「周报助手」——这个名字会出现在总管和清单里"
        placeholderTextColor={tk.text.secondary}
        accessibilityLabel="显示名"
      />

      <Text style={styles.editorLabel}>角色（决定总管怎么用它）</Text>
      <View style={styles.editorChipRow}>
        {AGENT_ROLE_VALUES.map((value) => {
          const selected = form.role === value
          return (
            <Tappable
              key={value}
              style={[styles.editorChip, selected ? styles.editorChipActive : null]}
              onPress={() => patch('role', value)}
              accessibilityRole="button"
              accessibilityLabel={`角色 ${masterRoleLabel(value)}`}
            >
              <Text style={[styles.editorChipText, selected ? styles.editorChipTextActive : null]}>
                {masterRoleLabel(value)}
              </Text>
            </Tappable>
          )
        })}
      </View>

      <Text style={styles.editorLabel}>一句话描述</Text>
      <Input
        plain
        style={[styles.editorInput, focusedField === 'description' ? styles.inputFocused : null]}
        value={form.description}
        onChangeText={(text) => patch('description', text)}
        onFocus={() => setFocusedField('description')}
        onBlur={() => setFocusedField(null)}
        placeholder="它是干什么的（总管按这句话找人，可留空）"
        placeholderTextColor={tk.text.secondary}
        accessibilityLabel="描述"
      />

      <Text style={styles.editorLabel}>系统提示词</Text>
      <Input
        plain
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
      <Input
        plain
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
      <Input
        plain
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
      <Input
        plain
        style={[styles.editorInput, focusedField === 'skills' ? styles.inputFocused : null]}
        value={form.skills}
        onChangeText={(text) => patch('skills', text)}
        onFocus={() => setFocusedField('skills')}
        onBlur={() => setFocusedField(null)}
        placeholder="比如 周报, 摘要"
        placeholderTextColor={tk.text.secondary}
        accessibilityLabel="技能"
      />

      {error ? <Text style={styles.sheetError}>{error}</Text> : null}
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
