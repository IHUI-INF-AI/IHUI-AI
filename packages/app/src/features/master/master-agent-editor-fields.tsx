// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「编辑智能体」共享抽屉的字段区（2026-12-17 对齐 Web 高级字段）。
 *
 * 角色、并发/轮次、权限档、记忆闭环、工具/技能都上屏；工具与技能用逗号或
 * 换行分隔输入，提交时由请求层解析去重。基础字段行与角色芯片复用 master-agent-form-parts。
 */
import { Text, View } from 'react-native'
import type { createMasterStyles } from './master-styles'
import type { getTokens } from '../../theme/tokens'
import type { MasterAgentDraft } from './use-master-agents'

import { Checkbox, OptionChip, Tappable } from '@ihui/ui-native'
import {
  MasterAgentFormScroll,
  MasterAgentInputField,
  MasterAgentRoleChips,
  masterAgentChipPalette,
} from './master-agent-form-parts'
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
}: {
  form: MasterAgentDraft
  patch: <K extends keyof MasterAgentDraft>(key: K, value: MasterAgentDraft[K]) => void
  focusedField: string | null
  setFocusedField: (value: string | null) => void
  styles: MasterStyles
  tk: MasterTokens
}) {
  const chipPalette = masterAgentChipPalette(tk)
  return (
    <MasterAgentFormScroll styles={styles}>
      <MasterAgentInputField
        field="displayName"
        label="显示名"
        value={form.displayName}
        onChangeText={(text) => patch('displayName', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder="这个名字会出现在总管和清单里"
        accessibilityLabel="显示名"
      />

      <MasterAgentInputField
        field="description"
        label="一句话描述"
        value={form.description}
        onChangeText={(text) => patch('description', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder="它是干什么的（可留空）"
        accessibilityLabel="描述"
      />

      <MasterAgentRoleChips
        role={form.role}
        onSelect={(value) => patch('role', value)}
        label="角色"
        styles={styles}
        tk={tk}
      />

      <MasterAgentInputField
        field="concurrency"
        label="并发上限（1 到 8）"
        value={form.concurrency}
        onChangeText={(text) => patch('concurrency', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder="默认 2"
        accessibilityLabel="并发上限"
        keyboardType="number-pad"
      />

      <MasterAgentInputField
        field="maxTurns"
        label="轮次上限（1 到 100，留空按默认轮次）"
        value={form.maxTurns}
        onChangeText={(text) => patch('maxTurns', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder="单个任务最多跑多少轮"
        accessibilityLabel="轮次上限"
        keyboardType="number-pad"
      />

      <MasterAgentInputField
        field="tools"
        label="工具（逗号或换行分隔，可留空）"
        value={form.tools}
        onChangeText={(text) => patch('tools', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder="例如 web_search，read_file"
        accessibilityLabel="工具"
        variant="list"
        multiline
        autoCapitalize="none"
      />

      <MasterAgentInputField
        field="skills"
        label="技能（逗号或换行分隔，可留空）"
        value={form.skills}
        onChangeText={(text) => patch('skills', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder="例如 pdf，sheet"
        accessibilityLabel="技能"
        variant="list"
        multiline
        autoCapitalize="none"
      />

      <MasterAgentInputField
        field="systemPrompt"
        label="系统提示词"
        value={form.systemPrompt}
        onChangeText={(text) => patch('systemPrompt', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder="告诉它：你是谁、擅长什么、按什么格式交付"
        accessibilityLabel="系统提示词"
        variant="prompt"
        multiline
      />

      <MasterAgentInputField
        field="model"
        label="模型"
        value={form.model}
        onChangeText={(text) => patch('model', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder="留空用默认模型"
        accessibilityLabel="模型"
        autoCapitalize="none"
      />

      <MasterAgentInputField
        field="temperature"
        label="温度（0 到 2，越大越发散）"
        value={form.temperature}
        onChangeText={(text) => patch('temperature', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder="留空用默认值"
        accessibilityLabel="温度"
        keyboardType="decimal-pad"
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
        <Checkbox checked={form.memoryEnabled} />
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
        <Checkbox checked={form.isDispatchable} />
        <View style={styles.sessionBody}>
          <Text style={styles.editorSwitchTitle}>接进总管调度</Text>
          <Text style={styles.agentMeta}>
            打开后总管能直接派活给它；关掉只是停用派发，提示词都保留。
          </Text>
        </View>
      </Tappable>
    </MasterAgentFormScroll>
  )
}
