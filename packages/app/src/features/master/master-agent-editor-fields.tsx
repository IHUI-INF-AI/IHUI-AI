// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「编辑智能体」共享抽屉的字段区（2026-12-17 对齐 Web 高级字段）。
 *
 * 角色、并发/轮次、权限档、记忆闭环、工具/技能都上屏；工具与技能用逗号或
 * 换行分隔输入，提交时由请求层解析去重。
 */
import { Check } from 'lucide-react-native'
import { ScrollView, Text, View } from 'react-native'
import { AGENT_ROLE_VALUES, masterRoleLabel } from '@ihui/shared'
import type { createMasterStyles } from './master-styles'
import type { getTokens } from '../../theme/tokens'
import type { MasterAgentDraft } from './use-master-agents'

import { Input, OptionChip, Tappable } from '@ihui/ui-native'
import { FONT_WEIGHTS, ICON_SIZES } from '@ihui/design-tokens'
type MasterStyles = ReturnType<typeof createMasterStyles>
type MasterTokens = ReturnType<typeof getTokens>

const PERMISSION_MODES: Array<{ value: string; label: string }> = [
  { value: '', label: '跟随默认' },
  { value: 'default', label: '默认（写需审批）' },
  { value: 'acceptEdits', label: '自动批准编辑' },
  { value: 'plan', label: '只读' },
]

export function MasterAgentEditorFields({
  form,
  patch,
  focusedField,
  setFocusedField,
  styles,
  tk,
  error,
}: {
  form: MasterAgentDraft
  patch: <K extends keyof MasterAgentDraft>(key: K, value: MasterAgentDraft[K]) => void
  focusedField: string | null
  setFocusedField: (value: string | null) => void
  styles: MasterStyles
  tk: MasterTokens
  error: string
}) {
  const chipPalette = {
    activeBg: tk.brand.cta,
    activeBorder: tk.stroke.selected,
    activeText: tk.brand.ctaForeground,
    activeWeight: FONT_WEIGHTS.semibold,
    inactiveBg: 'transparent',
    inactiveBorder: tk.stroke.default,
    inactiveText: tk.text.secondary,
    inactiveWeight: FONT_WEIGHTS.regular,
  }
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
        placeholder="这个名字会出现在总管和清单里"
        placeholderTextColor={tk.text.secondary}
        accessibilityLabel="显示名"
      />

      <Text style={styles.editorLabel}>一句话描述</Text>
      <Input
        plain
        style={[styles.editorInput, focusedField === 'description' ? styles.inputFocused : null]}
        value={form.description}
        onChangeText={(text) => patch('description', text)}
        onFocus={() => setFocusedField('description')}
        onBlur={() => setFocusedField(null)}
        placeholder="它是干什么的（可留空）"
        placeholderTextColor={tk.text.secondary}
        accessibilityLabel="描述"
      />

      <Text style={styles.editorLabel}>角色</Text>
      <View style={styles.editorChipRow}>
        {AGENT_ROLE_VALUES.map((value) => {
          const selected = form.role === value
          return (
            <OptionChip
              key={value}
              selected={selected}
              role="radio"
              onPress={() => patch('role', value)}
              accessibilityLabel={`角色 ${masterRoleLabel(value)}`}
              label={masterRoleLabel(value)}
              variant="outline"
              palette={chipPalette}
              style={styles.editorChip}
              textStyle={styles.editorChipText}
            />
          )
        })}
      </View>

      <Text style={styles.editorLabel}>并发上限（1 到 8）</Text>
      <Input
        plain
        style={[styles.editorInput, focusedField === 'concurrency' ? styles.inputFocused : null]}
        value={form.concurrency}
        onChangeText={(text) => patch('concurrency', text)}
        onFocus={() => setFocusedField('concurrency')}
        onBlur={() => setFocusedField(null)}
        placeholder="默认 2"
        placeholderTextColor={tk.text.secondary}
        keyboardType="number-pad"
        accessibilityLabel="并发上限"
      />

      <Text style={styles.editorLabel}>轮次上限（1 到 100，留空按默认轮次）</Text>
      <Input
        plain
        style={[styles.editorInput, focusedField === 'maxTurns' ? styles.inputFocused : null]}
        value={form.maxTurns}
        onChangeText={(text) => patch('maxTurns', text)}
        onFocus={() => setFocusedField('maxTurns')}
        onBlur={() => setFocusedField(null)}
        placeholder="单个任务最多跑多少轮"
        placeholderTextColor={tk.text.secondary}
        keyboardType="number-pad"
        accessibilityLabel="轮次上限"
      />

      <Text style={styles.editorLabel}>工具（逗号或换行分隔，可留空）</Text>
      <Input
        plain
        style={[
          styles.editorInput,
          styles.editorListInput,
          focusedField === 'tools' ? styles.inputFocused : null,
        ]}
        value={form.tools}
        onChangeText={(text) => patch('tools', text)}
        onFocus={() => setFocusedField('tools')}
        onBlur={() => setFocusedField(null)}
        placeholder="例如 web_search，read_file"
        placeholderTextColor={tk.text.secondary}
        multiline
        textAlignVertical="top"
        autoCapitalize="none"
        accessibilityLabel="工具"
      />

      <Text style={styles.editorLabel}>技能（逗号或换行分隔，可留空）</Text>
      <Input
        plain
        style={[
          styles.editorInput,
          styles.editorListInput,
          focusedField === 'skills' ? styles.inputFocused : null,
        ]}
        value={form.skills}
        onChangeText={(text) => patch('skills', text)}
        onFocus={() => setFocusedField('skills')}
        onBlur={() => setFocusedField(null)}
        placeholder="例如 pdf，sheet"
        placeholderTextColor={tk.text.secondary}
        multiline
        textAlignVertical="top"
        autoCapitalize="none"
        accessibilityLabel="技能"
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
        placeholder="告诉它：你是谁、擅长什么、按什么格式交付"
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

      <Text style={styles.editorLabel}>温度（0 到 2，越大越发散）</Text>
      <Input
        plain
        style={[styles.editorInput, focusedField === 'temperature' ? styles.inputFocused : null]}
        value={form.temperature}
        onChangeText={(text) => patch('temperature', text)}
        onFocus={() => setFocusedField('temperature')}
        onBlur={() => setFocusedField(null)}
        placeholder="留空用默认值"
        placeholderTextColor={tk.text.secondary}
        keyboardType="decimal-pad"
        accessibilityLabel="温度"
      />

      <Text style={styles.editorLabel}>权限档</Text>
      <View style={styles.editorChipRow}>
        {PERMISSION_MODES.map((option) => {
          const selected = form.permissionMode === option.value
          return (
            <OptionChip
              key={option.value || 'inherit'}
              selected={selected}
              role="radio"
              onPress={() => patch('permissionMode', option.value)}
              accessibilityLabel={`权限档 ${option.label}`}
              label={option.label}
              variant="outline"
              palette={chipPalette}
              style={styles.editorChip}
              textStyle={styles.editorChipText}
            />
          )
        })}
      </View>

      <Tappable
        style={styles.editorSwitchRow}
        onPress={() => patch('memoryEnabled', !form.memoryEnabled)}
        accessibilityRole="button"
        accessibilityLabel={form.memoryEnabled ? '关闭记忆闭环' : '打开记忆闭环'}
      >
        <View
          style={[styles.editorSwitchBox, form.memoryEnabled ? styles.editorSwitchBoxOn : null]}
        >
          {form.memoryEnabled ? (
            <Check size={ICON_SIZES.xs} color={tk.brand.ctaForeground} />
          ) : null}
        </View>
        <View style={styles.sessionBody}>
          <Text style={styles.editorSwitchTitle}>启用记忆闭环</Text>
          <Text style={styles.agentMeta}>关掉＝无状态，不记会话历史。</Text>
        </View>
      </Tappable>

      <Tappable
        style={styles.editorSwitchRow}
        onPress={() => patch('isDispatchable', !form.isDispatchable)}
        accessibilityRole="button"
        accessibilityLabel={form.isDispatchable ? '关闭接调度' : '打开接调度'}
      >
        <View
          style={[styles.editorSwitchBox, form.isDispatchable ? styles.editorSwitchBoxOn : null]}
        >
          {form.isDispatchable ? (
            <Check size={ICON_SIZES.xs} color={tk.brand.ctaForeground} />
          ) : null}
        </View>
        <View style={styles.sessionBody}>
          <Text style={styles.editorSwitchTitle}>接进总管调度</Text>
          <Text style={styles.agentMeta}>
            打开后总管能直接派活给它；关掉只是停用派发，提示词都保留。
          </Text>
        </View>
      </Tappable>

      {error ? <Text style={styles.sheetError}>{error}</Text> : null}
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
