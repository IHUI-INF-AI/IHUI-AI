// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的智能体 · 基本信息表单（2026-12-10 O76 第十三刀）：
 * 显示名到提示词的表单区，从 MasterAgentEditor 原样搬出，直接读写取数层的字段。
 */
'use client'

import { AGENT_ROLE_VALUES } from '@ihui/shared'
import { Textarea, NativeSelect, Input } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'

import { masterRoleLabelKey } from './master-role-label-keys'

import { Field, TokenListField, inputClass } from './master-form-fields'
import { unifiedRowLabel } from './created-agents-unified-label'
import type { AgentEditorModel } from './master-agent-editor-model'

export function AgentEditorEditForm({
  src,
  readOnly = false,
}: {
  src: AgentEditorModel
  readOnly?: boolean
}) {
  const {
    concurrency,
    description,
    displayName,
    isDispatchable,
    maxTurns,
    memoryEnabled,
    model,
    modelListId,
    permissionMode,
    role,
    setConcurrency,
    setDescription,
    setDisplayName,
    setIsDispatchable,
    setMaxTurns,
    setMemoryEnabled,
    setModel,
    setPermissionMode,
    setRole,
    setSkills,
    setSystemPrompt,
    setTemperature,
    setTools,
    skillOptions,
    skills,
    systemPrompt,
    temperature,
    toolOptions,
    tools,
  } = src
  const t = useTranslations('masterAgentForm')
  // 内置定义常把「名字:技术栈」整段写进 displayName，description 又原样重复一遍。
  // 只读查看时按同一套拆分规则显示：显示名只留前半段，技术栈落到一句话描述。
  const readable =
    readOnly && src.detail
      ? unifiedRowLabel({
          displayName,
          name: src.detail.name,
          description,
        })
      : null
  const displayNameValue = readable?.title ?? displayName
  const descriptionValue = readable?.description ?? description
  return (
    <div className="space-y-4">
      <Field label={t('fieldDisplayName')}>
        <Input
          value={displayNameValue}
          onChange={(event) => setDisplayName(event.target.value)}
          maxLength={24}
          className={`${inputClass} h-auto`}
        />
      </Field>

      <Field label={t('fieldOneLinerDesc')}>
        <Input
          value={descriptionValue}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={200}
          className={`${inputClass} h-auto`}
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label={t('fieldRoleShort')}>
          <NativeSelect
            value={role}
            onChange={(event) => setRole(event.target.value)}
            className={inputClass}
          >
            {AGENT_ROLE_VALUES.map((value) => (
              <option key={value} value={value}>
                {t(masterRoleLabelKey(value))}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label={t('fieldConcurrency')}>
          <Input
            type="number"
            min={1}
            max={8}
            value={concurrency}
            onChange={(event) => setConcurrency(event.target.value)}
            className={`${inputClass} h-auto`}
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label={t('fieldModel')}>
          <Input
            value={model}
            onChange={(event) => setModel(event.target.value)}
            placeholder={t('placeholderFollowDefault')}
            list={modelListId}
            className={`${inputClass} h-auto`}
          />
          {/* 建议值只放已经真跑通的：本机 Ollama 两个、公共中继免费档；其余按服务端实际支持的写。
                      用 datalist 而不是下拉，是为了保留"手填任意模型名"的余地。 */}
          <datalist id={modelListId}>
            <option value="ollama/qwen3.5:4b" />
            <option value="ollama/qwen2.5:7b-local" />
            <option value="pollinations/openai-fast" />
          </datalist>
        </Field>
        <Field label={t('fieldTemperature')}>
          <Input
            type="number"
            min={0}
            max={2}
            step={0.1}
            value={temperature}
            onChange={(event) => setTemperature(event.target.value)}
            placeholder={t('placeholderFollowDefault')}
            className={`${inputClass} h-auto`}
          />
        </Field>
      </div>

      <Field label={t('fieldMaxTurns')}>
        <Input
          type="number"
          min={1}
          max={100}
          value={maxTurns}
          onChange={(event) => setMaxTurns(event.target.value)}
          placeholder={t('placeholderDefaultTurns')}
          className={`${inputClass} h-auto`}
        />
        <span className="mt-1 block text-size-caption text-master-ink-muted">
           {t('maxTurnsHint')}
        </span>
      </Field>

      <Field label={t('fieldPermission')}>
        <NativeSelect
          value={permissionMode}
          onChange={(event) => setPermissionMode(event.target.value)}
          className={inputClass}
        >
          <option value="">{t('permissionInherit')}</option>
          <option value="default">{t('permissionDefault')}</option>
          <option value="acceptEdits">{t('permissionAcceptEdits')}</option>
          <option value="plan">{t('permissionPlan')}</option>
        </NativeSelect>
        <span className="mt-1 block text-size-caption text-master-ink-muted">
           {t('permissionHint')}
        </span>
      </Field>

      <label className="flex items-start gap-2 text-size-label leading-5 text-master-ink-muted">
        <input
          type="checkbox"
          className="mt-0.5 shrink-0"
          checked={memoryEnabled}
          onChange={(event) => setMemoryEnabled(event.target.checked)}
        />
        <span className="min-w-0">{t('memoryLoop')}</span>
      </label>

      <label className="flex items-start gap-2 text-size-label leading-5 text-master-ink-muted">
        <input
          type="checkbox"
          className="mt-0.5 shrink-0"
          checked={isDispatchable}
          onChange={(event) => setIsDispatchable(event.target.checked)}
        />
        <span className="min-w-0">{t('allowDispatch')}</span>
      </label>

      <TokenListField
        label={t('fieldTools')}
        hint={t('toolsHint')}
        value={tools}
        options={toolOptions}
        disabled={readOnly}
        onChange={setTools}
      />

      <TokenListField
        label={t('fieldSkills')}
        hint={t('skillsHint')}
        value={skills}
        options={skillOptions}
        disabled={readOnly}
        onChange={setSkills}
      />

      <Field label={t('fieldPrompt')}>
        <Textarea
          value={systemPrompt}
          onChange={(event) => setSystemPrompt(event.target.value)}
          rows={9}
          placeholder={t('promptPlaceholder')}
          className={`${inputClass} resize-y leading-6`}
        />
      </Field>
    </div>
  )
}
