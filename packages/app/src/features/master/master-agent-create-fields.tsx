// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「新建智能体」共享抽屉的字段区（2026-12-10 O76 第二十三刀）。
 *
 * 六个输入行与聚焦态描边从抽屉原样抽出，宿主只负责滚动容器与底部按钮。
 */
import { ScrollView, Text, View } from 'react-native'
import {
  AGENT_ROLE_VALUES,
  AGENT_TEMPLATES,
  masterRoleLabel,
  seedAgentDraft,
  type AgentDraftSeed,
} from '@ihui/shared'
import type { createMasterStyles } from './master-styles'
import type { getTokens } from '../../theme/tokens'
import type { CreateForm } from './master-agent-create-form-model'

import { useAppColorScheme, Button, Input, OptionChip } from '@ihui/ui-native'
import { FONT_WEIGHTS } from '@ihui/design-tokens'
import { FieldError } from '../../components/FieldError'
type MasterStyles = ReturnType<typeof createMasterStyles>
type MasterTokens = ReturnType<typeof getTokens>

export function MasterAgentCreateFields({
  form,
  patch,
  focusedField,
  setFocusedField,
  oneLiner,
  setOneLiner,
  applySeed,
  draftNote,
  styles,
  tk,
  fieldError,
}: {
  form: CreateForm
  patch: <K extends keyof CreateForm>(key: K, value: CreateForm[K]) => void
  focusedField: string | null
  setFocusedField: (value: string | null) => void
  oneLiner: string
  setOneLiner: (value: string) => void
  applySeed: (seed: AgentDraftSeed) => void
  draftNote: string
  styles: MasterStyles
  tk: MasterTokens
  fieldError: string
}) {
  const colorScheme = useAppColorScheme()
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
      <View style={styles.seedPanel}>
        <Text style={styles.editorLabel}>一句话说你要它干什么</Text>
        <View style={styles.seedRow}>
          <Input
            plain
            style={[styles.editorInput, styles.seedInput]}
            value={oneLiner}
            onChangeText={setOneLiner}
            placeholder="例如：把一周的群消息整理成一份周报"
            placeholderTextColor={tk.text.secondary}
            maxLength={120}
            accessibilityLabel="一句话说你要它干什么"
          />
          <Button
            variant="default"
            size="mini"
            onPress={() => applySeed(seedAgentDraft(oneLiner))}
            accessibilityLabel="生成草案"
          >
            生成草案
          </Button>
        </View>
        <View style={styles.editorChipRow}>
          {AGENT_TEMPLATES.map((template) => (
            <OptionChip
              key={template.id}
              role="button"
              onPress={() => {
                setOneLiner(template.oneLiner)
                applySeed(seedAgentDraft(template.oneLiner))
              }}
              accessibilityLabel={`模板 ${template.label}`}
              label={template.label}
              variant="outline"
              palette={chipPalette}
              style={styles.editorChip}
              textStyle={styles.editorChipText}
            />
          ))}
        </View>
        {draftNote ? <Text style={styles.seedNote}>{draftNote}</Text> : null}
      </View>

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

      {fieldError ? <FieldError colorScheme={colorScheme} message={fieldError} /> : null}
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
