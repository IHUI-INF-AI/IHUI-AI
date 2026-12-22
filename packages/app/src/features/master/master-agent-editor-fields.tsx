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
import { useMasterT } from './master-i18n'

import { Checkbox, OptionChip, Tappable } from '@ihui/ui-native'
import {
  MasterAgentFormScroll,
  MasterAgentInputField,
  MasterAgentRoleChips,
  masterAgentChipPalette,
} from './master-agent-form-parts'
type MasterStyles = ReturnType<typeof createMasterStyles>
type MasterTokens = ReturnType<typeof getTokens>

const PERMISSION_MODES: Array<{ value: string; labelKey: string }> = [
  { value: '', labelKey: 'master.agentForm.permission.follow' },
  { value: 'default', labelKey: 'master.agentForm.permission.default' },
  { value: 'acceptEdits', labelKey: 'master.agentForm.permission.acceptEdits' },
  { value: 'plan', labelKey: 'master.agentForm.permission.plan' },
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
  const t = useMasterT()
  const chipPalette = masterAgentChipPalette(tk)
  return (
    <MasterAgentFormScroll styles={styles}>
      <MasterAgentInputField
        field="displayName"
        label={t('master.agentForm.displayName')}
        value={form.displayName}
        onChangeText={(text) => patch('displayName', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder={t('master.agentForm.displayNamePlaceholder')}
        accessibilityLabel={t('master.agentForm.displayName')}
      />

      <MasterAgentInputField
        field="description"
        label={t('master.agentForm.descLabel')}
        value={form.description}
        onChangeText={(text) => patch('description', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder={t('master.agentForm.descPlaceholderEditor')}
        accessibilityLabel={t('master.agentForm.descA11y')}
      />

      <MasterAgentRoleChips
        role={form.role}
        onSelect={(value) => patch('role', value)}
        label={t('master.agentForm.roleLabel')}
        styles={styles}
        tk={tk}
      />

      <MasterAgentInputField
        field="concurrency"
        label={t('master.agentForm.concurrencyLabel')}
        value={form.concurrency}
        onChangeText={(text) => patch('concurrency', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder={t('master.agentForm.concurrencyPlaceholder')}
        accessibilityLabel={t('master.agentForm.concurrencyA11y')}
        keyboardType="number-pad"
      />

      <MasterAgentInputField
        field="maxTurns"
        label={t('master.agentForm.maxTurnsLabel')}
        value={form.maxTurns}
        onChangeText={(text) => patch('maxTurns', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder={t('master.agentForm.maxTurnsPlaceholder')}
        accessibilityLabel={t('master.agentForm.maxTurnsA11y')}
        keyboardType="number-pad"
      />

      <MasterAgentInputField
        field="tools"
        label={t('master.agentForm.toolsLabelEditor')}
        value={form.tools}
        onChangeText={(text) => patch('tools', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder={t('master.agentForm.toolsPlaceholderEditor')}
        accessibilityLabel={t('master.agentForm.toolsA11y')}
        variant="list"
        multiline
        autoCapitalize="none"
      />

      <MasterAgentInputField
        field="skills"
        label={t('master.agentForm.skillsLabelEditor')}
        value={form.skills}
        onChangeText={(text) => patch('skills', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder={t('master.agentForm.skillsPlaceholderEditor')}
        accessibilityLabel={t('master.agentForm.skillsA11y')}
        variant="list"
        multiline
        autoCapitalize="none"
      />

      <MasterAgentInputField
        field="systemPrompt"
        label={t('master.agentForm.systemPromptLabel')}
        value={form.systemPrompt}
        onChangeText={(text) => patch('systemPrompt', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder={t('master.agentForm.systemPromptPlaceholderEditor')}
        accessibilityLabel={t('master.agentForm.systemPromptA11y')}
        variant="prompt"
        multiline
      />

      <MasterAgentInputField
        field="model"
        label={t('master.agentForm.modelLabel')}
        value={form.model}
        onChangeText={(text) => patch('model', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder={t('master.agentForm.modelPlaceholder')}
        accessibilityLabel={t('master.agentForm.modelA11y')}
        autoCapitalize="none"
      />

      <MasterAgentInputField
        field="temperature"
        label={t('master.agentForm.temperatureLabel')}
        value={form.temperature}
        onChangeText={(text) => patch('temperature', text)}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        styles={styles}
        tk={tk}
        placeholder={t('master.agentForm.temperaturePlaceholder')}
        accessibilityLabel={t('master.agentForm.temperatureA11y')}
        keyboardType="decimal-pad"
      />

      <Text style={styles.editorLabel}>{t('master.agentForm.permissionLabel')}</Text>
      <View style={styles.editorChipRow}>
        {PERMISSION_MODES.map((option) => {
          const selected = form.permissionMode === option.value
          return (
            <OptionChip
              key={option.value || 'inherit'}
              selected={selected}
              role="radio"
              onPress={() => patch('permissionMode', option.value)}
              accessibilityLabel={t('master.agentForm.permissionOptionA11y', {
                label: t(option.labelKey),
              })}
              label={t(option.labelKey)}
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
        accessibilityLabel={
          form.memoryEnabled
            ? t('master.agentForm.memoryOffA11y')
            : t('master.agentForm.memoryOnA11y')
        }
      >
        <Checkbox checked={form.memoryEnabled} />
        <View style={styles.sessionBody}>
          <Text style={styles.editorSwitchTitle}>{t('master.agentForm.memoryTitle')}</Text>
          <Text style={styles.agentMeta}>{t('master.agentForm.memoryDesc')}</Text>
        </View>
      </Tappable>

      <Tappable
        style={styles.editorSwitchRow}
        onPress={() => patch('isDispatchable', !form.isDispatchable)}
        accessibilityRole="button"
        accessibilityLabel={
          form.isDispatchable
            ? t('master.agentForm.dispatchOffA11y')
            : t('master.agentForm.dispatchOnA11y')
        }
      >
        <Checkbox checked={form.isDispatchable} />
        <View style={styles.sessionBody}>
          <Text style={styles.editorSwitchTitle}>{t('master.agentForm.dispatchTitle')}</Text>
          <Text style={styles.agentMeta}>{t('master.agentForm.dispatchDesc')}</Text>
        </View>
      </Tappable>
    </MasterAgentFormScroll>
  )
}
