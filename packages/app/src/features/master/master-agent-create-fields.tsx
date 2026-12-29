// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「新建智能体」共享抽屉的字段区（2026-12-10 O76 第二十三刀）。
 *
 * 字段行、聚焦反馈与角色芯片复用 master-agent-form-parts，宿主只负责滚动容器与底部按钮。
 */
import { Text, View } from 'react-native'
import { getAgentTemplates, seedAgentDraft, type AgentDraftSeed } from '@ihui/shared'
import type { createMasterStyles } from './master-styles'
import type { getTokens } from '../../theme/tokens'
import type { CreateForm } from './master-agent-create-form-model'
import { useMasterT } from './master-i18n'

import { Button, Input, OptionChip } from '@ihui/ui-native'
import { FieldError } from '../../components/FieldError'
import { useAppColorScheme } from '../../theme/color-scheme'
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
  oneLiner: string
  setOneLiner: (value: string) => void
  applySeed: (seed: AgentDraftSeed) => void
  draftNote: string
  styles: MasterStyles
  tk: MasterTokens
  fieldError: string
}) {
  const t = useMasterT()
  const templates = getAgentTemplates(t)
  const chipPalette = masterAgentChipPalette(tk)
  const colorScheme = useAppColorScheme()
  return (
    <MasterAgentFormScroll styles={styles}>
      <View style={styles.seedPanel}>
        <Text style={styles.editorLabel}>{t('master.agentForm.oneLinerLabel')}</Text>
        <View style={styles.seedRow}>
          <Input
            value={oneLiner}
            onChangeText={setOneLiner}
            placeholder={t('master.agentForm.oneLinerPlaceholder')}

            maxLength={120}
            accessibilityLabel={t('master.agentForm.oneLinerLabel')}
            style={styles.seedInput}
          />
          <Button
            variant="default"
            size="mini"
            onPress={() => applySeed(seedAgentDraft(oneLiner, t))}
            accessibilityLabel={t('master.agentForm.generateDraft')}
          >
            {t('master.agentForm.generateDraft')}
          </Button>
        </View>
        <View style={styles.editorChipRow}>
          {templates.map((template) => (
            <OptionChip
              key={template.id}
              role="button"
              onPress={() => {
                setOneLiner(template.oneLiner)
                applySeed(seedAgentDraft(template.oneLiner, t))
              }}
              accessibilityLabel={t('master.agentForm.templateA11y', { label: template.label })}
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
        label={t('master.agentForm.displayName')}
        value={form.displayName}
        onChangeText={(text) => patch('displayName', text)}
        styles={styles}
        tk={tk}
        placeholder={t('master.agentForm.displayNamePlaceholderCreate')}
        accessibilityLabel={t('master.agentForm.displayName')}
      />

      <MasterAgentRoleChips
        role={form.role}
        onSelect={(value) => patch('role', value)}
        label={t('master.agentForm.roleLabelCreate')}
        styles={styles}
        tk={tk}
      />

      <MasterAgentInputField
        field="description"
        label={t('master.agentForm.descLabel')}
        value={form.description}
        onChangeText={(text) => patch('description', text)}
        styles={styles}
        tk={tk}
        placeholder={t('master.agentForm.descPlaceholderCreate')}
        accessibilityLabel={t('master.agentForm.descA11y')}
      />

      <MasterAgentInputField
        field="systemPrompt"
        label={t('master.agentForm.systemPromptLabel')}
        value={form.systemPrompt}
        onChangeText={(text) => patch('systemPrompt', text)}
        styles={styles}
        tk={tk}
        placeholder={t('master.agentForm.systemPromptPlaceholderCreate')}
        accessibilityLabel={t('master.agentForm.systemPromptA11y')}
        variant="prompt"
        multiline
      />

      <MasterAgentInputField
        field="model"
        label={t('master.agentForm.modelLabel')}
        value={form.model}
        onChangeText={(text) => patch('model', text)}
        styles={styles}
        tk={tk}
        placeholder={t('master.agentForm.modelPlaceholder')}
        accessibilityLabel={t('master.agentForm.modelA11y')}
        autoCapitalize="none"
      />

      <MasterAgentInputField
        field="tools"
        label={t('master.agentForm.toolsLabelCreate')}
        value={form.tools}
        onChangeText={(text) => patch('tools', text)}
        styles={styles}
        tk={tk}
        placeholder={t('master.agentForm.toolsPlaceholderCreate')}
        accessibilityLabel={t('master.agentForm.toolsA11y')}
        autoCapitalize="none"
      />

      <MasterAgentInputField
        field="skills"
        label={t('master.agentForm.skillsLabelCreate')}
        value={form.skills}
        onChangeText={(text) => patch('skills', text)}
        styles={styles}
        tk={tk}
        placeholder={t('master.agentForm.skillsPlaceholderCreate')}
        accessibilityLabel={t('master.agentForm.skillsA11y')}
      />

      {fieldError ? <FieldError colorScheme={colorScheme} message={fieldError} /> : null}
    </MasterAgentFormScroll>
  )
}
