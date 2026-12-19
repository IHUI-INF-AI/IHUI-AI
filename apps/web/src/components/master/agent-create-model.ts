// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · 新建智能体的表单状态层（2026-12-10 O76 第十七刀）。
 *
 * 12 个字段、一句话起草、团队下拉与提交校验从表单原样搬到这里，
 * 让 `MasterAgentCreateForm` 只剩装配与控件布局；行为一字未改。
 */
'use client'

import { useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'

import type { AgentDraftSeed } from './master-agent-draft'
import { fetchMyTeams, type KanbanTeamOption } from '@/lib/agent-kanban-api'
import type { AgentCreateDraft } from './agent-create-types'

export function useAgentCreateModel({
  knownTools,
  knownSkills,
  onSubmit,
}: {
  knownTools: string[]
  knownSkills: string[]
  onSubmit: (draft: AgentCreateDraft) => void | Promise<void>
}) {
  const t = useTranslations('agentCreateModel')
  // 只把失败文案字符串放进依赖：翻译函数若每次渲染都换新，会把团队列表拉取变成循环。
  const teamsLoadFailedText = t('teamsLoadFailed')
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
        if (alive) setTeamsError(teamsLoadFailedText)
      })
    return () => {
      alive = false
    }
  }, [teamsLoadFailedText])

  const toolOptions = useMemo(() => Array.from(new Set(knownTools)).sort(), [knownTools])
  const skillOptions = useMemo(() => Array.from(new Set(knownSkills)).sort(), [knownSkills])

  async function submit() {
    const name = displayName.trim()
    if (!name) {
      setLocalError(t('nameRequired'))
      return
    }
    if (scope === 'team' && !teamId) {
      setLocalError(t('teamRequired'))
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

  return {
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
    setDraftNote,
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
  }
}
