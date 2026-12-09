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

import { useEffect, useMemo, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { AGENT_ROLE_VALUES } from '@ihui/shared'

import { Field, TokenListField, inputClass } from './master-form-fields'
import { AGENT_TEMPLATES, seedAgentDraft, type AgentDraftSeed } from './master-agent-draft'
import { masterRoleLabel } from './master-utils'
import { fetchMyTeams, type KanbanTeamOption } from '@/lib/agent-kanban-api'

export interface AgentCreateDraft {
  displayName: string
  scope: 'personal' | 'team'
  teamId: string
  role: string
  model: string
  description: string
  tools: string[]
  skills: string[]
  systemPrompt: string
}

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
  const [displayName, setDisplayName] = useState('')
  const [role, setRole] = useState('custom')
  const [scope, setScope] = useState<'personal' | 'team'>('personal')
  const [teamId, setTeamId] = useState('')
  const [model, setModel] = useState('')
  const [description, setDescription] = useState('')
  const [tools, setTools] = useState<string[]>([])
  const [skills, setSkills] = useState<string[]>([])
  const [systemPrompt, setSystemPrompt] = useState('')
  const [teams, setTeams] = useState<KanbanTeamOption[]>([])
  const [teamsError, setTeamsError] = useState('')
  const [localError, setLocalError] = useState('')
  const [oneLiner, setOneLiner] = useState('')
  const [draftNote, setDraftNote] = useState('')

  const applySeed = (seed: AgentDraftSeed) => {
    setDisplayName(seed.displayName)
    setRole(seed.role)
    setDescription(seed.description)
    setSystemPrompt(seed.systemPrompt)
    setSkills(seed.skills)
    setDraftNote(seed.note)
  }

  // 团队下拉的数据源就是团队任务板那一份（/api/teams），不另建接口。
  useEffect(() => {
    let alive = true
    fetchMyTeams()
      .then((list) => {
        if (alive) setTeams(list ?? [])
      })
      .catch(() => {
        if (alive) setTeamsError('团队列表没读到：可以先建个人范围的智能体')
      })
    return () => {
      alive = false
    }
  }, [])

  const toolOptions = useMemo(() => Array.from(new Set(knownTools)).sort(), [knownTools])
  const skillOptions = useMemo(() => Array.from(new Set(knownSkills)).sort(), [knownSkills])

  async function submit() {
    const name = displayName.trim()
    if (!name) {
      setLocalError('先给它起个中文名，比如「周报整理员」')
      return
    }
    if (scope === 'team' && !teamId) {
      setLocalError('选了团队范围就得挑一个团队；没团队就先建个人范围')
      return
    }
    setLocalError('')
    await onSubmit({
      displayName: name,
      scope,
      teamId: scope === 'team' ? teamId : '',
      role,
      model: model.trim(),
      description: description.trim(),
      tools,
      skills,
      systemPrompt,
    })
  }

  return (
    <div className="mb-3 rounded-lg border border-master-soft-4 bg-master-canvas p-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-size-label font-medium text-master-ink">新建智能体</p>
        <p className="text-size-badge text-master-ink-faint">建完立刻能被总管派活</p>
      </div>

      {/* 2026-12-09：一句话起草。先给用户一份能落地的草案，比让他先想清角色/工具/提示词省事。 */}
      <div className="mt-3 rounded-md border border-master-line-2 bg-master-surface p-2.5">
        <label
          htmlFor="master-agent-one-liner"
          className="mb-1 block text-size-caption font-medium text-master-ink-muted"
        >
          一句话说你要它干什么
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="master-agent-one-liner"
            value={oneLiner}
            onChange={(event) => setOneLiner(event.target.value)}
            placeholder="例如：把一周的群消息整理成一份周报"
            maxLength={120}
            className={`${inputClass} min-w-0 flex-1`}
          />
          <button
            type="button"
            onClick={() => applySeed(seedAgentDraft(oneLiner))}
            className="rounded-md bg-master-ink px-3 py-1.5 text-size-caption text-master-canvas transition hover:opacity-90"
          >
            生成草案
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          {AGENT_TEMPLATES.map((template) => (
            <button
              key={template.id}
              type="button"
              onClick={() => {
                setOneLiner(template.oneLiner)
                applySeed(seedAgentDraft(template.oneLiner))
              }}
              className="rounded-md border border-master-line bg-master-canvas px-2 py-0.5 text-size-badge text-master-ink-muted transition hover:bg-master-soft-2"
            >
              {template.label}
            </button>
          ))}
        </div>
        {draftNote && (
          <p className="mt-1.5 text-size-badge text-master-ink-faint">{draftNote}</p>
        )}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label="中文名（必填）">
          <input
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="例如：周报整理员"
            className={inputClass}
          />
        </Field>
        <Field label="角色（决定总管怎么用它）">
          <select
            value={role}
            onChange={(event) => setRole(event.target.value)}
            className={inputClass}
          >
            {AGENT_ROLE_VALUES.map((value) => (
              <option key={value} value={value}>
                {masterRoleLabel(value)}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="mt-3">
        <span className="mb-1 block text-size-caption font-medium text-master-ink-muted">范围</span>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-master-line-2 p-0.5">
            {(['personal', 'team'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setScope(value)}
                className={`rounded px-2.5 py-1 text-size-caption transition ${
                  scope === value
                    ? 'bg-master-soft-3 text-master-ink'
                    : 'text-master-ink-muted hover:text-master-ink'
                }`}
              >
                {value === 'personal' ? '只我自己用' : '团队共用'}
              </button>
            ))}
          </div>
          {scope === 'team' && (
            <select
              value={teamId}
              onChange={(event) => setTeamId(event.target.value)}
              className={`${inputClass} max-w-[15rem]`}
            >
              <option value="">选一个团队</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          )}
        </div>
        {teamsError && scope === 'team' && (
          <p className="mt-1 text-size-badge text-master-ink-faint">{teamsError}</p>
        )}
      </div>

      <div className="mt-3">
        <Field label="一句话说清它能干什么（选填，但很值）">
          <input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="例如：把一周的群消息和文档整理成一份周报"
            maxLength={200}
            className={inputClass}
          />
        </Field>
        <p className="mt-1 text-size-badge text-master-ink-faint">
          这句话会被搜索命中：以后你在对话里说「找个帮我写周报的」，总管靠它认人。
        </p>
      </div>

      <div className="mt-3">
        <Field label="模型（选填）">
          <input
            value={model}
            onChange={(event) => setModel(event.target.value)}
            placeholder="留空走平台默认模型"
            className={inputClass}
          />
        </Field>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <TokenListField
          label="工具"
          hint="候选来自你已有的智能体；也可以直接输名字回车"
          value={tools}
          options={toolOptions}
          onChange={setTools}
        />
        <TokenListField
          label="技能"
          hint="留空表示不额外挂技能"
          value={skills}
          options={skillOptions}
          onChange={setSkills}
        />
      </div>

      <div className="mt-3">
        <Field label="提示词">
          <textarea
            value={systemPrompt}
            onChange={(event) => setSystemPrompt(event.target.value)}
            rows={5}
            placeholder="告诉它：你是谁、怎么做事、什么情况下先停下来问"
            className={`${inputClass} resize-y leading-6`}
          />
        </Field>
      </div>

      {(localError || error) && (
        <p className="mt-3 text-size-caption text-master-red">{localError || error}</p>
      )}

      <div className="mt-3 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md px-3 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
        >
          取消
        </button>
        <button
          type="button"
          onClick={() => void submit()}
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-md bg-master-ink px-3 py-1.5 text-size-caption text-master-canvas transition hover:opacity-90 disabled:opacity-50"
        >
          {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {busy ? '正在创建…' : '创建'}
        </button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
