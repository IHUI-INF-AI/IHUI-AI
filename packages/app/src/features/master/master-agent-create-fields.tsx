// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「新建智能体」共享抽屉的字段区（2026-12-10 O76 第二十三刀）。
 *
 * 字段行、聚焦反馈与角色芯片复用 master-agent-form-parts，宿主只负责滚动容器与底部按钮。
 */
import { Text, View } from 'react-native'
import { AGENT_TEMPLATES, seedAgentDraft, type AgentDraftSeed } from '@ihui/shared'
import type { createMasterStyles } from './master-styles'
import type { getTokens } from '../../theme/tokens'
import type { CreateForm } from './master-agent-create-form-model'

import { Button, Input, OptionChip } from '@ihui/ui-native'
import { FieldError } from '../../components/FieldError'
import {
  MasterAgentFormScroll,
  MasterAgentInputField,
  MasterAgentRoleChips,
  masterAgentChipPalette,
} from './master-agent-form-parts'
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
  const chipPalette = masterAgentChipPalette(tk)
  return (
    <MasterAgentFormScroll styles={styles}>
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

      <MasterAgentInputField
        field="displayName"
        label="显示名"
        value={form.displayName}
        onChangeText={(text) => patch('displayName', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder="比如「周报助手」——这个名字会出现在总管和清单里"
        accessibilityLabel="显示名"
      />

      <MasterAgentRoleChips
        role={form.role}
        onSelect={(value) => patch('role', value)}
        label="角色（决定总管怎么用它）"
        styles={styles}
        tk={tk}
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
        placeholder="它是干什么的（总管按这句话找人，可留空）"
        accessibilityLabel="描述"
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
        placeholder="告诉它：你是谁、擅长什么、按什么格式交付（可留空）"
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
        field="tools"
        label="工具（逗号分隔，可留空）"
        value={form.tools}
        onChangeText={(text) => patch('tools', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder="比如 read_file, write_file"
        accessibilityLabel="工具"
        autoCapitalize="none"
      />

      <MasterAgentInputField
        field="skills"
        label="技能（逗号分隔，可留空）"
        value={form.skills}
        onChangeText={(text) => patch('skills', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder="比如 周报, 摘要"
        accessibilityLabel="技能"
      />

      {fieldError ? <FieldError message={fieldError} /> : null}
    </MasterAgentFormScroll>
  )
}
