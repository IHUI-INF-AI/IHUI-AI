// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · 新建智能体表单（2026-12-06 抽成独立组件并补齐字段）。
 *
 * 之前的「新建」只有中文名、团队 UUID、逗号分隔的工具和提示词：
 * 想挑一个角色、挂两个技能、选个模型都做不到，团队那栏还得去别处抄一串 UUID。
 * 编辑抽屉早就有了角色枚举、工具/技能多选、模型输入 —— 同一件事两套控件，新建那套更弱。
 *
 * 现在：字段原语与编辑抽屉共用（master-form-fields），团队走真实团队下拉，
 * 角色/模型/技能/描述齐备；描述会被注册表搜索命中，所以文案直接告诉用户「这是总管找人的依据」。
 */
'use client'

import { Loader2 } from 'lucide-react'
import { AGENT_ROLE_VALUES } from '@ihui/shared'

import { Field, TokenListField, inputClass } from './master-form-fields'
import { MasterInlineNotice } from './master-inline-notice'
import { AgentCreateSeedPanel } from './agent-create-seed-panel'
import { useAgentCreateModel } from './agent-create-model'
import type { AgentCreateDraft } from './agent-create-types'
import { TapTarget, Textarea, NativeSelect, Input } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'

import { masterRoleLabelKey } from './master-role-label-keys'
import { MasterButton } from '@/components/master/master-button'

export type { AgentCreateDraft }

export function MasterAgentCreateForm({
  knownTools,
  knownSkills,
  busy,
  error,
  onSubmit,
  onCancel,
}: {
  /** 当前账号已有定义里出现过的工具并集，作为多选候选。 */
  knownTools: string[]
  /** 同上，技能候选。 */
  knownSkills: string[]
  busy: boolean
  error: string
  onSubmit: (draft: AgentCreateDraft) => void | Promise<void>
  onCancel: () => void
}) {
  const {
    applySeed,
    description,
    displayName,
    draftNote,
    localError,
    model,
    oneLiner,
    role,
    scope,
    setDescription,
    setDisplayName,
    setModel,
    setOneLiner,
    setRole,
    setScope,
    setSkills,
    setSystemPrompt,
    setTeamId,
    setTools,
    skillOptions,
    skills,
    submit,
    systemPrompt,
    teamId,
    teams,
    teamsError,
    toolOptions,
    tools,
  } = useAgentCreateModel({ knownTools, knownSkills, onSubmit })
  const t = useTranslations('masterAgentForm')

  return (
    <div className="mb-3 rounded-lg bg-master-canvas p-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-size-label font-medium text-master-ink">{t('createTitle')}</p>
        <p className="text-size-badge text-master-ink-faint">{t('createSubtitle')}</p>
      </div>

      {/* 2026-12-09：一句话起草。先给用户一份能落地的草案，比让他先想清角色/工具/提示词省事。 */}
      <AgentCreateSeedPanel
        oneLiner={oneLiner}
        setOneLiner={setOneLiner}
        applySeed={applySeed}
        draftNote={draftNote}
      />

      {/* 表单常驻 320-380px 的中栏，`sm:` 看的是视口而不是容器宽度，两列会把
          中文名/角色压成半截。这里始终单列，窄栏也能读全。 */}
      <div className="mt-3 grid gap-3">
        <Field label={t('fieldName')}>
          <Input
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder={t('fieldNamePlaceholder')}
            className={`${inputClass} h-auto`}
          />
        </Field>
        <Field label={t('fieldRole')}>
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
      </div>

      <div className="mt-3">
        <span className="mb-1 block text-size-caption font-medium text-master-ink-muted">{t('fieldScope')}</span>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md p-0.5">
            {(['personal', 'team'] as const).map((value) => (
              <TapTarget
                key={value}
                type="button"
                onClick={() => setScope(value)}
                className={`rounded px-2.5 py-1 text-size-caption transition ${
                  scope === value
                    ? 'bg-master-soft-3 text-master-ink'
                    : 'text-master-ink-muted hover:text-master-ink'
                }`}
              >
                {value === 'personal' ? t('scopePersonal') : t('scopeTeam')}
              </TapTarget>
            ))}
          </div>
          {scope === 'team' && (
            <NativeSelect
              value={teamId}
              onChange={(event) => setTeamId(event.target.value)}
              aria-label={t('teamSelectAria')}
              className={`${inputClass} max-w-[15rem]`}
            >
              <option value="">{t('teamSelectPlaceholder')}</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </div>
        {teamsError && scope === 'team' && (
          <p className="mt-1 text-size-badge text-master-ink-faint">{teamsError}</p>
        )}
      </div>

      <div className="mt-3">
        <Field label={t('fieldOneLiner')}>
          <Input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={t('fieldOneLinerPlaceholder')}
            maxLength={200}
            className={`${inputClass} h-auto`}
          />
        </Field>
        <p className="mt-1 text-size-badge text-master-ink-faint">
           {t('oneLinerHint')}
        </p>
      </div>

      <div className="mt-3">
        <Field label={t('fieldModelOptional')}>
          <Input
            value={model}
            onChange={(event) => setModel(event.target.value)}
            placeholder={t('modelPlaceholderPlatform')}
            className={`${inputClass} h-auto`}
          />
        </Field>
      </div>

      <div className="mt-3 grid gap-3">
        <TokenListField
          label={t('fieldTools')}
          hint={t('toolsHint')}
          value={tools}
          options={toolOptions}
          onChange={setTools}
        />
        <TokenListField
          label={t('fieldSkills')}
          hint={t('skillsHint')}
          value={skills}
          options={skillOptions}
          onChange={setSkills}
        />
      </div>

      <div className="mt-3">
        <Field label={t('fieldPrompt')}>
          <Textarea
            value={systemPrompt}
            onChange={(event) => setSystemPrompt(event.target.value)}
            rows={5}
            placeholder={t('promptPlaceholder')}
            className={`${inputClass} resize-y leading-6`}
          />
        </Field>
      </div>

      {(localError || error) && (
        <MasterInlineNotice tone="error" className="mt-3">
          {localError || error}
        </MasterInlineNotice>
      )}

      <div className="mt-3 flex items-center justify-end gap-2">
        <TapTarget
          type="button"
          onClick={onCancel}
          className="rounded-md px-3 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
        >
          {t('cancel')}
        </TapTarget>
        <MasterButton tone="inkSolid" size="compact" onClick={() => void submit()} disabled={busy}>
          {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {busy ? t('creating') : t('create')}
        </MasterButton>
      </div>
    </div>
  )
}
